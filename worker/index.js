const SILICONFLOW_ENDPOINT = "https://api.siliconflow.cn/v1/chat/completions";
const DEFAULT_MODEL = "XingChenAGI/Xing4.1-Preview";

// Must stay in sync with PROMPT_TARGET_POOL_TEXT in src/words.js (verified by npm test)
const TARGET_POOL_TEXT = "深 问 鼓 弯 空 震 酒 尺 崖 停 画 旧 轮 妒 纯 杀 箱 悟 棋 媒 箭 脑 骗 枕 墨 辱 散 旋 枯 宴 肉 虎 聚 忘 云 牙 嗣 梦 缺 伤 缩 乱 痒 羞 赠 贿 桌 扇 疤 禁 帽 烛 贪 仿 徒 塔 秘 惰 价 吻 函 雨 误 雾 咒 劝 酿 壳 醉 墙 耐 悖 织 巢 学 林 赞 盟 歌 谍 根 胜 宽 忠 伞 秃 核 歉 霞 丢 夺 界 痛 逐 茶 孤 友 祝 叛 谷 哭 祖 答 卜 书 浪 噪 誉 债 狱 泉 猎 鼠 赦 葬 病 源 医 老 鞋 哑 替 农 丐 智 救 洞 捐 桥 权 币 蜜 蛇 季 凸 满 河 杂 猜 闲 诗 锅 羊 雇 沉 赌 盲 糖 誓 孕 辩 汤 剑 逆 忙 审 蝶 心 始 祭 脆 鲸 婚 疑 凹 海 罪 蛛 血 锈 神 玉 烟 银 汗 冰 厄 伪 针 历 稳 谜 雪 刺 藤 诚 愚 忆 王 岛 教 笔 奶 蚁 蛋 瀑 臭 惧 凝 衣 耕 蜂 翼 匠 贫 租 帆 网 险 影 军 瓶 鸟 泪 助 船 臣 盐 厚 鱼 寻 醒 童 镜 叶 旗 融 果 痕 浅 率 梳 聋 竹 逃 增 花 巾 坟 门 囚 罚 师 僧 琴 饱 燃 鬼 巫 灯 印 悔 赎 龟 药 幸 藏 龄 税 盾 群 绳 钥 敌 透 终 梯 骨 涝 雷 床 猫 窗 商 笑 龙 砼 柠 饥 薄 椒 锁 谢 虹 铸 骰 静 屋 战 浮 铃 新 碎 碗 腐 傲 富 山 赔 毒 沫 熄 补 译 蟹 窄 旱 律 漠 窃 井 败 醋 疯";
const TARGET_POOL_CHARS = Array.from(TARGET_POOL_TEXT.replace(/\s+/g, ""));

const SYSTEM_PROMPT = [
    "你是中文猜字AI。根据简短单字描述，凭直觉快速从下方候选字池选出最可能的6到8个不同单字，按把握从高到低排序。",
    "要求：以语义为主（兼顾明显拆字/词组联想）；所选字须全在字池内且不含描述中已出现的字；仅输出JSON：{\"guesses\":[\"字1\",\"字2\",...]}",
    "字池：",
    TARGET_POOL_TEXT
].join("\n");

const GUESS_RESPONSE_FORMAT = {
    type: "json_schema",
    json_schema: {
        name: "chinese_char_guesses",
        schema: {
            type: "object",
            properties: {
                guesses: {
                    type: "array",
                    items: {
                        type: "string",
                        enum: TARGET_POOL_CHARS
                    },
                    minItems: 5,
                    maxItems: 8
                }
            },
            required: ["guesses"],
            additionalProperties: false
        }
    }
};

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

function buildSiliconFlowBody(
    model,
    messages,
    reasoningMode,
    { includeReasoningOptions = true, useResponseSchema = false } = {}
) {
    const body = {
        model,
        messages,
        temperature: 0.2,
        stream: false
    };
    if (useResponseSchema) {
        body.response_format = GUESS_RESPONSE_FORMAT;
    }
    if (!includeReasoningOptions) return body;

    if (reasoningMode === "off") {
        body.enable_thinking = false;
    } else if (reasoningMode === "low") {
        body.enable_thinking = true;
        body.thinking_budget = 256;
    }
    return body;
}

async function callSiliconFlow(apiKey, model, messages, reasoningMode, { useResponseSchema = false } = {}) {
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

    let constrained = useResponseSchema;
    let includeReasoningOptions = true;
    let body = buildSiliconFlowBody(model, messages, reasoningMode, {
        includeReasoningOptions,
        useResponseSchema: constrained
    });
    let { res, data } = await doFetch(body);

    // Fallback 1: drop json_schema response_format if upstream rejects enum/schema constraint
    if (!res.ok && (res.status === 400 || res.status === 422) && constrained) {
        constrained = false;
        body = buildSiliconFlowBody(model, messages, reasoningMode, {
            includeReasoningOptions,
            useResponseSchema: false
        });
        ({ res, data } = await doFetch(body));
    }

    // Fallback 2: drop thinking options if upstream rejects them
    if (
        !res.ok
        && (res.status === 400 || res.status === 422)
        && (body.enable_thinking !== undefined || body.thinking_budget !== undefined)
    ) {
        const detail = String(data?.error?.message || data?.message || "");
        if (/thinking|budget|unknown|unrecognized|extra|invalid/i.test(detail)) {
            includeReasoningOptions = false;
            body = buildSiliconFlowBody(model, messages, reasoningMode, {
                includeReasoningOptions: false,
                useResponseSchema: false
            });
            ({ res, data } = await doFetch(body));
        }
    }

    return { res, data, constrained };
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
            : "low";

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
            const { res, data, constrained } = await callSiliconFlow(
                apiKey,
                model,
                messages,
                effectiveReasoning,
                { useResponseSchema: action === "guess" }
            );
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

            return jsonResponse({ content, model, constrained }, 200, allowOrigin);
        } catch {
            return jsonResponse({ error: "代理请求上游模型失败，请稍后重试。" }, 502, allowOrigin);
        }
    }
};
