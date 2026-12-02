# ALG-B3 — 宽泛找人默认五位（2026-12-02）

## 已实现的范围

- 共用服务端 `rankPart` 决定联系人排序列表的默认人数，不改排序、阈值或响应字段。
- 宽泛判定使用理解层已落地的 `rank.basis` / `rank.within` / `readFilter.text`，以及既有排序代码识别的行业、角色、地区等硬条件。只有认识时间、认识渠道或泛目标（如拓展日本市场），没有具体候选条件时默认五位；行业、角色、候选地区、具体需求、具体主题或历史跟进条件仍默认三位。市场目标中的“日本”不等于候选人须位于日本。
- 非空且无法识别为泛目标／集合范围的结构化条件，保守保留三位；不是用联系人命中数量推断问法宽泛，也不靠姓名特例判断。
- 用户明确说出人数优先，包含两位、七位、十五人、twelve contacts 等；不再接受模型无依据填写的默认三位／五位覆盖用户数量。联系人范围内补复合数词解析，避免十五被旧解析器读成末尾的五；不改活动／待办解析。澄清续答保留原请求已经落地的人数。原有纯字段排序列表的条数规则保留。
- `writeAnswer` 原本已从同一 `ordered` 列表生成三语人数、引用和卡片，因此共用该链，不另加文案或响应字段。回归测试同时检查三语文案、引用、卡片顺序和首屏 `shown`。
- ALG-B2 回放入口增加 `--batch ALG-B3`，隔离证据／锁／账本，发送前逐 HTTP 强制 10 次 / US$0.2 预算；仅本机数据库、只读事务及 DeepSeek chat endpoint。

## 真实回放：有失败，不能判整批验收通过

命令：`node scripts/agent-eval/run-alg-b2.mjs --batch ALG-B3 --attempt final`。本机 `localhost/orbit_demo_judge_20261202`，38 联系人、58 笔记、9 待办，只读；没有改数据、重启服务或调用其他供应商。

| 问法 | 实际结果 | 验收 |
|---|---|---|
| 活动前就认识的人里，谁能帮我拓展日本市场？（E004） | 五位：何晓峰、吉田智子、木村真理、中村拓也、加藤亮；35 位过滤集合；引用和卡片一致 | 人数通过；中村第 4，刘佳宁未入前五，指定两人要求失败 |
| 活动前就认识的人里谁做制造业？（E004） | 木村真理、大野雄介、藤田惠，三位；引用和卡片一致 | 通过 |
| 谁能介绍日本渠道？ | 理解层返回 `contact.read + memo.read / list`，无 `fn.rank`；进入笔记摘要，候选列表为空 | 失败；未执行本批人数决策，不记为“三位”通过 |

共 **6 次真实 HTTP**，全部有用量回执：输入 **18,612**、输出 **3,898** token；按 ALG-B2 已记录峰时单价估算 **US$0.007213302**，预算账本上界同值。未重试抽取一个更好结果，也未把未知用量记零；该金额是回执估算，不是最终账单。剩余预算不构成继续重复付费采样的理由。

宽泛问法的刘佳宁和中村均获 `score=2`、`confidence=0.85`，但同档仍按既有规则次序排序。B3 前面还有何／吉田／木村／加藤，刘佳宁在第六位；ALG-B2 原记录中还有西村占前席，扩大到五位同样不足以保证刘佳宁出现。本批不改同档次序、不为指定姓名加权、不改置信度阈值。若验收要求必须包含这两位，需要协调者明确另批排序依据；人数变更本身已可独立交付。

已用同一只读测试库、录制的理解／判断响应、显式 35 位做离线排序检查（不是新增真实采样）：`recorded-ranking.json` 证实 ALG-B2 刘／中村为第 7／5，ALG-B3 为第 6／4，新增付费 HTTP 为零。首次离线入口因模块早于环境初始化加载，未创建 record access；改用既有隔离环境 wrapper 后完成，初次日志保留。

“介绍日本渠道”的路由形态不是本次人数改动产生：`rankDomainOf` 本批未改，证据没有 `functions.contact_result_count` / `fn.rank` 事件。修复缺失 `fn.rank` 的普通 list 分流属于后续路由范围，本批不扩大到该问题。

## 验证与证据

证据目录：`/Users/li/orbit-sprint-evidence/algorithm/ALG-B3/`。

- ALG-B2 基线：`ALG-B2/agent-v1-final.tap` 为 1259/1259、0 失败。B3 第一轮新增测试暴露默认三位、模型人数覆盖用户人数；初稿另有卡片字段名称、时间边界和行业夹具问题，分别保留 `count-before.tap` / `count-after.tap`，不将这些夹具失败归为产品回归。
- 修正夹具后 `count-final.tap` 11/11；补齐精确 E004 问法、渠道／时间范围、未知具体条件、显式七位和复合数词后，`targeted-final.tap` 为 23/23（包含 ALG-B2 回归与预算测试）。没有真实模型网络访问。
- 最终 `agent-v1-final.tap`：gate-lock 包裹完整 204 个测试文件（含子目录），**1275/1275、0 失败、0 跳过**；`types-final.log` 定向 TypeScript exit 0，`gates.log` 记录付费网络拦截 0 次。显式 `ORBIT_LIFECYCLE_TEST_DATABASE_URL` 与其他测试 URL 均指向本机 `orbit_test`，包含七条真实 PostgreSQL 用例。
- 之前逐文件进程隔离的完整组因重复装载过慢主动停止，只停止本批测试进程，保留 `process-isolation-*` 日志；该轮类型检查发现测试把只读卡片数组断言为可变数组，已移除多余断言。改用既有共享进程模式的中间轮为 1266 通过、7 跳过、0 失败（未传专用 lifecycle 测试库变量，且后加的两条复合数词测试尚未加载），保留 `with-skips-*` 日志。最终轮已覆盖全部这些缺项，不将中间停止／跳过说成通过。
- GitNexus 绑定 orbit `/Users/li/work/orbit`，本批工作树同路径。编辑前 `rankPart`（限定服务端文件）、`functionsNode` / 回放 `main` 的 impact 为 UNKNOWN，已按真实源码核对 `graph/build → functionsNode → rankPart → rankCandidates/writeAnswer` 及 wrapper → 回放 main；未将空调用集合当作无影响。同名测试 `rankPart` 查询报 CRITICAL，但目标不是服务端函数，不能拿它冒充服务端精确结果，也未把它降级为低风险。
- gate-lock 包裹 `analyze --index-only` 完成（670.1 秒），索引提交 `6c64eb47c`，246359 节点／1699443 关系；检查时其他会话已推进 HEAD 到 `21ecf2d67`。刷新后服务端 `rankPart/functionsNode/broadContactQuery` 仍 UNKNOWN。`graph-probe-names.json` 的直接图查询也只找到同名测试函数，未找到本批函数。
- 提交前结构化 `detect_changes(scope=all, repo=orbit, worktree=/Users/li/work/orbit)` 已重跑：`graph-precommit.json` 为 34 个变动文件／13 个符号／0 流程，未设置 partial/truncated。但列表没有本批符号，**不是本批无影响或低风险的证明**。早先 `graph-precommit-initial.json` 同样漏本批，不能当通过。索引报告还保留流程追踪预算截断和 FTS 构建失败（Function/Const/Property 索引缺失）；本批没有修改 GitNexus 或以降低门禁掩盖缺失。请协调者在共享工作树稳定后修复索引覆盖并复核；图覆盖验收保持未完成。

## Web / App 交接与边界

- 服务端版本：本批本地提交 SHA 见最终回执；基于 `4a08272fe` 开始。另一端只受返回数组长度影响，不需迁移／新字段／契约同步。
- 已读源码：Web NS `iorbit-cards.ts` 与 App `AgentAnswerBlocks.tsx` 都调用 `recordsShown`，按服务端 `block.shown` 显示；服务端完整候选卡 `CARDS_SHOWN_FIRST=5`。未发现这条候选展示链写死三位。`MENTIONED_SHOWN_FIRST=3` 属于提及记录小卡，首页历史／建议的三条截断也不是候选列表，不改。
- 未做 Web/App 登录态运行时联验；不能标跨端业务对齐完成。请协调者更新根算法／Bridge 台账，本批无根目录编辑权。
- 未推送、部署、生产写库／迁移／环境变更、未改前端或其他批次文件。
