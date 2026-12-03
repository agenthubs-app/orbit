# V2 — Web 会場の記録定稿

本批基于 `d61208edf7bb0e6b8c5e6b004200eebdd61ac93a`，设计依据 `ec72c8dd8`。最终提交号见本批 JSON。范围限 venue、相关门禁与归因；App、共享壳、共享浮层、API、列表投影及共享契约均未修改。

## 用户可见变化

- `ns-ext-events.css` 的定稿规则已经同步，`sync-ns-kit --check` 为 22 files in sync；没有重复改生成 CSS。电脑头卡至页签的实际间距为 14px。
- 电脑 #37–42、手机记录页及 #44/#45 沿用 V1b 的组件与有界读取。新增中英门禁，ja/zh/en 每个状态、浅深色同序号验收；记录页专属文案按定稿词典对齐，保留手机与电脑不同的人数单位。
- 非人脉者没有联系数据时，电脑与手机均省略联系方式块；设计 fixture 有联系数据时照稿显示。没有扩充接口或猜造公开联系项。
- 点击人物面板的「連絡する」先关闭人物面板，再进入已有 `NsNetworkActions` 联系流程，修复手机 sheet 盖住联系页的问题。没有另写联系、导入、消息发送或人物页流程。
- 分轮显示区分单轮与多轮，英文多轮用范围分隔符；分组预览恢复设计稿对首位标记人物的强调，真实与 fixture 共用该渲染器，使既有三语示例词典按文本段匹配。
- 人物详情仍只在打开时读取；分页名单与摘要响应不扩大。添加仍走 V1 的单人导入，联系人编号及账号隔离不变。

## 验证

证据根目录：`/Users/li/orbit-sprint-evidence/V2/`。

- 服务与映射定向三文件 31/31，见 `tests-final.log`；定向类型检查 exit 0，见 `typecheck-final.log`。
- 合成/录制 API UI 验证：人物详情仅点开读取；无联系数据不画空块；未知人物底部只有添加；添加后出现人物页与联系动作。`ui-panel.json` 为 2/2。
- 联系流程首轮电脑通过、手机失败；关闭 sheet 后 2/2。见 `ui-reach-before.json`、`ui-reach.json`、`ui-reach-final.log`、`reach-*.png`。测试拦截联系人读取与草稿请求，没有发送消息或真实联系人写入。
- 电脑与手机复制按钮均回读正确剪贴板；电脑间距实测 14px。见 `ui-copy.json`。
- 三语 × 1440/390 的实际浏览器文本检查 6/6（18 个页签状态），单/多轮语言输出 3/3，见 `ui-languages.json`、`round-copy.json`。中途两处本地化参数误传造成对象字符串，已修正；错误截图 `people-ink-app.png`、诊断 `typecheck-round-params-before.log` 保留，最终类型与 UI 检查通过。
- 记录页三语 72/72 按本批裁定通过：原工具 60/72，另 12 张电脑抽屉仅有借用背景差异。全部 12 个抽屉在 x=880..1440、宽 560、完整原高度、grid=100、grid-dy=0、无归因独立通过，raw 最大 0.0013、超阈带 0。见 `adjudicated-final.json`、`drawers-final/`、`reverified/`。原图完整保留。
- 本批只用 `[data]`（原始日期、主题、公司与座位数据）和明确允许的 `[design-conflict]`（抽屉左侧借用背景），无 `[raster]` 归因。共用 pixel-lib 仍不接受冲突前缀；严格抽屉核验与逐带裁定单独列出，没有将原工具 60/72 写成原工具 72/72。归因台账为 `scripts/visual/attribution-NS-venue-record{,-report}.json`。
- 详情首轮 118/120，仅 DM04L/D 两张手机图缺块；定向去缓存重跑 2/2（raw 均为 0），合并 120/120。见 `before-detail/summary.json`、`detail-recheck/summary.json`、`detail-merged.json`。没有扩大到其他页面测试或修改详情源码。
- 日文初轮两张参加者深色图发生导航中断；后续复验暴露了本地化参数误传，最终 `record-final-recheck/` 中两张均通过且对象字符串已消失。中英原始失败与后续快照均保留，不以逐带说明替代界面文案修正。
- 对墨迹投影的缺块提示按实际位置抽查，图中是 fixture 原始主题文字与设计翻译的长度差异；见 `warning-review.png`、`warning-review.json`，没有隐藏或移除实现元素。
- GitNexus 仓库/工作树均为 `/Users/li/work/orbit`。修改前 `PersonPanel` / `RecordScreen` 为 HIGH；直接调用者位于记录入口链。旧图中 `recordPlace` 三层影响为 CRITICAL 且 partial；depth=1 仍含未解析边和未定位流程，原始输出完整保留。全量重建后精确查询为 LOW、2 条本页调用（`place` / `recs`），没有 partial/truncated；文本引用核对也只有本页及相关模型测试。没有以共享轴评分豁免原风险。
- 收尾增量索引发生 WAL 检查点读取错误（请求文件偏移超过当时库文件大小），原生采样停留在检查点处理。保留完整生成缓存于 `index-before-rebuild/` 后，全量 `--force --index-only` 重建成功；新库约 1.5GB，索引绑定共享 HEAD `c3a03b975`。见 `index-final.log`、`index-worker-sample.txt`、`index-rebuild.log`、`index-status-final.log`。被停止的仅是本批自启的失败索引进程；:3042 仍为原 PID 15399，见 `server-running.txt`。
- 增量同步后曾给出 staged 9 符号、0 影响，但遗漏了已修改的 `recordPlace`：精确 UID 返回 UNKNOWN，Cypher 文件符号查询为空。未以该零值放行，撤回本批暂存并保留 `index-incremental-incomplete/`；最终采用源码冻结后的全量生成图，不再增量同步该快照。见 `impact-place-presubmit.json`、`model-symbols-presubmit.json`。
- 最终 all / staged 原始结果为 `graph-all-raw.json` / `graph-staged-raw.json`，对应日志 `graph-review-final-all.log` / `graph-review-final-staged.log`；除完整性字段外，还要求结果明确覆盖 `recordPlace`。提交以完整结果和限定暂存路径为门禁。FTS/流程预算降级与中途失败记录均保留，不将空调用集视为未使用。


## Bridge 与范围

- Web/API 路径仍为 `/app/events/:id/live`、`GET /api/events/:id/attendees/record`，没有请求参数或响应字段变化。
- App 未修改；本批是 Web 呈现与浮层交接修正，不代表 App 及 V1b 历史未验项已完成。
- WEB-TODO A8 公开联系字段仍待产品/共享契约决定，本批按 brief 的「无数据不画」执行；V1b 的真实人脉列表验证边界继续有效。
- 没有迁移、生产库写入、付费 AI、服务器重启、push 或部署。根 Bridge 台账由协调者更新，本批不越界修改。
