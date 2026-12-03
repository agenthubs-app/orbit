# E3c · 建活动封面拖动

App 分支 `app-ns-colleague`，开工基线 `3c22f3b24`。沿用 `/events/center/new` 的鉴权、在线限制和查询参数，包括首次保存后的 `eventId`。App 复用 Web 手机表单的拖动公式和提示文案，仍走 `POST /api/host/events/[id]/cover` 的既有 multipart 写入。

- 手选新封面初始 `focusY=0.5`。从按下时的焦点和纵向总位移计算位置，按铺满 44 pt 缩略图后的纵向溢出换算，夹在 0–1。拖动期间暂停表单滚动。取选图或压缩后图片的尺寸，选图尺寸缺失时用 `Image.getSize`。
- 保存读取当前焦点，已有上传失败重试流程继续使用同一个活动。保存中、版本冲突、确认公开和无编辑权限时不响应拖动。已保存和海报导入的封面维持各自的只读缩略图提示。申込設定只展示已有封面。
- 本批修改建活动页及对应三语词条，新增两个测试文件。跨端交接由该报告记录，Web 和 App 写接口沿用现有契约。

## 验证

业务写入经实际 App 路由的 UI harness 和桩 transport 验证。Web 源码和 App `dragFocus` 的函数体逐字相同。新测试修改前 3/5、修改后 5/5，预期失败为新封面拖动入口和纯函数缺失。后续补测选图器未返回尺寸时的真实图片测量，该用例先失败后通过。最终新测试 6/6，与既有建活动、主催列表交互合跑 19/19。覆盖实际缩略图移动、创建先于上传、保存中拖动无效、上传 `focusY=0.25`、海报仍上传 `0.5`、已保存封面及无权限状态。

`tests/*host*`、文案、路由覆盖、离线清单及契约/计算副本组，开工快照 170/174、最终 176/180。两次同样有四条既有失败，分别是 `agent-ledger.ts` 硬编码 46 > 42、契约副本两条、计算副本一条。D2a 的 `back` 键另有既有登记问题。两次 `npx tsc --noEmit` 都只有 `ios-scene-lifecycle-config.test.ts:47 TS18048`。三语 copy QA 保留 15 条既有日文语气提示，新词条无报告项。

GitNexus 使用本批 App 开工快照。上游遍历因工具的只读限制降级，用直接图关系及真实路由源码核实调用方，包含建活动入口、showcase、选图和海报读取。提交前 `detect-changes --scope all` 使用 App 子目录相对路径，识别 18 个变更文件（含开工前的 7 份其他批次文档）和 92 个索引符号，风险 LOW，工具未列出受影响的索引流程。

## 原生门禁

使用同事机 Orbit NS 16e（iOS 26.4、日语、390 × 844 pt、3×）和 `/showcase/ns/host-create`、`/showcase/ns/host-center`。首次等待内置盘达到 6 GB，入场时 Metro 已退出。恢复 :8093 并预热 showcase 后重跑。修改前的原生对照使用 E3b 归档。

`host-create` 浅深 24/24，`host-center` 回归 28/28。尺寸回退修复合入后重新执行整个 `host-create` 套件。52 个门禁裁区的 App 3× 原图与 E3b 逐像素一致。117 条超阈带均为 [raster]，未归因 0，最大轴向偏移 1 设备像素。表中只列一个 raw 时，前后数值相同。

| 画板 | 主题 | 各裁区 raw（E3b → E3c） | 超阈带数 | 3× 最大轴向偏移 |
| --- | --- | --- | ---: | ---: |
| 39 | 浅 | empty/top 0.0106，empty-tail/tail 0.0135，empty-tail/tab 0.0125 | 7 | 1 px |
| 39 | 深 | empty/top 0.0102，empty-tail/tail 0.0138，empty-tail/tab 0.0128 | 8 | 1 px |
| 40 | 浅 | few/top 0.0114，few-tail/tail 0.0055，few-tail/tab 0.0125 | 9 | 1 px |
| 40 | 深 | few/top 0.0116，few-tail/tail 0.0060，few-tail/tab 0.0128 | 9 | 1 px |
| 41 | 浅 | many/top 0.0080，many-middle/list 0.0191，many-tail/tail 0.0050，many-tail/tab 0.0125 | 13 | 1 px |
| 41 | 深 | many/top 0.0082，many-middle/list 0.0194，many-tail/tail 0.0060，many-tail/tab 0.0128 | 18 | 1 px |
| 42 | 浅 | loading/page 0.0000，loading/tab 0.0125 | 2 | 1 px |
| 42 | 深 | loading/page 0.0000，loading/tab 0.0128 | 2 | 1 px |
| 43 | 浅 | error/page 0.0023，error/tab 0.0125 | 2 | 1 px |
| 43 | 深 | error/page 0.0024，error/tab 0.0128 | 3 | 1 px |
| 44 | 浅 | blank/top 0.0093，blank-basics/basics 0.0038，blank-details/details 0.0054，blank-tail/preview 0.0025，blank-tail/dock 0.0090 | 10 | 1 px |
| 44 | 深 | blank/top 0.0098，blank-basics/basics 0.0041，blank-details/details 0.0055，blank-tail/preview 0.0026，blank-tail/dock 0.0077 | 11 | 1 px |
| 45 | 浅 | partial/top 0.0057，partial-basics/basics 0.0069，partial-details/details 0.0067，partial-tail/preview 0.0053，partial-tail/dock 0.0090 | 9 | 1 px |
| 45 | 深 | partial/top 0.0060，partial-basics/basics 0.0070，partial-details/details 0.0064，partial-tail/preview 0.0053，partial-tail/dock 0.0077 | 9 | 1 px |
| 46 | 浅 | publish/behind 0.0034，publish/sheet 0.0080 → 0.0081 | 2 | 1 px |
| 46 | 深 | publish/behind 0.0038，publish/sheet 0.0081 | 3 | 1 px |

画板 46 浅色 `publish-light-sheet` 的 raw 从 0.0080 到 0.0081，差异出现在 Chrome 设计稿截屏。对应 App 原图逐像素相同。第 9 带在 3× 原图 y=2049–2139，最佳偏移为 x=−1、y=0 设备像素。

证据归档于 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E3c/`。该目录的 `final-native/` 包含两套原图、三联图、门禁结果、逐区 3× 像素比对和逐带复量。复量先按门禁坐标裁 1170 px 宽原图，再在 ±4 设备像素内求每带的最小 RGB 绝对差，平手时取位移较小者。

交互和回归日志为 `red.log`、`dimensions-red.log`、`focused-final.log`、`regression-baseline.log`、`regression-final.log`、`tsc-baseline.log`、`tsc-final.log` 和 `copy-after.log`。GitNexus 原始结果为 `impact/`、`detect-final.json`。

## 协调者复核（2026-12-04）

- **范围**：12 个文件都在 brief 允许范围内；`host-create-api.ts` 没动，上传仍走 `uploadCover(id, image, focusY)`，只是传进去的值从固定 0.5 改成状态里的 focusY。
- **算法**：`host-create-cover-focus.ts` 的 `dragFocus` 与 Web `CoverField.tsx` 逐行相同。缩略图按 44×44 框换算，与渲染尺寸一致。
- **可拖条件**：只有本次手选的新封面可拖；从海报读出的封面、已保存封面、忙碌、冲突、确认层打开、无编辑权限时不可拖。拖动时页面滚动暂停，松手恢复。
- **门禁**：我重跑 host-create 24/24、host-center 回归 28/28；3x 复量 44 + 73 条全部 ≤1 px。
- **测试**：host-create / host-center / 硬编码 / 路由覆盖 / 离线清单 44/45，唯一失败是已有 `agent-ledger.ts` 46 > 42；tsc 只有已知 `ios-scene-lifecycle-config.test.ts:47`。
- **环境**：Codex 在自己的会话里重启过 Metro :8093，会话结束后 Metro 跟着退出，我复跑前重新拉起。以后 brief 写明：Metro 由协调会话维护，执行者发现它停了就报告，不要自己起。
