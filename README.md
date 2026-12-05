# 简而言之（Minimal Chinese）

一款受 [Minimal English](https://matrix67.itch.io/minimal-english) 启发的**受限单字猜字 Roguelike** 纯静态网页游戏。

## 玩法特色

- **纯单字描述 → 单字目标**：初始仅拥有 60 个精选基础单字 + 1 个句号 `。`，在 10 个关卡中无缝拼句描述随机抽取的目标汉字。
- **封闭 314 字目标池**：每个目标字在玩家界面附带单个英文锁义词（绝不发给 AI）；AI 从固定的 314 个候选汉字中按置信度返回 5 个猜测。
- **完整 Roguelike 循环**：全局继承 **5 生命 / 5 换题 / 50 字配额**；每过一关依次进行「补给（第 5–9 关含双倍暴击）→ 交易（26 个中文主题字包，三档货币各自递增）→ 诅咒（失语 / 去重 / 准心）」。
- **默认免费通道 + BYOK 双模式**：支持部署免费的 Cloudflare Worker 代理（[worker/index.js](worker/index.js)）将硅基流动 `XingChenAGI/Xing4.1-Preview` 设为开箱即玩的默认通道，同时保留右上角「AI 设置」自定义 BYOK 接口（支持硅基流动 / DeepSeek / Gemini / OpenRouter 等）。

## 部署默认免费通道（Cloudflare Workers）

1. 在 Cloudflare 后台创建一个 Worker，将 `worker/index.js` 粘贴部署（或在 `worker/` 目录执行 `npx wrangler deploy`）。
2. 在 Worker 的 **Settings → Variables and Secrets** 中添加：
   - **Secret**：`SILICONFLOW_API_KEY` = 你的硅基流动 API Key
   - **Variable**（可选）：`ALLOWED_ORIGINS` = `https://你的用户名.github.io`
3. 将 Worker 地址（国内访问建议绑定自定义域名）填入 `src/config.js` 的 `DEFAULT_PROXY_URL`，推送至 GitHub Pages 即可开箱即玩。

## 本地运行与测试

由于使用了浏览器原生 ES Modules，请通过任意静态服务器打开项目根目录，例如：

```powershell
npx serve .
# 或
python -m http.server 8080
```

校验字库零冲突与运行单元测试（无需安装任何依赖，需 Node.js >= 18）：

```powershell
npm test
```
