const DEEPSEEK_ENDPOINT = "https://api.deepseek.com/chat/completions";
const DEFAULT_MODEL = "deepseek-flash";

// Must stay in sync with PROMPT_TARGET_POOL_TEXT / CHALLENGE_PROMPT_TARGET_POOL_TEXT in src/words.js (verified by npm test)
const NORMAL_TARGET_POOL_TEXT = "伪 辩 饱 窗 迁 银 融 悟 浅 薄 终 歌 贿 羞 瀑 纯 脑 药 腐 助 伞 坟 散 寻 耗 聚 熄 贪 学 醒 霞 影 愚 臭 增 托 权 雾 耐 窃 骨 敌 碗 距 教 谍 窄 竞 逆 墨 贫 匠 草 叛 锁 逐 誓 注 主 桌 神 志 旧 牙 辱 僧 酿 鱼 旋 沉 泪 徒 忙 碎 牵 根 痒 农 炫 桥 笑 群 笔 镜 逃 骗 透 演 家 虎 帽 夺 毒 枯 误 藏 糖 惧 杂 国 厄 违 猜 商 翼 王 新 藤 箱 蚁 老 险 函 仿 读 林 史 龙 币 谋 秘 旗 税 痕 织 夹 杀 祭 网 季 蛋 盟 童 审 静 囚 酒 名 路 云 燃 续 龄 崖 胜 景 悼 屋 雨 丐 疯 浪 罚 麻 翻 巾 岛 祖 忘 卜 汗 鸟 嗣 蝶 满 历 雪 婚 复 烹 雇 龟 箭 忆 孤 价 印 源 蛛 弃 智 令 拒 替 诚 书 野 谷 厚 猎 烟 禁 汤 词 疤 罪 凝 劝 谜 鞋 叶 拖 救 绳 悔 盾 停 轮 空 租 赔 烛 谢 震 各 棋 咒 妒 锈 赎 歉 雷 墙 瓶 病 肉 沫 蟹 山 梯 砼 剑 臣 河 最 井 债 师 幸 败 尺 针 悖 枕 琴 梦 问 深 媒 补 帆 漠 冰 醉 宴 床 狱 离 客 泉 痛 惰 海 缩 噪 洞 傲 鲸 乱 闲 率 缺 骰 壳 哭 蛇 吻 巫 盲 聋 核 锅 灯 盐 孕 花 葬 铃 界 虹 铸 伤 浮 衣 饥 球 忠 塔 战 赌 鬼 刺 船 邻 军 赠 捐 医 赞 友 羊 评 哑 答 巢 译 传 宽 稳 涝 果 疑 血 始 私 钥 心 门 竣 赦 祝 弯 脆 奶 扇 隔 旱 世 鼓 驶 富";
const CHALLENGE_TARGET_POOL_TEXT = "枯 夹 助 胀 棋 塔 补 碎 斜 幸 旧 旗 油 瓷 痒 最 瘦 惯 嵌 球 账 瀑 拒 沉 世 险 燃 仿 酸 绳 炫 麻 痛 脑 眨 酒 梳 农 透 嗣 祭 战 饥 针 妙 誓 井 率 增 迷 牙 贿 教 珠 礼 忆 冬 市 默 税 奶 惰 蛇 哭 深 名 伤 迎 笑 复 笔 药 谦 寻 陷 傲 竹 私 薄 赞 离 鸟 量 茶 缺 腐 梦 缘 巢 竣 叹 王 铸 迁 瘾 臣 托 赦 传 胖 评 盼 历 选 虹 净 窒 余 狱 伞 距 林 谜 败 床 门 衣 港 孤 草 谢 氢 脆 友 主 电 格 倍 空 勤 骰 邻 谋 狠 富 雷 夺 页 鼠 剑 竞 鼓 浪 萤 春 花 勇 磨 弯 旅 盟 箱 始 超 尺 藏 吻 散 扇 叛 纯 猫 梯 浊 龄 孕 河 审 肉 盲 续 拖 赌 逆 悔 阵 谐 舌 慈 锅 诬 敬 宴 果 诚 商 易 笼 赔 猜 咒 价 医 必 均 鱼 婚 促 冤 雨 令 卜 租 饱 兆 扁 妒 盐 轮 洞 嗅 疆 熄 级 秋 讽 厄 哑 缩 访 权 叠 铜 崖 汤 忘 官 兴 限 潮 币 船 鬼 群 氧 锈 悯 帆 翼 叶 汗 序 漠 频 虎 杂 跌 界 闲 丐 砼 蟹 盾 龙 挤 储 碗 瓶 键 雅 醉 胜 契 难 密 衰 圣 屏 寸 建 缝 溢 答 晕 酿 镜 源 匠 窃 侠 旋 注 押 钥 冰 耗 新 玉 辩 心 逐 谷 赏 印 黏 直 巾 葬 聋 雪 译 证 惧 耕 廉 吹 织 跪 涝 歉 景 捐 山 凡 师 腰 庆 奴 墙 蝶 沫 压 蚁 解 怯 碑 童 罕 毒 琴 敌 老 词 贪 控 诗 猎 铃 病 桥 帽 吝 疯 震 融 牵 结 遍 满 函 淡 堵 隔 噪 钟 喻 刀 箭 伪 偶 血 晒 侣 苔 厚 悼 劝 停 驰 详 蜜 仅 弃 忌 疑 客 腻 智 雇 检 禁 绕 蜂 逃 罚 烟 咬 窗 聚 羞 囚 野 静 莲 媒 泪 驶 漏 浮 颤 愚 汞 稳 坟 尘 炸 学 壳 例 窄 贫 折 忙 季 城 志 惊 误 杀 糖 辣 邀 违 夏 蛛 旱 祖 闪 躁 骨 军 辱 拙 家 核 铭 雾 锁 惜 磁 枕 艳 泉 问 凝 秤 演 忠 奇 各 疤 藤 霜 史 神 暖 鞋 读 替 苦 召 终 银 辈 疏 悬 兼 绑 骗 炭 痕 国 宽 略 谍 疲 秘 湖 鲸 滚 巫 吸 试 俗 根 秃 龟 翻 羊 毁 救 霞 灯 巧 浓 潜 墨 锚 赠 刊 蛋 路 赎 抱 返 醒 器 僧 歌 网 海 乱 耐 瞒 脉 云 齐 臭 祝 岛 悟 桌 浅 奢 遵 屋 书 洗 烹 扮 影 染 徒 烛 罪 债 星 岸 刺 悖 甜";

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
