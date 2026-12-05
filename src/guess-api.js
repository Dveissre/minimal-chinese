import { DEFAULT_PROXY_MODEL, DEFAULT_PROXY_URL } from "./config.js";
import { getTargetPool } from "./words.js";

export const API_CONFIG_STORAGE_KEY = "minimal-chinese:api-config:v1";
export const HAS_BUILTIN_PROXY = Boolean(DEFAULT_PROXY_URL.trim());

export const REASONING_MODES = Object.freeze([
    {
        id: "low",
        label: "轻度思考（推荐）",
        hint: "兼顾猜字准确度与速度（DeepSeek 传 reasoning_effort: low；硅基流动传 thinking_budget: 256）。"
    },
    {
        id: "off",
        label: "关闭思考（极速）",
        hint: "关闭模型思考链（DeepSeek / 硅基流动支持），响应最快。"
    },
    {
        id: "default",
        label: "模型默认",
        hint: "不干预模型思考策略，不限制 max_tokens，思考时间可能较长。"
    }
]);

export const API_PRESETS = Object.freeze([
    {
        id: "builtin",
        name: "默认通道（DeepSeek Flash）",
        endpoint: DEFAULT_PROXY_URL,
        model: DEFAULT_PROXY_MODEL,
        defaultReasoningMode: "low",
        requiresApiKey: false,
        hint: HAS_BUILTIN_PROXY
            ? "开箱即玩，无需填写 API Key（默认使用 DeepSeek Flash）。"
            : "尚未填入代理地址：请先部署 worker/index.js 并将地址写入 src/config.js。"
    },
    {
        id: "deepseek",
        name: "DeepSeek",
        endpoint: "https://api.deepseek.com/chat/completions",
        model: "deepseek-flash",
        requiresApiKey: true,
        hint: "中文直觉极佳、支持浏览器直连（CORS），默认使用 deepseek-flash。"
    },
    {
        id: "siliconflow",
        name: "硅基流动 SiliconFlow",
        endpoint: "https://api.siliconflow.cn/v1/chat/completions",
        model: "XingChenAGI/Xing4.1-Preview",
        requiresApiKey: true,
        hint: "国内节点稳定，兼容多款开源模型（需填写自己的 Key）。"
    },
    {
        id: "gemini",
        name: "Google Gemini（OpenAI 兼容）",
        endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        model: "gemini-2.5-flash",
        requiresApiKey: true,
        hint: "速度快、支持浏览器直连；使用 Google AI Studio 的 API Key。"
    },
    {
        id: "openrouter",
        name: "OpenRouter",
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        model: "deepseek/deepseek-chat-v3-0324",
        requiresApiKey: true,
        hint: "支持浏览器直连，可自由切换各家模型。"
    },
    {
        id: "custom",
        name: "自定义 OpenAI 兼容接口",
        endpoint: "",
        model: "",
        requiresApiKey: true,
        hint: "填写任意支持 CORS 的 /v1/chat/completions 兼容接口。"
    }
]);

const INITIAL_PRESET = HAS_BUILTIN_PROXY ? API_PRESETS[0] : API_PRESETS[1];

export const DEFAULT_API_CONFIG = Object.freeze({
    preset: INITIAL_PRESET.id,
    endpoint: INITIAL_PRESET.endpoint,
    model: INITIAL_PRESET.model,
    apiKey: "",
    reasoningMode: INITIAL_PRESET.defaultReasoningMode || "low"
});

export function isBuiltinProxy(config) {
    return config?.preset === "builtin";
}

export function loadApiConfig() {
    try {
        const raw = window.localStorage.getItem(API_CONFIG_STORAGE_KEY);
        if (!raw) return { ...DEFAULT_API_CONFIG };
        const parsed = JSON.parse(raw);
        const validReasoning = REASONING_MODES.some((m) => m.id === parsed.reasoningMode)
            ? parsed.reasoningMode
            : DEFAULT_API_CONFIG.reasoningMode;
        const preset = typeof parsed.preset === "string" ? parsed.preset : DEFAULT_API_CONFIG.preset;
        if (preset === "builtin") {
            return {
                preset: "builtin",
                endpoint: DEFAULT_PROXY_URL.trim(),
                model: DEFAULT_PROXY_MODEL,
                apiKey: "",
                reasoningMode: validReasoning
            };
        }
        return {
            preset,
            endpoint: typeof parsed.endpoint === "string" ? parsed.endpoint.trim() : DEFAULT_API_CONFIG.endpoint,
            model: typeof parsed.model === "string" ? parsed.model.trim() : DEFAULT_API_CONFIG.model,
            apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "",
            reasoningMode: validReasoning
        };
    } catch {
        return { ...DEFAULT_API_CONFIG };
    }
}

export function saveApiConfig(config) {
    const validReasoning = REASONING_MODES.some((m) => m.id === config.reasoningMode)
        ? config.reasoningMode
        : DEFAULT_API_CONFIG.reasoningMode;
    const preset = String(config.preset || "custom");
    const clean = preset === "builtin"
        ? {
            preset: "builtin",
            endpoint: DEFAULT_PROXY_URL.trim(),
            model: DEFAULT_PROXY_MODEL,
            apiKey: "",
            reasoningMode: validReasoning
        }
        : {
            preset,
            endpoint: String(config.endpoint || "").trim(),
            model: String(config.model || "").trim(),
            apiKey: String(config.apiKey || "").trim(),
            reasoningMode: validReasoning
        };
    try {
        window.localStorage.setItem(API_CONFIG_STORAGE_KEY, JSON.stringify(clean));
    } catch {
        // Ignore storage errors
    }
    return clean;
}

export function isApiConfigured(config) {
    if (isBuiltinProxy(config)) {
        return Boolean((config?.endpoint || DEFAULT_PROXY_URL).trim());
    }
    return Boolean(config?.endpoint && config?.model && config?.apiKey);
}

function buildSystemPrompt(mode = "normal") {
    const { promptText } = getTargetPool(mode);
    return [
        "你是中文猜字AI。根据简短单字描述，凭直觉快速从下方候选字池选出最可能的6到8个不同单字，按把握从高到低排序。",
        "要求：仅依据语义联想（禁止拆字或字形拆分联想）；简短思考，切勿逐字遍历字池；所选字须全在字池内且不含描述中已出现的字；仅输出JSON：{\"guesses\":[\"字1\",\"字2\",...]}",
        "字池：",
        promptText
    ].join("\n");
}

function buildGuessResponseFormat(mode = "normal") {
    const { promptText } = getTargetPool(mode);
    const poolChars = Array.from(promptText.replace(/\s+/g, ""));
    return {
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
                            enum: poolChars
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
}

export function buildGuessMessages(description, { mode = "normal" } = {}) {
    return [
        { role: "system", content: buildSystemPrompt(mode) },
        { role: "user", content: `描述：${description}` }
    ];
}

export function buildRequestPayload(
    config,
    messages,
    { reasoningModeOverride = null, includeReasoningOptions = true, useResponseSchema = false, mode = "normal" } = {}
) {
    const body = {
        model: config.model,
        messages,
        temperature: 0.2
    };

    const isDeepSeek = /deepseek\.com/i.test(config.endpoint || "");
    const isSiliconFlow = /siliconflow\.(cn|com)/i.test(config.endpoint || "");

    if (useResponseSchema && isSiliconFlow) {
        body.response_format = buildGuessResponseFormat(mode);
    }

    if (!includeReasoningOptions) {
        return body;
    }

    const reasoningMode = reasoningModeOverride || config.reasoningMode || "low";

    if (reasoningMode === "off") {
        if (isDeepSeek) {
            body.thinking = { type: "disabled" };
        } else if (isSiliconFlow) {
            body.enable_thinking = false;
        }
    } else if (reasoningMode === "low") {
        if (isSiliconFlow) {
            body.enable_thinking = true;
            body.thinking_budget = 256;
        } else {
            body.reasoning_effort = "low";
        }
    }
    // Omit max_tokens so reasoning models use their full native ceiling
    return body;
}

function stripThinkingAndFences(text) {
    return String(text ?? "")
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
}

function isSingleCjkChar(value) {
    return /^[\u3400-\u9fff]$/.test(value);
}

export function parseGuessResponse(rawText, description = "", { mode = "normal" } = {}) {
    const { poolSet } = getTargetPool(mode);
    const cleaned = stripThinkingAndFences(rawText);
    const forbidden = new Set(Array.from(String(description || "")));
    let rawList = null;

    const tryParse = (candidate) => {
        try {
            const parsed = JSON.parse(candidate);
            if (Array.isArray(parsed)) return parsed;
            if (Array.isArray(parsed?.guesses)) return parsed.guesses;
        } catch {
            return null;
        }
        return null;
    };

    rawList = tryParse(cleaned);
    if (!rawList) {
        const jsonMatch = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
        if (jsonMatch) {
            rawList = tryParse(jsonMatch[0]);
        }
    }

    const picked = [];
    const seen = new Set();

    const tryPush = (token) => {
        if (picked.length >= 5) return;
        const trimmed = String(token ?? "").trim();
        if (!isSingleCjkChar(trimmed)) return;
        if (seen.has(trimmed) || forbidden.has(trimmed)) return;
        if (!poolSet.has(trimmed)) return;
        seen.add(trimmed);
        picked.push(trimmed);
    };

    if (Array.isArray(rawList)) {
        rawList.forEach((item) => tryPush(item));
    } else {
        const cjkMatches = cleaned.match(/[\u3400-\u9fff]/g) || [];
        cjkMatches.forEach((ch) => tryPush(ch));
    }

    if (picked.length === 0) {
        throw new Error("AI 未返回目标字池内的有效单字，请重试。");
    }

    while (picked.length < 5) {
        picked.push("×");
    }

    return picked;
}

function extractMessageContent(data) {
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
        return content.map((part) => (typeof part === "string" ? part : part?.text || "")).join("");
    }
    const geminiText = data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("");
    return geminiText || "";
}

async function sendRawRequest(config, body, timeoutMs) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(config.endpoint, {
            method: "POST",
            signal: controller.signal,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${config.apiKey}`
            },
            body: JSON.stringify(body)
        });
        const text = await response.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch {
            data = null;
        }
        return { response, data };
    } catch (error) {
        if (error?.name === "AbortError") {
            throw new Error("AI 响应超时，可在「AI 设置」中将思考强度调为「轻度思考」或「关闭思考」。");
        }
        if (error instanceof TypeError) {
            throw new Error("网络请求被拦截或无法连接，请检查网络及该接口是否支持浏览器 CORS 跨域。");
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

async function postChatCompletion(
    config,
    messages,
    { timeoutMs = 90000, reasoningModeOverride = null, useResponseSchema = false, mode = "normal" } = {}
) {
    if (!isApiConfigured(config)) {
        throw new Error("请先在右上角「AI 设置」中配置 API Key 与模型。");
    }

    let body = buildRequestPayload(config, messages, {
        reasoningModeOverride,
        includeReasoningOptions: true,
        useResponseSchema,
        mode
    });
    let { response, data } = await sendRawRequest(config, body, timeoutMs);

    // Fallback 1: drop json_schema response_format if gateway/model rejects enum schema
    if (!response.ok && (response.status === 400 || response.status === 422) && body.response_format) {
        body = buildRequestPayload(config, messages, {
            reasoningModeOverride,
            includeReasoningOptions: true,
            useResponseSchema: false,
            mode
        });
        ({ response, data } = await sendRawRequest(config, body, timeoutMs));
    }

    // Fallback 2: drop reasoning/thinking options if gateway rejects them
    if (
        !response.ok
        && (response.status === 400 || response.status === 422)
        && (
            body.reasoning_effort !== undefined
            || body.thinking !== undefined
            || body.enable_thinking !== undefined
            || body.thinking_budget !== undefined
        )
    ) {
        const detail = String(data?.error?.message || data?.message || "");
        if (/reasoning|thinking|budget|unknown|unrecognized|extra|invalid/i.test(detail)) {
            const fallbackBody = buildRequestPayload(config, messages, {
                includeReasoningOptions: false,
                useResponseSchema: false
            });
            ({ response, data } = await sendRawRequest(config, fallbackBody, timeoutMs));
        }
    }

    if (!response.ok) {
        const detail = data?.error?.message || data?.message || "";
        if (response.status === 401 || response.status === 403) {
            throw new Error(`API Key 无效或无权限（HTTP ${response.status}）。${detail}`);
        }
        if (response.status === 404) {
            throw new Error(`接口地址或模型名称无效（HTTP 404）。${detail}`);
        }
        if (response.status === 429) {
            throw new Error("接口限流或余额不足（HTTP 429），请稍后重试。");
        }
        throw new Error(`接口返回错误（HTTP ${response.status}）${detail ? `：${detail}` : "。"}`);
    }

    const content = extractMessageContent(data);
    if (!content) {
        const finishReason = data?.choices?.[0]?.finish_reason;
        if (finishReason === "length") {
            throw new Error("模型思考过长被截断，建议在「AI 设置」将思考强度改为「轻度思考」或「关闭思考」。");
        }
        throw new Error("AI 返回内容为空，请重试。");
    }
    return content;
}

async function postProxyRequest(config, payload, timeoutMs = 90000) {
    const endpoint = (config?.endpoint || DEFAULT_PROXY_URL).trim();
    if (!endpoint) {
        throw new Error("默认免费通道尚未部署：请在 src/config.js 中填入代理地址，或切换其他预设填写自己的 API Key。");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(endpoint, {
            method: "POST",
            signal: controller.signal,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });
        const text = await response.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch {
            data = null;
        }
        if (!response.ok) {
            const detail = data?.error || data?.message || "";
            if (response.status === 429) {
                throw new Error(detail || "默认通道请求过于频繁，请稍后再试或切换为自己的 API Key。");
            }
            throw new Error(detail || `默认通道返回错误（HTTP ${response.status}）。`);
        }
        const content = typeof data?.content === "string" ? data.content : "";
        if (!content) {
            throw new Error("AI 返回内容为空，请重试。");
        }
        return content;
    } catch (error) {
        if (error?.name === "AbortError") {
            throw new Error("AI 响应超时，可在「AI 设置」中将思考强度调为「轻度思考」或「关闭思考」。");
        }
        if (error instanceof TypeError) {
            throw new Error("无法连接默认免费通道，请检查网络或代理域名配置。");
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

export async function requestGuesses(description, config, { mode = "normal" } = {}) {
    if (isBuiltinProxy(config)) {
        const content = await postProxyRequest(
            config,
            {
                action: "guess",
                description,
                reasoningMode: config.reasoningMode || "low",
                mode
            },
            90000
        );
        return parseGuessResponse(content, description, { mode });
    }
    const messages = buildGuessMessages(description, { mode });
    const content = await postChatCompletion(config, messages, {
        timeoutMs: 90000,
        useResponseSchema: true,
        mode
    });
    return parseGuessResponse(content, description, { mode });
}

export async function testApiConnection(config) {
    const start = performance.now();
    let content;
    if (isBuiltinProxy(config)) {
        content = await postProxyRequest(config, { action: "ping" }, 30000);
    } else {
        const isDeepSeek = /deepseek\.com/i.test(config.endpoint || "");
        const isSiliconFlow = /siliconflow\.(cn|com)/i.test(config.endpoint || "");
        content = await postChatCompletion(
            config,
            [
                { role: "system", content: "只回复一个字：好" },
                { role: "user", content: "测试连接" }
            ],
            {
                timeoutMs: 30000,
                reasoningModeOverride: (isDeepSeek || isSiliconFlow) && config.reasoningMode === "off" ? "off" : "low"
            }
        );
    }
    const elapsedMs = Math.round(performance.now() - start);
    return {
        ok: true,
        elapsedMs,
        sample: stripThinkingAndFences(content).slice(0, 12) || "OK"
    };
}
