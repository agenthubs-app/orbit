# 自托管运维交接（selfhost-02）

本目录提供自托管代码与验收方案。selfhost-02 的本地验收见 [REPORT.md](REPORT.md)；selfhost-04 已在隔离试运行服务器接入真 COS，公网复测与证据见 [TRIAL-REPORT.md](TRIAL-REPORT.md)。这些结果不构成生产发布或切流授权。本地完整操作见 [e2e/README.md](e2e/README.md)。

## 已接通的运行路径

只有 `ORBIT_RUNTIME_TARGET=selfhost` 启用 PG 队列、私有 S3/COS 和常驻连接池；未选 selfhost 时仍使用原 Vercel SDK、参数与条件。`vercel.json` 不变。

- 名片 v2 的 journal wake 与 queued repository、名片 v1 queued service、活动运营 runtime/repository 的通知器、agent live 后台 dispatch、密码重置请求、维护 redispatch 的 **7 文件 8 处条件已接线**。无需再设置 `VERCEL=1`。
- `ORBIT_DEPLOY_ENV=production` 替代 selfhost 下的 VERCEL_ENV 判断。生产数据库主机/workspace 围栏、事务邮件收件人策略、导出/删除保护与 fixture/showcase 开关保留原规则。
- 链接使用既有 `ORBIT_PUBLIC_ORIGIN`；`AUTH_URL`、`NEXT_PUBLIC_APP_URL` 应与公开 HTTPS 入口一致。运行位置日志可选 `ORBIT_REGION`，不拿存储桶地域推断应用所在地。
- `deploy.sh` 将归档 HEAD 的 `ORBIT_RELEASE_SHA` 作为 build arg 写入镜像。版本接口、App 的 webBuildId、页面 build identity、两类 ETag 都读取同一 release SHA。不要在持久 env_file 中用空值覆盖镜像里的 SHA。手工构建也需显式传入当前 SHA。
- selfhost 数据库 profile 优先于 VERCEL/ORBIT_DB_RUNTIME：普通池 max12、事务池 max5、idle300s、等待5s、query/statement30s；queue 另有 max3 的池。各模块仍有独立池，B0a 的全机预算和上线步骤见下文。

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

## B0a 上线步骤（由协调者执行；本批未登录或修改服务器）

### 配置和目录

动态 HTML/API 由 Caddy `encode zstd gzip` 压缩（默认只压适合的类型、至少 512B；小响应可以不带编码）。静态文件从只读挂载直接返回，优先使用 `.br`、`.zst`、`.gz`，一年 immutable；不存在的文件返回 404 且不设置 immutable。原 URL 不变。Next 的 `compress:false` 仅在 **selfhost + production** 加入配置，普通 dev/其他部署保留框架默认值。

`ORBIT_DOMAIN` 填不带 `www`、协议或路径的主域名。HTTP/HTTPS 的 `www.<域名>` 均以 **301** 跳到 `https://<域名>`，保留路径（含百分号编码）和查询参数；主域名继续正常提供服务。启用前由协调者确认主域名与 `www` 的 DNS 均指向现有入口，代理/CDN 如有启用也覆盖 `www` 的 HTTPS，Caddy 可以为两个主机名取得有效证书。公开 origin/Auth URL 仍使用不带 `www` 的 HTTPS 主域名。

Node 24 在构建时通过内置 zlib 生成 Brotli quality 11、zstd level 19 的旁车文件，不依赖服务器安装压缩工具。Dockerfile 预设 `KEEP_ALIVE_TIMEOUT=130000`，env 模板同值；Next 16.4.6 的 `node_modules/next/dist/build/utils.js` standalone 模板会 `parseInt(process.env.KEEP_ALIVE_TIMEOUT, 10)` 并将其传给 `startServer`，单位为毫秒。Caddy 上游显式保活 120s，小于 Node 的 130s；`transport http { compression off }` 关闭代理向上游自动添加 gzip 的行为，最终编码由 Caddy 决定。

```text
/srv/<实际部署目录>/
  static/
    releases/<release SHA>/_next/static/   # 每次发布完整留档（含 .br/.zst）
    releases/legacy-blue/_next/static/     # 首次上线从旧镜像导入
    releases/legacy-green/_next/static/
    merged/_next/static/                  # 所有已发布文件的并集；Caddy 只读挂载
```

`deploy.sh` 在构建后、启动新槽和切流前，以隔离容器运行 `publish-static.mjs`。发布前检查所有既有路径是否字节相同；冲突直接失败，不改上游。发布不覆盖、不删除文件，重复同 SHA 可重试；失败发布和回退也保留静态文件。因此至少蓝绿两版可访问，旧页面在切流后仍可请求旧 chunk。不同压缩器产生同路径不同字节也会拒绝发布，需要协调者检查，不能强制覆盖一年缓存内容。暂不自动清理，需监控磁盘；以后清理时必须按仍可能使用的旧页面和回退窗口保留文件，不能按槽覆盖删除。

### 数据库连接预算

以下按一个 Node 进程、一个稳定数据库 URL/workspace、当前默认池宽计算；不把多个模块引用同一个缓存池重复计数，也不把不同 max 的缓存键当同一个池。源码中的 Map/global 单例是进程内共享，不是跨容器共享。

| 池 / 源码 | 每进程上限 |
|---|---:|
| `shared/storage/configured-live-record-store.ts`：普通 12 + 活动投影显式 8 | 20 |
| `shared/storage/transactional-postgres.ts`：默认 5 + 通知/发现显式 4 + 提醒/维护显式 2 | 11 |
| `features/plans/service-factory.ts`、`matching-runtime.ts`：5 + min(3,5) | 8 |
| `features/events/event-operations/storage/postgres-client.ts`、`cloud-worker.ts`：普通 8 + dispatch 12 | 20 |
| 名片 batch transaction、v1 journal、v2 ingest：4 + 2 + 5 | 11 |
| `shared/runtime-target/database.ts`：队列/维护共用 | 3 |
| `features/agent-v1/graph/checkpointer.ts`：LangGraph `PostgresSaver.fromConnString` 内建 pg 默认池 | 10 |
| **合计** | **83** |

蓝、绿、worker 都按所有功能池同时满算：`83 × 3 = 249`；发布迁移进程只使用 selfhost 队列池 3，保守叠加为 **252**。compose 显式设 **max_connections=300**，预留 **32**（含 PG 保留连接、备份/只读监控/运维/单独的修复工具），满足 `252 < 300 - 32 = 268`。**默认 100 不够**。这只是容量上界，不表示该机器适合 252 条同时执行 SQL；本批未做生产内存或数据库负载验收，协调者须监控 RSS、连接峰值与查询排队。不得加额外 worker/Next 子进程；新增池、额外 URL/workspace、修改 `ORBIT_DB_*` / `ORBIT_EVENT_OPERATIONS_*POOL_MAX` 后须重新算预算。独立运维修复器 max1 计入预留，不常驻。

### 操作顺序

以下命令全部留给协调者，在维护窗口执行。`root` 必须改成服务器现有部署路径，`src` 是同步到服务器的 **本次已提交完整 app 源码目录**（不要覆盖 `current` 或持久密钥）。本地先将本次提交的 app 子树归档并传到这个新目录；需要同步的功能文件为本目录的 Dockerfile、compose、deploy.sh、两个 static 脚本、Caddyfile/upstream 模板、env 模板，以及 `next.config.js` 和数据库运行档。完整源码用于随后镜像构建，不能只传功能文件后复用旧镜像。

1. **先备份持久文件，再查询现状。** 不替换服务器 `.env.selfhost` 为模板，不打印密钥。备份和 staging 目录需限制权限。固定本次备份路径，回滚要用同一份。

   ```bash
   set -euo pipefail
   root=/srv/填写现有部署目录
   src="$root/b0a-source"
   backup="$root/backups/IL-B0a-$(date +%Y%m%d-%H%M%S)"
   umask 077
   mkdir -p "$backup"
   cp -a "$root/.env.selfhost" "$root/release.env" "$root/caddy" "$backup/"
   cp -a "$root/current/deploy/selfhost/docker-compose.yml" "$backup/docker-compose.yml"
   readlink -f "$root/current" > "$backup/previous-source"
   # 在旧配置下读现状；SHOW 和 pg_stat_activity 均为只读。
   source "$root/current/deploy/selfhost/common.sh"; load_selfhost_env
   dc exec -T postgres psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
     -c 'SHOW max_connections' -c 'SHOW superuser_reserved_connections' \
     -c 'SELECT application_name,state,count(*) FROM pg_stat_activity GROUP BY 1,2'
   ```

2. **准备新 compose，扩大 PG 容量。** 从持久 env 读取实际 `ORBIT_SELFHOST_DIR`，必须等于 `root`。将 `KEEP_ALIVE_TIMEOUT=130000` 加入服务器 env（已有则修改该行，不能留空覆盖镜像默认）；审阅现有池宽覆盖是否仍满足上表。先确认上述主域名/`www` 的 DNS 与证书条件，再将含 www 301 的新 Caddyfile 暂存，对照备份保留服务器既有定制，让源码目录链接持久配置。此时还不启用静态路由或新跳转。

   ```bash
   cp "$src/deploy/selfhost/caddy/Caddyfile" "$backup/new-Caddyfile"
   diff -u "$backup/caddy/Caddyfile" "$backup/new-Caddyfile" || true
   # 将服务器既有定制合并到 new-Caddyfile，再继续；保留 upstream 的实际活动槽。
   ln -sfn "$root/.env.selfhost" "$src/deploy/selfhost/.env.selfhost"
   ln -sfn "$root/release.env" "$src/deploy/selfhost/release.env"
   rm -rf "$src/deploy/selfhost/caddy"  # 仅新同步目录里的模板目录
   ln -s "$root/caddy" "$src/deploy/selfhost/caddy"
   source "$src/deploy/selfhost/common.sh"; load_selfhost_env
   source "$root/release.env"
   test "$ORBIT_SELFHOST_DIR" = "$root"
   dc config --quiet
   # 与部署共用锁，后续直到本节第 4 步完成均在同一 shell 中执行。
   exec 9>"$root/deploy.lock"; flock -n 9
   dc --profile rollout stop web-blue web-green worker
   dc up -d --no-deps --no-build --wait --wait-timeout 120 postgres
   dc exec -T postgres psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c 'SHOW max_connections'
   # 必须看到 300（或经过重新核算的更大现有值），再恢复旧镜像应用。
   dc --profile rollout up -d --no-build --wait --wait-timeout 180 "web-$ORBIT_ACTIVE_SLOT" worker
   ```

   更改 `max_connections` 会重启 PG，不能称为零停机。这一步先于扩大应用池。保留数据卷，不执行 `down -v`，不迁移业务数据。

3. **导入旧两槽静态文件，再启用 Caddy 路由。** 旧镜像没有旁车文件，用其 Node 24 运行同步来的新脚本；只操作镜像文件和 host static，不启动旧镜像应用，不连接数据库。原始 staging 文件不直接暴露给 Caddy。仅从已确认的本地镜像读取；任一槽无法导入时停在此步排查。

   ```bash
   mkdir -p "$root/static"
   for slot in blue green; do
     image=$ORBIT_BLUE_IMAGE; test "$slot" != green || image=$ORBIT_GREEN_IMAGE
     staging=$(mktemp -d "$root/static-import.XXXXXX")
     container=$(docker create "$image")
     docker cp "$container:/app/.next/static/." "$staging/"
     docker rm "$container"
     docker run --rm --network none --user 0:0 --entrypoint node \
       --mount "type=bind,src=$src/deploy/selfhost,dst=/b0a,readonly" \
       --mount "type=bind,src=$staging,dst=/import" "$image" /b0a/precompress-static.mjs /import
     docker run --rm --network none --user 0:0 --entrypoint node \
       --mount "type=bind,src=$src/deploy/selfhost,dst=/b0a,readonly" \
       --mount "type=bind,src=$staging,dst=/import,readonly" \
       --mount "type=bind,src=$root/static,dst=/export" "$image" \
       /b0a/publish-static.mjs /import /export "legacy-$slot"
     rm -rf "$staging"
   done
   cp "$backup/new-Caddyfile" "$root/caddy/Caddyfile"
   dc run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile
   # 新增只读 bind mount 必须 recreate，单 reload 不会添加挂载。
   dc up -d --no-deps --no-build --force-recreate caddy
   dc exec -T caddy caddy validate --config /etc/caddy/Caddyfile
   ```

4. **验证旧槽静态入口，然后解锁并用本批已提交的 deploy.sh 正常发布。** 在原来执行部署的本地 Git 工作区运行 `bash deploy/selfhost/deploy.sh --execute`；它构建本次 HEAD、发布新静态、健康检查、切流、重启 worker。服务器持久 Caddyfile/env 已由前面步骤同步，脚本仍不会覆盖它们。操作期间不要启动其他部署。`deploy.sh` 的失败回退恢复 web/worker 镜像和 upstream，不恢复本节手工改的 PG/Caddy/env。

   ```bash
   # 服务器 shell，第 3 步后先按下面的 curl 检查，再解锁退出维护操作。
   flock -u 9
   ```

5. **只读验收。** `origin` 是真实域名，`chunk`/`old_chunk` 从新旧页面或相应 `static/releases/` 目录取真实 JS URL；不要用虚构路径。HTML/API 选正常权限下大于 512B 的响应，健康接口太小可不压。若流式 HTML 的 HEAD 未提供 Content-Length，Caddy 无法据此判断 512B 门槛，HEAD 可以不带编码；此时用下列 GET 丢弃 body 的命令确认实际编码，不能仅凭 HEAD 判失败或通过。生产 15 并发只读页面/接口和内存峰值由协调者按授权补验，本批仅本地合成上游验证。

   ```bash
   origin=https://填写真实域名
   domain=${origin#https://}
   curl -fsSI "http://www.$domain/app/events?tab=all&lang=ja"
   curl -fsSI "https://www.$domain/app/events?tab=all&lang=ja"
   # 两次均期望 301，Location: $origin/app/events?tab=all&lang=ja；不加 -L，核对第一跳。
   curl -fsSI -H 'Accept-Encoding: zstd' "$origin/"
   curl -fsS -D - -o /dev/null -H 'Accept-Encoding: zstd' "$origin/"
   curl -fsS -D - -o /dev/null -H 'Accept-Encoding: gzip' "$origin/"
   curl -fsSI -H 'Accept-Encoding: br' "$origin$chunk"
   curl -fsSI -H 'Accept-Encoding: br' "$origin$old_chunk"
   # 期望 zstd / gzip；JS 为 br、Cache-Control 含 max-age=31536000, immutable；旧 chunk 200。
   source "$root/release.env"  # deploy.sh 已更新活动槽，不能复用切流前的 shell 变量。
   dc exec -T postgres psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
     -c 'SHOW max_connections' -c 'SELECT state,count(*) FROM pg_stat_activity GROUP BY 1'
   dc exec -T "web-$ORBIT_ACTIVE_SLOT" node -e 'console.log(process.env.KEEP_ALIVE_TIMEOUT)'
   ```

### 回滚（使用第 1 步的同一 backup）

先恢复旧应用（4/3 的池宽），再考虑降回 PG 连接上限；不能让新应用池搭配旧的 100 上限。保持 static 内容，不清理卷/文件。下列命令在维护窗口执行，Caddy 的配置和挂载也回到旧 compose；旧 Caddyfile 重新让 Next 处理静态及压缩。

```bash
set -euo pipefail
: "${root:?先设置现有部署目录}" "${src:?先设置本次源码目录}" "${backup:?必须使用第1步的原备份目录}"
exec 9>"$root/deploy.lock"; flock -n 9
source "$src/deploy/selfhost/common.sh"; load_selfhost_env
dc --profile rollout stop web-blue web-green worker
cp "$backup/.env.selfhost" "$root/.env.selfhost"
cp "$backup/release.env" "$root/release.env"
cp "$backup/caddy/Caddyfile" "$root/caddy/Caddyfile"
cp "$backup/caddy/upstream.caddy" "$root/caddy/upstream.caddy"
previous_source=$(cat "$backup/previous-source")
source "$previous_source/deploy/selfhost/common.sh"; load_selfhost_env
source "$root/release.env"
# 原 source 的旧 compose 与原 PG 参数一起恢复；不删除 postgres-data。
dc up -d --no-deps --no-build --wait --wait-timeout 120 postgres
dc --profile rollout up -d --no-build --wait --wait-timeout 180 "web-$ORBIT_ACTIVE_SLOT" worker
dc up -d --no-deps --no-build --force-recreate caddy
dc exec -T caddy caddy validate --config /etc/caddy/Caddyfile
ln -sfn "$previous_source" "$root/current"
flock -u 9
```

本地复验：`node --test --import tsx tests/storage/database-runtime-profile.test.ts deploy/selfhost/e2e/static-publication.test.mjs`；`ORBIT_B0A_EVIDENCE_DIR=/tmp/orbit-il-b0a/gateway bash deploy/selfhost/e2e/b0a-gateway.test.sh` 使用隔离 compose、真实 Caddy 和合成蓝绿上游，验证 HTTP/HTTPS www 301 与路径/查询保留，并复验主域名压缩、静态与蓝绿切换；`.localhost` 证书由 Caddy 本地 CA 签发，仅测试客户端跳过该 CA 的信任检查。不读 `.env.selfhost`、不访问数据库/provider。`bash deploy/selfhost/e2e/static-disk-full.test.sh` 在隔离 64 KiB tmpfs 验证 ENOSPC 后没有发布半文件、同 release 可重试。需要本机已有 `orbit-selfhost:selfhost-02-tools`、`caddy:2-alpine` 镜像及支持 zstd 的 Node 24+。此最小验收不替代完整应用镜像构建、生产 API 延迟或 App 业务联验。官方语义见 [encode](https://caddyserver.com/docs/caddyfile/directives/encode)、[file_server](https://caddyserver.com/docs/caddyfile/directives/file_server)、[reverse_proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)。
