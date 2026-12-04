# D1 · 検索与 iOrbit 状态

起点 `abd7c81c1`。画板编号按当前设计稿 DOM。简报中的功能名限定范围，当前稿的编号与简报对照如下。

| 简报 | DOM | 当前画板标题 | 浅 / 深高度（pt） |
|---|---|---|---:|
| 1 | b1 | 検索 · 開いた直後 | 844 / 844 |
| 2 | b2 | 検索 · 名前で検索 | 844 / 844 |
| 3 | b3 | 検索 · 意味検索 | 844 / 844 |
| 4 | b4 | 検索 · 結果なし | 844 / 844 |
| 5 | b5 | 検索 · 検索中 | 844 / 844 |
| 6 | b6 | 検索 · 検索できない | 844 / 844 |
| 7 | b7 | 人脈 → 検索 → iOrbit に聞く | 844 / 844 |
| 8 | b8 | iOrbit · 人脈の文脈つきで開いた | 844 / 844 |
| 14 | b9 | 会話リスト · ホバー → 操作メニュー | 844 / 844 |
| 15 | b10 | 会話リスト · 名前を変更 | 844 / 844 |
| 16 | b11 | 会話を削除 · ConfirmDialog（破壊的） | 844 / 844 |
| 17 | b12 | 文脈を追加（@ 候補） | 863 / 863 |
| 18 | b13 | 文脈を追加 · 当たる記録なし / 一部読めない | 863 / 863 |
| 19 | b14 | 生成中 | 844 / 844 |
| 20–21 | b15 | 回答 · 根拠を開いた | 981 / 981 |
| 91 | b69 | データの書き出し ② 準備完了 | 1124 / 1124 |
| b1 无历史分支 | b91 | 検索 · 開いた直後 · 検索履歴なし | 844 / 844 |

导出准备完成由主机已有的 `src/ns/pages/settings/NsExportsView.tsx` 的 `stage === "ready"` 渲染，按简报跳过。

## 候选与真实数据

| 画板 | 候选 | 数据与接线 |
|---|---|---|
| b1–b7 | `/showcase/ns/search?board=1…7`，`NsSearchView`、`NsSearchScreen` 与 model | 沿用 `useGlobalSearchSource`、意味検索设置、按账号存储的最近搜索、设备端メモ / To-do / 予定。沿用搜索结果里的 href、`q`（含数组旧参数）、无返回栈时回 `/task`。按 Web 移除筛选栏、提示词及空结果推荐。App 本机可读数据继续按组显示。 |
| b8 | `/showcase/ns/iorbit-states?board=8` | 搜索候选用现有 `prefillIntent` 开 `/ai/[id]`，`id=new`，只登记文字草稿。App 现有预填载体缺少 Web 使用的来源页筛选、真实人数与分页之外的上下文来源。人脉范围、人数、头像组合及开关使用画稿示例。 |
| b9–b11 | 会话列表动作、改名和删除候选 | 组件接 pin / rename / move / delete 回调。现有 `AiScreen` 按版本调用会话 API 或离线队列，撤销由既有 toast 回调处理。分享候选在收到分享回调时显示。普通关系聊天 `/chat/[id]` 使用独立的数据与路由。 |
| b12–b13 | 文脈面板、勾选候补、分类为空和分类读失败 | 候选读取适配层复用 `searchAgentReferences`、`pickerGroups`、本地联系人、现有 `unavailable` 字段。预览数据由 showcase 提供。部分失败时可选仍能读取的记录。 |
| b14–b15 | 生成进度、停止、回答及根拠展开候选 | 现有原生控制器有 `sending` 和停止回调。三阶段槽在收到真实阶段时显示，当前样例阶段由 fixture 提供。根拠控件接受调用者提供的来源。比例时间轴由 fixture 提供，现有纯文本链接缺少日期、时间比例或间隔。 |
| b69 | 跳过 | 主机已有准备完成状态。导出路由归主机。 |

`useGlobalSearchSource` 在线失败但有可读设备镜像时仍可返回本地结果，聚合结果缺少服务端限流或错误原因。候选按原聚合行为继续显示本地结果，离线活动沿用原提示。测试覆盖没有设备镜像时显式失败与限流。App 来源页上下文及逐阶段信号的接法需协调。

## 验证

证据根目录为 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/`。

- 画稿两主题抽值保存在 `D1-values/b1-{light,dark}.txt` 至 `D1-values/b15-{light,dark}.txt`。每板的 DOM 标题和高度见 `D1-values/heading-map.tsv`。
- 行内粗体清单见 `D1-values/bold.json`，含各个 HTML 粗体节点的原文、计算字重和 3x 矩形。着重核对 b3/b7 名字粗体与同一行公司常规字重、b8 的上下文开关标题、b12/b13 背景回答里的「3 人」、b15 回答里的「山本 彩さん」。源码已保留这些字重，原生三联图待门禁。
- 新交互测试最初因候选模块缺失报错，候选渲染测试随后通过。`D1-targeted.log` 同时包含路由、离线清单和硬编码检查。既有 `agent-ledger.ts` 46 > 42 仍触发门禁，D1 文件无新增违规。三个旧搜索 / 引用 / 会话管理测试文件的结果为 21/21，见 `D1-legacy-focus.log`。
- 日中英两组文案 5 + 17 条均 0 问题，见 `D1-copy-search.log`、`D1-copy-iorbit.log`。定向 TypeScript 检查见 `D1-scoped-types.log`，完整 `tsc --noEmit` 见排队日志。
- GitNexus App 索引绑定本工作目录，名为 `orbit-e3c-app`。上游影响见 `D1-impact/`。`useGlobalSearchSource` 为 LOW，直接调用为旧搜索屏，影响 1 个执行流。会话操作为 LOW，调用链为 `AiScreen` → `AiMainRoute`。NS 会话线程、消息气泡均为 LOW，各有一个直接调用方。
- :8093 返回 `packager-status:running`，设计稿精确 URL 返回 HTTP 200，指定模拟器已启动。系统卷可用约 5.5 GiB，`gate-lane.sh` 要求至少 6 GiB，App 门禁、旧测试全清单与完整类型检查仍排队。见 `D1-app-lane.log`、`D1-tests-before.log`、`D1-tsc-before.log`。

| 画板 | 浅 raw / 超阈带 / 归因 | 深 raw / 超阈带 / 归因 |
|---|---|---|
| b1–b7 | 待捕获 | 待捕获 |
| b8–b11 | 待捕获 | 待捕获 |
| b12–b15 | 待捕获 | 待捕获 |
| 已有 `iorbit.json` | 待回归 | 待回归 |
| b69 | 主机已有，跳过 | 主机已有，跳过 |

生产路由与现有 iOrbit 页面尚未切换。本批使用本机、桩和包装内 fixture 验证。

提交前用同一基线和暂存 diff 在外置盘重建 D1 索引。旧索引的 CLI 返回 0，未作为放行依据。新索引的 `detect_changes(scope: all)` 覆盖 31 个批内文件、161 个符号和 6 个高风险流程，6 个流程均从新 iOrbit showcase 发起。结果未截断，见 `D1-detect-candidate.json`。提交记录候选和报告，生产切换仍待原生门禁。
