# U5 — 新对话加载骨架

本批仅 Web iOrbit 加载态；App、共享契约、kit 和共用 ns-loading 未修改。已有工作区其他会话的改动未纳入本批。

## 实现

- 无会话参数时，骨架复用 `NsIOrbitView` 的新对话结构；问候、建议文字使用不可见占位保留真实换行及宽度，数据位置绘制骨架。标题、标签、快捷键、输入框和禁用按钮保持原位。
- `?c=` 和原有 `?session=` 都进入 U1 对话骨架；会话读取也识别这两个参数。
- 信息卡在新对话初始化时并行读取现有两路来源；未齐前保留通常的两行，成功原位替换，确认无信息或失败后收起。旧 hook 调用方式保持兼容，账号隔离与缓存行为保留。
- fixture 加载态复用完成态的输入工具位，避免上下文/麦克风按钮到达时挤动输入框。

## 验证

证据目录：`/private/tmp/orbit-U5/`。

- 中断前两文件基线：8/8（`tests-before.log`）；本轮最初直接执行 Node 漏加载项目 CSS stub，失败属于启动方式，已改用项目 `scripts/run-node-tests.mjs`。
- 更新后的两个指定文件：18/18（`unit-final.log`）。覆盖新结构、三语静态元素、无可见欢迎文案/旧壳、两种会话参数的成功/缺失/失败，以及信息两路读取未齐/无信息/失败。
- 信息卡、空态 presenter、usage 的相关回归：8/8（`related-after.log`）。
- 定向 tsc：exit 0（`tsconfig.json`、`tsc-final.log`）；不是全量类型检查。
- 不跑像素门禁，遵守本批 23:40 修订；不声明任何套件门禁通过。

### 可选 bbox 检查

实际 `:3042/app/agent?nsfx=fresh`，阻塞 fixture 动态模块至少 1800ms，保存最后骨架和完成首帧的 bbox 与截图。**这是示例数据路由检查，不是真实数据接口延迟验收。** 选择器与每个元素的前后坐标见 `bbox.json`，脚本为 `bbox.mjs`。桌面比较标题、月标签、页签/快捷键、主卡、输入框/按钮、对话卡、信息卡/标题和四个建议；手机比较页头、主卡、输入框/按钮、信息卡/标题和四个建议。

| 组合（宽度-主题-语言） | 静态元素最大偏差 |
| --- | --- |
| 1440-light-ja | 0.000px |
| 1440-light-zh | 0.000px |
| 1440-dark-ja | 0.000px |
| 1440-dark-zh | 0.000px |
| 390-light-ja | 0.719px |
| 390-light-zh | 0.719px |
| 390-dark-ja | 0.719px |
| 390-dark-zh | 0.719px |

两种宽度 × 浅深 × 日中均 ≤1px。首轮发现 fixture 输入工具位导致 textarea 64px 宽差，修正后复查为上表结果。

## 影响分析与边界

按本批 23:35 授权使用文本引用核对（完整输出 `references-before.log`）。GitNexus 图谱风险仍为 UNKNOWN，不解释为空调用方或低风险。提交前 `detect-changes --scope all --repo .` 也因 SIGSEGV 退出（`detect-changes.log`），未获得可靠图结论。

直接调用方：

- `NsIOrbitLoading`：`NsRouteLoading`、`NsIOrbitLive`、`NsIOrbitFixtureLoader`；加载渲染测试。
- `NsIOrbitView`：`NsIOrbitLive`、`NsIOrbitFixture`，本批增加 `NsIOrbitLoading`；空态与 secondary 渲染测试。
- `InformationCard`：`NsIOrbitView` 的桌面和手机分支。
- `NsIOrbitLive`、`NsIOrbitFixtureLoader`：`NsIOrbit`。
- `useNsIOrbitInformation`：`NsIOrbitLive`、信息 hook 测试，本批指定加载测试增加 status 覆盖。
- `currentAgentSessionId`：`useAgentChat` 首次会话恢复；旧会话源码测试也引用该符号。

影响流程限于 Web 页面首次渲染、已有会话恢复和信息卡读取展示；不涉及模型调用、写库或 App 状态同步。真实接口延迟的完整浏览器矩阵和用户线上自查未执行；像素门禁由用户明确取消。
