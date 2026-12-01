# Codex FIX4：给林的 38 个联系人生成关系要点（已获用户授权调用 DeepSeek）

先读 `docs/pitch/demo-seed/COMMON.md` 和 `REPORT-FIX2.md` 第 10 项。其余硬规则不变（只写本地演示库、只改 scripts/demo-judge/、不改产品代码、不碰 git、不推云端）。

**本次例外：用户已授权为本任务调用 DeepSeek，上限 3 次模型调用**（预计 2 批 × 20 人）。超过就停，报告原因。不要调用其它任何 AI。

1. 用产品现有入口 `features/contacts/insights/maintenance-task.ts` 的 `runContactInsightsMaintenance`（或等价的产品生成函数），只针对林 U001 的联系人，在本地演示库生成联系人洞察。DeepSeek key 从 `repos/orbits/.env.local` 的 `DEEPSEEK_API_KEY` 读，只传给这一个子进程，不打印、不写文件（`run.mjs` 默认把它置空，需要单独放行这一个变量，其它外发变量仍置空）。相关的 generator 开关按生产设为 `ORBIT_CONTACT_INSIGHT_GENERATOR=deepseek`。
2. 那 3 位 `lifecycleInitialization='pending'` 的新联系人（田中、佐藤、周）：如果产品有「林确认关系目标」的数据形态，按交流事实补上（田中＝渠道合作、佐藤＝PoC 客户、周＝投资交流），让它们也能生成；做不到就说明。
3. 核对：`contact_insights(status='ready')` 数量、`ai_usage_calls` 增量、抽查高桥、刘佳宁、田中的洞察内容。洞察里如果出现「虚构」「Demo」等字样，报告出来（不要手改 AI 输出）。

写 `docs/pitch/demo-seed/REPORT-FIX4.md`。最终回答一句话总结（含实际模型调用次数）。
