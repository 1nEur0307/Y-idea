# 轨绘 v4.7
[在线使用](https://metro-atlas-studio.mapledeck256.chatgpt.site) · 作者 1nEur0

在 metro-studio 下创建 .openai/hosting.json，填写 {"project_id":"你的项目 ID","d1":"DB","r2":"BUCKET"}。如需背景音乐，在同目录提供获授权的 music.mp3（未随仓库分发）。运行 node build.mjs，按序应用 drizzle 迁移。保留私有桶中的 auth/v1。头像存于 profiles 下，广场图片存于 gallery 下。

微信登录需审核通过的网站应用，配置 WECHAT_APP_ID 和 WECHAT_APP_SECRET。回调地址 https://metro-atlas-studio.mapledeck256.chatgpt.site/wechat/callback ，迁移域名时同步修改 worker.mjs。首次使用请登录轨绘账号绑定微信。邮箱功能需 RESEND_API_KEY 和 MAIL_FROM。天地图站长账号使用 TIANDITU_KEY。密钥仅在服务端配置，不提交仓库。
