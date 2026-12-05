const DEEPSEEK_ENDPOINT = "https://api.deepseek.com/chat/completions";
const DEFAULT_MODEL = "deepseek-flash";

// Must stay in sync with PROMPT_TARGET_POOL_TEXT / CHALLENGE_PROMPT_TARGET_POOL_TEXT in src/words.js (verified by npm test)
const NORMAL_TARGET_POOL_TEXT = "伪 劝 饥 床 球 沫 乱 哭 浅 薄 终 画 赔 傲 泉 燃 心 影 杂 救 钥 婚 散 弃 夹 聚 旋 惰 忆 醒 银 梦 悟 融 增 坟 宴 雷 妒 夺 汗 祖 枕 复 学 囚 窄 鬼 逆 旗 富 农 壳 债 剑 酿 谜 谋 主 镜 塔 孤 旧 骨 赞 巫 织 鱼 浮 弯 血 医 闲 碎 续 草 痒 商 读 门 惧 友 鼓 铃 逐 赠 险 待 家 虎 锅 骗 药 脆 疑 寻 柠 误 熄 违 痕 路 教 猎 梯 臣 新 刺 巾 蚁 老 枯 率 吻 词 崖 世 龙 租 语 悔 肉 雇 卜 铸 各 藏 名 尺 历 盐 税 童 叛 静 丐 醋 厄 雨 虹 沉 迁 军 谷 罚 根 替 灯 雪 媒 醉 山 禁 孕 何 碗 洞 嗣 答 书 泪 鸟 王 蝶 满 龄 冰 胜 传 驶 赎 龟 绳 忘 群 贿 汤 歌 蛛 窃 愚 令 拒 仿 智 琴 叶 漠 厚 僧 锈 赌 奶 悼 疤 赦 透 辱 秘 瓶 核 神 杀 骰 耐 针 停 鞋 空 捐 祭 印 祝 砼 臭 函 誓 羞 霞 权 谢 云 桌 扇 病 酒 花 蟹 海 窗 烟 网 师 岛 凝 墙 价 徒 界 审 帆 船 译 笔 棋 疯 麻 深 助 贫 衣 旱 雾 饱 幸 伞 战 牵 客 浪 痛 忠 河 缩 噪 林 贪 鲸 稳 烹 季 缺 轮 果 笑 蛇 悖 谍 盲 聋 巢 烛 锁 椒 脑 藤 败 盾 源 瀑 补 伤 凹 帽 眠 最 诚 葬 罪 币 狱 翼 箱 邻 史 逃 律 匠 歉 敌 羊 专 哑 问 桥 辩 翻 宽 腐 震 井 猜 毒 始 诠 箭 牙 屋 隔 盟 咒 凸 纯 糖 墨 耗 涝 国 蛋 演 忙";
const CHALLENGE_TARGET_POOL_TEXT = "河 弯 契 传 贫 谋 卜 主 缩 迎 缺 孕 苔 镜 蟹 疆 寸 泉 翼 狱 泪 伪 珠 勤 赏 疤 脆 辱 窄 巢 祝 伤 最 云 兼 透 直 祭 兴 雷 宴 井 教 牵 灯 弃 羞 腰 账 诠 静 妒 谢 猜 碎 腻 家 酒 尺 敌 审 眠 复 疯 吸 锁 童 笼 影 浅 惰 笑 骗 问 始 门 晒 余 慈 海 盐 群 译 鬼 阵 忘 帽 吻 专 臭 聚 窗 臣 满 悟 陷 季 频 药 鸟 吹 赠 糖 椒 败 嗅 凡 融 震 商 氧 僧 龙 酿 艳 雪 证 终 丐 逆 捐 脉 贪 悼 读 勇 怯 诬 碗 国 滚 路 寻 迟 毒 霞 枯 诗 厚 刀 世 葬 劝 潮 胜 轮 歉 跌 腐 城 税 窃 琴 惊 醒 秋 帆 点 痕 邻 扮 猎 庆 齐 岛 廉 救 锅 星 盲 誓 氢 嗣 眨 倍 罚 待 坟 书 钟 瓶 蚁 赔 骰 谦 巾 胀 岸 耐 舌 骨 龄 炸 烟 肉 墙 凸 名 宽 续 祖 病 净 崖 忙 浮 绑 函 雇 耕 棋 厄 蝶 租 画 谷 醉 傲 险 鼠 悖 伞 痛 必 罪 花 贿 扇 盟 雨 空 墨 债 叛 愚 银 旗 恒 盼 龟 辩 凹 胖 沫 壳 侠 词 吝 谐 富 缘 源 旧 散 暖 鼓 扁 熄 页 奶 悯 促 萤 敬 拙 港 薄 鲸 笔 友 违 汤 语 铃 聋 秃 羊 梳 炭 洗 智 夹 疑 市 奢 衰 虎 染 浪 瞒 检 莲 学 锈 桌 瓷 杀 杂 黏 藏 根 均 医 斜 燃 忌 噪 嘲 饱 驶 堵 旅 窒 梦 核 冰 兆 哭 圣 竹 令 惯 储 剑 盾 绕 拒 叶 沉 罕 山 痒 枕 蛇 屋 疲 师 叹 紧 赌 历 闪 油 麻 躁 草 忠 格 婚 雅 铜 停 补 惧 烹 媒 冬 松 战 折 网 疏 仿 漏 瀑 涝 误 客 箱 囚 辈 序 针 遍 哑 洞 蜂 闲 虹 印 耗 增 徒 孤 秘 谜 迁 浊 替 果 鞋 汞 纯 歌 狠 夺 猫 茶 心 赞 凝 王 浓 礼 权 柠 塔 蜜 暂 牙 助 磁 跪 旋 惜 霜 春 官 衣 船 床 溢 尘 悔 押 隔 各 老 夏 新 遵 律 林 叠 织 咒 醋 赎 玉 何 晕 脑 逃 磨 桥 梯 结 砼 蛋 瘦 雾 迷 翻 电 谍 咬 史 默 汗 巫 铸 答 匠 率 缝 血 奴 绳 烛 界 淡 潜 秤 赦 禁 压 深 球 湖 返 稳 饥 颤 幸 奇 军 鱼 逐 漠 乱 锚 刺 钥 巧 箭 偶 藤 价 蛛 农 神 俗 旱 诚 币 忆 演 密 碑";

function buildSystemPrompt(mode = "normal") {
    const poolText = mode === "challenge" ? CHALLENGE_TARGET_POOL_TEXT : NORMAL_TARGET_POOL_TEXT;
    return [
        "你是中文猜字AI。根据简短单字描述，凭直觉快速从下方候选字池选出最可能的6到8个不同单字，按把握从高到低排序。",
        "要求：仅依据语义联想（禁止拆字或字形拆分联想）；简短思考，切勿逐字遍历字池；所选字须全在字池内且不含描述中已出现的字；仅输出JSON：{\"guesses\":[\"字1\",\"字2\",...]}",
        "字池：",
        poolText
    ].join("\n");
}

const ALLOWED_DESC_REGEX = /^[\u3400-\u9fff。]{1,30}$/;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 15;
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

function buildDeepSeekBody(
    model,
    messages,
    reasoningMode,
    { includeReasoningOptions = true, jsonObject = false } = {}
) {
    const body = {
        model,
        messages,
        temperature: 0.2,
        stream: false
    };
    if (jsonObject) {
        body.response_format = { type: "json_object" };
    }
    if (!includeReasoningOptions) return body;

    if (reasoningMode === "off") {
        body.thinking = { type: "disabled" };
    } else if (reasoningMode === "low") {
        body.reasoning_effort = "low";
    }
    return body;
}

async function callDeepSeek(apiKey, model, messages, reasoningMode, { jsonObject = false } = {}) {
    const doFetch = async (body) => {
        const res = await fetch(DEEPSEEK_ENDPOINT, {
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

    let body = buildDeepSeekBody(model, messages, reasoningMode, {
        includeReasoningOptions: true,
        jsonObject
    });
    let { res, data } = await doFetch(body);

    // Fallback: retry without reasoning params if upstream rejects them
    if (
        !res.ok
        && (res.status === 400 || res.status === 422)
        && (body.reasoning_effort !== undefined || body.thinking !== undefined)
    ) {
        const detail = String(data?.error?.message || data?.message || "");
        if (/reasoning|thinking|unknown|unrecognized|extra|invalid/i.test(detail)) {
            body = buildDeepSeekBody(model, messages, reasoningMode, {
                includeReasoningOptions: false,
                jsonObject
            });
            ({ res, data } = await doFetch(body));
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

        const apiKey = String(env.DEEPSEEK_API_KEY || "").trim();
        if (!apiKey) {
            return jsonResponse({ error: "代理服务未配置 DEEPSEEK_API_KEY。" }, 500, allowOrigin);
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
        const mode = input?.mode === "challenge" ? "challenge" : "normal";
        const model = String(env.DEEPSEEK_MODEL || DEFAULT_MODEL).trim();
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
                    { error: "描述须为 1–30 个汉字或句号。" },
                    400,
                    allowOrigin
                );
            }
            messages = [
                { role: "system", content: buildSystemPrompt(mode) },
                { role: "user", content: `描述：${description}` }
            ];
        }

        try {
            const { res, data } = await callDeepSeek(
                apiKey,
                model,
                messages,
                effectiveReasoning,
                { jsonObject: action === "guess" }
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

            return jsonResponse(
                {
                    content,
                    model,
                    cacheHitTokens: data?.usage?.prompt_cache_hit_tokens ?? null
                },
                200,
                allowOrigin
            );
        } catch {
            return jsonResponse({ error: "代理请求上游模型失败，请稍后重试。" }, 502, allowOrigin);
        }
    }
};
