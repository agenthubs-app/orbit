# IL-B0a · 仓库侧交接

范围：`deploy/selfhost/**`、`next.config.js` 的 compress 开关、数据库运行档及其测试。未登录服务器、未部署、未改生产 env/数据库、未调用付费 AI。未修改 App、业务路由、proxy 或共享契约。

## IL-B0a-finish 续验（2026-12-07）

仅新增协调者指定的 www → apex 跳转及其验证/文档；上一轮压缩、静态发布、keep-alive、连接池实现未改。Caddy 显式接收 HTTP/HTTPS 的 www 主机名并以 301 转到 HTTPS 主域名，`{uri}` 保留路径与查询参数。README 已同步 DNS/证书前提、上线顺序与不跟随跳转的 curl 验收命令。

续验证据：`/tmp/orbit-il-b0a-finish/`。

| 检查 | 修改前 / 首轮 | 修改后 |
|---|---|---|
| www 首跳 | 原 Caddyfile：HTTP 308 仍指向 www，新增 301 断言失败；`gateway-before-fixed/` | HTTP/HTTPS 均为 301，Location 精确保留 `/app/events/a%20b?tab=all&lang=ja`；`gateway-after/` |
| 原网关行为回归 | 沿用上一轮通过记录 | 主域名 HTML/API zstd/gzip、HEAD zstd、静态 br/zstd/gzip/immutable、缺文件 404、切槽旧 chunk、回退新 chunk、15 并发读取及解压断言全部通过；`gateway-after.log` |
| 数据库 profile 与静态/Next 配置定向测试 | 上一轮对应组合通过 | 7/7；`targeted-tests.log` |
| shell 语法 | 本轮无新增语法基线 | `bash -n` 通过；本轮宿主未安装 shellcheck，不将上一轮 shellcheck 结果冒充本轮重跑 |
| selfhost 专用 tsc | 上一轮因磁盘门槛尚未启动 | heavy 通道排队约 12 分钟、空间恢复后启动；`npx tsc -p deploy/selfhost/tsconfig.json --noEmit --incremental false` exit 0；`tsc-selfhost.log` / `.exit` |
| build tsc | 上一轮 exit 2，范围外生成文件的 9 个语法错误 | `npx tsc -p tsconfig.build.json --noEmit --incremental false` 仍 exit 2；`tsc-build.log` 与上一轮 `/tmp/orbit-il-b0a/tsc-before.log` 经 cmp 逐字相同，无新增诊断。语法错误阻止完整类型验收，不标全量通过 |
| GitNexus 刷新 | 上一轮不完整索引 | 同一 heavy 通道运行 `analyze --index-only`，工具自动转为全量恢复重建。约 11 分钟后磁盘仅余约 141 MiB，为避免写满，中止本批 analyzer PID 44585（SIGTERM），父命令 exit 1；未删除共享索引。`index-refresh.log` / `.exit`、`resource-abort.log`。按 finish 说明，刷新未成功不阻塞提交 |

TLS fixture 改用 Caddy 自动本地 CA 的 `.localhost` 域名与隔离随机 HTTPS 端口；只在测试客户端跳过本地 CA 信任校验，生产验证命令不跳过证书校验。首轮 fixture 用 IP 作为 TLS SNI 导致握手失败（`gateway-before.log`），已纠正为匹配域名后再取得上述有效的修改前基线。所有本批隔离容器、卷和合成静态目录均由测试 trap 清理，未创建完整构建目录。

GitNexus 绑定 `orbit` / `/Users/li/work/orbit`；初始索引为 `756b95f`，落后于当前 HEAD，并标有 `incremental-in-progress`。Caddyfile 和 shell 测试的 impact 均 UNKNOWN/未找到，已用源码确认 compose 挂载与测试调用关系，未视为低风险。刷新前 detect-changes 扫到共享工作区 59 文件/26 符号；刷新中止后已执行要求的 `node .gitnexus/run.cjs detect-changes --scope all --repo . --limit 10000`，另直接读取同一 GitNexus backend 的原始结果：67 文件/50 符号、零流程，无 partial/truncated 标记，但本批符号映射为零。其他会话的 App/UI 变更不归本批；这仍是索引未解析本批，不是低风险或可信图验收通过。证据为 `detect-all-after-refresh.log`、`detect-all-raw.json`。本轮仅改 README/Caddyfile 与新增指定验证；上一轮运行档等已存在 diff 经核对保持不变。

提交前已核对 `git diff --cached`，仅含上一轮清单中的 17 个 IL-B0a 文件，无 App、B0b 或其他会话文件。staged 图检查原始结果也是 17 文件、零符号/零流程（无 partial/truncated 标记），同样按未解析记录，证据 `detect-staged-raw.json`。提交使用 finish 说明指定的消息与 Co-Authored-By，提交号以 Git 记录为准。

协调者仍需更新根 NEXT.md（本批目录外），跟进既有 WEB-13 的索引可信性，以及 build tsc 的既有生成文件错误；再按 README 同步/发布与完成生产及跨端验收。本批未推送、未部署。

## 上一轮 IL-B0a 记录（历史，收尾状态以本节上方续验为准）

### 已完成

- Caddy 动态 `encode zstd gzip`；`/_next/static/*` 直接从只读目录返回 br/zstd 预压文件，成功文件 immutable 一年，缺失文件 404 不带长期缓存。
- Node 24 镜像构建时生成 `.br`/`.zst`；发布前检查路径冲突、保留按 release 的完整目录，并只追加 merged 文件，旧页面 chunk 和回退版本均保留。
- Next 仅 selfhost production 设 `compress:false`；默认 dev/其他部署不变。standalone 的实际模板源码确认读取毫秒制 `KEEP_ALIVE_TIMEOUT`；镜像默认和 env 模板均为 130000，Caddy 上游为 120s。
- selfhost 普通池 4→12、事务池 3→5；其他运行档和覆盖规则不变。发现多个独立缓存池及 LangGraph 默认池，按每进程 83 × 蓝绿+worker 3 + 迁移池 3 = 252 计算。默认 PG 100 不够，compose 设 300，预留 32，`252 < 268`。详细源码清单、适用假设和机器内存限制见 README。
- README 给出同步文件、持久配置备份、先扩 PG 后启用大池、导入旧蓝绿静态、recreate Caddy 挂载、验证和完整回退顺序。扩大 PG 会重启数据库，已明确维护窗口要求。

## 验证与证据

原始证据位于本机 `/tmp/orbit-il-b0a/`，没有把日志/临时文件写入 app 仓库。

| 检查 | 修改前 / 首轮 | 修改后 |
|---|---|---|
| 数据库运行档、configured store、pool reuse、transactional 定向测试 | 11/11 | 相关组合含新增静态/Next 配置回归 14/14；`tests-before.log` / `tests-after.log` |
| selfhost identity、生产保护、版本/ETag | 本轮无修改前运行 | 3/3；`deployment.log` |
| Node 24 上运行静态发布与 Next 配置测试 | 新增测试 | 2/2；`node24.log`（重复验证同一套新测试，不叠加计数） |
| 磁盘写满与同 release 重试 | 用真实 64 KiB tmpfs 写入 2 MiB 文件，触发 ENOSPC | 现有 fs.copyFile 清理失败目标，releases/merged 均无半文件；改为小文件后同 release 重试通过。`disk-full-before.log`。实测推翻了需要额外原子发布层的假设，未为该假设改动发布逻辑 |
| 原 Caddyfile + 无压缩合成上游 | zstd 缺失符合原配置；`gateway-before/` | 真实 Caddy + 仓库新配置：HTML/API GET zstd、gzip，已知长度 HTML HEAD zstd；静态 br/zstd/gzip、immutable，浏览器同时声明三种编码时优先 br；切绿后旧 chunk 200；回蓝后新 chunk 200；15 并发读取及解压校验全通过。`gateway/`、最终扩充套 `gateway-final-retry/` / `gateway-final-retry.log` |
| 首轮网关测试 | GET 压缩已通过，HEAD 未提供长度导致编码断言失败；`gateway-first/` | 为已知长度合成响应补 Content-Length 后通过；流式 HEAD 无长度时改用 GET 验收的说明已写入 README，不强制压缩小响应 |
| 扩充网关套启动 | Docker Compose 一度尝试拉取本地测试镜像并被 registry 拒绝；`gateway-final/compose.log` | 复核本地镜像仍存在，未改镜像/配置，重试整套通过；`gateway-final-retry/` |
| 部署入口归档/SSH stdin/同 SHA 重试/持久配置 | 本轮无修改前运行 | nested + standalone 均通过，SSH/Docker 全为测试桩，无远程操作；`archive.log` |
| shell / compose / lint | shellcheck 首轮指出测试循环变量未用 | 修复后 shellcheck、bash -n、Next 配置 ESLint 通过；假 env 解析生产 compose，确认静态只读挂载和 PG 300；`shellcheck.log`、`compose/config.json` |
| PostgreSQL | compose 原未指定，默认 100 | 隔离 PostgreSQL 18 启动新参数后 SHOW max_connections=300，superuser_reserved_connections=3；`pg-budget.log` |
| 定向 tsc | 本轮无修改前运行 | 运行档及其测试 exit 0；`tsc-profile.log` |
| selfhost 专用 tsc | 已通过 heavy 通道提交执行请求 | 尚未启动：先排队约半小时，后磁盘低于 6 GB 阈值；队列保留，未取消 |
| `tsc -p tsconfig.build.json` | 预检在 heavy 通道排队后才启动，已包含本批改动，不能冒充修改前基线 | exit 2，9 个语法错误全部来自本批未修改的 `scripts/demo-judge/out/next/dev/types/{routes.d.ts,validator.ts}`；`tsc-before.log`。没有在本批范围外清理这些生成文件 |

网关成功日志中的 `curl: (52)` 来自启动阶段 readiness 的重试，不在正式验证/15 并发请求中；正式验证通过响应头与解压后的完整 body 断言。

## GitNexus

绑定 orbit，工作区 `/Users/li/work/orbit`。修改前图调用包括 query/context/impact；数据库 profile 的 impact 返回 CRITICAL，已在修改前明确提示。其直接消费者覆盖 configured store、事务存储、计划匹配、selfhost 队列等；源码还确认计划主池消费者。深度 3 首次带 partial 且有异常符号路径，未当作通过；深度 1 重跑得到 6 个直接影响项，仍为 CRITICAL。PROFILES/Next 配置为 UNKNOWN，shell/compose/Caddy/Dockerfile 未被图解析，已补源码和真实最小环境验证，未将零调用当作未使用。

`detect_changes(scope: all)` 和 staged 原始结果存 `detect-{all,staged}-raw.json`。早期本批映射包括 nextConfig、PROFILES/selfhost 和 README；共享工作区其他会话的计划 UI 修改不归因本批。后续重跑虽没有 partial/truncated，但 staged 的 17 文件映射为 0 符号；补查 context 时，resolveDatabaseRuntimeProfile 被错配到 App 测试路径，关系中出现 NUL/乱码（`context-profile-current.json`）。这个零是未解析，不是低风险或门禁通过。新增部署脚本另有源码、Node 24、磁盘故障及 Caddy 实验验证；共享图索引异常需协调者处理，不能在本批修改 GitNexus 实现。索引刷新仍保留在 heavy 队列，因磁盘不足尚未启动。

## 协调者待办与未验范围

- `NEXT.md` 在本批允许目录外：请登记 IL-B0a 为待验并填本批提交号，按根规则单独提交；本批不改根台账。
- 按 README 维护窗口流程同步持久 Caddy/env/挂载、扩大 PG 并发布新镜像；本批不操作服务器。
- 本批最小环境是合成蓝绿上游，不是完整应用镜像构建；真实 Next 页面/API、生产内存峰值、PG 实际连接峰值、长时间 keep-alive、部署后 RUM/性能重量和 App 联验由协调者执行。15 并发结果仅证明本地网关行为，不代表生产数据库负载或业务对齐完成。
- 全量构建 tsc 的生成文件语法错误需要相应会话处理；不得把本批定向 tsc 通过说成全量通过。
- heavy 队列曾由其他构建占用约半小时，随后本机磁盘仅剩约 1 GB，低于 gate-lane.sh 的 6 GB 阈值；共享 `.gitnexus` 约 9.6 GB，另一批构建目录约 2.3 GB，本批证据约 644 KiB。保留验证队列，未越界删除共享文件；需协调者释放空间后继续 selfhost tsc 与索引刷新。当前图错配问题也需在根 NEXT 的既有 WEB-13 中跟进。
- 收尾时磁盘约 4 GB，仍未达门槛。代码、文档和可独立运行的本批测试均已完成；只剩依赖该资源的两项检查及其后的提交，没有其他独立实现事项。**尚未提交**，不得将本批标为已验收。释放空间后继续现有队列，补可信图检查，再按批次指定消息仅提交本批 17 文件。
