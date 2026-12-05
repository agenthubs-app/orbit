# 10a · 设置帮助、失败页头像菜单、参加者省略号

App 开工版本 `8bf137648`，分支 `app-ns-colleague`。对照 Web 设置帮助与 `overlays-settings-mobile.html` b77。原生环境为 iOS 26.4，模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`，Metro 8093，设计稿 3320。

## 接线

- `/settings/help` 等待登录态恢复。已登录展示 b77，未登录转到公开 `/help`。FAQ、关键词和文案沿用 E2，搜索在设备上执行。返回沿用当前导航栈，独立打开时返回设置列表。条款和隐私进入 `/settings/terms` 和 `/settings/privacy`。未配置支持邮箱时，联系卡只显示准备中。配置后沿用 E2 邮件动作。b77 展示页按画板同时显示准备中和示例按钮。
- 失败页复用 `NsLiveAvatarMenu`。error 和 onlineOnly 两种失败态点击头像时均先显示菜单，选择设置一行才导航。
- `PeopleAnswerLine` 改用 `NsText numberOfLines={1}` 的共用截断。Chrome 的字体测量显示「え」后接「て」时，字宽从 36 变为约 34.2 个设备像素。浏览器在缩略处隐藏「て」后仍保留这个间距。iOS 副标题把约 0.6 pt 字距放在独立的「え」字形段上，由共用组件测量和截断。系统可读文本仍为完整副标题。
- 更新离线清单里两条既有帮助登记及相应生成文档。当前 App 版本无需新增 API 字段或 Web 改动。

## 开工证据

| 套件 | 原生区域 | 超阈带 |
| --- | ---: | ---: |
| help b34–35 | 4/4 PASS | 4 |
| global-states b31–40 | 56/56 PASS | 68 |
| host-people b60–64 | 22/22 PASS | 96 |

开工原图、三联图、逐带结果和日志在 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/10a-before/`。沿用 N1 的三个前景连通点边沿量法，b60 顶部三行浅深各测一次。第二行「初参加 · 研究成果の事業化を考えています。共同創業者を探したい」的省略号浅深均最大 2 设备像素。同主题另外两行分别为 1 px、0 px。裁区和逐点坐标见 `ellipsis-before.json`。

全量开工 4,287 项，4,229 通过、56 失败、2 跳过。tsc 开工报 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`。新增交互测试开工预期失败 4 项，未登录重定向测试通过。

## 改后验证

- 新交互及帮助／参加者模型 11/11。全局状态和参加者定向 19/19。设置相关 mjs 定向开工与改后均 43/43。三语 Help Copy QA 4 条均无问题。
- 路由和硬编码定向 12/13。唯一失败是基线中的 `agent-ledger.ts` 46 > 42。离线和权限定向 49/52，三个失败用例均在开工全量出现，分别为根级权限登记、native-consumer policies 和同端点读写登记。
- b77 源码抽验的五处 `<b>` 在浅深均为 600。FAQ 卡标题、「メールは自動で送信されますか？」、「Gmail 連携で読むのはどの範囲？」、「名刺の読み取りが間違っているときは？」和联系卡标题均走 600。R2 浅深三联图逐处核对，3× 墨迹框最大轴差 1 px，墨迹面积最大相差 0.85%。Q 徽标内文字上偏 3 px 已校正，浅深共六个字形外接框的偏差均为 0 px。证据 `10a-r2/help-bold-3x.json`、`10a-r2/help-question-badges-3x.txt` 和 `10a-r2/help-bands-3x.jsonl`。
- R3 b77 浅深 raw 均为 0.0079，超阈带各 4 条，未归因 0。板 60 三个省略号浅深各自的最大轴偏差均为 1、1、0 px。证据 `10a-r3` 的原图、三联图、`ellipsis-3x.json`。
- App 开工镜像以 `8bf137648:repos/orbit-app` 建索引，使用指定 `GITNEXUS_HOME`。失败页 LOW，直接调用为 `NeedsNetworkPage` 和 `NsRouteErrorBoundary`；参加者截断 LOW，直接调用为 `ParticipantRow`。两者均无已索引受影响流程。设置和展示入口是 Expo 文件路由，静态零调用按路径和交互覆盖核对。
- GitNexus 对最终 App 文件逐字核对后重建候选索引。提交前 `detect-changes --scope all` 覆盖 17 个文件、39 个符号，LOW，受影响的已索引流程 0，结果无 partial／truncated。详见 `10a-verification/graph-detect.json`。
- 指定审计与相关文件定向 189/193。按失败用例名与开工全量及设置 mjs 基线比较，新增 0。两轮默认并发批末全量均为 4,292 项，4,233 通过、57 失败、2 跳过。两轮比开工多出的都是 9c 已记录的 Home 滚动恢复间歇错误，期望 900、实得 0。单独复测该文件 5/5，该测试和涉及的外壳文件与开工版本逐字相同。两轮类型检查均与开工结果一致。保留失败清单，第三轮降到 4 个并发，测试文件清单不变。
- 四并发全量已在 heavy 通道排队超过 20 分钟。截至 18:08 JST，内置盘可用 4.93 GiB，低于 6 GiB 放行线，重跑未开始。等待协调者释放磁盘空间或授权归档旧编译缓存。排队日志、两轮 TAP、失败名对比与 Home 单跑证据在 `10a-verification/`。批末全量的失败用例名零新增仍待核对。

## 最终原生门禁

原图、三联图和逐带结果在 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/10a-final/`。help 6/6、global-states 56/56、host-people 22/22，共 84/84 PASS，未归因 0。176 条超阈带以 1170 px 宽的 3× 原图对位，在 ±6 个设备像素内搜索 RGB 绝对差最小的位移。每条带的最大轴偏差 ≤1 设备像素。逐带 y 范围、位移和原因见套件归因 JSON 及门禁目录的 `*-bands-3x.jsonl`。b60 最终三行浅深逐点边沿偏差为 1、1、0 px，见 `host-people-b60-ellipsis-3x.json`。

下表每格为开工 raw 与超阈带数，箭头后为最终 raw、超阈带数、未归因数和结果。新增 b77 的开工列使用未归因的 R1 实拍。

### help · 6/6，超阈带 12

| 视图 / 裁区 | 浅 | 深 |
| --- | --- | --- |
| faq / page | 0.0042 / 1 → 0.0042 / 1 / 0 · PASS | 0.0042 / 1 → 0.0042 / 1 / 0 · PASS |
| empty / page | 0.0036 / 1 → 0.0036 / 1 / 0 · PASS | 0.0036 / 1 → 0.0036 / 1 / 0 · PASS |
| settings-help / page | 0.0084 / 4 → 0.0079 / 4 / 0 · PASS | 0.0084 / 4 → 0.0079 / 4 / 0 · PASS |

### global-states · 56/56，超阈带 68

| 视图 / 裁区 | 浅 | 深 |
| --- | --- | --- |
| global-31 / page | 0.0237 / 7 → 0.0237 / 7 / 0 · PASS | 0.0246 / 7 → 0.0245 / 7 / 0 · PASS |
| global-31-stack / toast | 0.0100 / 1 → 0.0100 / 1 / 0 · PASS | 0.0097 / 1 → 0.0097 / 1 / 0 · PASS |
| global-31-stack / pageEnd | 0.0734 / 2 → 0.0734 / 2 / 0 · PASS | 0.0745 / 2 → 0.0745 / 2 / 0 · PASS |
| global-31-stack / dock | 0.0031 / 0 → 0.0031 / 0 / 0 · PASS | 0.0034 / 0 → 0.0034 / 0 / 0 · PASS |
| global-31-stack / tab | 0.0111 / 0 → 0.0111 / 0 / 0 · PASS | 0.0116 / 0 → 0.0116 / 0 / 0 · PASS |
| global-32 / page | 0.0178 / 5 → 0.0178 / 5 / 0 · PASS | 0.0182 / 6 → 0.0182 / 6 / 0 · PASS |
| global-32 / offline | 0.0217 / 2 → 0.0217 / 2 / 0 · PASS | 0.0217 / 2 → 0.0217 / 2 / 0 · PASS |
| global-32 / compose | 0.0142 / 1 → 0.0142 / 1 / 0 · PASS | 0.0271 / 1 → 0.0271 / 1 / 0 · PASS |
| global-33 / page | 0.0084 / 3 → 0.0084 / 3 / 0 · PASS | 0.0075 / 1 → 0.0075 / 1 / 0 · PASS |
| global-33-status / status | 0.0126 / 2 → 0.0126 / 2 / 0 · PASS | 0.0170 / 2 → 0.0170 / 2 / 0 · PASS |
| global-33-status / tab | 0.0113 / 0 → 0.0113 / 0 / 0 · PASS | 0.0115 / 0 → 0.0115 / 0 / 0 · PASS |
| global-34 / page | 0.0097 / 5 → 0.0097 / 5 / 0 · PASS | 0.0110 / 5 → 0.0109 / 5 / 0 · PASS |
| global-34-status / status | 0.0088 / 1 → 0.0088 / 1 / 0 · PASS | 0.0097 / 1 → 0.0097 / 1 / 0 · PASS |
| global-34-status / tab | 0.0117 / 0 → 0.0117 / 0 / 0 · PASS | 0.0114 / 0 → 0.0114 / 0 / 0 · PASS |
| global-35 / page | 0.0012 / 0 → 0.0012 / 0 / 0 · PASS | 0.0014 / 0 → 0.0014 / 0 / 0 · PASS |
| global-35-end / end | 0.0000 / 0 → 0.0000 / 0 / 0 · PASS | 0.0000 / 0 → 0.0000 / 0 / 0 · PASS |
| global-35-end / tab | 0.0112 / 0 → 0.0112 / 0 / 0 · PASS | 0.0118 / 0 → 0.0118 / 0 / 0 · PASS |
| global-36 / page | 0.0037 / 1 → 0.0037 / 1 / 0 · PASS | 0.0039 / 2 → 0.0039 / 2 / 0 · PASS |
| global-36-end / end | 0.0056 / 1 → 0.0056 / 1 / 0 · PASS | 0.0000 / 0 → 0.0000 / 0 / 0 · PASS |
| global-36-end / tab | 0.0115 / 0 → 0.0115 / 0 / 0 · PASS | 0.0117 / 0 → 0.0117 / 0 / 0 · PASS |
| global-37 / page | 0.0065 / 1 → 0.0065 / 1 / 0 · PASS | 0.0064 / 1 → 0.0064 / 1 / 0 · PASS |
| global-37 / tab | 0.0108 / 0 → 0.0108 / 0 / 0 · PASS | 0.0120 / 0 → 0.0120 / 0 / 0 · PASS |
| global-38 / page | 0.0030 / 1 → 0.0030 / 1 / 0 · PASS | 0.0030 / 1 → 0.0030 / 1 / 0 · PASS |
| global-38 / tab | 0.0108 / 0 → 0.0108 / 0 / 0 · PASS | 0.0120 / 0 → 0.0120 / 0 / 0 · PASS |
| global-39 / page | 0.0024 / 0 → 0.0024 / 0 / 0 · PASS | 0.0023 / 0 → 0.0023 / 0 / 0 · PASS |
| global-39 / tab | 0.0112 / 0 → 0.0112 / 0 / 0 · PASS | 0.0112 / 0 → 0.0111 / 0 / 0 · PASS |
| global-40 / page | 0.0047 / 1 → 0.0047 / 1 / 0 · PASS | 0.0046 / 1 → 0.0047 / 1 / 0 · PASS |
| global-40 / menu | 0.0041 / 0 → 0.0041 / 0 / 0 · PASS | 0.0050 / 1 → 0.0050 / 1 / 0 · PASS |

### host-people · 22/22，超阈带 96

| 视图 / 裁区 | 浅 | 深 |
| --- | --- | --- |
| b60-top / top | 0.0162 / 8 → 0.0162 / 8 / 0 · PASS | 0.0166 / 9 → 0.0165 / 9 / 0 · PASS |
| b60-tail / tail | 0.0393 / 9 → 0.0393 / 9 / 0 · PASS | 0.0363 / 7 → 0.0363 / 7 / 0 · PASS |
| b61-top / top | 0.0231 / 14 → 0.0231 / 14 / 0 · PASS | 0.0232 / 14 → 0.0232 / 14 / 0 · PASS |
| b61-tail / tail | 0.0088 / 1 → 0.0088 / 1 / 0 · PASS | 0.0090 / 1 → 0.0090 / 1 / 0 · PASS |
| b62-overlay / behind | 0.0149 / 4 → 0.0149 / 4 / 0 · PASS | 0.0160 / 5 → 0.0159 / 5 / 0 · PASS |
| b62-overlay / sheet | 0.0046 / 1 → 0.0046 / 1 / 0 · PASS | 0.0047 / 1 → 0.0047 / 1 / 0 · PASS |
| b63-top / top | 0.0092 / 3 → 0.0092 / 3 / 0 · PASS | 0.0090 / 3 → 0.0090 / 3 / 0 · PASS |
| b63-end / tail | 0.0093 / 1 → 0.0093 / 1 / 0 · PASS | 0.0095 / 1 → 0.0095 / 1 / 0 · PASS |
| b63-end / dock | 0.0038 / 0 → 0.0038 / 0 / 0 · PASS | 0.0040 / 0 → 0.0040 / 0 / 0 · PASS |
| b64-overlay / behind | 0.0142 / 3 → 0.0142 / 3 / 0 · PASS | 0.0154 / 4 → 0.0154 / 4 / 0 · PASS |
| b64-overlay / sheet | 0.0134 / 3 → 0.0134 / 3 / 0 · PASS | 0.0141 / 4 → 0.0141 / 4 / 0 · PASS |

## 协调者复核（2026-12-05）
- 范围：18 个文件都在简报允许内；`app/settings/help.tsx` 已登录渲染 b77、未登录 `Redirect → /help`，auth 未就绪时不渲染。未碰 `taskPlanNs` / `iorbit`。
- 原生门禁复跑：help 6/6、global-states 56/56、host-people 22/22；3x 复量 176 条带最大 1 px。三联图看过 b77 浅色与 b60 深色，与画板一致。证据 `gate/10a-coordinator-review/`。
- 全量（tsx 缓存清空后冷编译，且与门禁并行）：4231 / 59 / 2，相对 D2b 前清单多 3 条，均为浏览器定位 1.5 s `TimeoutError`（ink-signal-shell / inbox / tasks）；三个文件单独重跑全过（shell 连跑 3 次 22/22）。判为负载偶发，非本批回归。tsc 只剩已知一条。
- 磁盘：协调侧已清理内置盘已归档的旧截图与 tsx 缓存，可用 9 GB。
