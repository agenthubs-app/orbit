# 自托管运维交接（selfhost-02）

本目录提供自托管代码与验收方案。selfhost-02 的本地验收见 [REPORT.md](REPORT.md)；selfhost-04 已在隔离试运行服务器接入真 COS，公网复测与证据见 [TRIAL-REPORT.md](TRIAL-REPORT.md)。这些结果不构成生产发布或切流授权。本地完整操作见 [e2e/README.md](e2e/README.md)。

## 已接通的运行路径

只有 `ORBIT_RUNTIME_TARGET=selfhost` 启用 PG 队列、私有 S3/COS 和常驻连接池；未选 selfhost 时仍使用原 Vercel SDK、参数与条件。`vercel.json` 不变。

- 名片 v2 的 journal wake 与 queued repository、名片 v1 queued service、活动运营 runtime/repository 的通知器、agent live 后台 dispatch、密码重置请求、维护 redispatch 的 **7 文件 8 处条件已接线**。无需再设置 `VERCEL=1`。
- `ORBIT_DEPLOY_ENV=production` 替代 selfhost 下的 VERCEL_ENV 判断。生产数据库主机/workspace 围栏、事务邮件收件人策略、导出/删除保护与 fixture/showcase 开关保留原规则。
- 链接使用既有 `ORBIT_PUBLIC_ORIGIN`；`AUTH_URL`、`NEXT_PUBLIC_APP_URL` 应与公开 HTTPS 入口一致。运行位置日志可选 `ORBIT_REGION`，不拿存储桶地域推断应用所在地。
- `deploy.sh` 将归档 HEAD 的 `ORBIT_RELEASE_SHA` 作为 build arg 写入镜像。版本接口、App 的 webBuildId、页面 build identity、两类 ETag 都读取同一 release SHA。不要在持久 env_file 中用空值覆盖镜像里的 SHA。手工构建也需显式传入当前 SHA。
- selfhost 数据库 profile 优先于 VERCEL/ORBIT_DB_RUNTIME：普通池 max4、事务池 max3、idle300s、等待5s、query/statement30s；queue 另有 max3 的池。各模块分别建池，上线前仍要按总连接数核对，不能把单池上限当全机上限。

PG 队列为 `FOR UPDATE SKIP LOCKED`，成功 ACK 或保留期结束才终止重试，无固定次数上限；默认保留24h、密码重置35m、显式长任务7d。去重窗口为 `min(retention,24h)`，按 topic+原键隔离，无键显式重试不去重。租约 token 隔离旧消费者 ACK/重试，worker 每30s续租，崩溃后过期任务重新消费。业务自身继续负责认领/fingerprint/事务幂等，不承诺 exactly-once。

独立 worker 共用五份原处理器；web 不运行内置调度，selfhost 公开 queue callback 返回404。小时维护使用数据库会话 advisory lock 与持久小时标记；失败不标成功，成功的当前小时不重复。常驻进程重启只补当前未成功小时，不逐小时回放历史。人工维护调用不共享该调度锁，运维应避免并行人工触发。

## PostgreSQL 与存储

协调者提供的生产版本为 **18.7**；本批本地 PG 也实测为18.7。compose 镜像固定 `postgres:18`，数据目录固定 `/var/lib/postgresql/18/docker`；脚本拒绝其他 POSTGRES_MAJOR。不要复用其他 major 的数据目录做原地升级。

COS 使用私有桶与 S3 API，真实 endpoint/凭据由服务器的 `COS_*` 提供。普通读取经现有路由流式返回；签名 GET 默认5m、最长1h。名片复用服务端中转，mode 返回 `directUpload:false`，Blob token 接口在 selfhost 返回404；图片10MiB、PDF50MiB等业务限制不变。封面存站内 API URL，卡片/ZIP 保存 key，历史 Blob URL 在适配器内解析为原 key。禁止任意外部 URL 和路径穿越。

`COS_FORCE_PATH_STYLE` 默认 `false`：真实 COS 使用 virtual-hosted URL（`https://<bucket>.cos.ap-tokyo.myqcloud.com/<key>`），SDK 普通请求与签名 URL 使用同一配置。真实 COS 拒绝 path-style。本地 Moto/MinIO 必须显式设为 `true`；本地 compose 与 e2e 示例已设置。仅接受 `true` / `false`。备份和恢复共用的 AWS CLI 入口为每次调用创建权限 600 的独立临时配置，固定相同的 addressing style 与 SigV4，调用结束即删除，不受操作员已有 AWS profile 的 path 配置影响。Blob 迁移脚本复用相同 SDK 配置；本批未运行生产迁移。

历史 Blob 对象迁移仍需另行授权：

```sh
node --import tsx deploy/selfhost/migrate-blobs.ts --plan
```

`--plan` 离线；`--dry-run` 会读取真实 Blob 元数据，本批未运行；`--execute` 保持 pathname、逐对象 SHA-256 校验、相同内容可重跑但不覆盖冲突。未经生产数据审计，不能声明所有直接由浏览器渲染的历史绝对 URL 都已完成迁移；精确字段改写由协调者确认。

## 部署、备份与恢复

`.env.selfhost.example` 和 `env-inventory.txt` 只列假值/变量名。服务器持久保存 chmod600 的 shell-compatible `.env.selfhost`、`release.env`、Caddy 配置与受控 GPG keyring；保留既有 workspace、模块开关、mail/AI/integration/encryption/policy 值。**不要伪造任何 VERCEL* 环境变量。**

部署脚本从已提交 app 子树归档，不带脏文件和本机 env；远端同一镜像运行 web/worker，standalone 入口为 `node .next/standalone/server.js`。首次部署需先在停写窗口导入业务库、执行 additive queue migration、建立初始 blue 与 current 链接；后续脚本才执行蓝绿构建、备用槽健康、Caddy 切换、优雅重启 worker 与失败回退。加法迁移不反向删除，不并行人工 compose 更新。

备份在同一只读导出快照内执行 pg_dump 与每表行数统计，再 gzip、GPG 公钥加密、上传专用 COS 前缀；保留14天 daily、8周 weekly。恢复演练只在新建临时库恢复，核对 manifest 每表行数后删除临时库，不触碰业务库。`SELFHOST_COMPOSE_FILE` 允许本地演练选择隔离 compose，默认生产脚本路径不变。

```sh
bash deploy/selfhost/deploy.sh --dry-run
bash deploy/selfhost/backup.sh --dry-run
bash deploy/selfhost/restore-drill.sh --dry-run
bash deploy/selfhost/migrate-from-neon.sh --dry-run
```

上述 dry-run 均不连接远程。服务器需 Docker Compose v2、aws CLI、GnuPG、gzip、GNU date、flock。`orbit-backup`/`orbit-restore-drill` service/timer 的路径由操作员按实际目录调整；失败告警必须实际验证。应用小时维护由 worker 执行，不另装一份 maintenance cron。

## 上线前仍需协调者完成

1. 单独取得生产迁移/发布授权，准备停写窗口与回退，停用旧环境的所有写入者；迁入真实业务数据、核对每表行数，审阅并执行现有队列表迁移。旧库不自动删除。
2. 搬迁真实配置与密钥：数据库/workspace pin、COS、SMTP/AI 与预算、集成加密、域名/ACME、备份公钥和恢复私钥；确认迁入的迁移历史随**数据**导出保留。本批 schema-only 的历史补齐只属于本地 fixture，不是生产迁移方案。
3. 审计/迁移历史 Blob URL 与对象，验证真实 COS 的权限、私有读、上传与备份保留/删除前缀；本地 Moto 通过不替代真实服务验证。
4. 在目标机器构建/验收最终 standalone 镜像，核对 web/worker 同 SHA、总连接数、内存、TLS、Cloudflare Full(strict)、Caddy trusted proxies 与伪造转发头拒绝。
5. 验证生产 SMTP/AI/push 等实际配置、预算和失败告警；本批只使用固定 OCR 桩与 Mailpit，没有执行真实 provider 付费调用或外发邮件。
6. 按 Bridge 模板登记 Web 版本、App 影响与验收范围。HTTP/DTO 未改、App 未改；新入口的真实跨端业务联验仍由协调者安排，不能用本地 Web 验收冒充 App 对齐。
