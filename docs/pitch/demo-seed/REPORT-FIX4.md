# FIX4：林的联系人关系要点

## 执行与边界

- 仅写本地 `localhost:5432/orbit_demo_judge_20261202`。运行入口先校验目标库，脚本连接后再次核对 `current_database()`；只处理 `accounts.json` 中 U001 的 38 位联系人。
- 命令（工作目录 `repos/orbits`）：`node scripts/demo-judge/run.mjs fix4`。共运行三次：首次生成 10 条，第二次补齐其余 28 条，第三次只核对幂等性，0 次模型调用。
- `run.mjs` 只在 `fix4` 子进程传入 `.env.local` 中的 `DEEPSEEK_API_KEY`，并设置 `ORBIT_CONTACT_INSIGHT_GENERATOR=deepseek`；其余外发环境变量保持清空。`local-only.cjs` 只为该模式放行 `https://api.deepseek.com/chat/completions`，进程内第 4 次请求拒绝。脚本同时按本地账本已用次数限制后续批数。本次没有调用其他 AI、没有改产品代码、没有操作 git 或推送云端。
- GitNexus 对维护任务入口、初始化服务和演示脚本符号的 impact 返回 `UNKNOWN` 或未找到，不能据此判为低风险；随后查阅产品调用与存储代码，并限定改动在 `scripts/demo-judge/`。没有提交，所以不执行提交前图变更检查。

## 实际结果

| 项目 | 本地库核对结果 |
| --- | ---: |
| U001 联系人 | 38 |
| `lifecycleInitialization='ready'` | 38 |
| 新确认关系 | 3（田中 R036、佐藤 R037、周 R038） |
| 补入的缺失洞察行 | 28；首次维护任务另按近 7 天窗口补入 3 行 |
| `contact_insights(status='ready')` | 38 |
| `ai_usage_calls` 增量 | 3（`provider=deepseek`、`status=responded` 均为 3） |
| 第三次重跑 | 初始化 skipped 3、补行 0、批次 0、模型调用 0 |

关系确认走 `createRelationshipInitializationService.read/initialize`，分别记录田中的渠道合作、佐藤的 PoC 客户、周的投资交流目标，并由产品服务同时更新联系人、连接与关系生命周期记录。洞察缺行走产品 `insertMissingContactInsightRows`，生成走 `createContactInsightsMaintenanceTask` 和 `createContactInsightsRuntime`，生成结果写入产品 `contact_insights`；调用成本由产品账本写入 `ai_usage_calls`。首次只得到 10 条，是维护任务的自动缺行对账仅覆盖近 7 天；其余旧联系人随后用上述产品补行函数入队。两次生成分别用了 1 次和 2 次模型调用，总计 3 次，没有超过授权上限。

## 内容抽查

- 高桥 R028：关系要点为制造业客户引荐人；下一步为 12/5 前发日文概要并请求面谈。
- 刘佳宁 R021：关系要点为企业知识库产品互补的潜在渠道伙伴；下一步为确认客户边界和联合展台方案后谈渠道介绍。
- 田中 R036：关系要点为持有制造业客户、评估代理和共同提案的潜在销售渠道；下一步为 12/3 前发送日文方案、安全说明及报价。
- 对 38 条洞察的 `goal_relation` 和 `next_step` 全文检索“虚构”或“Demo”，命中 0。未手改模型输出。模型解析时丢弃了 5 条外来依据和 2 个不合规资料推测项；洞察仍成功生成。

## 凭据说明

预检时的一条工具命令意外把 `.env.local` 中的 **DeepSeek API key** 显示在工具输出中；没有写入文件或报告。应轮换该 key。`ORBIT_DEMO_JUDGE_PASSWORD` 没有输出或写入文件。
