# selfhost-03 · 东京服务器试运行报告

日期：2026-12-06。**部分验收通过，不具备正式切流结论。** 只使用东京服务器本地测试库、合成名片、Moto、真实 DeepSeek 和只寄用户本人的 SMTP；未连接 Neon、未写生产库、未改 Vercel/DNS/正式域名，未推送 Git。

## 版本与隔离

- Web/worker 运行版本：`2d8eb4f6d501a6328945cb9d66f266cc547e9e82`，同一镜像，二者 healthy；活动槽 green，blue 已停止。实际目录 `/srv/orbit-selfhost/releases/2d8eb4f6d501a6328945cb9d66f266cc547e9e82/source.EcALTj`。
- 本批另修复本地部署入口及增加回归脚本；这些部署脚本改动不属于上述业务镜像内的源码版本。修复后的本地入口已实际执行到最终切换成功。本批提交号见 Git 历史及最终 JSON。
- `/srv/orbit-selfhost/.env.selfhost` 为 600；`ORBIT_DEPLOY_ENV=preview`，新 AUTH_SECRET 已验证不同于生产值；两个数据库 URL 均指向 `postgres`，PG **18.7**，库名沿用受保护 seed 的 `orbit_selfhost_02`，workspace 独立为 selfhost-03。库中只有本批测试数据。
- 仅从生产配置取 DeepSeek/SMTP 必需值；没有带入 Neon URL、其他付费 AI 凭据、Vercel 标志或生产 AUTH_SECRET。配置值未打印或提交。
- 四个站点 origin 配置使用 `https://43-167-11-53.sslip.io`。Caddy 经 HTTP-01 取得公信证书，SSH 隧道连接验证证书成功，未使用 `-k`。
- 替身存储：Docker Hub MinIO、quay、ghcr 均拉取失败，改用 `motoserver/moto:5.1.14`。只发布 `127.0.0.1:9000`，容器内 endpoint 为 `http://s3:5000`。正式 `docker-compose.yml` 未修改；服务器上 `docker-compose.trial.yml` + `overrides.yml` 提供覆盖。该 include 目前引用 prebuild 的正式 compose，复核前不要删除 prebuild 目录。
- `/srv/orbit-selfhost/guard.cjs` 为试运行专用真实网络保护，不返回 OCR/SMTP 桩结果。持久计数保证最多 5 次 DeepSeek POST、3 次 SMTP send；其他外部 fetch 拒绝，邮件收件人仅可为 `cherlytae@gmail.com`。DeepSeek 非 2xx/网络失败会暂停后续调用。保护脚本 SHA-256 前 8 位 `e21bf968`。
- 保护自测使用独立目录与内存替身，真实调用为 0；验证第 6 次、第 4 封、非本人地址、其他 provider 被拒绝，以及跨进程计数保留。

## a–h 验收

下表“证据”默认位于本机 `/private/tmp/selfhost-03/`，无密钥副本另同步到服务器 `/srv/orbit-selfhost/evidence/selfhost-03/`。

| 项 | 结果 | 本项真实 DeepSeek / 邮件 | 证据 |
|---|---|---|---|
| a 登录 | 通过。合成测试账号使用用户本人邮箱、随机密码；CSRF、credentials callback 与 session email 一致。凭据仅留仓库外 600 文件 `/srv/orbit-selfhost/trial/account.json` 与本机 `/private/tmp/selfhost-03/account.json`。 | 0 / 0 | `login.json`、`login.log`、`bootstrap.log` |
| b 三张名片 | **部分通过**。三张合成 PNG 均上传到私有替身存储，经名片图片路由读取与对象字节相同。前两张分别识别为 Avery Trial、Blair Sample，均 extracted、ready_for_review，姓名与合成图一致。第三张 terminal_failed、extraction=null；其批次 ready_for_review 不代表识别成功。 | **5 / 0** | `card-1-result.json`、`card-2-result.json`、`card-3-result.json`、三份 upload JSON、`audit.jsonl` |
| c 密码重置邮件 | 通过请求→PG 队列→真实 SMTP 接受。仅用户本人，accepted 有该地址、rejected=0、响应 250，队列 attempts=1 且 ACK。未声称用户已在收件箱打开邮件，也未消费重置 token。 | 0 / **1** | `reset.json`、`audit.jsonl`、`final-database.json` |
| d 活动封面 | 通过。私有封面上传，站内 API 读取 webp 与对象字节/SHA-256 一致；匿名对象读取 403。 | 0 / 0 | `cover.json`、`cover-after.log` |
| e 手动维护 | 通过。手动维护 24 成功、4 明确跳过、0 失败；重复小时调度 first=false/second=false，不重复已成功小时。复用原 e2e helper 的触发标签 selfhost-02-manual，运行对象仍是本批测试库。 | 0 / 0 | `maintenance-pass.json`、`maintenance.log` |
| f worker 重启 | 通过“停止→入队→重启→同 ID 保留”。重启前 5 个 pending ID 全部仍在，随后快照中 3 个已 ACK、2 个仍排队；第二张名片完成。不是 SIGKILL/租约到期演练，未声称验证了该情形。 | 与 b 共用第二张的 2 次；不另计 / 0 | `jobs-before-restart.json`、`jobs-after-restart.json`、`queue-restart-verdict.json`、worker before/after 文件 |
| g 备份恢复 | 通过。systemd backup Result=success、ExecMainStatus=0；backup.sh 将同快照 dump+逐表行数 gzip/GPG 加密后上传替身备份桶。restore-drill.sh 本机持钥解密，经 SSH 操作服务器新临时库，逐表 counts 完全一致，临时库已删除。 | 0 / 0 | `backup.log`、`backup-service.log`、`restore.log`、`final-database.json` |
| h 测速 | 完成各接口预热后各 10 次中位数；**东京公网 HTTPS 未通过**，东京业务与测速走 SSH 隧道且验证同域名 TLS。生产仅公开 GET，不登录、不携带生产 cookie；version 匿名 401，不能作为成功版本读取耗时比较。 | 0 / 0 | `timing.json`、`timing-production.log`、`timing-trial.log`、443 抓包与探测文件 |

两张成功草稿均读回 Example Trial Labs Ltd.、Software Engineer、对应 `card1@example.test` / `card2@example.test`。第一张含 3 次 provider 请求；第二张转写+结构化 2 次成功，其第三遍校验被预算拒绝，未取得第三遍校验读数。第三张所有 provider 尝试均在本地拒绝，不产生第 6 次真实请求。

合计：**DeepSeek 5 次，5 次 HTTP 200，输入 4466 tokens、输出 393 tokens；真实邮件 1 封；其他付费 AI 0 次**。未查询账单，不把估计费用写成实际扣费。

## 测速结果

单位 ms；TTFB 统计从本机开始请求到收到最终响应头，包含重定向；total 包含读取 body。每项先预热 1 次，再取 10 次中位数。东京请求带测试 session；生产匿名。东京经现有 SSH 连接转发且使用真实 HTTPS/TLS，路径与生产公网不同，不能据此宣称迁移性能收益。认证 API 对象为小型测试数据。

| 环境 | 路径 | HTTP | TTFB 中位数 | total 中位数 |
|---|---|---|---:|---:|
| 生产（公网） | `/` | 200 | 143.0 | 234.1 |
| 生产（公网） | `/api/health` | 200 | 157.5 | 158.4 |
| 生产（公网） | `/api/version` | 401 | 36.8 | 37.0 |
| 东京（SSH 隧道） | `/` | 200 | 129.9 | 138.9 |
| 东京（SSH 隧道） | `/api/health` | 200 | 22.5 | 29.5 |
| 东京（SSH 隧道） | `/api/version` | 200 | 21.1 | 28.4 |
| 东京（SSH 隧道） | `/api/contacts?limit=20` | 200 | 51.6 | 58.9 |
| 东京（SSH 隧道） | `/api/events/mine?scope=upcoming` | 200 | 37.0 | 44.5 |
| 东京（SSH 隧道） | `/api/today` | 200 | 36.5 | 45.3 |

公网 443：普通直连、指定 IP 并绕过代理均 10s connect timeout；Caddy 监听 0.0.0.0/[::]:443、UFW 443 allow，探测窗口 tcpdump 捕获 SYN 为 0；ACME TLS-ALPN 同样连接超时，HTTP-01 成功。证据只把阻断定位到主机上游，未擅自认定具体云安全组规则。未改防火墙或云网络配置。

## systemd 与密钥保管

- `orbit-backup.timer` enabled/active，每日 UTC 03:15 + 随机延迟；已实际启动其 service 验证成功。
- `orbit-restore-drill.timer` enabled/active，每周日 UTC 04:15；服务器仅有公钥。drop-in 的 ConditionDirectoryNotEmpty 防止无私钥时误跑。实际启动结果 ConditionResult=no，为**跳过**，不是恢复演练成功。周无人值守恢复仍未完成。
- 本机私钥与口令位于 `~/.orbit-secrets/backup-gpg/`：selfhost-03-private.asc、selfhost-03.passphrase 均 600，GPG home 700；服务器 secret-key 列表为空。
- 实际恢复由原 restore-drill.sh 在本机执行；只有 docker compose 命令通过 SSH shim 定向本批服务器，S3 通过 SSH loopback 端口访问，解密始终留本机，不向服务器复制私钥/口令。未改原备份/恢复脚本。
- 证据：`timers.txt`、`restore-timer-condition.txt`、`server-secret-key-list.txt`、`restore.log`。

## 对象清理

**真实 COS 未连接，真实 COS 留下/删除对象均为 0。** 应用不支持由 COS_BUCKET 加前缀，本批在专用替身桶直接使用既有 key。验收与恢复完成后，已删除下列全部本次对象，两桶当前均 0 对象；一份加密备份仅在本机仓库外保留。数据库中测试草稿/活动仍保留，因此清理后原图片 URL 不再保证可读，验收字节证据取自删除前。

| 替身桶 | 本次对象 | 收尾状态 |
|---|---|---|
| `orbit-files-1552079014` | `orbit-card-images/935153cbe499435be8d52e334a742ab42fc588a629fabfb77447930223b686aa/v2/3c0753cb-b1e0-491b-931b-f1fef64fda63.jpg` | 已删除 |
| `orbit-files-1552079014` | `orbit-card-images/935153cbe499435be8d52e334a742ab42fc588a629fabfb77447930223b686aa/v2/a1bf221a-4f58-4486-be4d-a8b1b526c21c.jpg` | 已删除 |
| `orbit-files-1552079014` | `orbit-card-images/935153cbe499435be8d52e334a742ab42fc588a629fabfb77447930223b686aa/v2/cfe66ab7-5535-4600-b419-99c2853598a5.jpg` | 已删除 |
| `orbit-files-1552079014` | `orbit-event-covers/1fc8bfc737ab1bf5fa52/69206f900a7dc48e2bc60b9d.webp` | 已删除 |
| `orbit-backups-1552079014` | `daily/20261206T064057Z.tar.gz.gpg` | 已删除 |
| `orbit-backups-1552079014` | `weekly/20261206T064057Z.tar.gz.gpg` | 已删除 |

完整大小/删除前后清单：`object-cleanup.json`。Moto 内存状态不应被当作持久 COS；容器可保留供协调者检查，备份 timer 后续仍只会往替身桶写测试库备份。

## 部署修复与前后验证

1. monorepo 子目录运行 `git archive HEAD:<app-prefix>` 会二次套用 cwd 前缀，生成空包；改为从 Git 根目录归档应用 tree，独立仓库使用 HEAD。
2. SSH heredoc 内的 compose run 默认读取 stdin，吞掉迁移之后的部署命令并返回 0；给迁移及 Caddy exec 显式 `/dev/null`，保证完整执行切换/worker/停止旧槽。
3. 同 SHA 重试不再在带持久配置链接的旧源码目录解包，每次解包到新 source 目录，成功后才更新 current，持久 env/Caddy 不被归档覆盖。
4. 临时保护曾用 unlink-first；BSD tar 测试通过、GNU tar 对非空目录失败。最终已移除此做法，采用上述全新目录；本机与服务器 GNU tar 两种布局、连续两次同 SHA 均通过。
5. 首次封面 503 是试运行 endpoint 仍指向 MinIO 9000；已改 Moto 容器 5000，新容器通过。临时取证 driver 曾将对象 basename 直接用于 S3 GET，404；恢复原 e2e 的完整 key 查找后，同一对象比对通过，无额外 AI 调用。

回归：旧归档入口退出 1；仅保留 stdin 缺陷的入口也退出 1。最终 `e2e/deploy-archive.test.sh` 在 macOS、Ubuntu 各验证 nested/standalone、脏文件/env 排除、stdin 被消费的负例、两次槽切换和持久配置保留。`bash -n` 与 diff whitespace 检查通过。真实部署最终日志含 `Selfhost release ... is active`，green/worker healthy、blue stopped、current 切换，不以进程返回 0 单独认定成功。

证据：`deploy.log`（空归档失败）、`deploy-after.log`（stdin 提前结束）、`deploy-final.log`（GNU tar 中间失败）、`deploy-verified.log`（最终成功）、`archive-before.log`、`stdin-before.log`、`archive-after.log`、`archive-linux.log`。构建/部署均走 heavy 通道；只跑本批回归，未跑无关全量测试。

GitNexus 绑定 orbit `/Users/li/work/orbit`，索引已重建。deploy.sh 的 impact 为 UNKNOWN，已文本确认 README 手动入口，未把零边解释为未使用。DeepSeek provider 的 impact 为 HIGH（14 个影响节点，直接调用 provider selection，涉及名片 API/worker）；已提前提示且未修改该共享实现。首次完整 detect_changes all 的 partial=false、truncated=false，当时全仓 Critical/39 flows 来自已有并行 App 修改（历史日志 detect-changes-full.log）；任务期间同事将该组提交为 df69e12d7，本批未触碰或提交其文件。同事提交后已刷新索引，最终 all 为 Low、0 affected flows，partial=false、truncated=false，符号数见 graph-all.json。增量刷新曾因 Invalid UTF-8 使两张 FTS 表失败，repair-fts 未恢复；随后 force/index-only 完整重建成功，全文检索恢复，见 gitnexus-final-rebuild.log、gitnexus-final-query.log。索引生成仍报告全仓流程枚举上限，不能以未列出流程推断不存在。shell 调用图不足部分以真实脚本回归和部署补证，不把图上的零解释为 shell 已被完整覆盖。

## 运行中的容器

```text
orbit-selfhost-worker-1 | orbit-selfhost:2d8eb4f6d501a6328945cb9d66f266cc547e9e82 | Up 2 minutes (healthy) | 3000/tcp
orbit-selfhost-web-green-1 | orbit-selfhost:2d8eb4f6d501a6328945cb9d66f266cc547e9e82 | Up 4 minutes (healthy) | 3000/tcp
orbit-selfhost-postgres-1 | postgres:18 | Up 4 minutes (healthy) | 127.0.0.1:5432->5432/tcp
orbit-selfhost-caddy-1 | caddy:2-alpine | Up 22 minutes | 0.0.0.0:80->80/tcp, [::]:80->80/tcp, 0.0.0.0:443->443/tcp, [::]:443->443/tcp, 0.0.0.0:443->443/udp, [::]:443->443/udp, 2019/tcp
orbit-selfhost-s3-1 | motoserver/moto:5.1.14 | Up 25 minutes | 127.0.0.1:9000->5000/tcp
```

blue 容器停止保留；没有运行 Mailpit 或 OCR 桩。Postgres、Moto 只映射 loopback。Web/worker 相同 imageId 与 release SHA、preview/local DB 证明见 `release-identity.json`。

## 交接与未完成

- **三张完整草稿未完成**：2/3 成功。现有 provider 每张至少两次请求，3 张至少 6 次，违反本批 5 次上限；不调整共享识别逻辑、不提高预算。第三张已 terminal_failed，不再把 batch ready_for_review 误报为识别通过。
- **公网 HTTPS 未完成**：需协调者核查东京实例主机上游 443 入站路径（云安全组/网络）；目前没有可用云控制面授权凭据可在本批修复。证书与隧道业务均已验证，不能替代公网可达性。
- **周无人值守恢复未完成**：私钥必须留本机，服务器仅公钥，需协调者确定在线密钥代理/人工持钥恢复的运维方式；本批不把私钥复制上服务器。
- 按 BRIEF，真 COS/IAM/真实备份桶验收待 COS 子账号密钥到位后由协调者切回复测，本批替身结果不能替代。
- 发现共享问题：密码重置独立 SMTP mailer 不经过通用 ORBIT_MAIL_REDIRECT_TO 策略（features/auth/password-reset-service.ts 的 mailer.send → password-reset-smtp.ts）。本批用用户本人测试账号及收件人保护控制范围；共享修复需对应负责人处理，未越界修改。
- 根 NEXT.md 超出本批限定目录，未自行修改；请协调者登记 selfhost-03 待验及上述剩余项。未推送。
- Bridge 交接：Web/API 运行 2d8eb4f6d，App 未改、DTO/API 契约未改；新入口公网尚不通，App 真机跨端业务未联验，不能标两端业务对齐完成。仅由协调者更新根台账。

报告位置：本机 `repos/orbits/deploy/selfhost/TRIAL-REPORT.md`；服务器 `/srv/orbit-selfhost/TRIAL-REPORT.md`。证据不含密钥；账号/env/本机私钥文件不进入 Git 或共享证据目录。
