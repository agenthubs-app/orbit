# N1d · iOrbit 生成中三阶段

本批以设计提交 `763ac7d01` 为依据。桌面和手机的分段条从四段改为三段；手机宽度照稿为 `calc((100% - 4px) / 3)`。live 直接将既有 stage `reading / web / composing` 映射为 phase `0 / 1 / 2`，文字继续读取 aiCard 的三阶段文案；无 stage 时沿用原 composing 文案与对应 phase。queued、running 判断、停止请求、agent 协议、找人、匹配和推荐逻辑没有变化。

共享 mock 不在本批写入范围，故仅在既有 iOrbit fixture 适配层将 #14 的旧文案换成同一个 aiCard 文案。未增加示例键、未编辑 launch.json。先运行 sync-ns-kit，并在并行同步造成过期后按当前源再同步一次；22 文件 --check 通过。本批只提交 global-overlays i18n 的三阶段文案同步结果；task-detail i18n 和 ns.css 的既有并行改动不纳入本批提交。

证据：`/Users/li/orbit-sprint-evidence/new-style/iorbit/N1d/`，最终门禁及提交回执以该目录的 `verified-summary.json` 和 `report.json` 为准。最终逐视图 **4/8**：回归 **4/4**，#14 **0/4**，不标 #14 完整画板完成。有效 raw **0.0016–0.0811**，归因 0；#14 的四张分别为 **0.0422 / 0.0091 / 0.0583 / 0.0811**，超阈带数 **2 / 1 / 2 / 2**。

## 验证边界

- iOrbit 会话回归四张（W-NS-IO-01L/01D/M07L/M07D）4/4，raw 0.0016–0.0019，超阈/未归因/缺块 0；regression-01 退出 0。#14 最终状态见 verified-summary.json；首轮四张失败保留，手机深色设计侧样式未正确加载，未按该无效图改产品。
- 进度区与 live 适配回归：iorbit-secondary.test.ts 10/10，覆盖电脑/手机三个当前阶段、三语、queued 无进度、原停止回调及原取消 requestId；iorbit-n1b.test.ts 6/6。通用必跑测试依本批规则未跑。
- 另外尝试的既有 ns-iorbit-empty-view.test.ts 在加载时因其 mock 缺少 `../overlays/ns-overlay` 而失败，该文件不在可写范围；同次 ns-iorbit-empty.test.ts 4/4。未修改范围外测试。
- 定向 TypeScript：本批四文件 0 诊断；依赖目录 scripts/demo-judge/out/next/dev/types/routes.d.ts 有 6 条生成声明语法诊断，不能称整体类型检查通过。初次定向脚本漏声明入口的诊断另留 types.log，最终见 types-final.log。
- GitNexus impact 已执行，生产目标持续 UNKNOWN / 未找到；刷新索引后 FTS 构建失败。源码确认 Part 由 Turn 与卡片 Gallery 调用，live 由 NsIOrbitLive 调用，fixture 由 NsIOrbitFixtureLoader 挂载。全工作区 detect_changes 含其他批，MCP 原始结果风险 critical、58 符号/63 受影响项；CLI risk low 与 MCP 不一致，保留更保守结论，不当作本批低风险或零影响。原始 JSON 未返回 partial/truncated，但生产目标未可靠映射，仍有解析限制。

## 交协调者

1. 本批无根目录文档写权限。请将最终 verified-summary.json 的门禁数字、raw、证据目录和未完成项追加到 WEB-1TO1-PLAN.md §10 NSW4-G 与 §9；不能只因三段功能测试通过就标 #14 完整画板通过。
2. web-NS-iorbit-2.json 的 #14 四项仍有 N1b 的 skip/design-pending 注记；本批未改范围外 suite，请协调者按最终结果更新注记。
3. #14 的「文脈」chips 缺口是 N1 已记录的独立数据缺项：用户历史消息只有 marks 偏移，没有引用类型/名字元数据。未从文本猜名字、未编造引用，也未为了门禁扩展 agent 协议。style-diff 确认进度文字/停止按钮相对设计稿：桌面上移 32px、手机上移 34px；两端三段条与阶段文字已经符合新稿。若要完成整板对齐，需相关 owner 提供可信元数据及本地 fixture 数据，并授权后续呈现接线。带表见 not-done-bands.json；最终来源是 gate-02 的电脑浅深/手机深色、gate-03 的手机浅色。gate-01 手机深色及 gate-02 手机浅色的设计侧扩展样式未加载，原始结果保留，未拿其错误布局改产品。没有通过归因豁免或空白占位掩盖缺项。

本批不涉及 App 契约修改或迁移，未验证跨端业务；:3043 未启动、停止或重启，未推送、部署、付费 AI 调用、生产库写入或生产迁移。提交前必须再次检查 `/private/tmp/orbit-deploy-done`。
