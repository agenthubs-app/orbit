# 9a 断网暂存名片 · 说明（同事机，2026-12-05）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。依据：`COLLEAGUE-HANDOFF-2026-12-03.md` §2b 顺 9a（用户 12-04 定：**名片存手机里，联网后自动识别**）。
> 执行者：Codex（coord run.sh，**普通档**）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读**：`reports/D2b-REPORT.md`（含末尾「协调者复核」，`NsOfflineStateBar` 共用件）、`COLLEAGUE-ISSUES.md` #9、#13（**新增网络调用 / 改带行号键的旧屏必须跑审计测试**）、`reports/E4-BRIEF.md` §7。

## 1. 要做的事
- **断网暂存**：`src/screens/add/scan-upload-queue.ts` 现在没有断网暂存。拍照 / 选图在断网时把**照片文件**（`expo-file-system` 已是依赖，存到 App 的 document 目录，不进缓存目录）+ **批次元数据**（批次 id、第几张、拍摄时间、状态 waiting / uploading / failed + 失败原因）持久化到本机；App 重启后仍在。
- **联网后自动识别**：恢复联网（沿用现有 reachability / 同步触发，rg `serverReachability`、outbox 的恢复钩子）后按顺序上传，走**现有**上传识别接口（不新增接口、不改 `src/api/**`）；成功的删本机文件；失败的保留并标原因，可单张重试 / 删除。上传是现有名片识别路径，不是新的付费调用；**测试一律用桩，不发真实上传**。
- **路由**：`app/contacts/new/scan.tsx` 去掉 `withOnlineOnlyRoute`（`withOrbitPrivateRoute` 保留）；断网时扫描页可继续拍，页内用 D2b 的 `NsOfflineStateBar` 说明「接続後に読み取ります」类文案（以画板为准）。
- **人脈一级页**：`NsNetworkView` 已有 `pendingScan` → `NsOfflineScanRow` 的挂点，接上真实队列数据（「名刺 N 枚 · 読み取り待ち」），点开进待读详情；同页底部挂 D2b 状态条（断网时）。
- 离线登记：`scripts/page-offline-inventory.ts` 把 scan 页从 online-only 改为断网可用并写清楚行为，`--write` 重生成。

## 2. 画板
`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/app-diff-mobile.html` 末尾三张（23f8a0c06 新增）：「オフライン · スキャンは続けられる」「オフライン · 読み取り待ち（詳細）」「オフライン · 接続後に 1 枚読めなかった」，加上已有画板 8（`NsOfflineScanRow`）。DOM id 以文件为准，报告列出 id / 标题 / 高度。新套件 `scripts/visual/ns-views/offline-scan{,-attribution,-raster-3x}.json`，路径 `/showcase/ns/offline-scan?board=…`；浅深全过，3x ≤1 px，归因写真实原因；行内粗体逐处对照 `<b>`。回归：`network.json`、`network-add*.json`、`app-diff*.json`（若有）、`global-states.json`。

## 3. 文件
- 可改：`src/screens/add/scan-*`、`src/ns/pages/app-diff/`、`src/ns/pages/network-add/NsScanScreen*`（只做断网分支接线）、`src/ns/pages/network/`（挂行处与数据）、`app/contacts/new/scan.tsx`、新 showcase / fixture / 套件 / 测试、i18n 追加 + `copy-kinds.ts`、离线登记与审计登记（`src/data/offline-read/route-domain-inventory.ts`、`scripts/audit-offline-read-surfaces.ts`）。
- 不碰：其它主机范围（同 D2b-BRIEF §2）、Web 仓库、`src/api/**`、`package.json`、`ios/`、`modules/`。共用层若要改，单独 `shared:` 提交并复跑全部已完成套件（基线 = `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D2b-regression` + D2b 复核结论）。
- 零硬编码文字（已有失败 `agent-ledger.ts` 46 > 42）。

## 4. 环境
- 模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`（iOS 26.4），Metro :8093（open-path），设计稿 :3320。**Metro 与设计稿服务由协调会话维护：不许停、不许自己重起；不通就停下写 `not_done`。**
- 截图在内置盘，跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/9a-<轮次>/`；可用 < 4 GB 先删本批已拷走的中间截图再继续（不要因低于 6 GB 停）。

## 5. 测试与交付
- 行为测试（ui-harness + 纯函数）：断网拍 2 张 → 本机文件与元数据存在 → 模拟重启后仍在 → 联网自动按序上传 → 成功删文件；一张失败 → 保留 + 原因 + 单张重试 / 删除；人脈页行显示件数并跳详情；扫描路由断网可进。
- 回归：`tests/*scan*`、`tests/*network*`、`tests/offline-*`、`tests/app-wide-route-coverage.test.ts`、`tests/no-hardcoded-copy.test.ts`、`tests/page-offline-inventory.test.ts`、**`tests/offline-read-inventory.test.ts` 与 native-consumer policies 测试（与提交前基线逐条比对，不许新增）**；`npx tsc --noEmit`（已知 `ios-scene-lifecycle-config.test.ts:47`）。报告写清基线失败数与最终失败数。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；改函数前 impact（`scan-upload-queue` 的调用方），提交前 detect-changes。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。报告 `reports/9a-REPORT.md`。
