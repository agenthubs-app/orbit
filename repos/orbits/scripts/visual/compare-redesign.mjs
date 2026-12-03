// $WEB/scripts/visual/compare-redesign.mjs
// 2026-10 改版 Web 像素门禁（RD-16 修订，用户决定 2026-10-11）：
// 在设计稿 docs/designs/redesign-2026-10/*.html 里按「画板」定位一块 .web / .phone 画框截图，
// 再用同宽同主题截本地实现的完整页面（含导航壳），整屏 raw + --grid 逐带比对 + 归因门禁。
//
// 前置：设计稿服务 `python3 -m http.server 3320 -d docs/designs`（launch.json 的 `designs`），本地 dev server。
// 用法见同目录 README-redesign.md。最常用的三种：
//   列出画板：  node scripts/visual/compare-redesign.mjs --list --design web.html
//   单屏比对：  node scripts/visual/compare-redesign.mjs --design web.html --board "ホーム" \
//                 --app http://localhost:3000/app --width 1440 --theme light --login qa@orbit.test \
//                 --out ~/orbit-sprint-evidence/redesign/R07/run-01/home-1440-light --grid 100
//   带归因：    ... --attribution scripts/visual/attribution-redesign-R07.json --grid-view home-1440-light
//
//   省额度（2026-10-12）：每张跑完打印超阈带文字表（带号、y、mismatch、偏移 dx/dy、主色 ΔE、归因）；--crop 只把超阈带裁成小图；
//               --style-diff 逐元素比计算样式与位置；--extract-board <文件> <画板序号或标题> [--to <文件>] 抽出单个画板的源码。
//   批量（门禁提速，2026-10-12）：
//               node scripts/visual/compare-redesign.mjs --suite scripts/visual/views/web-R07.json --only W-R07-01L,W-R07-01H \
//                 --out ~/orbit-sprint-evidence/redesign/R07/run-03 [--changed [ref]] [--workers 3] [--no-cache]
//
//   逐件对照（R31a，R31b 直接用）：
//     列出规格格：node scripts/visual/compare-redesign.mjs --list-cells --design 01-system.html [--section c-confirm] [--theme dark]
//     比一格：    ... --design 01-system.html --section c-ctl --cell 0 --theme light --app http://localhost:3200/showcase/components/c-ctl-0 \
//                 --region "0,0,399,180" --width 1440 --out <dir> --grid 30 [--design-stage keep]
//                 设计侧裁成该格（整数对齐）；实现侧按 --region 裁（整数 CSS px，视口坐标），或 --app-clip "<选择器>" 按元素外接矩形裁；
//                 --design-region 用于画板区域对比时分侧裁。
//   [contrast]：归因理由以 [contrast] 开头的带按 contrast-substitutions.json 逐像素判定（RD-26）。
//   整页原型（R36a，设计稿不是 kit 画板、没有 .web / .phone 画框时）：
//               --design "plan-draft-v5-proposal.html?goal=fund&page=draft&device=web&bar=0" --design-page \
//                 --design-clip ".page" --design-clip-bottom ".app" --app-clip "[data-plan-draft-v3]" [--design-as-mweb]
//               设计侧把整个 body 当画框（视口宽 = --width；--design-as-mweb 时去掉原型的手机外框，页面就是 --width 宽的手机网页），
//               --design-clip 只截该元素的外接矩形（--design-clip-bottom 把下边缘延到另一元素的底边，把底部 dock 一起截进来），
//               --app-clip 实现侧同样只截该元素；两侧按同一块比，导航壳不在比对范围内（壳另有自己的门禁）。
//
// 退出码：0 通过；2 用法错误；3 画板 / 元素找不到；5 有超阈值带未以 [data] / [raster] / [contrast] 归因；6 整屏 raw > --raw-threshold（RD-29 起默认不卡 raw；批量取各张最大值）。
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { chromium } from "playwright";
import { resolveDesignPath } from "./redesign-pixel-lib.mjs";
import { STYLE_PROPS, changedFiles, collectStyles, compareImages, crop, cropPair, parseRegion, specCellsInPage, designCache, diffStyles, extractBoardSource, formatBandReport, formatStyleDiff, designInputsHash, listBoardsInPage, loadSuite, many, parseArgs, pool, printSummary, readPng, readSecret, selectChanged, selectOnly, writePng } from "./redesign-pixel-lib.mjs";

const args = parseArgs(process.argv.slice(2));
const designBase = args["design-base"] ?? "http://localhost:3320/redesign-2026-10/";
const designUrl = (file) => (/^https?:/.test(file) ? file : designBase + encodeURI(resolveDesignPath(DESIGN_DIR, file)));
// 设计稿在本地的目录（算缓存哈希用）：仓库根 / docs/designs/redesign-2026-10。
const REPO_ROOT = resolve(dirname(new URL(import.meta.url).pathname), "../../../..");
const DESIGN_DIR = resolve(args["design-dir"] ?? join(REPO_ROOT, "docs/designs/redesign-2026-10"));
const home = (p) => resolve(String(p).replace(/^~(?=\/)/, process.env.HOME));

// --extract-board <文件> <画板序号或标题>：第二个值是位置参数，parseArgs 不收，这里直接从 argv 取。
const xb = process.argv.indexOf("--extract-board");
if (xb !== -1) {
  args.design = process.argv[xb + 1];
  const sel = process.argv[xb + 2];
  if (sel && !sel.startsWith("--")) { if (/^\d+$/.test(sel)) args["board-index"] = sel; else args.board = sel; }
}
if (!args.design && !args.suite) {
  console.error("usage error: --design <web.html | b8-responsive.html | 完整 URL> 或 --suite <清单> 必填");
  process.exit(2);
}

const browser = await chromium.launch({ channel: args.channel ?? "chrome" });
const exit = async (code) => { await browser.close(); process.exit(code); };
class Stop extends Error { constructor(code, message) { super(message); this.code = code; } }
// 新风格画框（--extract-board 在文件靠前处就会用到画板定位，常量要先于它定义）。
const NS_KINDS = new Set(["ns1440", "nsm390"]);

// ---------- 设计稿：画板定位 ----------
async function openDesign(v, viewportWidth) {
  const ctx = await browser.newContext({ viewport: { width: viewportWidth, height: 1100 }, deviceScaleFactor: 1, locale: "ja-JP" });
  // 三语稿（NSW5）：--lang zh|en 时先写 kit ns.js 读的 localStorage orbit-ns-lang，页面载入后按 i18n/<页>.json 翻译画框文字、切 html lang。
  if (v.lang && v.lang !== "ja") await ctx.addInitScript((l) => { try { localStorage.setItem("orbit-ns-lang", l); } catch {} }, String(v.lang));
  const page = await ctx.newPage();
  // load 也会在 CSS / JS 请求失败后触发。只有基础 ns.css 时画框仍有
  // 背景，但扩展布局会丢失；渲染脚本失败则整组画板消失。不能把它们
  // 当作产品差异，更不能缓存不完整的设计截图。重载整个文档以重跑依赖。
  const url = designUrl(v.design);
  const failed = new Set();
  const isDesignResource = (request) => ["script", "stylesheet"].includes(request.resourceType()) && new URL(request.url()).origin === new URL(url).origin;
  page.on("requestfailed", (request) => { if (isDesignResource(request)) failed.add(request.url()); });
  page.on("response", (response) => { if (response.status() >= 400 && isDesignResource(response.request())) failed.add(response.url()); });
  for (let attempt = 0; attempt < 3; attempt++) {
    failed.clear();
    await page.goto(url, { waitUntil: "load" });
    const missing = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"][href]')]
      .filter((link) => !link.disabled && (!link.media || matchMedia(link.media).matches) && new URL(link.href).origin === location.origin && !link.sheet)
      .map((link) => link.href));
    for (const href of missing) failed.add(href);
    if (!failed.size) break;
    const message = `DESIGN_RESOURCE_FAILED: ${[...failed].join(", ")}`;
    if (attempt === 2) { await ctx.close(); throw new Stop(3, message); }
    console.warn(`${message}（重载 ${attempt + 1}/2）`);
    await page.waitForTimeout(300);
  }
  await page.evaluate(() => document.fonts?.ready);
  // 关掉注释针与 .pinned 的虚线框（body.no-pins 是 kit 自带开关），等计数 / 进度条动画（1.1s）走完。
  await page.evaluate(() => document.body.classList.add("no-pins"));
  await page.waitForTimeout(Number(v["design-wait"] ?? 1600));
  return { ctx, page };
}

if (xb !== -1) {
  const v = { ...args, width: Number(args.width ?? 1440), theme: args.theme === "dark" ? "dark" : "light", fullPage: false, key: "extract" };
  const d = await shootDesign(v).catch(async (error) => { console.error(error.message); await exit(error.code ?? 1); });
  const html = await d.frame.evaluate(extractBoardSource);
  await d.ctx.close();
  if (args.to) { writeFileSync(home(args.to), html); console.log(`#${d.board.index} ${d.board.label}（${d.board.kind}）→ ${home(args.to)}（${html.length} 字符）`); }
  else process.stdout.write(html);
  await exit(0);
}

if (args["list-cells"]) {
  const { page } = await openDesign(args, 1700);
  const titles = args.section ? [args.section] : await page.evaluate(() => [...document.querySelectorAll(".section-title")].map((t) => t.id || (t.querySelector("h2")?.textContent ?? "").trim()));
  const all = [];
  for (const section of titles) {
    const r = await page.evaluate(specCellsInPage, { section, theme: args.theme === "dark" ? "dark" : "light" });
    if (!r) { console.error(`section not found: ${section}`); continue; }
    all.push(r);
    if (!args.json) for (const u of r.units) console.log(`${r.section}\t#${u.index}\t${u.kind}\t${u.rect.slice(2).map((n) => Math.round(n)).join("x")}\t${u.mini ? "mini（不比）" : u.themed ? "duo" : "-"}\t${u.cap}`);
  }
  if (args.json) console.log(JSON.stringify(all, null, 2));
  await exit(0);
}

if (args.list) {
  const { page } = await openDesign(args, 1700);
  const boards = await page.evaluate(listBoardsInPage);
  if (args.json) console.log(JSON.stringify(boards, null, 2));
  else for (const b of boards) console.log(`#${b.index}\t${b.kind}\t${b.size.join("x")}\t${b.theme || "-"}\t${b.label}${b.frameInBoard > 0 ? ` [frame ${b.frameInBoard}]` : ""}\t« ${b.section}`);
  await exit(0);
}

// ---------- 设计侧截图 ----------
// --design-page（R36a）：没有画板的整页原型（plan-draft-v5-proposal.html）——整个 body 就是画框，视口宽 = --width。
// --design-as-mweb 时原型的手机外框（.stage 内边距、.app 的 10px 边框 / 圆角 / 阴影）是设备外壳不是网页内容，去掉后页面就是 --width 宽；
// 同 mweb390 去状态栏 / 地址栏的口径。裁剪（--design-clip / --design-clip-bottom）在 finishDesign 里做（要先定高）。
async function shootDesignPage(v) {
  const { width, theme } = v;
  const asMweb = v["design-as-mweb"] === true || v["design-as-mweb"] === "true";
  const { ctx, page } = await openDesign(v, width);
  for (const sel of many(v["design-click"])) { await page.locator(sel).first().click(); await page.waitForTimeout(300); }
  await page.evaluate(({ theme, removes, asMweb, width }) => {
    document.documentElement.setAttribute("data-theme", theme);
    document.body.style.margin = "0";
    for (const sel of removes) for (const el of document.querySelectorAll(sel)) el.remove();
    if (asMweb) {
      for (const el of document.querySelectorAll(".stage")) el.style.padding = "0";
      for (const el of document.querySelectorAll(".app")) Object.assign(el.style, { maxWidth: `${width}px`, width: `${width}px`, border: "0", borderRadius: "0", boxShadow: "none" });
    }
  }, { theme, removes: many(v["design-remove"]), asMweb, width });
  await page.waitForTimeout(300);
  const frame = await page.$("body");
  const naturalHeight = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
  const board = { index: -1, label: `整页 ${v.design}`, kind: asMweb ? "mweb390" : "web", theme, size: [width, naturalHeight], page: true, clip: v["design-clip"] ?? null, clipBottom: v["design-clip-bottom"] ?? null };
  return { ctx, page, frame, board, naturalHeight };
}

async function shootDesign(v) {
  if (v["design-page"] === true || v["design-page"] === "true") return shootDesignPage(v);
  const { width, theme, fullPage } = v;
  const { ctx, page } = await openDesign(v, Math.max(1700, width + 200));
  // 画板由 kit.js 渲染；并行加载、机器忙时可能还没画完：找不到目标就每秒重列一次（最多 45 秒；b12 近 300 块画板，机器忙时加载慢）。
  let target;
  for (let attempt = 0; attempt < 45 && !target; attempt++) {
    if (attempt) await page.waitForTimeout(1000);
    const boards = await page.evaluate(listBoardsInPage);
    if (v["board-index"] !== undefined) target = boards[Number(v["board-index"])];
    else if (v.board) {
      let hits = boards.filter((b) => b.label.includes(v.board) && (v["board-kind"] ? b.kind === v["board-kind"] : true));
      // 新风格：浅 / 深是两块画板，同名命中时先按 --theme 取同主题那块（旧 .web / .phone 画板不受影响）。
      const sameTheme = hits.filter((b) => NS_KINDS.has(b.kind) && b.theme === v.theme);
      if (sameTheme.length && sameTheme.length < hits.length && hits.every((b) => NS_KINDS.has(b.kind))) hits = sameTheme;
      target = hits[Number(v["board-nth"] ?? 0)];
      if (hits.length > 1 && v["board-nth"] === undefined) console.warn(`warn: --board "${v.board}" 命中 ${hits.length} 块，取第 0 块（#${hits[0].index}）；用 --board-nth / --board-kind / --board-index 消歧`);
    }
  }
  if (!target) { await ctx.close(); throw new Stop(3, `design board not found: ${v.board ?? v["board-index"]}（先用 --list 看画板）`); }

  const ns = NS_KINDS.has(target.kind);
  const frameSel = ns ? ".m3" : ".web, .phone";
  const handle = (await page.$$(frameSel)).filter(Boolean);
  const frames = [];
  for (const h of handle) if (!(await h.evaluate((f, sel) => !!f.parentElement?.closest(sel), frameSel))) frames.push(h);
  let frame = frames[target.index];
  // 先在画框里执行设计侧点击（打开抽屉 / 切页签），再处理主题与展开。
  // 画框外的稿内切换按钮（新风格电脑稿的 [data-ctl] 页签：メッセージ / 通知 / 新用户）：画框里找不到时在整页里找。
  for (const sel of many(v["design-click"])) {
    const inFrame = await frame.$(sel);
    await (inFrame ?? (await page.$(sel)))?.click();
    // 画框外的按钮点完把鼠标移开：否则重画后的画框里正好在鼠标下的行会带悬停样式（行内操作按钮）。
    if (!inFrame) await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
  }
  // 稿内切换按钮会整块重画画板（network-detail 稿的 浅色 / 深色 [data-ctl="theme2"]）：点完按同一序号重新取画框，免得截到已被替换掉的旧节点。
  if (many(v["design-click"]).length) {
    const again = [];
    for (const h of (await page.$$(frameSel)).filter(Boolean)) if (!(await h.evaluate((f, sel) => !!f.parentElement?.closest(sel), frameSel))) again.push(h);
    if (again[target.index]) frame = again[target.index];
    // 重画后画框自己的 data-theme 才是这张图的主题（实现侧按它截）。
    const drawn = await frame.evaluate((f) => f.getAttribute("data-theme"));
    if (drawn === "light" || drawn === "dark") target = { ...target, theme: drawn };
  }
  await frame.evaluate((f, { theme, unroll, kind, removes, evals, asMweb }) => {
    // 画框搬到页面最顶上 (0, 0)、其余内容隐藏，不用滚动就能截：画框原位在文档深处（web.html #0 的 top = 387.25），
    // 带 backdrop-filter 的合成层（.rail）在原位按另一套亚像素对齐栅格化文字，同一行字和实现差出整整 1px 行
    // （R07 返工实测：DOM 位置完全一致；原位清边距也不行，搬到顶部后差异为 0）。b12 等按分组类名用 CSS 嵌套
    // 写样式，所以用「同名类的空壳」把祖先链复刻一层包住画框（只留类名，布局、边距、背景清掉）。
    const chain = [];
    for (let el = f.parentElement; el && el !== document.body; el = el.parentElement) chain.push(el.className);
    let wrapped = f;
    f.replaceWith(document.createElement("div"));
    for (const cls of chain) {
      const shell = document.createElement("div");
      shell.className = cls;
      Object.assign(shell.style, { display: "block", padding: "0", margin: "0", gap: "0", border: "0", minWidth: "0", background: "none" });
      shell.append(wrapped);
      wrapped = shell;
    }
    document.body.prepend(wrapped);
    Object.assign(document.body.style, { padding: "0", margin: "0" });
    for (const el of document.body.children) if (el !== wrapped && !["SCRIPT", "STYLE", "LINK", "TEMPLATE"].includes(el.tagName)) el.style.display = "none";
    // 新风格画框（ns1440 / nsm390）的主题就是画框自己的 data-theme，不改写。
    // 2026-11-30：设计稿偶尔没加载上 ns.css（:3320 被打断时），画框是透明底的裸 HTML——截下来会被缓存、之后每次都判失败。
    // 这种情况直接报错，不截、不进缓存；重跑即可。
    if ((kind === "ns1440" || kind === "nsm390") && getComputedStyle(f).backgroundColor === "rgba(0, 0, 0, 0)") throw new Error("DESIGN_UNSTYLED: 设计稿样式没加载上（画框透明底），重跑这一张");
    if (kind !== "ns1440" && kind !== "nsm390") f.setAttribute("data-theme", theme);
    f.style.borderRadius = "0";
    f.style.boxShadow = "none";
    if (kind === "nsm390") {
      // 手机网页画框：状态栏 .mw-sb 是示意的系统外壳，实现页没有；底部胶囊 .mw-tab 保留（实现是 position: fixed 贴视口底，
      // 高视口整页截图时两边都在页面最底下）。
      for (const el of f.querySelectorAll(":scope > .mw-sb")) el.remove();
      f.style.width = "390px";
    }
    if (kind === "ns1440") f.style.width = "1440px";
    for (const sel of removes) for (const el of f.querySelectorAll(sel)) el.remove();
    // 套件 view 的 "design-eval"：去画框之后在画框上执行的一小段 JS（参数 f = 画框）。只用于把用户定的规则同样施加到设计侧
    // （NSW4-B：人脈分析「地域」卡 / 例文按 11-29 规则不画 → 设计侧同样去掉并把三列卡改成两列），不用于掩盖差异。
    for (const code of evals) new Function("f", code)(f);
    // --design-as-mweb：手机画框（.phone）里画的是手机浏览器网页（如 b11 招待コード接收方 /i/<码>），按 mweb390 同样去掉系统 / 浏览器外壳。
    if (kind === "mweb390" || asMweb) {
      // 手机浏览器画框：状态栏、Safari 地址栏、Home 指示条是浏览器 / 系统外壳，不是网页内容。
      // 胶囊导航在画框里被抬到 Safari 底栏之上（bottom 100 = 底栏 92 + 间距 8）；真实浏览器视口不含 Safari 底栏，
      // 去掉底栏后把胶囊放回「底栏顶边之上同样间距」的位置。
      const sbarH = f.querySelector(":scope > .sbar")?.getBoundingClientRect().height ?? 0;
      const tab = f.querySelector(":scope > .tabbar");
      if (tab && sbarH) tab.style.bottom = `${Math.max(0, parseFloat(getComputedStyle(tab).bottom) - sbarH)}px`;
      const foot = f.querySelector(":scope > .foot");
      if (asMweb && foot && sbarH) foot.style.bottom = `${Math.max(0, parseFloat(getComputedStyle(foot).bottom) - sbarH)}px`;
      // 底部弹层与它的遮罩同样被抬在 Safari 底栏之上（b12 .mweb .sheet bottom 100 / .sheet-scrim bottom 92）：一并放回。
      if (sbarH) for (const el of f.querySelectorAll(":scope > .sheet, :scope > .sheet-scrim")) el.style.bottom = `${Math.max(0, parseFloat(getComputedStyle(el).bottom) - sbarH)}px`;
      for (const el of f.querySelectorAll(":scope > .status, :scope > .home-ind, :scope > .sbar, :scope > .safari")) el.remove();
      const scroll = f.querySelector(":scope > .scroll");
      if (scroll) scroll.style.top = "0";
    }
    if (unroll) {
      // 「完整页面」：把画框里的内部滚动区展开成自然高度，对应实现侧的 fullPage 截图。
      f.style.height = "auto";
      if (f.classList.contains("web")) {
        f.style.alignItems = "stretch";
        for (const el of f.querySelectorAll(":scope > .main, :scope > .rail, :scope > .side")) { el.style.overflow = "visible"; el.style.height = "auto"; }
      } else {
        const scroll = f.querySelector(":scope > .scroll");
        if (scroll) { scroll.style.position = "relative"; scroll.style.inset = "auto"; scroll.style.overflow = "visible"; scroll.style.minHeight = `${f.getBoundingClientRect().height}px`; }
      }
    }
  }, { theme, unroll: fullPage && v["design-unroll"] !== "false", kind: target.kind, removes: many(v["design-remove"]), evals: many(v["design-eval"]), asMweb: v["design-as-mweb"] === true || v["design-as-mweb"] === "true" });
  await page.waitForTimeout(300);
  const naturalHeight = await frame.evaluate((f) => Math.ceil(f.getBoundingClientRect().height));
  return { ctx, page, frame, board: target, naturalHeight };
}

const designStylesOf = (v, d) => d.frame.evaluate((f, [src, o]) => (0, eval)(`(${src})`)(f, o), [collectStyles.toString(), { props: STYLE_PROPS, region: v.regionBox }]);

// 元素外接矩形（页面坐标，整数）；--design-clip-bottom / 第二个选择器把下边缘延到那个元素的底边。
const clipRectIn = async (page, selector, bottomSelector) => {
  const rect = await page.evaluate(([sel, bottomSel]) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const b = bottomSel ? document.querySelector(bottomSel)?.getBoundingClientRect().bottom : null;
    const x = Math.round(r.left + window.scrollX), y = Math.round(r.top + window.scrollY);
    return [x, y, Math.round(r.width), Math.round((b ?? r.bottom) + window.scrollY) - y];
  }, [selector, bottomSelector ?? null]);
  if (!rect) throw new Stop(3, `裁剪元素找不到：${selector}`);
  return rect;
};

async function finishDesign(v, d, height) {
  if (v.fullPage) {
    await d.frame.evaluate((f, h) => {
      f.style.height = `${h}px`;
      const scroll = f.querySelector(":scope > .scroll");
      if (scroll && f.classList.contains("phone")) scroll.style.minHeight = `${h}px`;
    }, height);
    await d.page.waitForTimeout(200);
  }
  if (v["design-scroll-anchor"]) {
    const anchor = await d.frame.$(v["design-scroll-anchor"]);
    if (!anchor) throw new Stop(3, `滚动锚点找不到：${v["design-scroll-anchor"]}`);
    await anchor.evaluate((el) => {
      // 手机画框的 .scroll；电脑画板的抽屉内容区（.drawer .db）或卡片滚动区（.cbody）同样可滚（画板脚本 .scrollto 也认这三种）。
      const scroll = el.closest(".scroll") ?? el.closest(".drawer .db, .cbody");
      if (!scroll) throw new Error("design-scroll-anchor must be inside .scroll / .drawer .db / .cbody");
      const offset = Number(el.getAttribute("data-off") ?? 0);
      scroll.scrollTop += el.getBoundingClientRect().top - scroll.getBoundingClientRect().top - offset;
    });
  }
  const file = join(v.out, "design.png");
  // --style-diff：在画框定高之后、截图之前取样式（定高前底部对齐的元素位置还不对）；--design-clip 时以该元素为根取样。
  if (v.styleDiff) {
    const root = v["design-clip"] ? await d.page.$(v["design-clip"]) : null;
    if (v["design-clip"] && !root) throw new Stop(3, `裁剪元素找不到：${v["design-clip"]}`);
    d.styles = await (root ?? d.frame).evaluate((f, [src, o]) => (0, eval)(`(${src})`)(f, o), [collectStyles.toString(), { props: STYLE_PROPS, region: v.regionBox }]);
  }
  const rect = v["design-clip"] ? await clipRectIn(d.page, v["design-clip"], v["design-clip-bottom"]) : null;
  await d.frame.screenshot({ path: file, animations: "disabled" });
  await d.ctx.close();
  if (!rect) return readPng(file);
  // 裁剪后写回同一文件：设计稿缓存存的就是裁好的那块。
  const cropped = crop(readPng(file), ...rect);
  writePng(file, cropped);
  return cropped;
}

// ---------- 实现侧截图 ----------
// 登录：一轮只验证 / 登录一次，存成 Playwright storageState，之后每张图的新上下文直接带上（不再每张重新登录、
// 也不再每张探一次 /api/auth/session）。默认存到 ~/orbit-sprint-evidence/redesign/.auth/<账号>.json（含会话 cookie，
// 在仓库之外、权限 600，不要提交）；--storage <文件> 可另指。
const authState = new Map();
async function ensureLogin(v) {
  const origin = new URL(v.app).origin;
  const key = `${origin}|${v.login}`;
  if (!authState.has(key)) authState.set(key, (async () => {
    const storage = home(v.storage ?? `~/orbit-sprint-evidence/redesign/.auth/${v.login}.json`);
    mkdirSync(dirname(storage), { recursive: true });
    const ctx = await browser.newContext(existsSync(storage) ? { storageState: storage } : {});
    try {
      // dev server 忙（其他会话在跑测试 / 编译）时探针和登录页都会很慢：探针失败重试一次，登录页等到输入框出现为止（2 分钟）。
      if (existsSync(storage)) {
        for (let attempt = 0; attempt < 2; attempt++) {
          const probe = await ctx.newPage();
          const res = await probe.goto(`${origin}/api/auth/session`, { waitUntil: "domcontentloaded", timeout: 90000 }).catch(() => null);
          const body = res ? await res.text().catch(() => "") : "";
          await probe.close();
          if (body.includes(v.login)) return storage;
          if (res) break;
        }
      }
      const password = readSecret(v["password-env"] ?? "ORBIT_PRIMARY_TEST_ACCOUNT_PASSWORD", v["env-file"] ?? ".env.local");
      if (!password) throw new Stop(2, "login: 找不到密码（--password-env / .env.local）");
      const lp = await ctx.newPage();
      await lp.goto(`${origin}/app/account/login`, { waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => {});
      await lp.locator('input[type="email"]').first().waitFor({ timeout: 120000 });
      await lp.locator('input[type="email"]').first().fill(v.login);
      await lp.locator('input[type="password"]').first().fill(password);
      // 新风格登录页（ORBIT_NS 开 authLogin）表单里第一个 submit 是隐藏的 .ns-sr：用密码框回车提交，新旧登录页都适用。
      await lp.locator('input[type="password"]').first().press("Enter");
      const deadline = Date.now() + 90000;
      while (Date.now() < deadline && new URL(lp.url()).pathname.startsWith("/app/account/login")) await lp.waitForTimeout(250);
      if (new URL(lp.url()).pathname.startsWith("/app/account/login")) {
        const msg = await lp.locator('[role="alert"], .au-error, [aria-live]').allInnerTexts().catch(() => []);
        throw new Stop(2, `login failed: still on ${lp.url()} ${msg.join(" | ").slice(0, 200)}`);
      }
      await ctx.storageState({ path: storage });
      chmodSync(storage, 0o600);
      return storage;
    } finally {
      await ctx.close();
    }
  })());
  // 登录失败不缓存：下一张再试（一轮里 dev server 可能刚编译完就好了）。
  return authState.get(key).catch((error) => { authState.delete(key); throw error; });
}

async function shootApp(v, designHeight) {
  const { width, theme } = v;
  const storage = v.login && v.login !== "true" ? await ensureLogin(v) : null;
  const ctx = await browser.newContext({
    storageState: storage ?? undefined,
    viewport: { width, height: Number(v.height ?? designHeight) },
    deviceScaleFactor: 1,
    colorScheme: theme,
    locale: v.locale ?? "ja-JP",
  });
  // 主题靠 colorScheme（实现默认「自動」跟随系统，RD-05）；不写 localStorage，否则头像菜单的「外観」会显示成手动选了浅 / 深。
  await ctx.addInitScript(() => { try { localStorage.removeItem("orbit-theme"); } catch {} });
  // 12-01：测试账号资料匹配字段没填时，新风格「プロフィールを確認してください」弹窗（G2b NsMatchFieldsConfirm）会盖住每一页。
  // 它是账号状态，不是页面设计：实现侧默认藏掉（电脑：遮罩 .ovl 是弹窗的父元素；手机：遮罩 .mw-ovl 是前一个兄弟）（弹窗本身的画板在 web-NS-global* 里用 nsfx 单独比，不受影响——那些 view 设 "keep-match-confirm": true）。
  if (!v["keep-match-confirm"]) await ctx.addInitScript(() => {
    const hide = () => { for (const el of document.querySelectorAll("[data-match-confirm]")) { const d = el.closest('[role="dialog"]'); if (!d) continue; const host = d.parentElement?.classList.contains("ovl") ? d.parentElement : d; if (host.style.display !== "none") { host.style.display = "none"; const ov = d.previousElementSibling; if (ov && ov.classList.contains("mw-ovl")) ov.style.display = "none"; } } };
    new MutationObserver(hide).observe(document, { childList: true, subtree: true });
  });
  // 套件 view 的 "init-script"：页面任何脚本之前执行（例：R28 把付费的 /api/profile/intro-draft 换成固定草稿，截图不调模型）。
  if (v["init-script"]) await ctx.addInitScript({ content: v["init-script"] });
  // --lang（NSW5 三语）：产品语言 = cookie orbit-lang（根 layout 首屏按它定 <html lang> 与界面语言）。
  if (v.lang) await ctx.addCookies([{ name: "orbit-lang", value: String(v.lang), url: new URL(v.app).origin }]);
  const page = await ctx.newPage();
  try { await page.goto(v.app, { waitUntil: "networkidle", timeout: 30000 }); }
  catch { await page.waitForTimeout(1500); }
  // Next dev 的悬浮指示器不是产品界面；先隐藏再做点击 / 步骤（它盖在左下角，会挡住左栏头像）。reload 步骤后要再藏一次。
  const hideDevIndicator = async () => {
    await page.waitForLoadState("load").catch(() => {});
    await page.addStyleTag({ content: "nextjs-portal,[data-nextjs-dev-tools-button],[data-next-mark]{display:none!important}" }).catch(async () => {
      // 页面在客户端跳转途中（例：旧路由兼容跳转）：等跳完再注入一次。
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.addStyleTag({ content: "nextjs-portal,[data-nextjs-dev-tools-button],[data-next-mark]{display:none!important}" });
    });
  };
  await hideDevIndicator();
  if (v["wait-for"]) await page.waitForSelector(v["wait-for"], { timeout: 20000 }).catch(() => console.warn(`warn: [${v.key}] --wait-for ${v["wait-for"]} 超时，按原样截`));
  for (const sel of many(v.click)) { await page.locator(sel).first().click(); await page.waitForTimeout(400); }
  // --steps '<JSON 数组>'：按顺序执行的实现侧操作，适合「先按 ⌘K 再输入」「先填名字再等重复候选」这类多步状态。
  // 每步一个对象：{"click": sel} | {"keys": "Meta+k"} | {"type": "文字"} | {"fill": [sel, 文字]} | {"upload": [sel, 文件…]} | {"hover": sel} | {"wait": ms} | {"waitFor": sel}
  //   | {"eval": "页面内 JS"}（如写 localStorage 里只存本机的状态）| {"reload": true}（重载后等原 wait-for）
  const steps = typeof v.steps === "string" ? JSON.parse(v.steps) : v.steps ?? [];
  for (const step of steps) {
    if (step.click) await page.locator(step.click).first().click();
    if (step.hover) await page.locator(step.hover).first().hover();
    if (step.keys) await page.keyboard.press(step.keys);
    if (step.type) await page.keyboard.type(step.type, { delay: 30 });
    if (step.fill) await page.locator(step.fill[0]).first().fill(step.fill[1]);
    if (step.upload) await page.locator(step.upload[0]).first().setInputFiles(step.upload.slice(1).map((f) => resolve(f)));
    if (step.waitFor) await page.waitForSelector(step.waitFor, { timeout: 20000 }).catch(() => console.warn(`warn: [${v.key}] waitFor ${step.waitFor} 超时`));
    if (step.eval) await page.evaluate(step.eval);
    if (step.reload) { await page.reload(); await hideDevIndicator(); if (v["wait-for"]) await page.waitForSelector(v["wait-for"], { timeout: 20000 }).catch(() => console.warn(`warn: [${v.key}] reload 后 wait-for 超时`)); }
    await page.waitForTimeout(step.wait ?? 400);
  }
  // --data-i18n <示例数据源码目录>（NSW5 三语）：设计稿三语页把画框里的示例数据也按词典翻译；产品里示例数据是数据、不随界面语言变。
  // 只把「整段文字恰好出现在该目录源码里、且在该页词典 i18n/<页>.json 里」的文本节点换成 --lang 的译文；界面文字不碰。
  if (v["data-i18n"] && v.lang && v.lang !== "ja") await page.evaluate((dict) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const ns = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) ns.push(n);
    for (const n of ns) { const o = n.nodeValue; const k = o.trim(); if (k && dict[k]) n.nodeValue = o.replace(k, dict[k]); }
  }, dataDict(v));
  for (const sel of many(v["app-remove"])) await page.locator(sel).evaluateAll((els) => els.forEach((e) => e.remove()));
  await page.waitForTimeout(Number(v["app-wait"] ?? 800));
  const naturalHeight = await page.evaluate(() => Math.ceil(document.scrollingElement?.scrollHeight ?? document.body.scrollHeight));
  return { ctx, page, naturalHeight };
}

// 「完整页面」用「同一个高视口」截，而不是 Playwright 的 fullPage：实现的左栏是 sticky + 100vh，
// fullPage 截图里它只盖住第一屏，而设计稿画框展开后左栏是通高的——两边都按「一块足够高的屏幕」渲染才可比。
async function finishApp(v, a, height) {
  if (v.fullPage) {
    await a.page.setViewportSize({ width: v.width, height });
    await a.page.waitForTimeout(Number(v["app-wait"] ?? 800));
  }
  // 字符串表达式走 CDP Runtime.evaluate，不受页面 CSP 限制；--app-clip 时以该元素为根取样（与设计侧 --design-clip 配对）。
  if (v.styleDiff) a.styles = await a.page.evaluate(`(${collectStyles})(${v["app-clip"] ? `document.querySelector(${JSON.stringify(v["app-clip"])}) ?? document.body` : "document.body"}, ${JSON.stringify({ props: STYLE_PROPS, region: v.regionBox })})`).catch((e) => { console.warn(`warn: [${v.key}] style-diff 实现侧取样失败：${e.message.split("\n")[0]}`); return null; });
  const file = join(v.out, "app.png");
  // --app-clip "<选择器>"（整页原型口径）：实现侧只截该元素的外接矩形（整页视口下截完再裁，和设计侧同一做法）。
  const rect = v["app-clip"] ? await clipRectIn(a.page, v["app-clip"]) : null;
  await a.page.screenshot({ path: file, animations: "disabled" });
  const finalUrl = a.page.url();
  await a.ctx.close();
  const png = rect ? crop(readPng(file), ...rect) : readPng(file);
  if (rect) writePng(file, png);
  return { png, finalUrl, styles: a.styles ?? null };
}

const VIEWPORT_H = { web: 960, web1024: 880, phone: 844, mweb390: 844, ns1440: 960, nsm390: 844 };

// 逐件对照（R31a）：设计侧 = 01-system 第 n 格（1x，整数对齐后裁剪，带缓存）；实现侧 = 视口截图按 --region 裁。
async function runSpecView(v) {
  const t0 = Date.now();
  mkdirSync(v.out, { recursive: true });
  const stage = v["design-stage"] === "keep" ? "keep" : "flat";
  const hash = !/^https?:/.test(v.design) && v.cache !== false ? designInputsHash(DESIGN_DIR, v.design) : null;
  const cache = hash ? designCache({ v: 1, spec: true, hash, design: v.design, section: v.section, cell: Number(v.cell ?? 0), stage, theme: v.theme }) : null;
  let board = cache?.meta()?.board ?? null;
  let designPng = board ? cache.png("cell") : null;
  const cached = Boolean(designPng);
  if (!designPng) {
    const { ctx, page } = await openDesign(v, 1700);
    try {
      const cell = await page.evaluate(specCellsInPage, { section: String(v.section), theme: v.theme, cell: Number(v.cell ?? 0), stage }).catch((error) => { throw new Stop(3, error.message.split("\n")[0].replace(/^page\.evaluate: (Error: )?/, "")); });
      if (!cell) throw new Stop(3, `spec section not found: ${v.section}（先用 --list-cells 看清单）`);
      await page.waitForTimeout(300);
      const [x, y, w, h] = cell.rect;
      await page.screenshot({ path: join(v.out, "design.png"), clip: { x, y, width: w, height: h }, fullPage: true, animations: "disabled" });
      board = { spec: true, design: v.design, section: cell.section, cell: cell.index, kind: cell.kind, cap: cell.cap, rect: cell.rect, theme: v.theme };
      designPng = readPng(join(v.out, "design.png"));
      if (cache) { cache.saveMeta({ board }); cache.savePng("cell", join(v.out, "design.png")); }
    } finally {
      await ctx.close();
    }
  } else writePng(join(v.out, "design.png"), designPng);
  const region = v.region ? parseRegion(v.region) : null;
  const a = await shootApp(v, Number(v.height ?? 900));
  // --app-clip "<选择器>"：实现侧直接截该元素（Playwright 先滚到可见处），代替手写 --region（展示页小节位置不固定时用）。
  let app, appPng;
  if (v["app-clip"]) {
    const el = a.page.locator(v["app-clip"]).first();
    if (!(await el.count().catch(() => 0))) { await a.ctx.close(); throw new Stop(3, `--app-clip 找不到元素：${v["app-clip"]}`); }
    await a.page.waitForTimeout(Number(v["app-wait"] ?? 800));
    await el.screenshot({ path: join(v.out, "app.png"), animations: "disabled" });
    app = { finalUrl: a.page.url() };
    appPng = readPng(join(v.out, "app.png"));
    await a.ctx.close();
  } else {
    app = await finishApp({ ...v, fullPage: false, styleDiff: false }, a, Number(v.height ?? 900));
    // --region 只裁实现侧（视口坐标）；设计侧就是整个规格格（R31b 修：原先设计侧也按同一框裁，框不在 0,0 时报「在图外」）。
    appPng = region ? cropPair({ design: designPng, app: app.png, region, designRegion: [0, 0, designPng.width, designPng.height] }).app : app.png;
  }
  writePng(join(v.out, "app.png"), appPng);
  if (appPng.width !== designPng.width || appPng.height !== designPng.height) console.warn(`warn: [${v.key}] 实现 ${appPng.width}x${appPng.height} ≠ 规格格 ${designPng.width}x${designPng.height}；多出 / 缺的部分按不一致计`);
  const result = compareImages({
    design: designPng,
    app: appPng,
    out: v.out,
    grid: v.grid && v.grid !== "false" ? (v.grid === "true" || v.grid === true ? 30 : Number(v.grid)) : 0,
    gridDy: Number(v["grid-dy"] ?? 12),
    threshold: Number(v["grid-threshold"] ?? 0.02),
    // RD-29：Web 与 App（决定表 §20）同一判定，所有超阈值带都归因即通过，raw 只作参考。
    rawThreshold: v["raw-threshold"] === undefined ? Infinity : Number(v["raw-threshold"]),
    attributionPath: v.attribution,
    viewKey: v.key,
    meta: { crop: v.crop === true || v.crop === "true", view: v.key, design: v.design, board, app: v.app, finalUrl: app.finalUrl, width: v.width, theme: v.theme, region: region ? region.join(",") : null, appClip: v["app-clip"] ?? null, designCached: cached },
  });
  writeFileSync(join(v.out, "board.json"), `${JSON.stringify(board, null, 2)}\n`);
  return { ...result, styleDiff: null, key: v.key, triptych: join(v.out, "triptych.png"), out: v.out, ms: Date.now() - t0 };
}

// 一张图：设计稿走缓存（键 = 画板 + 设计文件与 kit 的内容哈希 + 宽度 + 主题 + 截图参数，渲染高度另作后缀）。
// 三语稿的词典（同目录 i18n/<页>.json）不在 designInputsHash 里：语言非 ja 时把词典内容哈希并入缓存键。
function designDictHash(design) {
  const file = resolveDesignPath(DESIGN_DIR, String(design).split("?")[0]);
  const dict = join(DESIGN_DIR, dirname(file), "i18n", `${file.split("/").pop().replace(/\.html$/u, "")}.json`);
  return existsSync(dict) ? createHash("sha1").update(readFileSync(dict)).digest("hex").slice(0, 16) : null;
}

const dataDictMemo = new Map();
function dataDict(v) {
  const file = resolveDesignPath(DESIGN_DIR, String(v.design).split("?")[0]);
  const key = `${file}|${v.lang}|${v["data-i18n"]}`;
  if (dataDictMemo.has(key)) return dataDictMemo.get(key);
  const dictFile = join(DESIGN_DIR, dirname(file), "i18n", `${file.split("/").pop().replace(/\.html$/u, "")}.json`);
  const dir = resolve(REPO_ROOT, String(v["data-i18n"]));
  const src = readdirSync(dir).filter((f) => /\.[jt]sx?$/u.test(f)).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
  const out = {};
  // \u5355\u5b57\uff08\u6708 / \u65e5 \u2026\uff09\u548c\u5e26\u4e0a\u4e0b\u6587\u7684\u952e\uff08key@ctx\uff09\u662f\u754c\u9762\u6587\u5b57\uff0c\u4e0d\u662f\u793a\u4f8b\u6570\u636e\uff1a\u5355\u5b57\u5728\u6e90\u7801\u91cc\u5fc5\u7136\u300c\u51fa\u73b0\u300d\uff0c\u4f1a\u628a\u4ea7\u54c1\u7684\u754c\u9762\u6587\u5b57\u6362\u6210\u8bcd\u5178\u91cc\u522b\u5904\u7684\u8bd1\u6587\u3002
  if (existsSync(dictFile)) for (const [k, t] of Object.entries(JSON.parse(readFileSync(dictFile, "utf8")))) if ([...k].length > 1 && !k.includes("@") && /[\u3040-\u30ff\u3400-\u9fff]/u.test(k) && t?.[v.lang] && src.includes(k)) out[k] = t[v.lang];
  dataDictMemo.set(key, out);
  return out;
}

// 命中元数据时先截实现、算出渲染高度，再找同高度的设计截图；都命中就完全不开设计稿页面。
async function runView(v) {
  if (v.section !== undefined) return runSpecView(v);
  const t0 = Date.now();
  mkdirSync(v.out, { recursive: true });
  const local = !/^https?:/.test(v.design) && v.cache !== false;
  // 整页原型的状态在 URL 参数里（?goal=…）：算内容哈希时只看文件名。
  const hash = local ? designInputsHash(DESIGN_DIR, String(v.design).split("?")[0]) : null;
  // 整页模式（--design-page）另起一组键（v: 2 + page / clip），不与画板模式的缓存混用。
  const pageMode = v["design-page"] === true || v["design-page"] === "true";
  // v: 4 作废资源完整性检查之前可能缺少扩展 CSS / JS 的新风格截图。
  const nsDesign = !pageMode && local && /(^|\/)new-style\//.test(resolveDesignPath(DESIGN_DIR, String(v.design).split("?")[0]));
  const cache = hash ? designCache({ v: pageMode ? 2 : nsDesign ? 4 : 1, hash, design: v.design, board: v.board ?? null, boardIndex: v["board-index"] ?? null, kind: v["board-kind"] ?? null, nth: v["board-nth"] ?? null, width: v.width, theme: v.theme, fullPage: v.fullPage, click: many(v["design-click"]), remove: many(v["design-remove"]), ...(v["design-eval"] ? { eval: many(v["design-eval"]) } : {}), unroll: v["design-unroll"] ?? null, ...(v["design-scroll-anchor"] ? { scrollAnchor: v["design-scroll-anchor"] } : {}), ...(v["design-as-mweb"] ? { asMweb: true } : {}), ...(v.lang && v.lang !== "ja" ? { lang: v.lang, dict: designDictHash(v.design) } : {}), ...(pageMode ? { page: true, clip: v["design-clip"] ?? null, clipBottom: v["design-clip-bottom"] ?? null } : {}) }) : null;
  const meta = cache?.meta();
  let d = null, board, designNatural, designPng = null, cached = false, designStyles = null;
  v.regionBox = v.region ? String(v.region).split(",").map(Number) : null;
  // --style-diff 要在设计稿页面里取样式：命中缓存也得开一次设计稿（截图仍可用缓存）。
  if (meta && !v.styleDiff) ({ board, naturalHeight: designNatural } = meta);
  else { d = await shootDesign(v); board = d.board; designNatural = d.naturalHeight; }

  // 新风格画板自带主题：实现侧按画板主题截（--theme 不一致时提示并跟画板）。
  if (NS_KINDS.has(board.kind) && board.theme && board.theme !== v.theme) {
    console.warn(`warn: [${v.key}] 画板 #${board.index} 是 ${board.theme} 主题，--theme ${v.theme} 改按 ${board.theme} 截实现`);
    v.theme = board.theme;
  }
  const viewportH = VIEWPORT_H[board.kind] ?? 900;
  // --design-only：只截设计侧（实现还没做好时先看画板截得对不对），高度 = max(画板自然高, 该 kind 的视口高)，不开实现页。
  if (v["design-only"] === true || v["design-only"] === "true") {
    const tallD = v.fullPage ? Math.max(designNatural, viewportH) : "vp";
    designPng = cache && !v.styleDiff && meta ? cache.png(tallD) : null;
    if (designPng) { cached = true; writePng(join(v.out, "design.png"), designPng); }
    else {
      d ??= await shootDesign(v);
      designPng = await finishDesign(v, d, tallD);
      if (cache && NS_KINDS.has(board.kind) === nsDesign) { cache.saveMeta({ board, naturalHeight: designNatural }); cache.savePng(tallD, join(v.out, "design.png")); }
    }
    writeFileSync(join(v.out, "board.json"), `${JSON.stringify(board, null, 2)}\n`);
    return { designOnly: true, pass: true, exitCode: 0, key: v.key, out: v.out, board, designSize: [designPng.width, designPng.height], designCached: cached, ms: Date.now() - t0 };
  }
  const a = await shootApp(v, viewportH);
  const tall = v.fullPage ? Math.max(designNatural, a.naturalHeight, viewportH) : "vp";
  if (!d) designPng = cache.png(tall);
  if (designPng && !v.styleDiff) { cached = true; writePng(join(v.out, "design.png"), designPng); }
  else {
    d ??= await shootDesign(v);
    designPng = await finishDesign(v, d, tall);
    designStyles = d.styles ?? null;
    // .m3 画框只认 v: 3 的键（new-style/ 外的 .m3 设计稿不进缓存，免得和旧键混用）。
    if (cache && NS_KINDS.has(board.kind) === nsDesign) { cache.saveMeta({ board, naturalHeight: designNatural }); cache.savePng(tall, join(v.out, "design.png")); }
  }
  if (designPng.width !== v.width && !v["design-clip"]) console.warn(`warn: [${v.key}] 画板宽 ${designPng.width} ≠ --width ${v.width}（${board.kind}）；比对只取两者较窄的宽度`);
  const app = await finishApp(v, a, tall === "vp" ? viewportH : tall);
  // --region "x,y,w,h"：只比画面里的一块（导航壳的左栏 / 主标题区 / 右栏单独验收时用）；全屏数字仍以不带本项为准。
  // --design-region（R31a）：另给时设计侧按它裁、实现侧按 --region 裁（两侧不在同一位置时用，DEFERRED-A R30-02）。
  if (v.region || v["design-region"]) {
    ({ design: designPng, app: app.png } = cropPair({ design: designPng, app: app.png, region: v.region ? parseRegion(v.region) : null, designRegion: v["design-region"] ? parseRegion(v["design-region"]) : null }));
    writePng(join(v.out, "design.png"), designPng);
    writePng(join(v.out, "app.png"), app.png);
  }
  const result = compareImages({
    design: designPng,
    app: app.png,
    out: v.out,
    grid: v.grid && v.grid !== "false" ? (v.grid === "true" || v.grid === true ? 100 : Number(v.grid)) : 0,
    gridDy: Number(v["grid-dy"] ?? 12),
    threshold: Number(v["grid-threshold"] ?? 0.02),
    // RD-29（2026-10-18）：Web 与 App（决定表 §20）同一判定——所有超阈值带都归因即通过，整屏 raw 只作参考；--raw-threshold 0.02 恢复旧卡法。
    rawThreshold: v["raw-threshold"] === undefined ? Infinity : Number(v["raw-threshold"]),
    attributionPath: v.attribution,
    viewKey: v.key,
    meta: { crop: v.crop === true || v.crop === "true", view: v.key, design: v.design, board, app: v.app, finalUrl: app.finalUrl, width: v.width, theme: v.theme, fullPage: v.fullPage, region: v.region ?? null, naturalHeight: { design: designNatural, app: a.naturalHeight }, renderHeight: tall, designCached: cached },
  });
  writeFileSync(join(v.out, "board.json"), `${JSON.stringify(board, null, 2)}\n`);
  let styleDiff = null;
  if (v.styleDiff && designStyles && app.styles) {
    styleDiff = diffStyles(designStyles, app.styles);
    writeFileSync(join(v.out, "style-diff.json"), `${JSON.stringify(styleDiff, null, 2)}\n`);
    // 两侧的原始取样（元素键 + 位置 + 样式）也留下：逐带归因时按带的 y 范围查「这一带设计 / 实现各是哪些元素」。
    writeFileSync(join(v.out, "styles.json"), `${JSON.stringify({ app: app.styles, design: designStyles })}\n`);
  }
  return { ...result, styleDiff, key: v.key, triptych: join(v.out, "triptych.png"), out: v.out, ms: Date.now() - t0 };
}

// 单张：命令行参数就是这一张的全部参数。批量：清单里每张的参数 + 命令行的全局参数（命令行优先，如 --app-origin / --attribution）。
function viewFrom(base, extra = {}) {
  const v = { ...base, ...extra };
  v.width = Number(v.width ?? 1440);
  v.theme = v.theme === "dark" ? "dark" : "light";
  v.fullPage = !(v["viewport-only"] === "true" || v["viewport-only"] === true || v.viewport === true);
  v.cache = !(args["no-cache"] || args.cache === "false");
  v.styleDiff = Boolean(args["style-diff"]) || v["style-diff"] === true;
  v.crop = Boolean(args.crop) || v.crop === true;
  if (v["app-origin"] && v.app?.startsWith("/")) v.app = new URL(v.app, v["app-origin"]).href;
  return v;
}

try {
  if (!args.suite) {
    for (const key of args["design-only"] ? ["out"] : ["app", "out"]) if (!args[key]) { console.error(`usage error: --${key} 必填`); await exit(2); }
    const v = viewFrom(args);
    v.out = home(args.out);
    v.key = args["grid-view"] ?? `${args.section !== undefined ? `${args.section}-${args.cell ?? 0}` : args.board ?? args["board-index"]}-${v.width}-${v.theme}`;
    if (typeof v.app === "string") v.app = v.app.replaceAll("{theme}", v.theme);
    const r = await runView(v);
    if (r.designOnly) { console.log(`design-only #${r.board.index} ${r.board.kind} ${r.board.theme || "-"} ${r.board.label} design=${r.designSize.join("x")}${r.designCached ? " (design cached)" : ""} → ${join(v.out, "design.png")}`); await exit(0); }
    console.log(`raw=${r.raw} design=${r.designSize.join("x")} app=${r.appSize.join("x")}` + (r.band ? ` bands=${r.cells} over=${r.overBands} unattributed=${r.unattributed}` : "") + (r.missing.length ? ` missing=${r.missing.length}` : "") + ` ${r.pass ? "PASS" : "FAIL"}${r.designCached ? " (design cached)" : ""} out=${v.out}`);
    for (const m of r.missing.slice(0, 5)) console.warn(`warn: ⚠ 缺块 x=${m.x} y=${m.y} ${m.w}x${m.h}：设计稿这块有内容、实现是空的（raw 低也要看 triptych）`);
    if (r.bandsReport) console.log(formatBandReport(v.key, r.bandsReport));
    if (r.styleDiff) console.log(formatStyleDiff(v.key, r.styleDiff));
    await exit(r.exitCode);
  }
  if (!args.out) { console.error("usage error: --out 必填（每张图写到 <out>/<画面键>/）"); await exit(2); }
  const suiteFile = resolve(args.suite);
  let runs = loadSuite(suiteFile);
  const total = runs.length;
  if (args.only) runs = selectOnly(runs, args.only);
  if (args.changed) {
    const files = changedFiles(args.changed, REPO_ROOT);
    runs = selectChanged(runs, files, relative(REPO_ROOT, DESIGN_DIR));
    console.log(`--changed：改动 ${files.length} 个文件，命中 ${runs.length} / ${total} 张`);
  }
  if (!runs.length) { console.log("没有要跑的画面（--only / --changed 没命中）"); await exit(0); }
  const outRoot = home(args.out);
  const globals = Object.fromEntries(Object.entries(args).filter(([k]) => !["suite", "only", "changed", "out", "workers", "no-cache", "cache", "summary", "style-diff", "crop"].includes(k)));
  const workers = Number(args.workers ?? 3);
  const t0 = Date.now();
  console.log(`跑 ${runs.length} / ${total} 张，并行 ${workers}`);
  const results = await pool(runs, workers, async (run) => {
    const { key, sources, themes, id, ...rest } = run;
    const v = viewFrom(rest, globals);
    v.key = key;
    v.out = join(outRoot, key);
    try {
      const r = await runView(v);
      if (r.designOnly) { console.log(`${key} design-only #${r.board.index} ${r.board.kind} design=${r.designSize.join("x")}${r.designCached ? " (design cached)" : ""} → ${join(v.out, "design.png")}`); return r; }
      console.log(`${key} ${r.pass ? "PASS" : "FAIL"} raw=${r.raw}` + (r.band ? ` over=${r.overBands} unattributed=${r.unattributed}` : "") + (r.missing.length ? ` ⚠缺块=${r.missing.length}` : "") + ` ${(r.ms / 1000).toFixed(1)}s${r.designCached ? " (design cached)" : ""}`);
      return r;
    } catch (error) {
      console.error(`${key} ERROR ${error.message}`);
      return { key, pass: false, error: error.message.split("\n")[0], exitCode: error.code ?? 1, ms: 0 };
    }
  });
  printSummary(results, { file: join(outRoot, "summary.json") });
  for (const r of results) {
    if (r.bandsReport?.length) console.log(`\n${formatBandReport(r.key, r.bandsReport)}`);
    if (r.styleDiff && (r.styleDiff.rows.length || r.styleDiff.unmatched.length)) console.log(`\n${formatStyleDiff(r.key, r.styleDiff)}`);
  }
  console.log(`总耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s；摘要 ${join(outRoot, "summary.json")}`);
  await exit(Math.max(0, ...results.map((r) => r.exitCode ?? 0)));
} catch (error) {
  console.error(error instanceof Stop ? error.message : error);
  await exit(error instanceof Stop ? error.code : 1);
}
