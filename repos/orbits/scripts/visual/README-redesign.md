# 2026-10 改版像素门禁

依据：`docs/designs/redesign-2026-10/sprints/README.md` 的 **RD-16 修订（用户决定 2026-10-11）**——每个画面必须和设计稿画板一模一样，只允许测试数据与设计稿示例数据的**文字内容**不同；验收靠逐像素门禁，不靠目测并排截图。

| 文件 | 作用 |
| --- | --- |
| `compare-redesign.mjs` | Web：按画板定位设计稿 `.web` / `.phone.mweb` 画框截图，同宽同主题截实现的完整页面（含导航壳），整屏 raw + `--grid` 逐带比对 + 归因门禁 |
| `compare-redesign-app.mjs` | App：iOS 模拟器真实截图（不用 react-native-web）↔ 设计稿 App 画板（`.phone` 390×844pt），按点宽缩放对齐后同样比对 |
| `redesign-pixel-lib.mjs` | 两者共用：参数解析、读密码、PNG 缩放 / 裁剪（含分侧 `--region`）、比对与门禁、`[contrast]` 判定、规格格定位、三联图、缺块检测、设计稿缓存、画面清单与筛选、终端摘要 |
| `contrast-substitutions.json` | RD-26 `[contrast]` 允许的颜色替换（设计原色 → 实现加深文字色，同一底色），每条对应 `tokens.json` `color.contrast` 的一对 |
| `pass-baseline-app.json` | R31a：App 已通过画面清单（「不退步」对照基线） |
| `board-preflight.mjs` + `board-preflight-lib.mjs` | 画板预检：写界面前读画板，列 token 缺口 / 近似值、画板数字不自洽、数据来源清单、宽度与主题、中途状态（见「画板预检工具」） |
| `views/<端>-<Sprint>.json` | 画面清单（批量门禁）：每个画面的参数 + 它依赖的源文件（`--changed` 用）；键 `<id>-<width>-<theme>` 与归因文件一致 |

0918 新 UI 的 `compare-0918.mjs` 原样保留（只认 `Orbit_0918/*.dc.html`），两套比对口径相同：单通道差 ≥24 记一个不一致像素；逐带 ±12px 上下搜索取最小值。

## 前置

- 设计稿服务：`python3 -m http.server 3320 -d docs/designs`（仓库根 `.claude/launch.json` 的 `designs`）。`--design` 写相对 `http://localhost:3320/redesign-2026-10/` 的文件名（`web.html`、`app.html`、`b8-responsive.html`、`b4-plan-iorbit.html`…），也可写完整 URL。设计稿是普通 HTML + `kit/`，不是 0918 那种自解包 bundle（`dist/` 里那份合并发布版才是 bundle，比对不用它）。
- Web：本地 dev server（`.claude/launch.json` 的 `orbits`，:3000，`.env.local` 指向本机库）。
- App：模拟器开发包（`repos/orbit-app/.env.development.local` 指向 `http://localhost:3000`，不要改 `.env.local`；起 Metro 不带 `CI=1`）。
- 脚本必须在 `repos/orbits` 下运行（解析 playwright / pngjs）；浏览器用系统 Chrome（`--channel chrome`，默认）。

## 找画板：`--list`

```bash
node scripts/visual/compare-redesign.mjs --list --design web.html
#0  web      1440x960  -     ホーム新用户空状态
#17 web      1440x960  -     Task · プラン 概要（進行中 46）大量数据
#21 web      1440x960  dark  ホーム大量数据
node scripts/visual/compare-redesign.mjs --list --design b8-responsive.html
#6  web1024  1024x880  -     Task › プラン · 1024大量数据
#7  mweb390  390x844   -     Task › プラン · 390大量数据
```

画板 = 页面里每个顶层 `.web` / `.phone` 画框（标签取所在 `.board` 的 `.board-label`，状态标签如「大量数据」会粘在后面）。类型：`web`（1440×960）、`web1024`（1024×880，b6 / b8）、`mweb390`（390 手机浏览器，b6 / b8）、`phone`（App 390×844）。`--json` 输出结构化清单。

选画板：`--board "<标签子串>"`（多块命中时取第 0 块并警告），`--board-nth N` / `--board-kind web|web1024|mweb390|phone` 消歧，或直接 `--board-index N`。

## 提速：画面清单、只跑相关画面、缓存与并行（2026-10-12）

**迭代时只跑当前画面，收口时才跑全量**（HOW-TO 第 8 节「快慢两档」）。一个 Sprint 的画面写成清单 `views/<端>-<Sprint>.json`（样例：`views/web-R07.json`，由 R07 的 gate.py 转来）：

```json
{
  "defaults": { "app-origin": "http://localhost:3000", "login": "qa@orbit.test", "grid": 100, "attribution": "scripts/visual/attribution-redesign-R07.json" },
  "sources": ["repos/orbits/app/(app)/app/orbit-2026/shell/**"],
  "views": [
    { "id": "W-R07-01L", "app": "/app/home", "design": "web.html", "board-index": 0, "width": 1440, "region": "0,0,84,960", "grid": 30 },
    { "id": "W-R07-03DF", "app": "/app/home", "design": "b12-missing-states.html", "board-index": 88, "width": 1024, "region": "630,786,380,80", "grid": 30, "click": "[data-orbit-2026-rail-button]", "sources": ["repos/orbits/app/(app)/app/orbit-2026/home/**"] }
  ]
}
```

每个画面的字段就是单张模式的命令行参数（去掉 `--`；`viewport: true` = `--viewport-only`；`steps` 可直接写数组）；`themes` 默认 `["light", "dark"]`。`sources` 是相对仓库根的 glob（`**` / `*`），清单顶层的 `sources` 对所有画面生效；画面用到的设计稿文件和 `kit/` 自动算进去。

```bash
# 只跑指定画面（前缀匹配：W-R07-01L 命中它的所有宽度和主题；W-R07-01L-1024 只命中 1024；逗号分隔）
node scripts/visual/compare-redesign.mjs --suite scripts/visual/views/web-R07.json --only W-R07-01L,W-R07-03DF --out ~/orbit-sprint-evidence/redesign/R07/run-03
# 只跑和当前改动相关的画面（工作区改动 + 未跟踪文件；带 ref 时再加上 ref...HEAD 的改动）
node scripts/visual/compare-redesign.mjs --suite scripts/visual/views/web-R07.json --changed --out <dir>
node scripts/visual/compare-redesign.mjs --suite scripts/visual/views/web-R07.json --changed origin/redesign --out <dir>
# 收口：全量（不带 --only / --changed）
node scripts/visual/compare-redesign.mjs --suite scripts/visual/views/web-R07.json --out <dir> --workers 3
```

- **并行**：`--workers N`（默认 3）——一个浏览器进程里同时开 N 个上下文。dev server 是开发模式，太高会拖慢每张、反而更慢；机器忙时用 2。
- **登录只做一次**：一轮里先验证 / 登录一次，存成 Playwright `storageState`（默认 `~/orbit-sprint-evidence/redesign/.auth/<账号>.json`，权限 600，在仓库外，**不要提交**；`--storage` 可另指），之后每张直接带上。
- **设计稿缓存**：`~/orbit-sprint-evidence/redesign/.design-cache/`。键 = 画板 + 设计文件与 `kit/` 全部文件的内容哈希 + 宽度 + 主题 + 截图参数（点击、移除、展开）+ 渲染高度。设计稿没改就不开设计稿页面（每张省掉页面加载、字体和 1.6 秒动画等待）。设计稿一改，哈希变，自动重截；怀疑缓存时加 `--no-cache`，或直接删目录。
- **终端摘要**：每张一行（结果、raw、超阈带、未归因带、缺块、耗时、triptych 路径），末尾合计；同样内容写进 `<out>/summary.json`。退出码取各张最大值。
- **加载判定（App，R38 复跑后加，2026-11-11）**：以前截到转圈或骨架屏时，各带都是「缺内容」，归因表的 `[data]` 照样放行，门禁会判 PASS（R38 复跑第一轮 4 张假通过）。现在按 24×24 小块算两侧墨迹，实现侧不到设计的 `--min-ink-ratio`（默认 0.5）就判退出码 7，归因不能放行。从模拟器截的图会每 5 s 重截一次，最多再等 `--settle`（默认 30000 ms），加载完的就照常比。阈值的依据：1738 张历史 App 截图里，真实画面 ≥ 0.85，转圈 / 骨架屏 ≤ 0.08（登录页约 0.46，不是专门识别它）。`--min-ink-ratio 0` 关闭。Web 脚本没开。
- **缺块警告**：按 24×24 小块找「设计稿有内容（与该块主色差 ≥24 的像素 ≥6%）、实现几乎为空（≤1%）、且两边真不一致的像素 ≥10%」的地方，合并成矩形报出来，**raw 低也报**（R07 复核 M6：1024 抽屉尾整块缺失时 raw 只有 0.013）。只报警、不改退出码——看到 ⚠ 一定要打开 triptych。用 R07 证据验证：第一轮假通过的 03DF 报出，修复后通过的局部视图除真缺块（1024 建议计数、メモ「＋」、抽屉中间建议）外零误报。
- **App 版**同样支持 `--suite / --only / --changed / --no-cache` 和摘要：清单每张 `{ id, design, board-index | board, themes?, url?, wait?, shot? }`；设计稿截图按 `--workers` 并行预取（走同一缓存），模拟器部分严格串行：`simctl ui <sim> appearance <theme>` 切主题 → 有 `url` 就 `simctl openurl` 深链 → 等 `wait`（默认 2500ms）→ 截图。键为 `<id>-app-<theme>`。

**字体（2026-10-12，R05 发现）**：kit 的字体栈以 `-apple-system` 开头，这是 Safari / iOS 专用名，**Chrome 不认**，所以在 Playwright Chrome 里设计稿的英文和数字整个退到 Hiragino Sans（CDP：`CSS.getPlatformFontsForNode` 显示「CFO Night Tokyo」= `HiraginoSans-W6`）。iOS 真机同一个栈英文、数字走 SF，同样 17px 的「Task」设计图宽 47px、真机约 35px，含英文数字的带全部超阈。
- **App 门禁**：`compare-redesign-app.mjs` 渲染设计稿时在 `--font` / `--font-num` 的 `-apple-system` 前插入 Chrome 的同义名 `BlinkMacSystemFont`（macOS 系统 SF）。CDP 核实：英文变 `.SFNS-*`，假名仍是 `HiraginoSans-*`，与 iOS 一致。「SF Pro Rounded」本机没有，数字退到 SF。映射版本 `sf-latin-1` 进缓存键，旧截图自动作废；排查时 `--keep-design-font true` 看原样。R05 `it1-task-cal-light` 验证：「Task」标题块的差异从 12.9% 降到 6.6%（字宽对齐，剩下的是 Chrome 1× 与 iOS 3× 缩小的栅格化差），标题带从 0.0372 降到 0.0235，剩下的是日期数据不同（设计「10月7日（水）」/ 真机当天日期）。
- **App 画框半像素偏移（2026-10-12，R05 发现）**：`app.html` 里 `.phone` 画框的页面 y 常是小数（367.75、1563.5…），截出 390×845，底栏胶囊和图标整体低 1px，底栏那条带一直判不一致。App 版现在截图前也把画框搬到左上角整数坐标（lib `moveFrameToTop`，与 Web 版同一做法）；缓存键升到 v2，旧截图自动作废。R05 `it1-task-cal-light` 验证：设计图 390×844，胶囊下边缘与真机同在第 814–815 行（改前 815–816）。
- **App 设计侧按 3x 渲染再缩到 1x（2026-10-12，R05 发现）**：1x 渲染时 Chrome 把 SVG 图标边对齐到整像素（324.5 → 325），真机是 3x 渲染后缩小、保留 0.5px 的灰边，只框住图标的细带也差 0.025–0.03。App 版现在设计侧 `deviceScaleFactor: 3`，截图后用和真机截图同一个面积平均缩放（lib `resize`）缩到 1x，两边走同一条栅格化路径；`--design-scale 1` 回到旧做法；缓存键 v3，旧截图作废。R05 `it1-task-cal-light` 验证：顶栏 🔍 图标块（两边形状相同）差异 0.0010 → 0；底栏图标块仍差 11–14%（±2px 搜索后），是那张旧截图里图标本身与设计稿不同，不是栅格化。Web 门禁不受影响（两边都是 Chrome 1x）。
- **Web 门禁不注入**：设计稿和实现都在 Chrome 里渲染、用同一个栈，CDP 核实两边英文都是 `HiraginoSans-W6`，比对有效。但这也意味着 **Mac 上的 Chrome 用户看到的英文数字是 Hiragino，不是拍板①想要的 SF**（Safari 用户是 SF）；要改得在实现的日文栈里加 `BlinkMacSystemFont`，同时 Web 设计侧也要注入同样的映射，待产品负责人决定后一起改。

**耗时（同一台机器、同一 dev server，新旧交替跑两轮取负载相近的一组）**：新旧两种跑法逐张数字一致（16 张 × 冷 / 热各两轮，raw、超阈带、未归因带完全相同）。

| 跑法（R07 清单里 16 张：整屏 + 局部、1440 / 1024 / 390、含点击与悬停，负载平均值 10–12） | 用时 | 每张 |
| --- | --- | --- |
| 旧：gate.py 每张起一个 node 进程、串行、每张重开设计稿并探一次登录 | 138.8s | 8.7s |
| 新：`--suite --only`，设计稿冷缓存，`--workers 3` | 82–83s | 5.2s |
| 新：设计稿热缓存（设计稿没改），`--workers 3` | 36s | 2.3s |
| 新：迭代时只跑当前一张（`--only W-R07-01L-1440-light`，热缓存，含启动与登录验证） | 15s | — |

按每张折算，R07 全量 76 张：旧约 11 分钟 → 新冷缓存约 6.6 分钟、热缓存约 3 分钟；迭代时只跑当前画面约 15 秒一张。App 版设计稿一侧：单张 3.9s → 缓存命中 0.4s（模拟器截图仍串行，取决于深链跳转与等待）。

机器很忙时（其他会话在跑全量测试，负载平均值 40–60）：旧脚本 16 张用了 1217s，其中 6 张超时失败；新脚本同样负载下热缓存 124s、无失败（登录验证与登录页等待已放宽，画板未渲染完时会轮询）。证据：`~/orbit-sprint-evidence/redesign/gate-speed/ab2/`（`timing.log` 含每轮开始时的负载）。

## 省额度：先看文字结论，图按需看（2026-10-12，用户决定）

**超阈带文字表**（Web / App 都有，默认开）：每张跑完打印每条超阈值带的带号、y 范围、mismatch、**偏移估计**（实现相对设计，墨迹的行 / 列投影互相关，±12px 内）、**底色与字色**（设计 / 实现的 hex 与 ΔE）、墨迹像素数和归因状态。一侧几乎没有墨迹时偏移标「缺内容」、字色标「无」。同样内容在 `result.json` 的 `bandsReport`。
```
W-R07-01H-1024-light：超阈值带 1 条
  带  y范围      mismatch  dx  dy  底色                    字色 / 图形色            墨迹px(设计/实现)  归因
  1   30-60      0.0589      0   0  #f4ecf4/#f4ecf4 ΔE0     #1c1c24/#1c1c24 ΔE0      1729/1475          [data]
```
读法：dx / dy 非 0 → 位置偏了，先查间距和对齐；ΔE 大 → 颜色 token 用错；墨迹数差很多 → 缺或多了内容（看 ⚠缺块）。三联图、diff 等整图照常写进证据目录，摘要只列目录不列图；**只有文字说不清时才打开图**。
- `--crop`：把每条超阈带裁成「设计 / 实现 / diff」竖排小图（`<out>/bands/band-<n>.png`），要看图时只看这几张小图。

**`--style-diff`（Web）**：在设计稿画板和实现页上逐元素取计算样式和位置，按配对键比，打印不一致项（元素、属性、设计值、实现值），全表在 `<out>/style-diff.json`。
- 分两层：**文字层**（键 = 文字内容）比字体、字号、字重、行高、字距、颜色，位置用文字本身的包围盒（与 DOM 结构无关）；**控件层**（键 = 文字 + `⇡`）是文字所在的最近交互元素（a / button / label / li / role=tab…，没有就是元素本身），比位置大小、背景、内边距、间距、边框、圆角、阴影。
- 没有文字的元素用 `aria-label` 或 `data-design-id` 当键；纯容器（卡片外框等）要比就在设计稿和实现上加同名 `data-design-id`。
- 容差：位置 1px、数值 0.5px。设计稿里有、实现里配不上的键单列（多半是数据文字不同）。
- 配合 `--region` 只比这一块里的元素；配合 `--suite … --only <画面>` 用。开了 `--style-diff` 会打开设计稿页面取样式（截图仍可用缓存）。
```
node scripts/visual/compare-redesign.mjs --suite scripts/visual/views/web-R07.json --only W-R07-01H-1024-light --style-diff --out <dir>
W-R07-01H-1024-light：样式比对 配对 8 / 设计侧 9 个有键元素，不一致 7 项；实现里没找到 1 个："3"
  "編集" <button/span>                               line-height        设计 19.5px     实现 20.15px
  "次の一手" ⇡ <button/button>                         box.w              设计 130        实现 106
```
（R07 验证时它查出了像素门禁没报的两处真差异：左栏 logo 与标题区按钮文字的行高 1.55 ≠ kit 1.5。）

**`--extract-board <文件> <画板序号或标题> [--to <文件>]`**：只抽出单个画板的源码——画框的 `outerHTML` + 命中画框内元素的 CSS 规则（含 `:root` / `[data-theme]` 的 token 变量；`@media` 与按分组写的嵌套规则保留外层）。照它搬 DOM 和 CSS，不读整个设计稿文件。
```
node scripts/visual/compare-redesign.mjs --extract-board b12-missing-states.html 88 --to /tmp/n07b.html
node scripts/visual/compare-redesign.mjs --extract-board web.html "ホーム新用户空状态"      # 不带 --to 直接打印
```
标题按包含匹配（同 `--board`）；序号见 `--list`。设计稿是普通 HTML + `kit/`，这里用浏览器渲染后抽取，所以 `dist/` 里自解压的合并版同样适用。

**App**：文字表与 `--crop` 同 Web；不做样式比对（模拟器里没有 DOM）。

## 逐件对照：01-system 规格格（R31a，2026-10-18；R31b 与以后改组件都用）

组件按 `01-system.html` 的**规格格**逐像素比，不再只靠整屏画面。

- **规格格**：`#<sec2 id>`（c-toast … n-add；第一部分没有 id 的小节写标题子串）之后、下一个小节标题之前的每个 `.comp` 演示区（不截 `.doccard`）；演示区里有 `.duo` 就按主题取 `.stage[data-theme]`，其中每个 `.cell` 一格，没有 `.cell` 时整块 stage 内容一格。裁剪框 = 格里除标题（`.cap` / `.stage-t`）外的内容。含 `mini()`（`transform: scale`）的格**不比**（工具拒绝）。设计侧准备时把 `.stage` 的文档雾面底换成纯 `--bg`（`--design-stage keep` 保留），并把文档按小数部分挪到整数坐标。逻辑在 lib `specCellsInPage`。
- **列格**：`node scripts/visual/compare-redesign.mjs --list-cells --design 01-system.html [--section c-confirm] [--theme dark] [--json]`（每行：小节、格序号、类型、宽×高、duo / mini、格标题）。
- **App**：清单项写 `{ id, design: "01-system.html", section, cell, path, region }`，样例 `views/app-R31a-components.json`。实现侧 = 展示页小节 `/showcase/components/<section>-<cell>?theme={theme}`（`{theme}` 按主题展开），截图**缩到设备点、不按 390 缩**（组件按真实点数比），按 `region`（设备点、整数）裁。弹层随屏幕定位时 `region` 的 x 写 `c`（居中）、y 写 `c` / `b`（居中 / 贴底），按设备尺寸换算（16e 390×844、17 Pro 402×874 都对）。
  - **跳转 `path`** = 开发开关 open-path：脚本先结束 App，把路径写进 App 数据容器里 AsyncStorage 的 `orbit.dev.openPath`，再启动 App；不走 `simctl openurl`（系统确认框）。Metro 要带 `EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path`（不带 `CI=1`）；开发包连别的 Metro 端口用 `xcrun simctl spawn <udid> defaults write app.agenthubs.orbit RCT_jsLocation -string "localhost:<端口>"`。带 `path` 时默认等 8 秒（`--wait` 改；冷启动首次打包要更久）。`--bundle-id` 默认 `app.agenthubs.orbit`。
  - ```bash
    node scripts/visual/compare-redesign-app.mjs --suite scripts/visual/views/app-R31a-components.json --simulator <udid> --out <dir> [--only A-R31a-c-confirm-0] [--wait 10000]
    ```
  - 整屏画板也能用 `--region` / `--design-region`：只给 `--region` 两侧同一块（老用法）；另给 `--design-region` 时设计侧按它、实现侧按 `--region` 各自裁（两侧不在同一位置；DEFERRED-A R30-02）。
- **Web**：`compare-redesign.mjs` 同样认 `--section` / `--cell`（1x，带缓存）；实现侧取视口截图后按 `--region`（CSS px、整数、视口坐标）裁，或 `--app-clip "<选择器>"` 直接截该元素（Playwright 先滚到可见处）。判定按 RD-29（与 App 同：所有超阈值带都归因即通过，raw 只作参考；`--raw-threshold 0.02` 可恢复旧卡法）。规格格默认 `--grid 30`。
  - ```bash
    node scripts/visual/compare-redesign.mjs --design 01-system.html --section c-ai --cell 0 --theme light \
      --app "http://localhost:<端口>/showcase/components/c-ai-0" --region "0,0,280,120" --width 1440 --grid 30 --out <dir>
    # 清单：{ "id": "W-R31b-c-ai-0", "design": "01-system.html", "section": "c-ai", "cell": 0, "app": "/showcase/components/c-ai-0?theme={theme}", "region": "0,0,280,120", "width": 1440 }
    ```
  - 实现侧要和设计侧一样落在**整数坐标**：2026-10-18 用同一份 01-system 自比，实现侧不对齐时 c-ai-0 仍有 0.02–0.03 的带（小数坐标栅格化），对齐后 raw = 0。展示页小节请画在整数坐标、固定宽度。
- **`[contrast]`（RD-26）**：归因理由以 `[contrast]` 开头的带，工具逐像素判定，不是写了就算。允许的替换只在 `contrast-substitutions.json`（`{ design, impl, bg, contrast: [impl, bg] }`；新增替换对必须先进 `tokens.json` 的 `color.contrast`，`tests/scripts/redesign-pixel-components.test.ts` 检查两份一致）。算法（lib `checkContrastBand`）：该带里每个不一致像素（门禁同口径，单通道差 ≥24，按该带最佳 dy 对齐），找一条替换和一个 α，使「设计像素 ≈ 原色与底色按 α 混合」且「实现像素 ≈ 加深色与同一底色按同一 α 混合」（两侧 ΔE76 ≤ `CONTRAST_DELTA_E` = 4，α 步长 1/`CONTRAST_ALPHA_STEPS` = 1/64）；解释不了的像素超过带内不一致像素的 `CONTRAST_MAX_UNEXPLAINED` = 5% 判该带不通过。文字表的归因列显示 `[contrast]` 或 `[contrast]✗ 解释不了 x%（n/m px）`；`cells.json` 每带带 `contrast` 明细（各替换解释的像素数）。深色主题里加深版与原值相同的替换自动跳过。

## 画板预检工具：`board-preflight.mjs`（2026-10-14）

新页面**写界面之前**先跑（HOW-TO §8「画板预检」）：读设计稿画板的 DOM 与计算样式，把以后会变成返工的问题先列出来。直接 `file://` 渲染设计稿，不需要设计稿服务和 dev server；只读，不改任何文件。纯函数在 `board-preflight-lib.mjs`，单测 `tests/scripts/board-preflight.test.ts`。

```bash
node scripts/visual/board-preflight.mjs --design b12-missing-states.html --board W-R25-07
node scripts/visual/board-preflight.mjs --design web.html --board-index 17,21 --md /tmp/checklist.md --json /tmp/preflight.json
node scripts/visual/board-preflight.mjs --suite scripts/visual/views/web-plan-A.json --only W-R24-02
node scripts/visual/board-preflight.mjs --design b9-import-plan-v2.html --board-index 8 --rev 19624d5e1~1   # 旧版画板
```

输出四段文字结论（每块画板一组），最后一行小结；`--json` 存全部结果，`--md` 存可填写的数据来源清单：
1. **token 覆盖**（第 3 项）：画板可见元素用到的字号、行高（按比值）、字距（em）、圆角、内外边距与 gap、文字 / 背景 / 边框色、阴影，逐值对 token 源 `shared/design/tokens.json`（Web `--fs-*` / `--lh-*` / `--r-*` / `--space-*` / 颜色变量，App `designFont` / `designRadius` / `designSpace` / `designColors`）。列「**近似但不等**」（字号 ±1px、行高 ±0.06、圆角 ±1px、颜色 RGB 距离 ≤14：如行高 1.55 vs `--lh-body` 1.5）和「**缺 token**」（间距不在 `--space-*` 刻度上的单独一行），每项带出现次数、最近 token 和位置。颜色只有另一主题有同值时标「主题串色」。
2. **画板自洽**（第 1 项，提示不是失败）：「選んだ n件」vs 同卡片勾选行数；标题「n人 / n件」vs 画出的行数（n ≤ 12、无「すべて / もっと」入口）；「合計 / 話した人 / 人脈…」总数 vs 重复元素里的分项合计；同一画板同一标签不同数字（列表每行各自的数字不算）。另列同文件其他画板同一标签的不同数字（不同状态可能本来就不同，`--no-bundle` 关掉）。
3. **数据来源清单**（辅助第 2 项）：文字、按钮、图标、输入框逐行（design-id `k-*` / 类名 / 文字），`--md` 写成表格让实现者在 PLANNER 里逐行填契约字段或接口；标出「疑似无功能」：🎤 / 语音、＋ 入口、自由输入框、emoji chip。导航壳默认不列（`--with-shell` 才列）。
4. **状态与断点**（第 5 项）：扫全部设计稿的画板清单（按文件内容哈希缓存在设计稿缓存目录），列同画面的宽度（web / web1024 / mweb390 / phone）和浅 / 深，缺的写「设计稿无」；识别中途状态（toast、弹层 / 抽屉 / 菜单打开、展开中、加载中、表单只填一半、标题含「送信中」等），提示在画面清单写明怎么进到这个状态。`--no-variants` 跳过扫描。

验证（2026-10-14）：b12 W-R25-07 旧版（`--rev 9c82c4ec~1`）报「話した人 21人 ≠ 分项合计 19人」；b9 #8 旧版（`--rev 19624d5e1~1`）报「選んだ 4件 但勾选 3 行」；web.html #17 报行高 1.55 ×15 近似 `--lh-body` 1.5。三处修后版本均不再报自洽问题。单块画板约 5–10 秒（b12 近 300 块画板要多几秒）；首次扫全部设计稿的画板清单多十几秒，之后走缓存。

## Web：`compare-redesign.mjs`

```bash
node scripts/visual/compare-redesign.mjs \
  --design web.html --board "Task · プラン 概要（進行中 46）" \
  --app "http://localhost:3000/app/tasks?tab=plan" \
  --width 1440 --theme light \
  --login qa@orbit.test --storage <scratchpad>/qa-storage.json \
  --out ~/orbit-sprint-evidence/redesign/R24/run-01/plan-overview-1440-light \
  --grid 100 --attribution scripts/visual/attribution-redesign-R24.json --grid-view plan-overview-1440-light
```

- **宽度 × 主题**：RD-16 要求 1440 / 1024 / 390 × 浅色 / 深色共 6 张。1440 对 `web` 画板，1024 对 `web1024`，390 对 `mweb390`；设计稿没有某个宽度的画板时记「设计稿无此宽度」并请用户拍板，不许拿别的宽度凑。
- **主题**：设计侧把画框的 `data-theme` 设成 `--theme`（kit 的 token 按 `[data-theme]` 级联，深色画板与浅色画板是同一份结构）；实现侧只用 Playwright `colorScheme`（清掉 `localStorage["orbit-theme"]`，让实现处于默认「自動」，与设计稿头像菜单的「外観：自動」一致）。
- **完整页面**：设计侧把画框内部滚动区（`.main` / `.rail` / `.scroll`）展开成自然高度；实现侧**不用** Playwright 的 fullPage，而是取两侧自然高度的最大值 H，把实现的视口直接设成 `宽 × H`、把设计画框高度设成 H 再截——实现的左栏是 sticky + 100vh，fullPage 截图里它只盖住第一屏，「同一块高屏幕」才可比。`--viewport-only` 关掉展开，只比第一屏。
- **画框外壳**：设计侧先把画框搬到页面左上角（外面套一层与原祖先同名类的空壳，保留按分组写的嵌套样式；其余内容隐藏；不滚动就能截——画框原位在文档深处时，带 `backdrop-filter` 的右栏在滚动偏移下文字会错 1px 行，2026-10-12 R07 返工实测），再去掉画框圆角、阴影、注释针（`body.no-pins`）；`mweb390` 另去掉状态栏、Safari 地址栏和 Home 指示条（浏览器 / 系统外壳），并把为 Safari 底栏抬高的胶囊导航放回「视口底边之上同样间距」的位置。实现侧隐藏 Next dev 指示器。
  - **基线不可直接比较**：2026-10-12 起（R07 返工）的门禁数字与此前的 run-01 不可直接比较（搬画框只去掉滚动造成的栅格差，但会改变带底色 / 模糊效果区域的数字）。空壳只复制祖先的 `className`，祖先上的 id、`data-*`、内联 CSS 变量、`:nth-child` 依赖会丢：新 Sprint 首次用某份画板时，先抽一张与旧基线对比，确认画板没有依赖这些。
  - **局部视图用细带**：`--region` 视图建议 `--grid 30`（R07 复核 M6：整块只算一条带时，白底上缺一整块控件 raw 也可能 <0.02）；每个「通过」都要人看过 triptych。
- **登录**：`--login <email>`，密码只从 `--password-env`（默认 `ORBIT_PRIMARY_TEST_ACCOUNT_PASSWORD`）/ `.env.local` 读，不接受命令行明文、不打印。`--storage <文件>` 复用登录态（连续跑几十屏不撞登录限流）；该文件含会话 cookie，放 scratchpad，不要提交。
- **局部**：`--region "x,y,w,h"` 只比一块（例：1440 左栏 `0,0,84,960`、右栏 `1080,0,360,960`），用于导航壳分件验收；画面是否通过仍以整屏数字为准。
- **交互**：`--steps '<JSON 数组>'` 按顺序执行实现侧操作（`{"click":sel}` / `{"keys":"Meta+k"}` / `{"type":"文字"}` / `{"fill":[sel,文字]}` / `{"upload":[sel,文件]}` / `{"hover":sel}` / `{"wait":ms}` / `{"waitFor":sel}`）；`--click "<选择器>"`（可重复，实现侧先点开抽屉 / 弹层）、`--design-click "<画框内选择器>"`（设计侧）、`--wait-for "<选择器>"`、`--design-remove` / `--app-remove`（**只用于临时归因调查，正式数字不许用**）。

## 整页原型：`--design-page`（R36a，2026-11-01）

`plan-draft-v5-proposal.html`（计划初稿 v16）不是 kit 画板：没有 `.web` / `.phone` 画框，状态靠 URL 参数（`?goal=fund|sales|hire&page=draft|home&device=web|m&spec=0|1&bar=0`，`bar=0` 不渲染顶部 `.proto` 操作条；原型只加了读取，不带参数时与改前渲染逐像素相同）。这类设计稿用整页模式：

```bash
node scripts/visual/compare-redesign.mjs \
  --design "plan-draft-v5-proposal.html?goal=fund&page=draft&device=web&bar=0" --design-page \
  --design-clip ".page" --design-clip-bottom ".app" \
  --app http://localhost:3201/app/plans/flow/intake_v16_fund --app-clip "[data-plan-draft-v3]" \
  --login qa@orbit.test --wait-for "[data-plan-draft-v3]" --width 1440 --theme light --grid 100 --out <dir>
# 手机：--design "…&device=m&bar=0" --design-page --design-as-mweb --width 390（同样的 clip）
```

- `--design-page`：设计侧把整个 `body` 当画框，视口宽 = `--width`；`--design-as-mweb` 时去掉原型的手机外框（`.stage` 内边距、`.app` 的 10px 边框 / 圆角 / 阴影：设备外壳不是网页内容，同 mweb390 去状态栏的口径），页面就是 `--width` 宽的手机网页。
- `--design-clip "<选择器>"`：只截该元素的外接矩形；`--design-clip-bottom "<选择器>"` 把下边缘延到另一元素的底边（原型的底部 dock 是 `.app` 的绝对定位子元素，不在 `.page` 里，这样一起截进来）。`--app-clip "<选择器>"`：实现侧同样只截该元素（整页视口下截完再裁）。两侧按同一块比；导航壳（左栏 / 页头 / 右栏）不在比对范围内——它们是 R07 / R23 已过门禁的壳，原型里画的是 76px 示意轨。
- `--style-diff` 在 clip 模式下以两侧的 clip 元素为根取样（配对键不变）。
- 设计稿缓存另起一组键（`v: 2` + `page` / `clip` / `clipBottom`），不与画板模式混用；清单里每张可写 `"design-page": true, "design-clip": …, "design-clip-bottom": …, "app-clip": …, "design-as-mweb": true`（见 `views/web-R36a.json`）。
- 整页模式也能拿来验「原型改动没改视觉」：改前文件另存到 `docs/designs/redesign-2026-10/_x.html`（不提交），`--design _x.html --design-page --app http://localhost:3320/redesign-2026-10/<改后>.html --no-cache`，raw 应为 0。

## 新风格画框：`.m3`（ns1440 / nsm390，2026-11-30）

`new-style/ja-web-desktop_2026-11-29/*.html`（1440）与 `new-style/ja-web-mobile_2026-11-30/*.html`（390）没有 `.web` / `.phone`，每块画板是一个顶层 `.m3`（不在另一个 `.m3` 里）。页面里**一个 `.web` / `.phone` 都没有**时，`--list` / `--board` / `--board-index` / `--board-kind` 改按文档顺序收这些 `.m3`（旧设计稿的序号、结果、缓存键都不变）：

- kind：`ns1440`（电脑 `.m3`）、`nsm390`（手机 `.m3.mw`）；视口高 960 / 844，整页截图仍走「同一个高视口」口径。
- 标签：电脑 = 画框前最近的 `.lab`（去掉 `.ctl` 状态切换按钮的字）；手机 = 所在 `.brd` 的 `.bh b` + 「浅色 / 深色」。规格条（`.m3.specs`，如 `#hS`）也列出、标签后带 `[specs]`，它不是页面，不要拿去比。
- 主题 = 画框自己的 `data-theme`（浅 / 深是两块画板，不改写）。`--board` 同名命中浅深两块时按 `--theme` 取同主题那块；`--theme` 与画板主题不一致时提示并按画板主题截实现。清单里每条只写一个主题（`"themes": ["light"]`）。
- 设计侧去设备外壳：画框搬到左上角、圆角 0、阴影 0；`nsm390` 去掉 `.mw-sb` 状态栏（实现页没有）、宽 390，底部胶囊 `.mw-tab` 保留（实现是 `position: fixed` 贴视口底，高视口整页截图两边都在页面最底下）；`ns1440` 宽 1440。
- 缓存：`new-style/` 下的设计稿用 `v: 3` 的键，旧画板的 `v: 1` 键不受影响。
- `--design-only`：只截设计侧（不开实现页、不要 `--app`），实现没做好时先确认画板截得对；单张和 `--suite` 都能用，汇总表里记 `DSGN`。

```bash
node scripts/visual/compare-redesign.mjs --list --design new-style/ja-web-mobile_2026-11-30/network-mobile.html
# 人脈 pilot（电脑 #1 浅 / #2 深，手机 #0 浅 / #1 深）
node scripts/visual/compare-redesign.mjs --suite scripts/visual/views/web-NS-pilot.json --out ~/orbit-sprint-evidence/new-style/network/run-01
node scripts/visual/compare-redesign.mjs --suite scripts/visual/views/web-NS-pilot.json --design-only --out <dir>   # 只看设计侧
```

`compare-redesign-app.mjs`（App）还没接 `.m3`，App 侧暂不能直接比新风格画板。

## App：`compare-redesign-app.mjs`

```bash
# 推荐 iPhone 16e：390×844pt @3x，与设计画框同尺寸，缩放后像素一一对应
xcrun simctl boot <16e-udid>
xcrun simctl status_bar <16e-udid> override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3 --dataNetwork wifi
xcrun simctl spawn <16e-udid> defaults write -g AppleLanguages -array ja-JP   # 改完重启 App
# 用 mcp__Claude_Code_iOS_Simulator__control 点到目标画面，等 ≥8 秒，再：
node scripts/visual/compare-redesign-app.mjs --simulator <16e-udid> \
  --design app.html --board "Task · プラン 概要（上）" --theme light \
  --out ~/orbit-sprint-evidence/redesign/R24/run-01/app-plan-overview-light --grid 100
# 或比对已有截图：--shot <png>
```

- 截图按 `宽 / scale` 换成设备点，再等比缩到设计画框宽 390；非 390pt 设备（如 17 Pro 的 402pt）竖向多出的部分计入差异。
- **系统外壳**：设计侧去掉灵动岛与 Home 指示条（硬件 / 系统画的，模拟器截图里没有）；两侧顶部 50pt 状态栏涂成同一灰色不计差异（时间、信号、电池由 iOS 绘制）。要查状态栏字色时加 `--keep-system`。
- 深色：模拟器 `xcrun simctl ui <udid> appearance dark`（App 跟随系统时），或在 App 设置里切换；`--theme dark` 让设计画框也切深色。
- 登录：在模拟器里用 `xcrun simctl pbcopy <udid>` 放密码，在密码框长按 → Paste，不要把密码打进对话或命令行参数。
- 开发包的 LogBox 黄条（「Open debugger to view warnings」）不是产品界面，截图前点掉。

## 门禁与归因

- **整屏 raw ≤ 0.02**（~~硬卡~~ → 两端自决定表 §20 / RD-29 起只作参考，通过 = 所有超阈值带都有正当归因）。两侧高度不同时，多出来的那一截按全部不一致计入（0918 只比较短的一侧，会让「实现少了一整段」的屏数字反而好看）；带同样按设计稿高度切，设计稿有而实现没有的那一截判 1。
- **`--grid [带高，默认 100]`**：整宽带逐带比对，写 `<out>/cells.json`；超 `--grid-threshold`（默认 0.02）的带必须在 `--attribution` 文件的 `--grid-view` 键下具名，**且理由必须以 `[data]`（数据文字不同）、`[raster]` 或 `[contrast]`（RD-26，按替换清单逐像素判定，见「逐件对照」）开头**（iOS 3x / Chrome 的字形、图标栅格化残差与 1–3px 折行偏移——位置、字号、字重一致，只是像素不同；用户 2026-10-12 定，2026-10-14 进脚本）。0918 的 `[recorded]` / `[shared]` 放行理由在改版里一律不认。
- 归因文件放 `scripts/visual/attribution-redesign-<Sprint>.json`，格式：

  ```json
  {
    "_schema": "\"<grid-view>\": { \"<band>\": \"[data] 看过该带三联图后写的具体理由\" }",
    "plan-overview-1440-light": { "3": "[data] 目标名与分数是本机库真实计划（设计稿示例为シリーズA 資金調達 / 46 点），字号字重位置一致" }
  }
  ```

  理由必须是看过该带 design / app 对照之后写下的；排版、颜色、间距、字号、字重、圆角、阴影、图标、元素有无和顺序有任何不同，都不是 `[data]`，是缺陷，修完再跑。
- 退出码：0 通过；2 用法 / 登录错误；3 画板 / 规格格找不到；5 有超阈值带未以 `[data]` / `[raster]` / `[contrast]`（判定通过）归因；6 整屏 raw > `--raw-threshold`（两端自 RD-29 / 决定表 §20 起默认不卡 raw，raw 只作参考；`--raw-threshold 0.02` 恢复旧卡法）。7（只有 App 脚本）实现侧内容不到设计的 `--min-ink-ratio`（默认 0.5），像是还在加载，归因不能放行。

## 输出

`<out>/design.png`、`app.png`、`diff.png`（不一致像素标红叠在实现图上）、`triptych.png`（设计 | 实现 | diff 三联图，Web 半尺寸）、`cells.json`（逐带结果，按 mismatch 降序）、`result.json`（raw、带数、画板、URL、渲染高度）、`board.json`。App 另有 `simulator-raw.png`（原始 @3x 截图）。

首轮盘点（2026-10-11）用法与结果见 `docs/designs/redesign-2026-10/sprints/maintenance/2026-10-11-pixel-audit.md`。
