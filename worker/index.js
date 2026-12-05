const SILICONFLOW_ENDPOINT = "https://api.siliconflow.cn/v1/chat/completions";
const DEFAULT_MODEL = "XingChenAGI/Xing4.1-Preview";

// Must stay in sync with PROMPT_TARGET_POOL_TEXT in src/words.js (verified by npm test)
const TARGET_POOL_TEXT = "深问鼓弯空震酒尺崖停画旧轮妒纯杀箱悟棋媒箭脑骗枕墨辱散旋枯宴肉虎聚忘云牙嗣梦缺伤缩乱痒羞赠贿桌扇疤禁帽烛贪仿徒塔秘惰价吻函雨误雾咒劝酿壳醉墙耐悖织巢学林赞盟歌谍根胜宽忠伞秃核歉霞丢夺界痛逐茶孤友祝叛谷哭祖答卜书浪噪誉债狱泉猎鼠赦葬病源医老鞋哑替农丐智救洞捐桥权币蜜蛇季凸满河杂猜闲诗锅羊雇沉赌盲糖誓孕辩汤剑逆忙审蝶心始祭脆鲸婚疑凹海罪蛛血锈神玉烟银汗冰厄伪针历稳谜雪刺藤诚愚忆王岛教笔奶蚁蛋瀑臭惧凝衣耕蜂翼匠贫租帆网险影军瓶鸟泪助船臣盐厚鱼寻醒童镜叶旗融果痕浅率梳聋竹逃增花巾坟门囚罚师僧琴饱燃鬼巫灯印悔赎龟药幸藏龄税盾群绳钥敌透终梯骨涝雷床猫窗商笑龙砼柠饥薄椒锁谢虹铸骰静屋战浮铃新碎碗腐傲富山赔毒沫熄补译蟹窄旱律漠窃井败醋疯";

const SYSTEM_PROMPT = [
    "你是中文猜字AI。根据简短单字描述，凭直觉快速从下方候选字池选出最可能的5个不同单字，按把握从高到低排序。",
    "要求：以语义为主（兼顾明显拆字/词组联想）；简短思考，切勿逐字遍历字池；5字须全在字池内且不含描述中已出现的字；仅输出JSON：{\"guesses\":[\"字1\",\"字2\",\"字3\",\"字4\",\"字5\"]}",
    "字池：",
    TARGET_POOL_TEXT
].join("\n");

const ALLOWED_DESC_REGEX = /^[\u3400-\u9fff。]{1,40}$/;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const ipBuckets = new Map();

function parseAllowedOrigins(env) {
    const raw = String(env.ALLOWED_ORIGINS || "*").trim();
    if (!raw || raw === "*") return ["*"];
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

function resolveCorsOrigin(request, env) {
    const allowed = parseAllowedOrigins(env);
    const origin = request.headers.get("Origin") || "";
    if (allowed.includes("*")) return "*";
    if (origin && allowed.includes(origin)) return origin;
    return null;
}

function corsHeaders(allowOrigin) {
    const headers = {
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
        "Vary": "Origin"
    };
    if (allowOrigin) {
        headers["Access-Control-Allow-Origin"] = allowOrigin;
    }
    return headers;
}

function jsonResponse(payload, status, allowOrigin) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...corsHeaders(allowOrigin)
        }
    });
}

function checkRateLimit(ip) {
    const now = Date.now();
    const record = ipBuckets.get(ip);
    if (!record || now - record.windowStart > RATE_LIMIT_WINDOW_MS) {
        ipBuckets.set(ip, { windowStart: now, count: 1 });
        return true;
    }
    if (record.count >= RATE_LIMIT_MAX) {
        return false;
    }
    record.count += 1;
    return true;
}

function buildSiliconFlowBody(model, messages, reasoningMode, includeReasoningOptions = true) {
    const body = {
        model,
        messages,
        temperature: 0.2,
        stream: false
    };
    if (!includeReasoningOptions) return body;

    if (reasoningMode === "off") {
        body.enable_thinking = false;
    } else if (reasoningMode === "low") {
        body.enable_thinking = true;
        body.thinking_budget = 1024;
    }
    return body;
}

async function callSiliconFlow(apiKey, model, messages, reasoningMode) {
    const doFetch = async (body) => {
        const res = await fetch(SILICONFLOW_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`
            },
            body: JSON.stringify(body)
        });
        const text = await res.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch {
            data = null;
        }
        return { res, data };
    };

    const primaryBody = buildSiliconFlowBody(model, messages, reasoningMode, true);
    let { res, data } = await doFetch(primaryBody);

    if (
        !res.ok
        && res.status === 400
        && (primaryBody.enable_thinking !== undefined || primaryBody.thinking_budget !== undefined)
    ) {
        const detail = String(data?.error?.message || data?.message || "");
        if (/thinking|budget|unknown|unrecognized|extra|invalid/i.test(detail)) {
            const fallbackBody = buildSiliconFlowBody(model, messages, reasoningMode, false);
            ({ res, data } = await doFetch(fallbackBody));
        }
    }

    return { res, data };
}

function extractContent(data) {
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
        return content.map((part) => (typeof part === "string" ? part : part?.text || "")).join("");
    }
    return "";
}

export default {
    async fetch(request, env) {
        const allowOrigin = resolveCorsOrigin(request, env);

        if (request.method === "OPTIONS") {
            if (!allowOrigin) {
                return new Response("Origin not allowed", { status: 403 });
            }
            return new Response(null, { status: 204, headers: corsHeaders(allowOrigin) });
        }

        if (!allowOrigin) {
            return jsonResponse({ error: "来源域名未被允许访问此代理。" }, 403, null);
        }

        if (request.method !== "POST") {
            return jsonResponse({ error: "仅支持 POST 请求。" }, 405, allowOrigin);
        }

        const apiKey = String(env.SILICONFLOW_API_KEY || "").trim();
        if (!apiKey) {
            return jsonResponse({ error: "代理服务未配置 SILICONFLOW_API_KEY。" }, 500, allowOrigin);
        }

        const ip = request.headers.get("CF-Connecting-IP") || "unknown";
        if (!checkRateLimit(ip)) {
            return jsonResponse({ error: "请求过于频繁，请稍后再试。" }, 429, allowOrigin);
        }

        let input = null;
        try {
            input = await request.json();
        } catch {
            return jsonResponse({ error: "请求体须为 JSON。" }, 400, allowOrigin);
        }

        const action = input?.action === "ping" ? "ping" : "guess";
        const model = String(env.SILICONFLOW_MODEL || DEFAULT_MODEL).trim();
        const reasoningMode = ["off", "low", "default"].includes(input?.reasoningMode)
            ? input.reasoningMode
            : "off";

        let messages;
        let effectiveReasoning = reasoningMode;

        if (action === "ping") {
            messages = [
                { role: "system", content: "只回复一个字：好" },
                { role: "user", content: "测试连接" }
            ];
            effectiveReasoning = "off";
        } else {
            const description = String(input?.description || "").trim();
            if (!ALLOWED_DESC_REGEX.test(description)) {
                return jsonResponse(
                    { error: "描述须为 1–40 个汉字或句号。" },
                    400,
                    allowOrigin
                );
            }
            messages = [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: `描述：${description}` }
            ];
        }

        try {
            const { res, data } = await callSiliconFlow(apiKey, model, messages, effectiveReasoning);
            if (!res.ok) {
                const detail = data?.error?.message || data?.message || "";
                return jsonResponse(
                    { error: `上游接口错误（HTTP ${res.status}）${detail ? `：${detail}` : ""}` },
                    res.status,
                    allowOrigin
                );
            }

            const content = extractContent(data);
            if (!content) {
                const finishReason = data?.choices?.[0]?.finish_reason;
                return jsonResponse(
                    { error: "AI 返回内容为空，请重试。", finishReason },
                    502,
                    allowOrigin
                );
            }

            return jsonResponse({ content, model }, 200, allowOrigin);
        } catch {
            return jsonResponse({ error: "代理请求上游模型失败，请稍后重试。" }, 502, allowOrigin);
        }
    }
};
