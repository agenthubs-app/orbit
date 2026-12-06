# 一级页加载基线（instant-load-2026-12）

- 测量时间：2026-12-06 22:56–23:20 JST（UTC 13:56–14:20），生产已切腾讯云东京自托管后约 1 小时。
- 生产版本：`/api/version` → `{"deploymentId":"a158288359258da3e4a0a83da124c510bf2273f7"}`（镜像 orbit-selfhost:a1582883）。
- 环境：Claude 桌面内置浏览器窗格（Chrome 156），日本家用网络 → orbitailink.com（东京，HTTP/2·h3）；已登录用户账号；只读（只发 GET，没写任何数据）。
- 原始数据：`baseline-raw/*.json`（53 份；`desk-*` 电脑 1440×900、`mob-*` 手机布局 375×812、`sw-*` 页面切换）。重量步骤：`measure-snippets.js`；汇总/估算：`node estimate-slow4g.mjs`（输出就是本文的表）。

## 1. 总表

### 1a 电脑实测（1440×900，不限速，每页整页加载 3 次取中位数，单位 ms）
"内容就绪" = 页面上不再有可见骨架（`.bone` / `[aria-busy=true]`）且 DOM 静止 400ms 的时刻 —— 这是"秒开"最该盯的数。
"可交互≈" = max(内容就绪, 最后一个长任务结束)；窗格里长任务观察器拿不到加载早期的条目（见局限 2），所以实际等于内容就绪。
JS/CSS/字体为压缩后大小（encodedBodySize；本次是热缓存，transferSize≈0，首访需要真下载这么多）。
| 页面 | TTFB | FCP | LCP | 内容就绪 | 可交互≈ | 请求数 | API 数 | 串行层 | JS KB | CSS KB | 字体 KB |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 首页 /app/home | 53 | 168 | 672 | 579 | 579 | 149 | 17 | 2 | 1185 (解压 3771) | 328 | 613 |
| 人脈 /app/contacts | 64 | 196 | 1036 | 804 | 804 | 183 | 13 | 2 | 1197 (解压 3807) | 329 | 1265 |
| イベント /app/events | 53 | 232 | 668 | 577 | 577 | 130 | 10 | 1 | 1195 (解压 3808) | 328 | 441 |
| 計画 /app/tasks?tab=plan | 43 | 96 | 584 | 553 | 553 | 139 | 14 | 2 | 1314 (解压 4192) | 367 | 612 |
| 受信箱 /app/inbox | 46 | 588 | 820 | 779 | 779 | 140 | 10 | 1 | 1190 (解压 3782) | 328 | 758 |
| 設定 /app/settings | 45 | 592 | 592 | 790 | 790 | 154 | 9 | 1 | 1184 (解压 3766) | 328 | 758 |
| 活动详情 /app/events/<id> | 73 | 572 | 1188 | 2033 | 2033 | 143 | 9 | 2 | 1244 (解压 3957) | 330 | 700 |

### 1b 手机 Slow 4G + 中端 CPU —— **估算**（非实测）
参数按 Lighthouse Slow 4G：RTT 150ms、下行 1.6Mbps（≈204.8KB/s）、CPU 4x。"回访"=静态 JS/CSS/字体已缓存（大多数老用户），"首访"=全部静态资源要下载。
模型：TTFB = 4×RTT（DNS+TCP+TLS+请求）+ 实测服务器等待；FCP = TTFB + HTML 下载 + 实测"HTML 到达→首次绘制"×4；内容就绪 = TTFB + HTML + "HTML 到达→第一批业务 API 发出"×4 + 每个串行层（RTT + 该层最慢服务器等待 + 该层字节/带宽）+ "最后 API 结束→内容就绪"×4；首访再加 静态总字节/带宽；LCP 是封面图的页面首访再加封面下载（188KB）。
| 页面（手机估算） | TTFB | FCP 回访/首访 | LCP 回访/首访 | 内容就绪 回访/首访 | 其中：API 阶段 | CPU(4x) | 首访静态下载 | RSC 预取数 |
|---|---|---|---|---|---|---|---|---|
| 首页 /app/home | 650 | 1210 / 12250 | 2420 / 14570 | 2320 / 13360 | 700 | 860 | 11040（2126 KB） | 21 |
| 人脈 /app/contacts | 660 | 1400 / 15840 | 3390 / 17830 | 3150 / 17590 | 710 | 1560 | 14440（2791 KB） | 18 |
| イベント /app/events | 650 | 1460 / 11660 | 1980 / 13300 | 1890 / 12090 | 390 | 740 | 10200（1964 KB） | 10 |
| 計画 /app/tasks?tab=plan | 640 | 930 / 12820 | 2070 / 13960 | 2040 / 13930 | 800 | 500 | 11890（2293 KB） | 9 |
| 受信箱 /app/inbox | 640 | 2900 / 14700 | 3410 / 15220 | 3370 / 15170 | 570 | 2050 | 11810（2277 KB） | 10 |
| 設定 /app/settings | 640 | 2960 / 14730 | 3250 / 15020 | 3250 / 15020 | 390 | 2080 | 11770（2270 KB） | 26 |
| 活动详情 /app/events/<id> | 670 | 2740 / 14530 | 4410 / 17320 | 4410 / 16210 | 1720 | 1930 | 11790（2274 KB） | 13 |

## 2. 每页最大三个耗时来源（按电脑实测时间线判断，括号内为手机估算放大后的量级）

| 页面 | 1 | 2 | 3 |
|---|---|---|---|
| 首页 | 15 个并发 API 中最慢的 discover/todo/secretary 服务器等待 360–380ms，整批 ~400ms 才齐 | 串行第 2 层：`/api/events//attendees/record` 回来后才发 `/api/events//venue?view=record`（+90–140ms）；注意两个 URL 的活动 id 是**空的**（`events//`），像是没有当前活动时仍在请求 | 首访静态 2.1MB（JS 1.2MB 含 66623 块 229KB/解压 728KB、字体 613KB）→ 手机首访 ~11s 纯下载 |
| 人脈 | 主名单 `/api/contacts/page?limit=20` 要等 11 个辅助请求（`network/analysis` 最慢 ~280ms）结束后才发 → 串行 +150–250ms | 字体 23 个文件 1.27MB（是其他页的 2 倍，首访实测真下载了 671KB） | LCP 是头像/首字母（`SPAN.mm`），比内容就绪晚 ~200ms；3 次中有一次 LCP 到 2.0s |
| イベント | `events/discover` 往返 ~270ms（本页最慢的一个），其余 8 个并发 ~180ms | 封面图 188KB（webp）是 LCP 元素，手机首访单图就要 ~1s | 首访静态 1.96MB |
| 計画 | 串行第 2 层：`agent/plans/v2/summary` → `plans/v2/<id>` + `plans/v2` + `tasks/page?status=completed&limit=50`（+110ms） | 10 个并发头部请求（profile/account/inbox/todo/events/contacts…）与计画本身无关但同批，服务器等待 ~190–270ms | JS 比其他页多 130KB（1.31MB）、CSS 367KB |
| 受信箱 | **HTML 到达后约 450–550ms 屏幕一片空白**（首次绘制 ~590ms，期间没有网络请求在跑 → 推断是主线程执行/水合或渲染被挡，手机 4x 后 ≈2s） | 6 个收件箱 API 在 ~590ms 才发出（同上被推迟），各自 ~130–160ms | 收件箱同时读两份通知（`notifications` 和 `&history=true`） |
| 設定 | 同受信箱：首次绘制被推迟到 ~590ms（≈2s 手机） | `/api/host/center` 服务器等待 ~460ms，最慢 | `/api/profile` 同一页面重复请求 2 次；进页预取 26 个 RSC 路由 |
| 活动详情 | 串行：`/events/<id>/overview` 服务器等待 **570–850ms** → 之后才发 `attendees/record`（**620–1050ms**）+ `host/events/<id>/overview`；两层合计 ~1.5s，是 7 页里最慢 | 同受信箱：首次绘制被推迟到 ~570–670ms（3 次中 2 次；第 1 次 140ms） | LCP 封面图 + `attendees/record` 解压 31KB |

共性：
- 所有页都先发 `/api/changes`（~35ms），再发一批"外壳"请求：`profile`、`version`、`account/me`、`inbox/summary`（每页 4 个，4×~150ms 服务器等待并发，占了每页一半请求）。
- 首页/人脈/イベント/計画 首次绘制 100–230ms；受信箱/設定（3 次都是）、活动详情（3 次中 2 次）首次绘制 570–670ms —— 两组差 ~450ms，网络上看不到原因，需要用 DevTools Performance 面板（或在代码里加 performance.mark）确认是哪段 JS。
- 每页还会加载 3 个 Google Fonts 外链资源（`fonts.googleapis.com` css2 Noto Sans JP/SC）——跨域没有 Timing-Allow-Origin，大小算不进上表。
- 手机布局（375×812）请求的 API 集合与电脑完全一致（同一份数据，两套 DOM），总请求数多 30–40 个（多出的是 RSC 预取和图片）。

## 3. 页面切换（客户端导航，电脑 1440×900）
从首页（已加载就绪）点 NsShell 侧栏链接，到目标页无骨架且 DOM 静止的时间（ms）。"新请求数 0" = 命中前端缓存/上次结果。
| 切换 | 次数 | URL 变化 | 内容就绪（中位） | 内容就绪各次 | 新请求数 | 最后请求结束 |
|---|---|---|---|---|---|---|
| contacts | 2 | 31 | 399 | 602/399 | 31/0 | 981/0 |
| events | 1 | 32 | 314 | 314 | 10 | 360 |
| home-from-contacts | 2 | 32 | 32 | 32/32 | 4/0 | 105/0 |
| home-from-events | 1 | 31 | 31 | 31 | 4 | 101 |
| home-from-inbox | 1 | 32 | 32 | 32 | 5 | 106 |
| home-from-settings | 1 | 31 | 31 | 31 | 0 | 0 |
| home-from-tasks | 1 | 31 | 31 | 31 | 4 | 142 |
| inbox | 1 | 33 | 574 | 574 | 10 | 657 |
| settings | 1 | 31 | 555 | 555 | 31 | 771 |
| tasks | 1 | 31 | 505 | 505 | 17 | 506 |

读法：URL 30ms 就变（RSC 已预取），回首页 ~30ms（首页有缓存，后台再刷新 4 个请求）；去其他页 300–600ms，基本 = 该页 API 一批的时间（外壳 4 个请求每次切换都重发 `version`/`inbox/summary`）。人脈第二次进入 0 请求但仍要 ~400ms 才静止（渲染本身）。

## 4. 方法与局限
1. **热缓存**：窗格无法清缓存，第 1 次加载前窗格已开过首页，所以电脑实测都是"静态资源已缓存、HTML 与 API 每次真请求"的回访口径；首访靠字节数估算。人脈首轮字体真下载了 671KB（其他页没用到的字重）。
2. **主线程时间拿不到**：Chrome 的 longtask / long-animation-frame 观察器不提供加载早期的缓冲条目，页面加载完才能注入脚本，所以 TBT≈0 和"可交互≈内容就绪"是低估；受信箱/設定/活动详情的 ~450ms 空白只能推断为主线程或渲染阻塞。
3. **手机数字全部是估算**：窗格没有网络/CPU 限速；"×4 CPU"把空白间隔也按 CPU 放大，若那段其实是等待而非计算则高估。手机布局只实测了请求列表（1 次/页），时间不作数（首次 mob-plan 有一次 3.5s 的异常推迟，疑为窗格不在前台）。
4. **串行层**：脚本按"上一个结束后 120ms 内才开始"自动判定，会把紧跟 `/api/changes` 的并发批也算一层；总表里的"串行层"是人工核对后的真实依赖层数，附录里保留自动判定值。
5. **页面切换**第 1 轮在窗格可能不在前台时跑（URL 变化 ~200ms、口径有 bug），表里只用第 2/3 轮；样本少（1–2 次/页），作量级参考。
6. 只测了一个账号、一个活动（evt_4176514ffa2c47e9b4a0，第六期 中日创业交流会，已结束）；数据量大的账号会更慢。
7. 不需要用户做任何事即可复跑：窗格保持已登录、**窗格在前台可见**（隐藏时首个加载曾被推迟到 60s，已丢弃为 desk-home-0）。

## 附录：每页 API 瀑布（电脑第 1 次，ms 相对导航开始）
#### 首页 /app/home（desk-home-1，HTML 到达 54ms，FCP 168ms，内容就绪 712ms）
| 开始 | 首字节 | 结束 | 服务器等待 | 压缩 B | 解压 B | 层 | 紧跟在…之后 | 路径 |
|---|---|---|---|---|---|---|---|---|
| 282 | 321 | 322 | 35 | 227 | 321 | 1 |  | `/api/changes` |
| 321 | 461 | 490 | 139 | 1299 | 2472 | 2 | /api/changes | `/api/profile` |
| 321 | 363 | 382 | 40 | 79 | 59 | 2 | /api/changes | `/api/version` |
| 322 | 470 | 492 | 147 | 785 | 1353 | 2 | /api/changes | `/api/account/me` |
| 322 | 514 | 555 | 191 | 207 | 291 | 2 | /api/changes | `/api/inbox/summary` |
| 323 | 457 | 484 | 134 | 317 | 975 | 2 | /api/changes | `/api/home/layout` |
| 323 | 555 | 587 | 212 | 5686 | 22501 | 2 | /api/changes | `/api/events//attendees/record?context=1&language=zh` |
| 323 | 569 | 581 | 245 | 428 | 694 | 2 | /api/changes | `/api/contacts/summary` |
| 324 | 519 | 556 | 194 | 763 | 2131 | 2 | /api/changes | `/api/events/mine?range=past&limit=50` |
| 324 | 533 | 575 | 207 | 114 | 107 | 2 | /api/changes | `/api/events/mine?range=upcoming` |
| 324 | 706 | 707 | 380 | 1044 | 2996 | 2 | /api/changes | `/api/events/discover?period=upcoming&sort=date` |
| 325 | 706 | 707 | 364 | 297 | 564 | 2 | /api/changes | `/api/todo/page?date=2026-12-06&timeZone=Asia%2FTokyo` |
| 325 | 610 | 706 | 267 | 128 | 119 | 2 | /api/changes | `/api/inbox/secretary/preview` |
| 325 | 563 | 580 | 220 | 77 | 62 | 2 | /api/changes | `/api/home/guide-progress` |
| 326 | 562 | 579 | 218 | 164 | 190 | 2 | /api/changes | `/api/guide/state` |
| 587 | 716 | 728 | 124 | 259 | 363 | 3 | /api/profile | `/api/events//venue?view=record` |
| 712 | 713 | 715 | 0 | 192248 | 192248 | 3 | /api/events/discover?period=upcoming&sor | `/api/event-covers/3f68f85c0c23f11d764d/b183ef68fcfb7336be4180cc.webp` |

手机布局（375×812 实测一次）：API 17 个，与电脑完全相同；请求总数 185（电脑 136）；FCP 1004 / 内容就绪 1565。

#### 人脈 /app/contacts（desk-contacts-1，HTML 到达 64ms，FCP 236ms，内容就绪 972ms）
| 开始 | 首字节 | 结束 | 服务器等待 | 压缩 B | 解压 B | 层 | 紧跟在…之后 | 路径 |
|---|---|---|---|---|---|---|---|---|
| 251 | 281 | 293 | 29 | 227 | 321 | 1 |  | `/api/changes` |
| 480 | 626 | 633 | 145 | 1299 | 2472 | 1 |  | `/api/profile` |
| 480 | 581 | 581 | 100 | 79 | 59 | 1 |  | `/api/version` |
| 484 | 646 | 659 | 162 | 785 | 1353 | 1 |  | `/api/account/me` |
| 484 | 653 | 659 | 168 | 207 | 291 | 1 |  | `/api/inbox/summary` |
| 485 | 741 | 745 | 255 | 428 | 694 | 1 |  | `/api/contacts/summary` |
| 488 | 691 | 693 | 203 | 137 | 136 | 1 |  | `/api/contacts/goal-related-ids` |
| 488 | 704 | 707 | 216 | 1015 | 2019 | 1 |  | `/api/contacts/page?sort=added&limit=3` |
| 488 | 745 | 745 | 256 | 117 | 104 | 1 |  | `/api/contacts/page?needsFollowUp=1&limit=3&tiers=1` |
| 489 | 666 | 671 | 177 | 75 | 57 | 1 |  | `/api/account/recommendation-basis` |
| 489 | 768 | 769 | 279 | 827 | 3120 | 1 |  | `/api/network/analysis` |
| 490 | 709 | 711 | 211 | 48 | 28 | 1 |  | `/api/invite-codes/current` |
| 766 | 918 | 921 | 152 | 3407 | 11242 | 2 | /api/account/me | `/api/contacts/page?limit=20&tiers=1` |

手机布局（375×812 实测一次）：API 13 个，与电脑完全相同；请求总数 176（电脑 155）；FCP 704 / 内容就绪 1062。

#### イベント /app/events（desk-events-1，HTML 到达 53ms，FCP 232ms，内容就绪 577ms）
| 开始 | 首字节 | 结束 | 服务器等待 | 压缩 B | 解压 B | 层 | 紧跟在…之后 | 路径 |
|---|---|---|---|---|---|---|---|---|
| 287 | 319 | 339 | 29 | 227 | 321 | 1 |  | `/api/changes` |
| 298 | 462 | 472 | 121 | 1298 | 2472 | 1 |  | `/api/profile` |
| 298 | 419 | 437 | 78 | 79 | 59 | 1 |  | `/api/version` |
| 299 | 476 | 481 | 134 | 785 | 1353 | 1 |  | `/api/account/me` |
| 299 | 485 | 490 | 143 | 208 | 291 | 1 |  | `/api/inbox/summary` |
| 299 | 562 | 568 | 220 | 1044 | 2996 | 1 |  | `/api/events/discover?period=upcoming&sort=date` |
| 300 | 491 | 491 | 149 | 114 | 107 | 1 |  | `/api/events/mine?range=upcoming` |
| 300 | 481 | 485 | 139 | 763 | 2131 | 1 |  | `/api/events/mine?range=past&limit=50` |
| 300 | 478 | 481 | 136 | 99 | 112 | 1 |  | `/api/events/assessments/availability` |
| 572 | 572 | 573 | 0 | 192248 | 192248 | 2 | /api/profile | `/api/event-covers/3f68f85c0c23f11d764d/b183ef68fcfb7336be4180cc.webp` |

手机布局（375×812 实测一次）：API 10 个，与电脑完全相同；请求总数 175（电脑 118）；FCP 628 / 内容就绪 816。

#### 計画 /app/tasks?tab=plan（desk-plan-1，HTML 到达 47ms，FCP 132ms，内容就绪 588ms）
| 开始 | 首字节 | 结束 | 服务器等待 | 压缩 B | 解压 B | 层 | 紧跟在…之后 | 路径 |
|---|---|---|---|---|---|---|---|---|
| 152 | 231 | 231 | 77 | 227 | 321 | 1 |  | `/api/changes` |
| 239 | 407 | 426 | 167 | 1298 | 2472 | 2 | /api/changes | `/api/profile` |
| 239 | 290 | 301 | 50 | 79 | 59 | 2 | /api/changes | `/api/version` |
| 240 | 426 | 435 | 186 | 785 | 1353 | 2 | /api/changes | `/api/account/me` |
| 240 | 407 | 426 | 166 | 207 | 291 | 2 | /api/changes | `/api/inbox/summary` |
| 240 | 506 | 507 | 265 | 297 | 564 | 2 | /api/changes | `/api/todo/page?date=2026-12-06&timeZone=Asia%2FTokyo` |
| 241 | 458 | 470 | 216 | 114 | 107 | 2 | /api/changes | `/api/events/mine?range=upcoming` |
| 241 | 470 | 470 | 228 | 428 | 694 | 2 | /api/changes | `/api/contacts/summary` |
| 242 | 413 | 426 | 171 | 232 | 305 | 2 | /api/changes | `/api/tasks/page?status=open&scope=all&limit=1&today=2026-12-06&timeZone=Asia%2FTokyo&plann` |
| 242 | 461 | 470 | 219 | 235 | 305 | 2 | /api/changes | `/api/tasks/page?status=open&scope=all&limit=1&today=2026-12-06&timeZone=Asia%2FTokyo&plann` |
| 243 | 470 | 470 | 226 | 659 | 1568 | 2 | /api/changes | `/api/agent/plans/v2/summary` |
| 471 | 554 | 561 | 82 | 192 | 227 | 3 | /api/profile | `/api/tasks/page?status=completed&scope=all&limit=50&today=2026-12-06&timeZone=Asia%2FTokyo` |
| 472 | 584 | 585 | 111 | 4769 | 13656 | 3 | /api/profile | `/api/agent/plans/v2/plan_8acc5121-d35d-4432-896f-6dc30ecc01be` |
| 472 | 561 | 561 | 88 | 338 | 366 | 3 | /api/profile | `/api/agent/plans/v2` |

手机布局（375×812 实测一次）：API 14 个，与电脑完全相同；请求总数 178（电脑 136）；FCP 3996 / 内容就绪 4185。

#### 受信箱 /app/inbox（desk-inbox-1，HTML 到达 55ms，FCP 620ms，内容就绪 819ms）
| 开始 | 首字节 | 结束 | 服务器等待 | 压缩 B | 解压 B | 层 | 紧跟在…之后 | 路径 |
|---|---|---|---|---|---|---|---|---|
| 140 | 174 | 174 | 33 | 227 | 321 | 1 |  | `/api/changes` |
| 588 | 678 | 679 | 89 | 1299 | 2472 | 1 |  | `/api/profile` |
| 589 | 626 | 631 | 37 | 79 | 59 | 1 |  | `/api/version` |
| 589 | 678 | 679 | 88 | 785 | 1353 | 1 |  | `/api/account/me` |
| 683 | 800 | 816 | 117 | 141 | 137 | 2 | /api/profile | `/api/relationship-communication/conversation-summaries?limit=20` |
| 683 | 809 | 823 | 124 | 208 | 291 | 2 | /api/profile | `/api/inbox/summary` |
| 683 | 818 | 828 | 132 | 263 | 412 | 2 | /api/profile | `/api/inbox/delivery/preferences` |
| 683 | 832 | 833 | 147 | 1622 | 4562 | 2 | /api/profile | `/api/inbox/notifications?language=zh` |
| 683 | 838 | 841 | 153 | 1959 | 6036 | 2 | /api/profile | `/api/inbox/notifications?language=zh&history=true` |
| 683 | 847 | 847 | 162 | 92 | 75 | 2 | /api/profile | `/api/inbox/delivery/usage` |

手机布局（375×812 实测一次）：API 10 个，与电脑完全相同；请求总数 170（电脑 140）；FCP 700 / 内容就绪 870。

#### 設定 /app/settings（desk-settings-1，HTML 到达 45ms，FCP 608ms，内容就绪 1057ms）
| 开始 | 首字节 | 结束 | 服务器等待 | 压缩 B | 解压 B | 层 | 紧跟在…之后 | 路径 |
|---|---|---|---|---|---|---|---|---|
| 125 | 152 | 153 | 26 | 227 | 321 | 1 |  | `/api/changes` |
| 582 | 797 | 841 | 215 | 1298 | 2472 | 1 |  | `/api/profile` |
| 582 | 649 | 658 | 67 | 79 | 59 | 1 |  | `/api/version` |
| 583 | 800 | 845 | 217 | 785 | 1353 | 1 |  | `/api/account/me` |
| 583 | 839 | 865 | 255 | 207 | 291 | 1 |  | `/api/inbox/summary` |
| 583 | 802 | 847 | 218 | 365 | 1195 | 1 |  | `/api/account/usage` |
| 584 | 795 | 841 | 211 | 1298 | 2472 | 1 |  | `/api/profile` |
| 584 | 878 | 897 | 293 | 113 | 107 | 1 |  | `/api/events/mine?range=upcoming&limit=2` |
| 585 | 1048 | 1052 | 462 | 799 | 2273 | 1 |  | `/api/host/center` |

手机布局（375×812 实测一次）：API 9 个，与电脑完全相同；请求总数 184（电脑 154）；FCP 640 / 内容就绪 1049。

#### 活动详情 /app/events/<id>（desk-eventdetail-1，HTML 到达 73ms，FCP 140ms，内容就绪 1701ms）
| 开始 | 首字节 | 结束 | 服务器等待 | 压缩 B | 解压 B | 层 | 紧跟在…之后 | 路径 |
|---|---|---|---|---|---|---|---|---|
| 161 | 197 | 198 | 35 | 227 | 321 | 1 |  | `/api/changes` |
| 193 | 320 | 329 | 126 | 1299 | 2472 | 1 |  | `/api/profile` |
| 194 | 268 | 285 | 73 | 79 | 59 | 1 |  | `/api/version` |
| 197 | 323 | 332 | 123 | 785 | 1353 | 2 | /api/changes | `/api/account/me` |
| 197 | 332 | 333 | 128 | 207 | 291 | 2 | /api/changes | `/api/inbox/summary` |
| 198 | 1050 | 1051 | 846 | 2769 | 5595 | 2 | /api/changes | `/api/events/evt_4176514ffa2c47e9b4a0/overview` |
| 1072 | 1693 | 1693 | 619 | 3727 | 31432 | 3 | /api/events/evt_4176514ffa2c47e9b4a0/ove | `/api/events/evt_4176514ffa2c47e9b4a0/attendees/record?context=1&language=zh` |
| 1073 | 1248 | 1280 | 174 | 2136 | 3688 | 3 | /api/events/evt_4176514ffa2c47e9b4a0/ove | `/api/host/events/evt_4176514ffa2c47e9b4a0/overview` |
| 1076 | 1078 | 1079 | 0 | 192248 | 192248 | 3 | /api/events/evt_4176514ffa2c47e9b4a0/ove | `/api/event-covers/3f68f85c0c23f11d764d/b183ef68fcfb7336be4180cc.webp` |

手机布局（375×812 实测一次）：API 9 个，与电脑完全相同；请求总数 178（电脑 139）；FCP 800 / 内容就绪 1945。

