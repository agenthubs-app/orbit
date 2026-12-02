# ALG-B — iOrbit 找人（2026-12-02）

范围：算法问题 #12、#6、#5、#7；服务端与同目录测试。本端版本为包含本文的 ALG-B 本地提交（最终回执给出 SHA）。不变更响应契约；Web/App 共用服务端行为，未做 App 运行时联验。

## 实现

- #12：先补无判断模型的规则排序理由回归；无 key/超时/不可用继续规则结果，明确不冒充语义判断。判断请求切到现有 `deepseekJsonChat`，复用 `DEEPSEEK_API_KEY`、`ORBIT_DEEPSEEK_MODEL`，对话入口、定时 dispatch、shadow 与 finder 使用同一路径；保留请求预算、超时、一次可重试故障重试及保守判定。计量记录 DeepSeek 输入与输出 token。旧 Gemini 模块只保留兼容类型/错误及旧协议测试，不是上述入口的判断请求出口。
- #6：认识时间与渠道作为候选集合条件，在排序/截断/判断前用 addedAt、metKind、metEventId 过滤。addedAt 与渠道派生复用现有联系人口径；活动前为严格早于活动起点。最近认识用本轮日期窗口或明确天数；没有足够边界则询问范围，不猜一个“最近”天数或任选一场活动。最近一次往来仍是往来排序。
- #5：新增专用联系人窄投影，PostgreSQL 内汇总交流摘要（或交流原句范围）、关系摘要、publicProfile 的 offering/seeking、生效计划 network_need 的联系人链接。联系人、附属记录和计划均按 workspace/account 限定；过滤删除与 deny list，不把整个笔记、整个资料或联系方式带回预筛。扩展信号在 50 人截断前参与规则分，并送入判断输入。无需新表/新列。
- #7：规则命中不能被零语义分改写成“没有相关记录”；理由只列本次读到的事实。生成式资料回答增加否定结论校验，有字段命中而结论否定时改为可核实事实，并同步引用。

## 验证

每条原问题先复现为失败单测，再转绿。原始红/绿记录与调用图输出在 `/Users/li/orbit-sprint-evidence/algorithm/ALG-B/`。

- `agent-v1-run-03.tap`：gate-lock 包裹完整 tests/agent-v1（含子目录）；1248/1248，0 失败、0 跳过。显式本地测试库 `localhost/orbit_test`；PostgreSQL 用例只建/删自己的随机 schema。
- `postgres.tap`：专用窄投影实际 SQL、汇总、计划链接、账号隔离、deny、删除与分页通过；完整组第三轮也覆盖。
- `automations.tap` 与 `automation-routes.tap`：17 + 5 项通过。
- `typecheck-final.log`：本批定向 TypeScript 检查 exit 0（gate-lock 包裹）。
- 未改 UI，无像素门禁；未停/重启/启动 3043；没有新示例键。

## 交接与限制

- 模型全部使用桩，未调用付费 AI。DeepSeek 真实问法回放及供应商校准由协调者先取得用户授权；既有阈值数值保持不变，不能把 Gemini 的历史校准记录说成 DeepSeek 已校准。`scripts/agent-eval/calibrate-judgment.ts` 仍使用旧 Gemini adapter/key，超出本批目录边界；协调者需先迁移校准入口再执行获批的真实校准。
- 没有推送、部署、生产数据库写入或生产迁移。提交不等于部署或评委演示环境已更新。
- GitNexus 初始 orbit 索引陈旧且刷新竞争，发生过截断/崩溃/UNKNOWN；已重试并对 UNKNOWN 用源码确认调用。影响分析出现 CRITICAL（入口/记录读取器），不以其他轴降低此风险。刷新后 `detect_changes(scope=all)` 完成（173 个符号、11 条流程，partial/truncated 均未设置；含其他会话改动），判断入口 HIGH、9 个直接调用；完整原始输出随证据保存，不把未映射调用推断为无影响。
- 根设计台账、Bridge 台账不在本批编辑边界；请协调者按本回执补登记。没有待执行迁移，没有 App 契约同步需求。
