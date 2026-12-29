# 轨绘 v3.2 · 2026-12-29

[在线使用](https://metro-atlas-studio.mapledeck256.chatgpt.site) · 作者 1nEur0

支持用户名注册、登录、退出和个人工程管理。普通账号最多 10 个工程，每个保留最近 3 个版本。VIP 不设工程及版本数上限，每次保存请求上限 16 MiB。编辑自动保存至本机，登录后停顿 60 秒自动同步。Ctrl S 立即保存。

## 邮箱找回

需在服务端配置 RESEND_API_KEY 和 MAIL_FROM（已验证的发件地址），配置前不会展示入口。切勿将密钥提交到仓库。

## 部署

在 metro-studio 目录创建 .openai/hosting.json，内容为 {"project_id":"你的项目 ID","d1":"DB","r2":"BUCKET"}。运行 node build.mjs 生成 dist。后端需要 D1 绑定 DB 和私有 R2 绑定 BUCKET，按序应用 drizzle 下的 SQL 迁移。保留存储桶中的 auth/v1，否则旧密码将无法验证。

每次发布同步更新 GitHub 源码、版本号和日期日志。仓库不包含生产账号、工程存储或服务端密钥。
