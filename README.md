# 整活研究院 V2

一个面向中文轻量讨论社区的 React + Express V2 工程。当前版本具备问题、回答、评论、点赞、收藏、通知、举报、账号注册登录、内容规则初筛、SQLite 关系库与管理员治理台。

## 当前证据边界

- 页面和 API 已可本地联调，生产构建可生成。
- 运行数据写入 SQLite 文件，users、questions、answers、comments、tags、notifications、audits 等业务表可独立检查；落盘仍采用同目录临时文件加原子替换。
- 提供停写窗口下的本地数据库备份、清单验证和恢复到新文件演练：清单绑定 SQLite 字节 SHA-256、字节数、完整性结果、Schema 版本和各关系表行数；验证失败会阻止恢复，恢复命令不会覆盖现有文件。
- 集成测试显式走通“提问→他人回答→作者收到通知→作者评论→回答者收到通知→全部已读→服务重启”，并复核问题、回答、评论和双方通知已读状态仍与 SQLite 一致。
- 通知列表、总数和未读数按当前登录用户直接查询 SQLite 关系列，支持 `limit/offset` 并返回 `querySource: relational-sql`；不会把其他用户通知混入分页结果。
- 密码使用 bcrypt 哈希，API 不返回密码字段；JWT 生产环境必须显式配置密钥。
- API 关闭 `X-Powered-By`，返回 nosniff、拒绝嵌入、无引用来源及 API-only CSP 等安全响应头；这些头保护当前 API 响应，不代替前端页面自己的 CSP 或外部渗透测试。
- `/api` 使用按客户端 IP 的单进程内存限流，注册、登录和快速登录另有更严格额度；429 返回剩余额度与重试时间。多实例部署必须改用共享网关/存储，只有在明确代理层数时才设置 `TRUST_PROXY_HOPS`。
- 快速登录默认关闭，只能通过前后端两个演示环境变量共同显式开启。
- 删除接口校验作者权限；问题、回答和评论采用级联软删除，默认查询不可见，同时保留删除人、时间、原因和审计事件。
- 已删除内容列表按问题、回答、评论从关系表执行联合查询，支持类型筛选、总数与上一页/下一页，不再把固定数量的内存数组误作完整回收站。
- 管理员可通过 `ADMIN_USER_IDS` 或用户 `role=admin` 访问 `/admin` 治理台，查看概况、待处理举报、软删除内容和审计事件，并处理举报、恢复内容，或在举报条目中读取并修订原内容；修订必须填写理由并进入审计链，普通用户请求返回 403。待处理举报支持按问题、回答、评论筛选，并返回总数、偏移量和下一页状态，避免固定条数截断。内容修订必须携带读取时的版本；举报结论必须填写 4–500 字处理备注并携带 `pending` 前置状态。若另一位管理员已先保存或处理，旧操作返回 409 并刷新最新状态，避免静默覆盖。最近审计区直接展示处理依据、状态变化和修订字段，并可按动作与内容类型调用后端过滤，处理完成后仍能从界面回看结论证据。当前筛选可导出带 UTF-8 BOM 的 CSV，响应同时给出总数、导出数、截断状态、文件 SHA-256 和对应导出事件 ID；导出行为本身会追加 `audit.exported` 事件。单次最多 1000 条，所有单元格均转义并防止公式注入。
- 治理台“账号与权限”直接分页查询关系型 users 表，可按用户名/ID 和角色筛选且不返回密码字段。角色变更必须提交读取时角色和 4–500 字理由，旧状态冲突返回 409，并写入 `user.role_changed` 审计事件；当前管理员及 `ADMIN_USER_IDS` 环境授权账号不能在该接口内降权。
- Vite 开发服务器会把 `/admin`、`/ask`、`/question/:id` 和 `/user/:id` 深链接回退到 React 应用壳，避免与仓库根目录的同名后端模块冲突；直接输入地址或刷新页面都不会返回 JavaScript 源文件。
- 重复待处理举报会被拒绝。
- “规则辅助工具”是本地关键词和词表规则，不是在线模型，也不提供统计学置信度或人工审核结论。
- 热门话题只展示当前收录数，不生成随机增长百分比。

当前数据层已完成单进程 SQLite 迁移，但使用 sql.js 将数据库整体导出到文件，适合本地演示与内部验证，不适合多实例并发写入。当前备份恢复只完成单机、停写、恢复到新文件的可重复演练；生产数据库驱动、自动化异地加密备份、恢复时间目标、细粒度 RBAC 和外部安全审计仍属于下一阶段，不能把当前状态表述成已完成生产部署。

## 架构

```mermaid
flowchart LR
  B[React 浏览器界面] -->|HTTP / JWT| A[Express API]
  A --> S[业务与治理规则]
  S --> R[关系型查询与事务同步]
  R --> D[(sql.js / SQLite 文件)]
  D -.停写快照.-> K[备份目录 + SHA-256 清单]
  K --> V[完整性与表计数验证]
  V --> N[(恢复到新的 SQLite 文件)]
  A --> G[管理员治理台]
  G -->|举报 / 回收站 / 账号 / 审计| R
```

浏览器到 API、关系库、治理台是当前本地实现；虚线备份链要求先停止写入，并且只证明单机文件身份和可读性。它不是多实例数据库复制、在线热备或生产灾备架构。

## 实际浏览器截图

以下三张图使用公开演示数据导入隔离的临时 SQLite，通过显式开启的本地快速登录和临时 `ADMIN_USER_IDS` 授权采集。前端代理通过 `VITE_API_PROXY_TARGET` 指向本次临时 API；`docs/browser-evidence.json` 绑定 URL、真实像素尺寸、字节数和 SHA-256。

![社区首页与问题列表](docs/images/community-home.jpg)

![问题、回答和互动主链](docs/images/question-flow.jpg)

![关系型统计与账号目录治理台](docs/images/admin-governance.jpg)

截图证明本次本地浏览器能读取 API 内容、问题详情和有权限的治理台；不证明生产部署、生产 RBAC、外部安全或合规审计、多实例数据库、物理设备布局或用户验收。快速登录仍默认关闭，临时授权没有写入仓库配置。

## 启动

```bash
npm install
cp .env.example .env
npm run dev
```

前端默认运行在 `http://localhost:5182`，API 默认运行在 `http://localhost:3019`。
隔离联调需要改用其他 API 端口时，可在启动前端时设置 `VITE_API_PROXY_TARGET=http://127.0.0.1:端口`；未设置时仍使用默认 3019。

生产运行前至少设置密钥和允许访问的前端域名：

```bash
NODE_ENV=production \
JWT_SECRET='使用独立高强度随机值' \
CORS_ORIGIN='https://你的前端域名' \
npm start
```

未设置 `JWT_SECRET` 时，生产模式会拒绝启动；开发模式仅使用临时密钥并打印警告。

## 验证

```bash
npm test
npm run build
```

`main`、`v2.0-development` 的推送和所有 Pull Request 会触发 GitHub Actions，按锁文件安装依赖后运行 API/SQLite 集成测试和生产前端构建。门禁覆盖临时数据库、旧数据迁移、备份校验与恢复、管理治理及重启持久性；成功只证明当前提交在 GitHub 托管的 Ubuntu 运行器上通过这些自动化检查，不代表多实例生产数据库、正式部署或真实运营验收。

测试使用独立临时 SQLite 文件，覆盖：快速登录默认关闭、弱密码拒绝、密码字段不泄露、安全响应头、认证限流、脚本注入形态内容拒绝、内容所有权、重复举报、JSON 一次性迁移、损坏数据库拒绝覆盖、服务重启持久性、关系表存在性、数据库备份验证恢复，以及问题删除后的级联隐藏、已删除内容 SQL 分页与类型筛选、举报分页与类型筛选、举报处理、内容恢复、带理由和版本前置条件的内容修订、用户角色变更与重启持久性、旧状态冲突拒绝、管理员审计权限和浏览器证据文件绑定。

普通用户通知接口 `GET /api/notifications?limit=50&offset=0` 保持 `data.list` 和 `data.unreadCount`，并新增总数、页大小、偏移量、下一页状态和查询来源元数据。当前通知弹层只展示第一页；完整历史页与游标分页仍属于后续产品工作。

## 数据与安全

- 默认数据库：`data/fun-qa.sqlite`，已被 Git 忽略。
- 可通过 `DB_FILE` 将运行数据库放到仓库外的持久化目录。
- `LEGACY_DATA_FILE`（兼容旧 `DATA_FILE`）只在 SQLite 尚不存在时读取一次；迁移成功后后续启动只读 SQLite。
- 不要提交真实用户数据、JWT 密钥、举报详情或生产数据备份。
- `.env.example` 只列配置名，不包含可用生产密钥。
- `RATE_LIMIT_WINDOW_MS`、`RATE_LIMIT_MAX` 和 `AUTH_RATE_LIMIT_MAX` 只控制当前 Node 进程；重启会清空计数，多实例之间不会自动共享。

### SQLite 备份、验证与恢复演练

先停止 API 写入，再对明确的数据库文件创建新备份目录：

```bash
npm run db:backup -- --database data/fun-qa.sqlite --output work/backup-20260831
npm run db:verify -- work/backup-20260831
npm run db:restore -- work/backup-20260831 --output work/restored-20260831.sqlite
```

备份目录只包含 `database.sqlite` 和 `manifest.json`。创建命令拒绝覆盖已有目录；验证命令拒绝缺失、额外条目、清单变化、数据库字节变化、Schema 或表计数不一致；恢复命令先完整验证，再原子写入一个不存在的新文件。需要启用恢复结果时，必须另行停机、复核业务读取后由维护者显式切换 `DB_FILE`，本命令不会替换活动库。

清单不保存数据库绝对路径，但备份数据库仍可能包含账号、举报和内容数据，不应提交 GitHub。SHA-256 与 `PRAGMA integrity_check` 不能替代加密、访问控制、异地留存、定期轮换、恢复时间测量或人工抽查业务语义。

管理员接口：

- `GET /api/admin/overview`
- `GET /api/admin/users?role=user&q=关键词&limit=10&offset=0`（关系型账号目录，不返回密码字段）
- `PATCH /api/admin/users/:id/role`（提交 `role`、`expectedRole` 和 4–500 字 `reason`）
- `GET /api/admin/reports?status=pending&targetType=question&limit=10&offset=0`（响应额外返回总数和是否有下一页）
- `GET /api/admin/audit-log?targetType=question&limit=50&offset=0`（响应额外返回总数和是否有下一页）
- `GET /api/admin/audit-log/export?targetType=question&limit=1000`（CSV；响应头给出总数、导出数、是否截断、文件 SHA-256 和导出事件 ID）
- `GET /api/admin/deleted-content?targetType=question&limit=10&offset=0`（关系型 SQL 联合查询，响应返回总数、翻页状态和 `querySource`）
- `PATCH /api/admin/reports/:id`
- `POST /api/admin/deleted-content/:targetType/:id/restore`
- `PATCH /api/admin/content/:targetType/:id`

以上接口都需要正常登录令牌，且登录用户 ID 必须在 `ADMIN_USER_IDS` 中，或数据记录的 `role` 为 `admin`。每次处理、恢复和审计导出都会新增审计事件；内容编辑接口只接受问题的 `title/content` 或回答、评论的 `content`，并要求 `expectedRevision` 与当前内容版本一致。CSV 可能包含治理理由、账号和内容内部 ID，只应在受控位置留存；SHA-256 只能识别文件字节，导出留痕和本地能力都不等于生产合规归档或数字签名。

## 数据架构与迁移

`sqlite-store.js` 负责 schema、旧 JSON 首次导入、关系表装载、事务写入和原子落盘。管理概况、用户目录、举报队列、已删除内容、审计日志和通知读取已经直接使用关系列执行 SQL 计数、条件筛选、时间排序与 `LIMIT/OFFSET`；已删除内容通过三个内容表的联合查询构造回收站，响应以 `querySource: relational-sql` 标识查询来源。Schema V2 为既有 audits 表补充独立 `action` 列并从原 payload 回填，迁移后立即原子落盘；集成测试固定旧库记录和 payload 不丢失。其他业务方法仍通过兼容状态对象工作，每次变更会事务性同步到关系表，便于在不破坏既有 API 的前提下继续逐步迁移。这里的“SQL 直读”只证明当前单进程 SQLite 查询路径，不代表多实例生产数据库已完成。

运行 `npm run reset-data` 会把现有 SQLite 移动为带时间戳的 `before-reset` 备份，再创建新的演示数据库；该命令具有明确的数据重置语义，不应在生产环境随意运行。
