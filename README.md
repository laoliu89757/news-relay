# Eli News Relay (Cloudflare Worker)

VOA / BBC 每日英语音频 RSS 安全中转 Worker（强 Token 校验 + 域名白名单 + 流式音频透传）。

## Cloudflare 后台直连部署步骤
1. 登录 Cloudflare → **Workers 和 Pages** → **创建** → **导入仓库** → 选择 `laoliu89757/news-relay` → 直接点击 **保存并部署**（构建命令留空，无需编译）。
2. 部署完成后进入 **设置 → 域和路由 → 添加 → 自定义域**，绑定你自己的域名（如 `news-relay.0731o.com`）。
3. （可选）在 **设置 → 变量和机密** 中新增机密 `RELAY_TOKEN` 覆盖默认 Token。
4. 在 Eli 运营后台「跳板与 RSS 配置」中填入：
   ```text
   https://news-relay.0731o.com/?token=<你的RELAY_TOKEN>&url=
   ```
