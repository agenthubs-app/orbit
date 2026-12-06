# selfhost-01 验收记录

状态：基础设施代码已实现；产品全部入口自动投递、完整容器名片冒烟和生产切换条件未关闭。没有连接生产、读取生产配置/密钥目录、执行云端写入或远程部署。

## 已实现

- 显式 `ORBIT_RUNTIME_TARGET=selfhost` 分派；默认 SDK 参数/消息、原 Vercel cron 和 vercel.json 不变。
- 自建 PG SKIP LOCKED 队列：原保留期限、独立幂等窗口、租约续期与令牌 fencing、至少一次消费，单独 worker 复用五份处理函数。已逐字核对与 HEAD 的原 handler body 和 retry policy 一致。
- COS S3 私有 put/get/delete/list/签名 GET，原 key/历史 Blob URL 兼容；卡片中转复用原接口，token 在 selfhost 关闭。导出 ZIP 禁止覆盖与原 actor/path 校验保留。
- 小时维护的数据库会话锁、持久小时标记、失败重试；selfhost 常驻池 max4/事务3/queue3，默认 pool 不变。
- standalone Dockerfile（Node24；仓库已有依赖要求 >=24；selfhost 构建 heap5120MiB、cpus2）、蓝绿 compose/Caddy、worker 就绪检查、失败回退、备份/恢复/Neon导入/Blob复制准备脚本、环境变量名清单与 systemd timer。

## 验证与证据

证据均在本机 `/tmp/selfhost-01-*`，没有把构建日志、密钥或 harness 产物放进仓库。

| 项目 | 改前 | 改后 | 证据 |
| --- | --- | --- | --- |
| 指定相关现有测试（20 文件） | 57 pass / 0 fail / 52 skip | 57 pass / 0 fail / 52 skip | baseline-tests.log / after-tests.log；文件清单 tests.txt |
| event-ops cloud worker + ingest transport 补充测试 | 未单独跑前基线 | 11/11 pass；与20文件最终合跑68pass/0fail/52skip | supplemental-tests.log / final-tests.log |
| 新 selfhost 测试（实际本地 PG16 + Moto S3） | 无 | 17/17 pass / 0 skip | new-tests.log；单独 S3 实测 s3-integration.log |
| 原样 tsc -p tsconfig.build.json | exit2，9 个生成文件语法错误 | exit2，同样9错误，日志逐字相同 | baseline-tsc.log / final-tsc.log，cmp exit0 |
| 排除损坏生成目录的源码 typecheck | 未跑前基线 | exit0 | source-tsc.log / source-tsc.exit；临时 tsconfig 在 /tmp |
| compose config（生产结构、本地替身结构） | 无 | 通过（本地版本参数16） | compose.log / compose-local.log / compose-smoke-config.log |
| Caddy 容器实校验 | 无 | Valid configuration | caddy.log |
| 隔离 compose PostgreSQL + S3 + web + worker | 无 | web/worker/PG healthy；API200、静态CSS200；无效名片wake已ACK | compose-up.log / compose-app-up.log / compose-ps.json / container-smoke.log |
| selfhost Docker / TypeScript | 初轮OOM；后续构建上下文/类型声明缺项 | 基于起始HEAD+本批文件的最终构建通过，未关闭类型检查 | docker-build-isolated.log |
| maintenance 实际业务 pass | 空本地业务库 | 6 ok / 6 fail / 15 skip，未通过业务验收 | compose-app-logs.log |
| 五份 shell 语法/ShellCheck + 四脚本 offline dry-run | 无 | 全部 exit0；ShellCheck动态env/本地展开说明已标明 | 命令见 README；shellcheck-final.log；Blob offline plan 见 blob-plan.log |
| 加密备份执行/恢复 | 无 | 未完整验证；本机缺 gpg，local-only 尝试未到加密/上传阶段 | backup-local.log / gpg.log；脚本已增加依赖预检查 |

隔离 selfhost 镜像使用起始提交 `936e5bcfb` 加本批文件，避免混入本轮运行中另一会话改动的 UI。镜像 TypeScript 检查通过、静态页面51/51生成、standalone 镜像导出成功：`orbit-selfhost:selfhost-01-test`，image config `sha256:fea601b08b2f0d06bc8dd8177f2cbe17d08309085870a2eda78fdc8266572376`。日志 `/tmp/selfhost-01-docker-build-isolated.log`。

原样类型错误位于 `scripts/demo-judge/out/next/dev/types/routes.d.ts` 与 `validator.ts`，均非本批文件，没有越界删除/改写。排除目录后的源码检查不是原门禁通过。未跑无关全量测试；“约30个固定失败”是批次提供的历史信息，不能当成本轮全量基线。

新测试覆盖：并发相同幂等键仅投一份，ACK 后窗口仍有效，无键的显式业务重试投新消息；60s 等待、deliveryCount、延迟/过期、租约失效重投和旧消费者不能 ACK；维护锁并发不重入、完成小时不重复、失败可重试；S3 真正 HTTP 上传/流式读/拒绝覆盖/列举/签名GET/匿名403/删除/404，以及 mock 下异常透传、路径校验；原重试回调与 selfhost 公开回调隔离、上传中转模式与禁止 Blob token。

Docker 首次 Node22 构建在编译阶段 heap OOM，日志 docker-build.log；Node24、3GiB heap 已完成编译但 TypeScript 子进程再次 OOM；5GiB 复验完成类型分析后发现镜像已排除 tests，而原 build 配置仍检查依赖 tests 的评测脚本。已为 selfhost 建立限定运行时代码的独立 tsconfig（不关闭检查），最终复验见下方收尾。第四轮工作区构建还遇到另一会话未提交 UI 的类型错误，以及新 tsconfig 初版遗漏的认证类型声明；已补 types 目录，并以隔离源码的成功构建验证本批，不修改别人的 UI。当前工作区后续提交已推进，不能把起始版本的隔离构建宣称为最新全仓集成通过。原镜像里的 fontconfig 警告未导致 LQIP 步骤失败；没有修改 UI 或字体系统。MinIO DockerHub 拉取失败、Quay返回401；改为官方 Moto 测试镜像，生产仍使用 COS。

## GitNexus

绑定仓库 orbit（`/Users/li/work/orbit`），同一工作区，起始 HEAD `936e5bc`；初始索引 `aca2b4e` 落后87提交，已按 index-only 刷新，并在新增适配层后再次刷新。图的执行流生成有候选/深度预算限制，不能把未列出的业务链路判成不存在。

改前 impact：

- `resolveDatabaseRuntimeProfile` CRITICAL（676 impacted，4 direct）：`getConfiguredPlanMatchingRuntime`、`liveBackend`、`createConfiguredPostgresLiveRecordStore`、`createConfiguredTransactionalPostgresRuntime`；认证、同步、联系人及活动读链被间接影响。`runtimeKind` CRITICAL（238 impacted，1 direct）。
- `enqueueCardBatch` CRITICAL（62 impacted，6 direct）：queued wrappers、worker continuation；`publishEventOperationsWake` CRITICAL（46 impacted，4 direct）：cloud tick、repository/service 与 maintenance。
- `usesPrivateBusinessCardBlob` HIGH（28 impacted，3 direct）：getConfiguredIngestV2、batch image store、upload runtime；`createBusinessCardBatchImageStore` HIGH（25 impacted，5 direct）：卡片读接口、batch service、queue tick、v1 preparation。
- 私有图像/写入 journal 文件 MEDIUM；读取源、ZIP、上传 handler、配置发布器 LOW。
- HTTP 路由、next.config、若干动态调用投递函数 UNKNOWN：已文本核对 vercel.json 路由注册、密码重置 API、agent dispatch/service factory、封面 handler 及路由规则；零调用不作安全证明。

原始 impact 与 query 证据：`/tmp/selfhost-01-impact/`、impact-profile.json、impact-runtimeKind-summary.json、query.json。提交前 detect-changes scope=all（包含其他会话原有改动）首轮报告 46files/28symbols/7flows/HIGH，raw payload 无 partial/truncated；最终检查见收尾。其他会话的 UI/文档/tsconfig 改动不属于本批，不提交。

## 需要共享负责人/后续授权

- README 具名的 **8处条件、7个范围外文件**：v1/v2 名片 wrapper+journal wake、event-ops runtime/repository、agent factory、password reset API、maintenance configured-tasks。未获本批文件授权，未编辑；这些条件仍可阻止 selfhost 从产品操作自动投递。
- 协调者按范围更新 Bridge 台账：Web 基础设施适配；App HTTP/DTO 未改；本端提交见 git log；真实跨端业务与部署尚未联验。
- 未来授权后查 Neon PostgreSQL major，再填 POSTGRES_MAJOR；本次本地16不能证明生产版本。不得在未经核实的版本上导入生产备份。
- 将 Vercel 现有模块/feature/mail/encryption/policy 配置搬至服务器，新增 COS 与备份公钥/恢复私钥、domain/ACME；本批只列变量名，不读取真值。
- 仅新增队列表/去重表/调度表 DDL；未执行生产迁移。共享负责人审阅并在授权发布流程中执行。
- 未审计生产历史绝对 Blob URL；迁移脚本有离线只读查找 SQL，只有原 key/站内 API URL 和适配器读的历史 Blob URL可确认无需改写。直接浏览器 URL 的精确字段改写须另行审计，不能编造 SQL 更新。

## 工程偏离

按 BRIEF 允许选择自写小表+SKIP LOCKED：为了直接保留当前 SDK 的“按消息expiry截止、没有固定重试次数”、独立24h幂等窗口和现有 retry 动态等待，不引入另一套队列默认重试/清理策略。没有声称 pg-boss 不支持这些语义。相关风险由实际 PostgreSQL 并发/租约/幂等测试覆盖，尚不能替代真实业务端到端。

本地 S3 替身选择 Moto（MinIO镜像不可拉取），不是生产存储变更。没有做新的产品取舍。

## 容器验证边界与收尾

- 本地构建与启动使用假数据库密码、假S3凭据，AI凭据名检查为空（container-ai-env.log）；没有挂载个人HOME或生产环境文件。container-smoke.log 中的 `aiCalls:0` 不是调用计费仪表，实际证据是无效wake在业务验证前被丢弃、外部AI凭据未配置；没有用该数字证明名片AI流程完成。
- 队列冒烟只是无效wake的真实投递/轮询/ACK，不是名片上传→OCR→队列处理。完整名片产品链受7个范围外文件的8处条件限制，未完成。
- maintenance在仅准备队列表/空业务库时，实跑6失败、15跳过；日志明确包含 queue_unavailable/schema_missing 等，6个 generic error 未逐项查明，不能全部主观归因为缺schema。没有修范围外业务迁移或逻辑。调度锁/失败释放/小时去重的本地Postgres测试通过，不等于维护业务已通过。
- 本批自建Compose服务/数据卷与独立Moto容器已清理，临时PG已停止；证据日志保留在 /tmp。没有停止共享开发服务器。Docker测试镜像保留供复核。
- 最终提交仅包含本批文件；提交号以 git log 的 selfhost commit 为准，不推送、不部署。

最终图检查（提交前）：CLI scope=all 为103文件/300符号/40流程/CRITICAL，紧接的raw检查为105文件/304符号/40流程/CRITICAL（其他会话仍在编辑）；raw列出全部304符号，无 partial/truncated。证据 detect-final.log / detect-final-raw.json。暂存区精确69个本批路径，git diff --cached --check通过。全工作区CRITICAL风险未降级，不据此声明全仓集成通过。最终镜像manifest ID：`sha256:e7160f8c030a3caae8c181a6b611128a1864dbd8ab732acc25dc4dfec438eb30`。
