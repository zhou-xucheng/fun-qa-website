# Release notes

## V2.0.0-dev — 2026-08-31

- 将运行时 JSON 文件迁移为 SQLite，建立 users、categories、questions、answers、comments、tags、notifications、audits、reports 等关系表和索引。
- 保留旧 `DATA_FILE` 兼容入口，并增加 `LEGACY_DATA_FILE` 一次性迁移；SQLite 已存在后不重复读取旧 JSON。
- 损坏的 SQLite 或旧 JSON 会阻止启动，不会覆盖原文件。
- 增加管理员概况、举报队列、处理举报、软删除恢复、内容修订和审计接口。
- 新增 `/admin` 社区治理台，使用项目既定的明亮编辑杂志式设计语境，明确区分人工治理与自动判罚。
- 举报条目可展开原内容并行内修订；问题支持标题/正文，回答和评论支持正文，修订理由至少 4 个字且统一写入审计日志。
- `npm run reset-data` 改为可恢复重置：先移动旧数据库为时间戳备份，再生成新 SQLite。

### 本地证据

- 4 组 Node 集成测试通过：账号/权限/持久化、JSON 迁移、损坏库保护、举报处理/软删除/级联恢复/审计。
- Vite 生产构建通过，管理员页面单独懒加载。
- 已应用 npm 非破坏性安全修复；生产依赖审计仍报告 React Router 2 个中危项，现有自动修复要求升级到 React Router 7，需作为单独兼容性任务处理，不在本次强制跨大版本。

### 未证明

- sql.js 仍是单进程整体文件导出方案，未证明多实例并发生产能力。
- 本地治理台不是合规认证、生产 RBAC 或外部安全审计证明。
