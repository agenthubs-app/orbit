// NS（新风格）App 像素门禁：Web 手机稿画板（.m3.mw，390 宽）↔ iOS 模拟器真实截图，按区域逐带比对。
// 复用 repos/orbits/scripts/visual/redesign-pixel-lib.mjs（compareImages：--grid 逐带 + [data]/[raster] 归因），不改 Web 仓库。
//
// 用法：
//   node scripts/visual/ns-gate.mjs --suite scripts/visual/ns-views/network.json --udid <模拟器> --out <目录> [--only id,id] [--theme light|dark]
// 清单每项：{ id, design, board（画板 id，如 b2）, path（开发开关 open-path）, regions: [{ name, design: [y, h], app: [y, h] }] }
//   不是画板的设计稿：board 换成 designSelector（+ designRemove / designCssDark），见 ns-views/avatar.json。
//   区域坐标都是「点」（390 宽）；design 从画板顶算，app 从屏幕顶算。App 与 Web 手机稿的系统差异（app-diff-mobile.html）
//   ——状态栏 47 vs 44、标签栏离底 安全区+8——在清单的区域坐标里对位，不算差异。
// 需要：designs 预览（:3320）、Metro 带 EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path、App 已装在 --udid 上。
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { bootNsSimulator, openNsPath } from "./ns-open-path.mjs";
import { loadNsDesign } from "./ns-design-ready.mjs";

const here = dirname(new URL(import.meta.url).pathname);
const repo = resolve(here, "../../../..");
const lib = await import(join(repo, "repos/orbits/scripts/visual/redesign-pixel-lib.mjs"));
const { chromium } = createRequire(join(repo, "repos/orbits/package.json"))("playwright");

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]] : acc), []));
const suite = JSON.parse(readFileSync(resolve(args.suite), "utf8"));
const only = args.only ? String(args.only).split(",") : null;
const themes = args.theme ? [args.theme] : ["light", "dark"];
const out = resolve(args.out);
const udid = args.udid;
const metroPort = Number(args["metro-port"] ?? 8093);
// 清单可写 designBase（如 Task 页用外壳 G 之前的设计稿副本）；--design-base 优先。
const designBase = args["design-base"] ?? suite.designBase ?? "http://localhost:3320/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/";
mkdirSync(out, { recursive: true });

const sh = (cmd, a) => execFileSync(cmd, a, { encoding: "utf8" });

// —— Tab 栏贴底：集中处理的已批准偏离（唯一一处）——
// 2026-12-04 用户决定：「tabbar 应该比较靠底，而不是浮在当间儿」。对标 iOS 系统悬浮 Tab 栏：同一模拟器（Orbit NS 16e，iOS 27）
// 打开 ファイル / ヘルスケア 实测，系统胶囊下沿在 3x 原图 y≈2469.5 / 2532 → 离屏底 20.8pt。App 的 NsTabBar 离底由「安全区 34 + 8 = 42」
// 改为 nsTabBarBottom() = 安全区 34 − 13 = 21（src/ns/tokens.ts），整条胶囊比设计稿对位位置低 21pt；胶囊本身（尺寸 / 颜色 / 图标 / 文字）不变。
// 设计稿（Web 手机稿，Tab 栏 bottom 14）没有这个偏离，所以凡是画 Tab 栏胶囊的区域，App 侧 y 一律加 TAB_BAR_DROP 再比：
//   - 区域 name === "tab"（各套件的 Tab 栏带），或区域写了 "tabBar": true（Tab 栏所在、名字不叫 tab 的带）。
// 不许在归因文件里把 Tab 栏位移登记成 [raster] / [data]。--no-tab-drop 可复现旧位置（只用于对照）。
const TAB_BAR_DROP = args["no-tab-drop"] ? 0 : 21;
const tabShift = (r) => (r.name === "tab" || r.tabBar === true ? TAB_BAR_DROP : 0);

async function designPng(browser, view, theme) {
  const file = join(out, `${view.id}-${theme}-design.png`);
  const ctx = await browser.newContext({ viewport: { width: 1700, height: 1100 }, deviceScaleFactor: 3, locale: "ja-JP" });
  const page = await ctx.newPage();
  await loadNsDesign(page, designBase + view.design, { selector: view.designSelector ?? `#${view.board} .m3.mw[data-theme=${theme}]` });
  // 只为对位：比如只比底部面板时，把背后页面里带小数的高度压成整数，让面板落在整像素上（不改被比的那一块）。
  if (view.designCss) await page.addStyleTag({ content: view.designCss });
  // 不是 kit 画板的设计稿（如 shell-polish avatar-picker.html）：designSelector 指定要截的元素，designRemove 去掉第一期不做的块，
  // designCssDark = 设计稿没有深色时按 App 深色 token 推出来的深色（只在 dark 主题加）。截图前同样把元素挪到整数 y。
  if (view.designSelector) return selectorPng(page, ctx, view, theme, file);
  let el = await page.$(`#${view.board} .m3.mw[data-theme=${theme}]`);
  // designSnap：画框 y 是小数（画板列表前面的文字高度带小数，如 340.5）时，Chrome 把画框内容对齐到整像素、截图却从小数处裁，
  // 整张设计图比 getComputedStyle 的坐标低约 1pt。把这块画板相对下移到整数 y 再截（只移整块，不改画框里的任何尺寸）。
  if (view.designSnap) {
    const y = await el.evaluate((n) => n.getBoundingClientRect().y + window.scrollY);
    const frac = y - Math.floor(y);
    if (frac > 0.001) await page.addStyleTag({ content: `#${view.board} { position: relative; top: ${1 - frac}px; }` });
    el = await page.$(`#${view.board} .m3.mw[data-theme=${theme}]`);
  }
  if (view.designClick) for (const sel of [].concat(view.designClick)) await el.$eval(sel, (n) => n.click());
  // 画框的 40 圆角与外描边不属于界面：截成直角（App 截图是整屏）。
  await el.evaluate((n) => { n.style.borderRadius = "0"; n.style.boxShadow = "none"; });
  await el.screenshot({ path: file });
  await ctx.close();
  return lib.readPng(file);
}

async function selectorPng(page, ctx, view, theme, file) {
  if (view.designRemove) await page.evaluate((sel) => document.querySelectorAll(sel).forEach((n) => n.remove()), view.designRemove);
  if (theme === "dark" && view.designCssDark) await page.addStyleTag({ content: view.designCssDark });
  await page.waitForTimeout(300);
  let el = await page.$(view.designSelector);
  const y = await el.evaluate((n) => n.getBoundingClientRect().y + window.scrollY);
  const frac = y - Math.floor(y);
  if (frac > 0.001) await page.addStyleTag({ content: `${view.designSelector} { position: relative; top: ${1 - frac}px; }` });
  el = await page.$(view.designSelector);
  await el.screenshot({ path: file });
  await ctx.close();
  return lib.readPng(file);
}

async function appPng(view, theme) {
  sh("xcrun", ["simctl", "ui", udid, "appearance", theme]);
  await openNsPath({ udid, path: view.path, metroPort });
  return view.wait ?? 12000;
}

// Fail before opening Chrome or touching the simulator if the required Metro is absent.
const metro = await fetch(`http://localhost:${metroPort}/status`, { signal: AbortSignal.timeout(5000) }).catch(() => null);
if (!metro?.ok || !(await metro.text()).includes("packager-status:running")) {
  throw new Error(`METRO_UNAVAILABLE: start Metro :${metroPort} with EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path before running ns-gate.`);
}
bootNsSimulator(udid);
const browser = await chromium.launch({ channel: "chrome" });
const summary = [];
try {
for (const view of suite.views) {
  if (only && !only.includes(view.id)) continue;
  for (const theme of view.themes ?? themes) {
    const design = await designPng(browser, view, theme);
    const shot = join(out, `${view.id}-${theme}-app@3x.png`);
    let app;
    for (let opened = 0; opened < 3; opened++) {
    await sleep(await appPng(view, theme));
    // 冷启动 / Metro 重新打包时会截到白屏或空骨架：墨迹不到设计的一半就每 6 s 重截，最多 5 次（同 compare-redesign-app 的加载判定）。
    for (let attempt = 0; ; attempt++) {
      sh("xcrun", ["simctl", "io", udid, "screenshot", shot]);
      const raw = lib.readPng(shot);
      app = raw;
      const ratio = lib.contentInk(lib.resize(raw, 390, Math.round(raw.height / 3))) / Math.max(1e-6, lib.contentInk(lib.resize(design, 390, Math.round(design.height / 3))));
      // 稳定判定：推入动画 / 字体加载还没走完时会截到偏 1pt 的画面——1.2 s 后再拍一张，完全一样才收下。
      await sleep(1200);
      sh("xcrun", ["simctl", "io", udid, "screenshot", shot + ".again.png"]);
      const stable = Buffer.compare(lib.readPng(shot + ".again.png").data, raw.data) === 0;
      if (!stable && attempt < 5) continue;
      if (ratio >= 0.5 || attempt >= 5) { if (ratio < 0.5) console.log(`${view.id}-${theme}: 实现侧内容只有设计的 ${ratio.toFixed(2)}，像是还在加载`); break; }
      await sleep(6000);
    }
    // 开发开关偶尔没把 App 带到目标页（停在欢迎页 / 上一页）：整张差得离谱就重新打开（最多 3 次）。
    const whole = lib.resize(app, 390, Math.round(app.height / 3));
    const d1 = lib.resize(design, 390, Math.round(design.height / 3));
    const probe = view.regions[0];
    const cmp = (png, y, h) => lib.crop(png, 0, Math.round(y), 390, Math.round(h));
    let off = 0, n = 0;
    const dd = cmp(d1, probe.design[0], probe.design[1]), aa = cmp(whole, probe.app[0] + tabShift(probe), probe.app[1]);
    for (let i = 0; i < Math.min(dd.data.length, aa.data.length); i += 16) { n++; if (Math.abs(dd.data[i] - aa.data[i]) > 40) off++; }
    if (off / n < 0.12) break;
    console.log(`${view.id}-${theme}: 画面像是不在目标页（${(off / n).toFixed(2)}），重新打开`);
    }
    for (const r of view.regions) {
      const dir = join(out, `${view.id}-${theme}-${r.name}`);
      mkdirSync(dir, { recursive: true });
      // 先在 3x 原图上裁（区域可写小数点，如画板里 676.2 起的底部面板），再按面积平均缩到 1x。
      const cut = (png, y, h) => lib.resize(lib.crop(png, 0, Math.round(y * 3), 1170, Math.round(h * 3)), 390, Math.round(h));
      const d = cut(design, r.design[0], r.design[1]);
      const a = cut(app, r.app[0] + tabShift(r), r.app[1]);
      lib.writePng(join(dir, "design.png"), d);
      lib.writePng(join(dir, "app.png"), a);
      const key = `${view.id}-${theme}-${r.name}`;
      const res = lib.compareImages({ design: d, app: a, out: dir, grid: Number(args.grid ?? 30), threshold: 0.02, rawThreshold: 1, attributionPath: suite.attribution ? resolve(dirname(resolve(args.suite)), suite.attribution) : undefined, viewKey: key, meta: { theme } });
      summary.push({ key, raw: res.raw, overBands: res.overBands, unattributed: res.unattributed, pass: res.pass });
      console.log(`${key}: raw ${res.raw} · 超阈带 ${res.overBands} · 未归因 ${res.unattributed} · ${res.pass ? "PASS" : "FAIL"}`);
      if (res.bandsReport) console.log(typeof res.bandsReport === "string" ? res.bandsReport : JSON.stringify(res.bandsReport));
    }
  }
}
} finally {
  await browser.close();
}
writeFileSync(join(out, "summary.json"), JSON.stringify(summary, null, 2));
process.exitCode = summary.every((region) => region.pass) ? 0 : 1;
