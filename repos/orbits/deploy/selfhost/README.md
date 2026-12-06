# selfhost-01 运维交接

本目录只准备代码与命令，未连接 Vercel、Neon、COS 或 orbit-tokyo，未执行生产迁移或上线。当前交付仍有下列跨文件接线和容器验收缺项，不能据此切流。

## 开关与默认路径

只有 `ORBIT_RUNTIME_TARGET=selfhost` 启用数据库队列、COS 与常驻进程连接池。未设开关时仍转发原参数给 `@vercel/queue` / `@vercel/blob`；`vercel.json` 不变，Next 默认没有 standalone 输出。

使用自写 PostgreSQL `FOR UPDATE SKIP LOCKED` 队列，以直接保留已核实的 Vercel 0.5.1 语义：无次数上限，成功 ACK 或消息过期才结束；默认保留 24h、密码重置 35m、其他显式设置 7d。幂等窗口 `min(retention,24h)`，按 topic+原键隔离；无键的 agent 显式重试不去重。租约令牌隔离旧消费者 ACK/重试，worker 每 30s 续租，崩溃后租约到期重新消费。幂等仍由原业务认领/fingerprint/事务保证，队列本身不承诺 exactly-once。

五个处理函数和 retry 回调从旧路由原样提取至 `shared/runtime-target/handlers/`，HTTP 与独立 worker 共用。普通失败 60s 重试；event-ops 原有 60/120/240/300s 退避、名片/密码/agent Pending 的业务等待时间保持不变。selfhost 的公开 queue callback 返回 404。

每小时 maintenance 使用会话 advisory lock 加数据库小时标记；进程重启会补跑尚未成功的当前小时。失败不写成功标记，10s 后重试；不重放历史每一个遗漏小时。调度与消费均在同一独立 worker，web 无进程内调度。锁保护所有 selfhost worker 间的同时运行，现有人工 HTTP maintenance 调用不在此锁内；selfhost 运维只通过 worker 调度。

## 文件存储与迁移

COS 私有桶通过 S3 API 读取，默认 endpoint `https://cos.ap-tokyo.myqcloud.com`，桶/凭据均来自 `COS_*`。普通读通过原鉴权路由流式返回；可选 `signedReadUrl` 生成最长 1h、默认 5m 的私有 GET 签名。不会把桶变为公开读。键与路径不变，禁止外部任意 URL 和相对路径穿越；历史 Vercel Blob URL 在适配器内解析为原 key。

名片 selfhost 选择**现有服务端中转**（mode 返回 `directUpload:false`），沿用现有业务校验与大小限制：图片 10MiB、PDF 50MiB（v1）。不调用 Blob 客户端 token；selfhost token 路由返回 404。客户端不需要新增 provider 条件，也不要求 COS CORS。正常客户端直接到原 content/import 接口，鉴权/归属/版本检查不变。

迁移准备（下列 plan 离线，不读云端）：

```sh
node --import tsx deploy/selfhost/migrate-blobs.ts --plan
```

未来经授权后 `--dry-run` 仅分页读取 Blob 元数据、输出逐对象计划而不写入，**本批没有运行此联网选项**；`--execute` 会分页列 Blob、保持每个 pathname 复制到 COS、逐对象 SHA-256 验证并输出映射；重跑仅复用相同内容，不覆盖冲突。一次只读一个对象，不将整桶放内存。临时提供 `BLOB_READ_WRITE_TOKEN`，运行环境仍须 `ORBIT_RUNTIME_TARGET=selfhost` 与 `COS_*`。不得把 token 写入镜像或提交。

当前卡片/ZIP 持久化的是 key，封面持久化的是站内 API URL，无需改库。适配器也兼容历史绝对 Blob URL。脚本输出只读 SQL 查找残留 URL；如果历史业务字段直接供浏览器渲染绝对 URL，须另行按字段确认归属后给出精确改写迁移，不能盲目替换整个 JSON。没有读取生产数据，不能宣称所有历史 URL 已审计。

## 必须由共享负责人接线

以下不在本批显式编辑清单，未修改。每处只需把既有 `VERCEL === "1"` 的队列启用条件扩为 `isSelfhost(env) || VERCEL === "1"`，默认分支保持不变，不能设置伪造的 `VERCEL=1` 来绕过：

- `features/acquisition/business-card-ingest-v2/configured.ts:57,76`：v2 journal wake 与 repository 的 queued wrapper。
- `features/acquisition/business-card-batch-service.ts:649`：v1 queued wrapper。
- `features/events/event-operations/runtime.ts:58` 和 `repository.ts:407`：运营 wake notifier。
- `features/agent/runtime/service-factory.ts:204`：后台 action dispatch wrapper。
- `app/api/auth/password-reset/request/route.ts:14`：密码重置后台投递路径。
- `features/operations/maintenance/configured-tasks.ts:59`：maintenance redispatch 的 queueAvailable，避免 selfhost 扫描被跳过。

这些缺项意味着本批**不能宣称所有产品投递点已在 selfhost 自动启用**，也不能宣称名片端到端已通过。共享接线前不切流。无需 App 契约或 UI 改动；App 继续使用原 HTTP 形状，跨端仍需同版本业务联验。本端版本见本目录 REPORT；Bridge 台账由协调者更新。

## 连接池与 PostgreSQL 版本

selfhost 每个普通 pool max=4、事务 pool max=3、idle=300s、连接等待 5s、query/statement timeout=30s；适配器额外 queue pool max=3。2 核机器上选择小池避免并发查询压垮 CPU，长 idle 减少常驻连接重建。许多模块分别建池，不能把单池上限当全机总连接数；上线前核对 `pg_stat_activity` / `max_connections`，只在真实负载证据下调参。现有 `ORBIT_DB_POOL_MAX` 等覆盖项继续生效。

生产 Neon 版本**未查**（批次禁止连接）。`POSTGRES_MAJOR` 故意必填而非猜版本；未来授权的读取可运行 `SHOW server_version` / `SHOW server_version_num` 后固定对应镜像，必要时固定 digest。本地测试用 PG16 不代表生产为 PG16。数据卷统一挂到 `/var/lib/postgresql`，显式 `PGDATA=/var/lib/postgresql/<major>/docker`，避免不同官方镜像默认目录的差异；禁止复用旧 major 的数据目录做原地升级。

## 部署准备（未执行）

服务器需要 Docker Compose v2、aws CLI、GnuPG、gzip、GNU date、flock。把 GPG 备份公钥导入专用运维 keyring，恢复演练需要解密私钥；私钥/口令文件留服务器权限受控目录。`backup.sh` 使用同一只读导出快照执行 pg_dump 和行数统计，正常写入无需停机；压缩后公钥加密上传。保留 14 天 daily、8 周每周日 weekly，只清理这两个专用前缀。建议桶生命周期再配置相同保留期；验证 COS 账号权限允许本前缀删除。

在 `/srv/orbit-selfhost/` 持久保存 `.env.selfhost`（从 example 复制，chmod 600，使用 shell-compatible 引号）、`release.env`、`caddy/`。env 是操作员可信配置，脚本会 source；不要带 `VERCEL` / `VERCEL_ENV`，两条 DB URL 都设同机 `postgres`，workspace 必须与迁入源一致；保留已启用模块的所有 mail/AI/integration/policy 值，参照 `env-inventory.txt`（仅变量名）。运行 worker 会消费真实任务，生产启用前必须确认 provider 和预算。

初次部署须先在远端人工启动空 postgres，停写导入原业务库，执行 additive queue migration，启动 blue/web+worker+caddy 并建立 current 链接；后续 `deploy.sh --execute` 才执行蓝绿更新。脚本本地从**已提交 HEAD 的 app 子树** `git archive`，不包括脏工作区或本地环境文件，传输后远端构建同一镜像，迁移新队列表，等待备用槽健康，再 reload Caddy、优雅停旧 worker 并启动新 worker。失败恢复旧代理/镜像；已执行的加法迁移不反向删除。不要并发运行独立人工 compose 操作。默认 dry-run 不连接 SSH。

```sh
bash deploy/selfhost/deploy.sh --dry-run
bash deploy/selfhost/backup.sh --dry-run
bash deploy/selfhost/restore-drill.sh --dry-run
bash deploy/selfhost/migrate-from-neon.sh --dry-run
```

未来获准迁库后，`migrate-from-neon.sh --execute` 还要求 `ORBIT_WRITE_WINDOW_CONFIRMED=yes`、直连 `NEON_DATABASE_URL`，拒绝非空目标库；校验源版本、迁移前后每张表行数。写入窗口要覆盖源库所有 worker/cron/客户端，核对通过和业务验收后再开写。旧库不自动删除。恢复演练新建独立临时库，核对 manifest 行数后仅删除该临时库；不触碰业务库。

仅 Caddy 暴露 80/443，Postgres 绑定 127.0.0.1，web 只在 compose 网络。Cloudflare 使用 Full(strict)，真实 IP 仅信任 [Cloudflare 公布的网段](https://www.cloudflare.com/ips/)，并按 [Caddy trusted_proxies 文档](https://caddyserver.com/docs/caddyfile/options#trusted-proxies) 覆盖上游 IP 头。上线前更新网段并测试伪造头；当前配置未实跑 TLS/代理验证。

systemd：按服务器实际路径调整四份 `orbit-*.service/timer` 后复制至 `/etc/systemd/system/`，`systemctl daemon-reload`，`systemctl enable --now orbit-backup.timer orbit-restore-drill.timer`；用 `journalctl -u orbit-backup.service` 检查退出码，配置现有监控的失败告警。应用小时维护由 worker 负责，不再安装另一份 maintenance cron。以上安装命令未执行。

## 本地验收命令

Docker daemon 可用后，复制**仅本地假值**环境文件，`POSTGRES_MAJOR` 用本地版本，DB URL 指向 compose postgres；`COS_ENDPOINT=http://s3:5000`，使用仅本地 COS 假凭据，禁用所有付费 provider、邮件和推送。用本地 AWS SDK 创建私有测试桶。不要加载 `.env.local` 或生产变量。

```sh
POSTGRES_MAJOR=16 docker compose --env-file deploy/selfhost/.env.selfhost.example -f deploy/selfhost/docker-compose.yml -f deploy/selfhost/docker-compose.local.yml config --no-env-resolution
docker compose --env-file deploy/selfhost/.env.selfhost -f deploy/selfhost/docker-compose.yml -f deploy/selfhost/docker-compose.local.yml up -d --build postgres s3 web-blue worker
curl --fail http://127.0.0.1:3300/api/health
```

compose 的 web healthcheck 在容器内先 `SELECT 1` 再请求现有只读 `/api/health`，不读业务表。Dockerfile 仅 selfhost 构建打开 standalone，运行 `node .next/standalone/server.js`（Next standalone 的入口；不能用 `next start` 启动 standalone）。selfhost 构建用 `deploy/selfhost/tsconfig.json` 检查 app/features/shared 和部署脚本，原评测/测试工具不属于镜像运行时代码；类型检查保持启用。默认 Vercel 继续使用原 `tsconfig.build.json`。同镜像另一个启动命令运行 worker。首次启动 worker 前先执行 `node --import tsx deploy/selfhost/migrate.ts` 并准备原业务 schema。

本轮已启动本地 Docker；实际构建、健康与替身验证结果见 REPORT。共享入口接线后还须用原名片 mock fixture 完成一次鉴权上传与后台消费，核对同一 item 的持久状态，不能用仅队列模拟代替端到端。
