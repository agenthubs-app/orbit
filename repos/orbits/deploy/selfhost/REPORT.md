# selfhost-02 验收报告

范围：自托管7文件8处接线、指定目录的 VERCEL* 运行时审计、本地端到端与加密备份/恢复。未连接 Vercel、Neon、orbit-tokyo、真 COS，未读取 `~/.orbit-secrets/`，未部署/推送/迁移生产，未调用付费 AI、未发真实邮件。

## 代码与版本边界

- 本批原始 HEAD：`ebcfe1db0ed092dc5319c0b0fee83d78d4e9addb`。第一轮干净类型/测试树来自 `480526b0d9522ee80722d44c0cbddab7856984d9`；最终已追加 `b627d4a54` 整合树加本批文件复核，353/353与tsc再次通过，维护为24 ok / 0 failed / 4正常skip。完整SHA见 integrated-source-head，未改文件的Git blob校验见 integrated-export-check.json。原始到480526b0d的后端目录差异只有界面mock fixture；最终整合树包含已提交AE-WEB2，lockfile相同；证据 `intervening-backend-files.txt` / `dependency-lock-comparison.exit`。
- 本地容器使用原始干净导出加本批后端改动，web 是 Next dev（Node24），worker 是同一冻结源码的独立进程。Linux 依赖来自上一批同锁文件依赖的独立 tools 镜像，保留了可重新 `npm ci` 构建的 e2e/Dockerfile。没有将工作区环境文件或其他会话 UI 改动装进容器。不是最新生产 standalone 镜像或 TLS/代理验收。
- 固定 PG18，实际 `PostgreSQL 18.7 (Debian 18.7-1.pgdg13+5)`；提供的 schema-only 129表导入成功，`migrate.ts` 加3张队列表，业务库共132表。schema SQL 未提交。
- 8处条件已启用 selfhost；数据库 profile 已在 selfhost-01 处理，本批核对 selfhost 优先、常驻参数不变。默认 Vercel 分支保留；`ORBIT_DEPLOY_ENV` / `ORBIT_RELEASE_SHA` / 可选 `ORBIT_REGION` 不要求伪造 VERCEL*。
- `deploy.sh` 把归档 commit SHA 作为 Docker build arg 写入镜像两阶段 ENV；运行时 env 示例不再用空 ORBIT_RELEASE_SHA 覆盖镜像身份。生产库 pin、邮件重定向、数据权利保护、fixture gate 与版本/ETag 都走平台等价 helper。

## 验证结果

全部证据位于本机 `/tmp/selfhost-02/`（本机对应 `/private/tmp/selfhost-02/`），产物/测试密钥不提交。

| 项目 | 改前/初始 | 最终 | 证据文件 |
| --- | --- | --- | --- |
| 指定相关组 + 原 selfhost 测试（真实PG18/S3） | 初始化完整后174 pass / 0 fail / 0 skip | 与其他受影响测试、新增3例合并：353 pass / 0 fail / 0 skip | baseline-pg-ready-tests.log / final-tests.log、对应 .exit=0；最终整合复跑 integrated-tests.log / integrated-tests.exit=0；final-tests.txt |
| 其他受影响现有测试 | 148 pass / 0 fail / 31可选数据库场景skip | 合并组中已全部启用、零skip | baseline-affected-ready-tests.log / final-tests.log |
| 收尾补查：发信消费者、请求日志、计划fixture | 独立PG18复跑34 pass / 0 fail / 0 skip | 同4文件加新增部署测试37 pass / 0 fail / 0 skip（新增3例与主组重复，不重复累计） | baseline-extra-pg-tests.log / extra-pg-tests.log、对应 .exit=0；extra-tests.txt |
| 干净导出树 `tsc -p tsconfig.build.json` | exit0 | exit0 | baseline-clean-tsc.log / final-clean-tsc.log / integrated-clean-tsc.log、对应 .exit=0 |
| 新增部署语义测试 | 无 | 3/3：平台变量优先级、生产围栏/邮件/删除保护、SHA与两类ETag失效 | deployment-tests.log；也包含于353例 |
| 名片完整链 | 私有S3写入与图片路由字节一致，但PG队列0条，按预期断言失败 | 鉴权上传→PG队列4条→worker OCR桩→同一item extracted、批次ready_for_review、姓名回读一致 | card-baseline-final.log / card-baseline.json / card-upload.log / card.json / card-completed.log / card-completed.json / ai-stub.jsonl |
| 密码重置 | 原入口只对 VERCEL 开队列 | HTTP202→真实PG消息→worker ACK→Mailpit实际收到，链接使用 ORBIT_PUBLIC_ORIGIN | password-reset-request.log / password-reset-queued.json / password-reset-delivered.log / password-reset-delivered.json |
| 活动封面 | 存储能力已在上一批准备 | 登录创建测试主办资料/活动→上传→站内流式642字节与S3对象完全相同，匿名S3为403 | cover.log / cover.json |
| 手动维护与小时去重 | 上一批6失败；本批启用入口后又发现迁移历史缺失 | 最终整合树24 ok / 0 failed / 4正常skip（原27项版本23 ok）；当前小时已成功时两次调度均false、不重复执行 | maintenance-manual.log / maintenance-integrated.log / maintenance-pass.json；原始排错见下表 |
| worker SIGKILL/重启 | 无业务正例 | 真实租约自然到期后，原任务 aba2b9ec… attempts 1→2、ACK，同一item抽取草稿回读成功；exit137非OOM | crash-upload.log / crash-capture.log / crash-killed-state.json / crash-lease-before.json / crash-lease-after.json / crash-verify.log / crash-draft.log |
| 备份/恢复真实执行 | 上一批缺GPG，未到加密/上传 | 最终脚本直接执行，无CLI shim：PG导出快照→GPG加密→Moto daily/weekly→临时库恢复→132表行数一致→删临时库，exit0 | backup-final.log / restore-final.log、对应 .exit=0；schema-data初轮日志另存 |
| 本地网络边界 | 无 | web/worker 仅内网，外部测试网地址返回ENETUNREACH；固定TCP gateway仅转发4个服务端口 | network-isolation.log / e2e-compose-final.log |
| shell/compose/offline命令 | 上一批脚本 | bash语法通过；4脚本dry-run均无远程连接；compose解析通过 | *-dry-run.log / e2e-compose-final.log / shellcheck.log |

使用仓库测试入口 `node scripts/run-node-tests.mjs <指定文件…>`，包含 CSS stub 与付费 AI boundary。最终组开启的本地 URL 仅为 127.0.0.1:55482 的 `orbit_cutover_test_20260917` / `orbit_selfhost_01_test`，S3 为127.0.0.1:59082。整组测试/完整类型检查/索引刷新均按 heavy 通道串行等待；没有取消排队或重启共享开发服务器。

初始工作区的原样 tsc 有9个既有 `scripts/demo-judge/out/next/dev/types` 语法错误，未改这些范围外生成物；干净树前后均通过。额外测试初轮遗漏 CSS preload，以及新建专用测试库缺 public.orbit_records 的失败均保留日志；使用仓库 runner、运行现有本地表迁移后重跑通过，不归为产品回归。

## 维护失败归因与 schema-only 初始化

上一批6个 generic error 均在独立空本地库逐项复现，不凭空推断。证据 `maintenance-empty-diagnosis.log`；完整结构库逐项结果 `maintenance-baseline.log`，最终 `maintenance-pass.json`。

| 原失败任务 | 实际错误 | 完整结构与最终结果 |
| --- | --- | --- |
| canonical_reminder_dispatch | 42P01 orbit_records不存在 | ok，0失败 |
| agent_run_retention | 42P01 orbit_records不存在 | ok，0失败 |
| host-notice-delivery | 42P01 event_host_notice_outbox不存在 | ok，0失败 |
| host-event-auto-archive | 42P01 event_ops_events不存在 | ok，0失败 |
| agent_automation_dispatch | 42P01 agent_automation_due不存在 | ok，0失败 |
| read_cost_rollup | 42P01 orbit_read_cost_reconciliation不存在 | ok，0失败；无Neon API配置，不发云端查询 |

schema-only 不含迁移台账数据：名片首次使用报42P07 bc_ingest_batches已存在；启用event-ops redispatch后又暴露 event_ops_events、invite_codes、event_assessments 重复建表，影响5个维护项。证据 `maintenance-enabled-diagnosis.log`。

本地 seed 在独立参照库运行现有迁移，验证名片/活动运营/邀请码/活动评估的必需列、约束、索引均已存在且定义一致，保留其他模块的加法结构，才补测试库缺失的历史记录。第一次名片比对7表、5条历史；推广后的模块比对14表、补22条，之后再次运行原迁移校验 checksum。证据 `ingest-schema-comparison.json` / `schema-only-comparison.json` / `seed-all-ledgers.log`；参照库已删除。没有改业务迁移或在生产盲填版本。迁入真实数据时须保留原迁移历史，不使用此fixture操作替代生产数据迁移。

最终4个skip为3个计划日任务 `done_today` 与未配置本地push的 `push_token_key`；不是 schema_missing / queue_unavailable 或未解释失败。手工维护实际执行了完整 pass；随后小时调度返回false是已有成功标记的去重验证。

## VERCEL* 全量审计

范围：app/、features/、shared/、proxy.ts、auth.ts、next.config.js；lib/不存在。改前34个运行时读取位置，原始扫描 `vercel-audit-before.txt`，改后扫描 `vercel-audit-after.txt`。字段名字符串/注释/类型也检查，未把注释算成运行时读取。a=队列/存储/调度；b=生产环境策略（另具名记录纯日志位置元信息，不把region当生产标志）；c=站点地址；d=版本/提交；e=仅构建/测试。

| 文件（改前行 → 当前行） | 原变量 | 分类 | 处理 |
| --- | --- | --- | --- |
| `app/showcase/layout.tsx:8` → `8` | VERCEL_ENV | b | 完整环境传给 visibility gate；production/preview 判定由平台等价 helper 处理。 |
| `app/showcase/visibility.ts:5` → `5` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `app/telemetry/web/route.ts:32` → `33` | VERCEL_REGION | b（日志位置） | selfhost 使用可选 ORBIT_REGION；未配置仍无区域值，默认 Vercel 变量不变。 |
| `shared/storage/database-runtime-profile.ts:54` → `54` | VERCEL | a | selfhost-01 已处理；本批核对优先 selfhost，保留 Vercel fallback。 |
| `features/acquisition/business-card-batch-service.ts:649` → `650` | VERCEL | a | 已扩展 selfhost 启用条件；默认 Vercel 条件保留。 |
| `shared/storage/live-database-config.ts:33` → `34` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `shared/observability/request-timing.ts:65` → `66,136` | VERCEL_REGION | b（日志位置） | selfhost 使用可选 ORBIT_REGION；未配置仍无区域值，默认 Vercel 变量不变。 |
| `shared/observability/request-timing.ts:135` → `66,136` | VERCEL_REGION | b（日志位置） | selfhost 使用可选 ORBIT_REGION；未配置仍无区域值，默认 Vercel 变量不变。 |
| `features/acquisition/storage/business-card-batch-image-store.ts:45` → `45` | VERCEL | a | selfhost-01 已处理；本批核对优先 selfhost，保留 Vercel fallback。 |
| `features/acquisition/storage/business-card-private-blob-store.ts:53` → `53` | VERCEL | a | selfhost-01 已处理；本批核对优先 selfhost，保留 Vercel fallback。 |
| `features/acquisition/business-card-ingest-v2/configured.ts:57` → `58,77` | VERCEL | a | 已扩展 selfhost 启用条件；默认 Vercel 条件保留。 |
| `features/acquisition/business-card-ingest-v2/configured.ts:76` → `58,77` | VERCEL | a | 已扩展 selfhost 启用条件；默认 Vercel 条件保留。 |
| `features/redesign-contracts/app-version-live.ts:40` → `41` | VERCEL_GIT_COMMIT_SHA | d | selfhost 使用 ORBIT_RELEASE_SHA；Vercel 保留原变量；显式 ETag override 顺序不变。 |
| `features/operations/maintenance/configured-tasks.ts:59` → `61` | VERCEL | a | 已扩展 selfhost 启用条件；默认 Vercel 条件保留。 |
| `features/notifications/canonical-reminder-wake.ts:327` → `327` | VERCEL | a | selfhost-01 已处理；本批核对优先 selfhost，保留 Vercel fallback。 |
| `features/agent/runtime/service-factory.ts:204` → `205` | VERCEL | a | 已扩展 selfhost 启用条件；默认 Vercel 条件保留。 |
| `app/i/_landing/design-fixture.ts:10` → `11` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `app/api/tasks/plan-aware-conditional-read.ts:48` → `49` | VERCEL_GIT_COMMIT_SHA | d | selfhost 使用 ORBIT_RELEASE_SHA；Vercel 保留原变量；显式 ETag override 顺序不变。 |
| `features/events/host/cover-image.ts:139` → `139` | VERCEL | a | selfhost-01 已处理；本批核对优先 selfhost，保留 Vercel fallback。 |
| `features/events/event-operations/queue.ts:104` → `104` | VERCEL | a | selfhost-01 已处理；本批核对优先 selfhost，保留 Vercel fallback。 |
| `features/events/event-operations/runtime.ts:58` → `59` | VERCEL | a | 已扩展 selfhost 启用条件；默认 Vercel 条件保留。 |
| `features/events/event-operations/repository.ts:407` → `408` | VERCEL | a | 已扩展 selfhost 启用条件；默认 Vercel 条件保留。 |
| `app/api/auth/password-reset/request/route.ts:14` → `15` | VERCEL | a | 已扩展 selfhost 启用条件；默认 Vercel 条件保留。 |
| `app/(app)/app/layout.tsx:44` → `45` | VERCEL_GIT_COMMIT_SHA | d | selfhost 使用 ORBIT_RELEASE_SHA；Vercel 保留原变量；显式 ETag override 顺序不变。 |
| `features/account/data-rights/storage/configured.ts:8` → `9` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `app/api/_shared/conditional-read.ts:54` → `55` | VERCEL_GIT_COMMIT_SHA | d | selfhost 使用 ORBIT_RELEASE_SHA；Vercel 保留原变量；显式 ETag override 顺序不变。 |
| `features/events/journey/landing-events.ts:109` → `110` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `features/account/data-rights/purge/local-gate.ts:34` → `35` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `features/account/data-rights/images.ts:53` → `53` | VERCEL | a | selfhost-01 已处理；本批核对优先 selfhost，保留 Vercel fallback。 |
| `features/account/data-rights/access-policy.ts:54` → `55` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `app/api/version/route.ts:5` → `6` | VERCEL_DEPLOYMENT_ID | d | selfhost 使用 ORBIT_RELEASE_SHA；Vercel 保留原变量；显式 ETag override 顺序不变。 |
| `features/mail/transactional/index.ts:33` → `34` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `app/(app)/app/contacts/new/_add/import-design-gate.ts:14` → `15` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |
| `app/(app)/app/contacts/new/_add/scan-design-fixture-gate.ts:7` → `8` | VERCEL_ENV | b | selfhost 使用 ORBIT_DEPLOY_ENV；未选 selfhost 时仍读取 VERCEL_ENV；原 NODE_ENV 条件保持。 |

集中等价读取位于 `shared/runtime-target/index.ts`：selfhost 分别读 ORBIT_DEPLOY_ENV / ORBIT_RELEASE_SHA / ORBIT_REGION，否则原样读 VERCEL_ENV / VERCEL_GIT_COMMIT_SHA / VERCEL_REGION。应用版本接口自己的 VERCEL_DEPLOYMENT_ID fallback 保留。普通覆盖项 ORBIT_READ_ETAG_VERSION 的优先级不变。

c：指定范围没有 VERCEL_URL / VERCEL_PROJECT_PRODUCTION_URL 读取；沿用已有 ORBIT_PUBLIC_ORIGIN，已在真实重置邮件中核对 `https://selfhost.local.test/…`。未发现其他 VERCEL_GIT_* 或 VERCEL_OIDC_TOKEN 运行时读取。auth.ts、proxy.ts、next.config.js 无 VERCEL* 读取；cookie secure 的既有 URL/NODE_ENV 规则未改。e：原扫描中的其余命中是注释/类型；本批 e2e/preload.mjs 另有测试专用 VERCEL/VERCEL_ENV 检查，仅为拒绝伪造平台标志，不是生产读取路径。

## 命令与证据复跑

完整准备和逐步命令见 e2e/README.md；本批外部变量为：

```sh
export SELFHOST_SOURCE_DIR=/tmp/selfhost-02/runtime-source
export SELFHOST_EVIDENCE_DIR=/tmp/selfhost-02
export SELFHOST_ENV_FILE=/tmp/selfhost-02/e2e.env
# 以下均使用 -f deploy/selfhost/e2e/compose.yml，与默认生产compose分离。
docker compose -f deploy/selfhost/e2e/compose.yml exec -T postgres psql -U orbit -d orbit_selfhost_02 -v ON_ERROR_STOP=1 < /private/tmp/claude-501/s/697486968379/scratchpad/schema/prod-schema.sql
docker compose -f deploy/selfhost/e2e/compose.yml run --rm --no-deps web node --import tsx deploy/selfhost/migrate.ts
docker compose -f deploy/selfhost/e2e/compose.yml run --rm --no-deps worker node --import tsx deploy/selfhost/e2e/seed.ts
node deploy/selfhost/e2e/exercise.mjs upload-card
node deploy/selfhost/e2e/exercise.mjs check-card
node deploy/selfhost/e2e/exercise.mjs reset
node deploy/selfhost/e2e/exercise.mjs check-mail
node deploy/selfhost/e2e/exercise.mjs cover
docker compose -f deploy/selfhost/e2e/compose.yml run --rm --no-deps worker node --import tsx deploy/selfhost/e2e/maintenance.ts
# crash.mjs capture/verify + SIGKILL 的顺序见 e2e/README.md。
```

备份使用本机安装的真 gpg/aws/GNU date、临时 cv25519 加密子密钥，GNUPGHOME单独chmod700；`backup.env` 只含本地假值，COS_ENDPOINT改为127.0.0.1:59082。最终两次命令为：

```sh
PATH="/opt/homebrew/opt/coreutils/libexec/gnubin:$PATH" \
SELFHOST_ENV_FILE=/tmp/selfhost-02/backup.env \
SELFHOST_COMPOSE_FILE="$PWD/deploy/selfhost/e2e/compose.yml" \
GNUPGHOME=/tmp/selfhost-02/gnupg bash deploy/selfhost/backup.sh --execute
# 同一环境、S3容器不重建：
PATH="/opt/homebrew/opt/coreutils/libexec/gnubin:$PATH" \
SELFHOST_ENV_FILE=/tmp/selfhost-02/backup.env \
SELFHOST_COMPOSE_FILE="$PWD/deploy/selfhost/e2e/compose.yml" \
GNUPGHOME=/tmp/selfhost-02/gnupg bash deploy/selfhost/restore-drill.sh --execute
```

最初恢复试跑与本地网络重配重叠，S3短暂不可达，未计通过；修正为独立固定网关并按顺序重跑后通过。早期仅改compose选择路径的CLI adapter试跑日志单列，最终日志不使用该adapter，更没有用本机文件夹模拟S3或伪造pg_dump/restore。

## 图分析与提交边界

绑定 orbit（/Users/li/work/orbit，同一工作区）。改前具名 impact 的调用者包括 v1/v2 queued wrapper/上传 handlers/worker tick、活动运营service与repository、agent入口、production数据库装配等。风险按工具原始 risk 报告，不用 riskSharedAxes 降级。完整重查通过 `IMPACT_MAX_CHUNKS=3000`、足够大的limit消除查询 enrichment cap / pagination partial；原始结果在 impact/full-*.json，摘要 graph-full-summary.log。大量跨域调用与流程使多个入口为CRITICAL；Next自动路由、shell脚本、部分未映射fixture的UNKNOWN已结合路由文件/脚本入口/源码调用核对，不以零调用证明无风险。

初次刷新受系统内存争用终止后转 heavy 串行；一次增量刷新完成但FTS出现 Invalid UTF-8，且新提交使快照落后。最终强制重建与提交前 scope=all 检查结果：强制重建exit0，FTS profile=full、graph/FTS均available（index-final.log）；scope=all预检51文件/294符号/85流程/CRITICAL（detect-before-stage.json）；暂存后复查风险仍为CRITICAL，raw无partial/truncated，CLI同样exit0；精确统计随其他会话工作区变化，最终值见 detect-final.json / detect-final-cli.log。索引标记7b1e10de6，期间HEAD已推进到b627d4a54；本批可执行源码与索引记录的内容hash匹配，env示例未入图、文档后续更新单列，见index-content-check.json。不把提交号落后误称内容一致以外的全仓证明。全工作区包含其他会话改动；不把全工作区风险误称本批独有，也不把有预算限制的流程未列出视为不存在。

维护任务文件曾含另一会话AE-WEB2未提交内容；本批隔离验收只覆盖本批两处接线，未覆盖/夹带其他会话改动。AE-WEB2随后由其所属提交 `60c4297f6` 收口，当前本文件相对HEAD只剩selfhost import和queueAvailable条件；整合树另实跑28项维护，新增共享项同样成功。本批按路径提交，仅包含本批文件，Co-Authored-By按规则。

本批没有产品/设计取舍，未改UI、契约或App。Bridge台账由协调者登记。本地验证与上线前真实服务/TLS/跨端验收的边界见 README 最后一节。

本地资源收尾：本批compose容器、网络、PG/依赖数据卷已 down -v；收尾补跑仅重建独立PG和本地网关，完成后再次 down -v（cleanup-extra-pg.log）。临时GPG agent/keyring已删除，日志/结构比对/队列与Mailpit证据保留，见 cleanup-compose.log / cleanup.log。未停止共享Web/App服务器。
