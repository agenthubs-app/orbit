# 完全本地验收

只使用合成账号、固定 OCR 桩、PG18、Moto 和 Mailpit。web / worker / PG / S3 / SMTP 的网络没有外部路由；固定 TCP gateway 单独连主机网络，只发布 127.0.0.1:3382、55482、59082、58082，不加载应用代码或凭据。`preload.mjs` 再拒绝未知 fetch；它只由本目录 compose 显式加载，不进入部署启动命令。

用已提交 app 子树的干净导出，加待验 selfhost 文件建立 `SELFHOST_SOURCE_DIR`；不要挂主工作区或复制 `.env.local`。目录中不要放主机 `node_modules` 链接，Linux 依赖由镜像复制到独立 volume。证据与临时密钥放仓库外。命令均从 app 根目录执行；不能把 schema-only 文件提交。

```sh
export SELFHOST_SOURCE_DIR=/tmp/selfhost-02/runtime-source
export SELFHOST_EVIDENCE_DIR=/tmp/selfhost-02
export SELFHOST_ENV_FILE=/tmp/selfhost-02/e2e.env
cp deploy/selfhost/e2e/local.env.example "$SELFHOST_ENV_FILE"
mkdir -p "$SELFHOST_EVIDENCE_DIR/certs"
openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout "$SELFHOST_EVIDENCE_DIR/certs/smtp.key" \
  -out "$SELFHOST_EVIDENCE_DIR/certs/smtp.crt" -days 2 \
  -subj /CN=smtp -addext subjectAltName=DNS:smtp
# 容器中的 Mailpit 要可读；这里全部是临时本地测试密钥。
chmod 644 "$SELFHOST_EVIDENCE_DIR/certs/smtp.key"
# 以下每个 docker compose 命令都使用同一个 -f 文件。
docker compose -f deploy/selfhost/e2e/compose.yml build web
docker compose -f deploy/selfhost/e2e/compose.yml up -d --no-build --wait postgres s3 smtp gateway
docker compose -f deploy/selfhost/e2e/compose.yml exec -T postgres \
  psql -U orbit -d orbit_selfhost_02 -v ON_ERROR_STOP=1 < /path/to/prod-schema.sql
docker compose -f deploy/selfhost/e2e/compose.yml run --rm --no-deps web \
  node --import tsx deploy/selfhost/migrate.ts
docker compose -f deploy/selfhost/e2e/compose.yml run --rm --no-deps web \
  node --import tsx deploy/selfhost/e2e/seed.ts
```

schema-only 没有迁移台账数据。seed 在独立空库执行现有名片、活动运营、邀请码与活动评估迁移，逐表核对必需的列、约束、索引都已存在且定义一致，才补本地迁移记录，然后删除参照库；其他模块的加法字段/索引保留。不会修改业务迁移或不经比对假设版本已应用。重复 seed 会校验/复用同一合成账号。

启动 web 后先等日志 `Ready`，再预热 `/api/health`、`/api/auth/csrf` 和所用路由，请求超时设 120s。以下 driver 在主机执行，需要同锁文件版本的 Node 依赖（可用干净导出树父目录的 node_modules 链接，不能放进挂载树）。

```sh
node deploy/selfhost/e2e/exercise.mjs buckets
docker compose -f deploy/selfhost/e2e/compose.yml up -d --no-build web
node deploy/selfhost/e2e/exercise.mjs upload-card
# 上传前 worker 保持停止，先保存 S3 字节比对和队列状态。
docker compose -f deploy/selfhost/e2e/compose.yml up -d --no-build worker
node deploy/selfhost/e2e/exercise.mjs check-card
node deploy/selfhost/e2e/exercise.mjs reset
node deploy/selfhost/e2e/exercise.mjs check-mail
node deploy/selfhost/e2e/exercise.mjs cover
docker compose -f deploy/selfhost/e2e/compose.yml run --rm --no-deps worker \
  node --import tsx deploy/selfhost/e2e/maintenance.ts
```

`upload-card` 前 worker 未启动时，若缺接线，必须在“发布 PG 队列任务”的断言失败，不能把上传成功算作后台流程成功。`check-card` 要求同一个 item 变为 extracted、批次 ready_for_review、固定提取姓名回读一致。密码重置要同时有 PG 队列 ACK 和 Mailpit 实际邮件。封面要求站内流式读取字节与 S3 对象相同、匿名 S3 请求为 403。

重启演练记录真实 in-flight item、队列租约与退出码137。等待真实360s租约到期，不改 SQL 时钟或租约：

```sh
touch "$SELFHOST_EVIDENCE_DIR/hold-ocr"
node deploy/selfhost/e2e/exercise.mjs crash-upload
node deploy/selfhost/e2e/crash.mjs capture
docker compose -f deploy/selfhost/e2e/compose.yml kill -s SIGKILL worker
rm "$SELFHOST_EVIDENCE_DIR/hold-ocr"
docker compose -f deploy/selfhost/e2e/compose.yml up -d --no-build worker
node deploy/selfhost/e2e/crash.mjs verify
node deploy/selfhost/e2e/exercise.mjs crash-check
```

`verify` 要求原任务 id 的 attempts 增加、ACK 且数据库时间超过原租约，再回读同一个 item 的草稿。worker 重启不应重跑已成功的当前小时维护。

备份：在证据目录下创建 chmod 700 的 GNUPGHOME，用临时测试密钥对；将公钥指纹写入外部 env 的 BACKUP_GPG_RECIPIENT。脚本使用 GNU date（macOS 可把 coreutils 的 gnubin 加入 PATH）。复制 env 为 backup.env，仅把 COS_ENDPOINT 改为 `http://127.0.0.1:59082`，保留其他假值。设置 `SELFHOST_COMPOSE_FILE` 为本目录 compose 的绝对路径，再直接运行：

```sh
SELFHOST_ENV_FILE=/tmp/selfhost-02/backup.env \
  SELFHOST_COMPOSE_FILE="$PWD/deploy/selfhost/e2e/compose.yml" \
  GNUPGHOME=/tmp/selfhost-02/gnupg bash deploy/selfhost/backup.sh --execute
SELFHOST_ENV_FILE=/tmp/selfhost-02/backup.env \
  SELFHOST_COMPOSE_FILE="$PWD/deploy/selfhost/e2e/compose.yml" \
  GNUPGHOME=/tmp/selfhost-02/gnupg bash deploy/selfhost/restore-drill.sh --execute
```

保留命令/退出码、schema 比对、队列前后、AI 桩、Mailpit、维护逐项与恢复核对日志；不提交产物、数据库、密钥或 schema。最后 `docker compose -f deploy/selfhost/e2e/compose.yml down -v` 只清本批项目，删除临时私钥，保留证据日志。Moto 对象存在进程内，备份和恢复之间不要重建 S3 容器。
