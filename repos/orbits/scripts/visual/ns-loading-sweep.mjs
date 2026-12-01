#!/usr/bin/env node
// 新风格开关打开的页面：读取中不许出现旧风格（12-01 用户反馈「点进人脈先闪旧的加载页」）。
// 每个路由 × 电脑 1440 / 手机 390 × 三种进入方式：
//   direct = 直接打开（刷新）；rail = 从首页点左栏 / 底栏（只限一级页）；push = 从首页用客户端路由跳过去（新风格页 → 新风格页）。
// 页面数据请求（RSC / 文档 / /api/*）人为延迟 DELAY_MS，让每一个读取中状态都停留足够久；每 100ms 取样一次，
// 出现以下任意一种就记为「旧风格」并截图：
//   · 旧壳 [data-orbit-2026-shell] 可见
//   · .ns-root 之外、浮层宿主 [data-orbit-2026-host] 之外，可见的旧作用域 [data-orbit-2026] 面积 > 视口 5%（旧骨架 / 旧页面）
// 用法（dev server 要用生产同款开关：ORBIT_NS=<键表>，不开 ORBIT_REDESIGN_MOCK）：
//   node scripts/visual/ns-loading-sweep.mjs --origin http://localhost:3058 --out <dir> [--only home,network] [--modes direct,rail,push] [--widths 1440,390]
// 退出码：有旧风格 = 1。
import { loadingProbe as PROBE, compareLoading } from "./ns-loading-probe.mjs";
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : fallback; };
const ORIGIN = arg("origin", "http://localhost:3058");
const OUT = arg("out", "/tmp/ns-loading-sweep");
const ONLY = arg("only", "")?.split(",").filter(Boolean) ?? [];
const MODES = (arg("modes", "direct,rail,push")).split(",");
const THEMES = arg("themes", "light").split(",");
const WIDTHS = (arg("widths", "1440,390")).split(",").map(Number);
const DELAY_MS = Number(arg("delay", "1500"));
const TIMEOUT_MS = Number(arg("timeout", "40000"));
const LOGIN = arg("login", "qa@orbit.test");
mkdirSync(OUT, { recursive: true });

const env = readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const password = (env.match(/^ORBIT_PRIMARY_TEST_ACCOUNT_PASSWORD=(.*)$/m)?.[1] ?? "").replace(/^["']|["']$/g, "");
if (!password) { console.error("no ORBIT_PRIMARY_TEST_ACCOUNT_PASSWORD in .env.local"); process.exit(2); }

// 一级页（左栏 / 底栏有入口）。
const RAIL = new Set(["/app/home", "/app/contacts", "/app/agent", "/app/events", "/app/tasks", "/app/inbox", "/app/settings"]);

/** 页面键 → 路由（{contact} 等占位由登录后读到的真实 id 填）。没有可用 id 的跳过并记录。 */
const ROUTES = {
  home: "/app/home", network: "/app/contacts", analysis: "/app/contacts/dashboard", add: "/app/contacts/new",
  scan: "/app/contacts/new/scan", import: "/app/contacts/new/import", suggestions: "/app/profile/suggestions", contact: "/app/contacts/{contact}",
  agent: "/app/agent", inbox: "/app/inbox",
  events: "/app/events", eventGoing: "/app/events?tab=going", eventAssess: "/app/events?tab=assess",
  eventDetail: "/app/events/{event}", eventRegister: "/app/events/{event}/register", eventLive: "/app/events/{event}/live",
  eventPrep: "/app/events/{event}/prep", eventPeople: "/app/events/{event}/people", eventAfter: "/app/events/{event}/after",
  tasks: "/app/tasks", taskCalendar: "/app/tasks?tab=calendar", taskMemo: "/app/tasks?tab=memo", taskPlan: "/app/tasks?tab=plan",
  taskCalendarAdd: "/app/tasks?tab=calendar&new=1", taskMemoEdit: "/app/tasks?tab=memo&new=1", taskDetail: "/app/tasks?task={task}",
  settings: "/app/settings", profile: "/app/profile", settingsAccount: "/app/settings/account", settingsDelete: "/app/settings/account/delete",
  settingsPlan: "/app/settings/plan", settingsIorbit: "/app/settings/iorbit", settingsTaskList: "/app/settings/tasks", settingsTaskCreate: "/app/settings/tasks/new",
  settingsIntegrations: "/app/settings/integrations", settingsAgent: "/app/settings/agent-connections", settingsSchedule: "/app/settings/schedule",
  settingsNotificationPrefs: "/app/settings/notifications", settingsAppearance: "/app/settings/appearance", settingsHelp: "/app/settings/help",
  settingsPermissions: "/app/settings/permissions",
};

const STORAGE = arg("storage", join(OUT, "..", ".ns-loading-sweep-auth.json"));
let browser;
try {
browser = await chromium.launch();
// 登录状态存下来复用（连续登录会碰到登录限流）。
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(existsSync(STORAGE) ? { storageState: STORAGE } : {}) });
// 首次打开时的「匹配资料确认」弹窗会挡住点击（门禁同款处理）。
await ctx.addInitScript(() => { new MutationObserver(() => { for (const el of document.querySelectorAll("[data-orbit-2026-host]")) if (el.querySelector("[data-match-confirm-title]")) el.remove(); }).observe(document, { childList: true, subtree: true }); });
const login = await ctx.newPage();
let signedIn = false;
let session;
if (existsSync(STORAGE)) {
  const sessionResponse = await ctx.request.get(`${ORIGIN}/api/auth/session`, { timeout: 30000 });
  if (!sessionResponse.ok()) throw new Error(`session endpoint returned ${sessionResponse.status()}`);
  session = await sessionResponse.json();
  signedIn = session.user?.email === LOGIN;
}
if (!signedIn) {
await login.goto(`${ORIGIN}/app/account/login`, { timeout: 180000 });
await login.locator('input[type="email"]').first().waitFor({ timeout: 180000 });
await login.locator('input[type="email"]').first().fill(LOGIN);
await login.locator('input[type="password"]').first().fill(password);
await login.locator('input[type="password"]').first().press("Enter");
await login.waitForURL((u) => !u.pathname.startsWith("/app/account/login"), { timeout: 180000 });
await ctx.storageState({ path: STORAGE });
}
// Match-profile confirmation is a separate flow; use the same browser-only
// precondition as the visual gates, so it cannot cover loading evidence.
if (!session?.user?.id) session = await (await ctx.request.get(`${ORIGIN}/api/auth/session`)).json();
if (session.user?.id) await ctx.addInitScript(id => localStorage.setItem(`orbit.match-fields.confirmed:${id}`, "1"), session.user.id);
let ids = { event: null, task: null, contact: null };
const needsIds = Object.entries(ROUTES).some(([key, url]) => (!ONLY.length || ONLY.includes(key)) && url.includes("{"));
if (needsIds) {
// 登录后还会再跳一次（首页 / 引导）：停在首页、等它读完再读 id。
await login.goto(`${ORIGIN}/app/home`, { timeout: 180000, waitUntil: "networkidle" }).catch(() => {});

// 真实 id
// 页面可能还在跳转（登录后 / 引导）：读 id 失败时重试，最后读不到就记空（只影响带 id 的路由，会标成 skip）。
const readIds = () => login.evaluate(async () => {
  const j = async (u) => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch { return null; } };
  const past = await j("/api/events/mine?range=past");
  const up = await j("/api/events/mine?range=upcoming");
  const ev = [...(up?.data?.items ?? []), ...(past?.data?.items ?? [])].find((i) => i.eventId && !String(i.eventId).startsWith("assessment:"));
  const tasks = await j("/api/tasks/page");
  const task = JSON.stringify(tasks ?? {}).match(/"(?:taskId|id)":"([^"]+)"/)?.[1] ?? null;
  return { event: ev?.eventId ?? null, task };
});
ids = { event: null, task: null };
for (let attempt = 0; attempt < 4; attempt++) {
  try { await login.waitForLoadState("domcontentloaded").catch(() => {}); ids = await readIds(); break; }
  catch { await login.waitForTimeout(3000); }
}
await login.goto(`${ORIGIN}/app/contacts`, { timeout: 180000 });
ids.contact = await login.waitForSelector('.ns-d a[href^="/app/contacts/"], .ns-d [data-href^="/app/contacts/"]', { timeout: 60000 }).then(async () =>
  login.evaluate(() => [...document.querySelectorAll('.ns-d a[href^="/app/contacts/"]')].map((a) => a.getAttribute("href")).find((h) => /^\/app\/contacts\/[^/]+$/.test(h) && !/\/(new|dashboard)$/.test(h))?.split("/").pop() ?? null)).catch(() => null);
if (!ids.contact) ids.contact = await login.evaluate(async () => { const r = await fetch("/api/contacts?limit=1").catch(() => null); const j = r && r.ok ? await r.json() : null; return JSON.stringify(j ?? {}).match(/"(?:contactId|id)":"([^"]+)"/)?.[1] ?? null; }).catch(() => null);
}
await login.close();
console.log("ids", JSON.stringify(ids));

// --control：使用生产尚未开放的新风格 exports 页作为旧壳对照（hostCenter 已由主会话开放）。必须判为 OLD。
const CONTROL = process.argv.includes("--control");
const routes = Object.entries({ ...ROUTES, ...(CONTROL ? { "control(old)": arg("control-route", "/app/settings/exports") } : {}) }).filter(([k]) => !ONLY.length || ONLY.includes(k) || k === "control(old)").map(([key, tpl]) => {
  const miss = [...tpl.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((n) => !ids[n]);
  return { key, url: miss.length ? null : tpl.replace(/\{(\w+)\}/g, (_, n) => encodeURIComponent(ids[n])), miss };
});

const results = [];
for (const theme of THEMES) for (const width of WIDTHS) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width, height: width < 1024 ? 844 : 900 });
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((theme) => { document.documentElement.dataset.theme = theme; }, theme);
  let held = false, releaseData = () => {}, pendingData = 0, lastData = 0, runSerial = 0, dataFailures = [];
  // 数据请求人为变慢：RSC / 文档 / API 每个延迟 DELAY_MS（脚本、样式不延迟）。
  await page.route("**/*", async (route) => {
    const req = route.request();
    const u = req.url();
    const slow = req.resourceType() === "document" || req.headers()["rsc"] === "1" || u.includes("_rsc=") || /\/api\//.test(u);
    const requestRun = runSerial;
    const data = /\/api\//.test(u) && !/\/api\/auth\//.test(u);
    if (data) {
      pendingData++;
      if (held) await new Promise(resolve => {
        const previous = releaseData;
        releaseData = () => { previous(); resolve(); };
      });
    } else if (slow) await new Promise((r) => setTimeout(r, DELAY_MS));
    // Await the response as well: route.continue only means the request was sent.
    const finished = data ? page.waitForResponse(response => response.request() === req, { timeout: 60000 }).then(response => response.finished()).catch(() => { if (requestRun === runSerial) dataFailures.push(new URL(u).pathname); }) : Promise.resolve();
    await route.continue().catch(() => {});
    await finished;
    if (data && requestRun === runSerial) { pendingData--; lastData = Date.now(); }
  });
  for (const r of routes) {
    if (!r.url) { results.push({ key: r.key, width, mode: "-", status: "skip", note: `no id: ${r.miss.join(",")}` }); continue; }
    for (const mode of MODES) {
      if (mode === "rail" && !RAIL.has(r.url.split("?")[0])) continue;
      // 起点：首页（已加载完）。
      if (mode !== "direct") { await page.goto(`${ORIGIN}/app/home`, { timeout: 180000 }); await page.waitForTimeout(DELAY_MS * 2 + 1500); }
      const target = r.url;
      runSerial++;
      held = true; releaseData = () => {}; pendingData = 0; dataFailures = []; lastData = Date.now();
      const start = Date.now();
      let before = null, capturedAt = 0;
      const stem = `${r.key}-${width}-${mode}-${theme}`;
      if (mode === "direct") page.goto(`${ORIGIN}${target}`, { timeout: 180000 }).catch(() => {});
      else if (mode === "rail") {
        const sel = width < 1024 ? `.ns-m a[href="${target}"]` : `.ns-d a[href="${target}"]`;
        const link = page.locator(sel).first();
        if (await link.count() === 0) { results.push({ key: r.key, width, mode, status: "skip", note: `no ${width < 1024 ? "tab" : "rail"} link` }); continue; }
        await link.click({ timeout: 15000 }).catch(() => {});
      } else await page.evaluate((u) => window.next?.router?.push(u), target);
      const seen = [];
      let old = null, settled = 0;
      while (Date.now() - start < TIMEOUT_MS) {
        const s = await page.evaluate(PROBE).catch(() => null);
        if (s) {
          seen.push(s);
          if ((s.shell || s.big) && !old) { old = s; await page.screenshot({ path: join(OUT, `${stem}-old.png`) }).catch(() => {}); }
          if (r.key === "control(old)" && old) break;
          if (!before && s.ns && s.path === target && pendingData > 0) {
            await page.evaluate(() => document.fonts.ready);
            await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
            await page.screenshot({ path: join(OUT, `${stem}-before.png`), fullPage: true });
            before = await page.evaluate(PROBE);
            capturedAt = Date.now();
          }
          if (held && ((before && Date.now() - capturedAt >= DELAY_MS) || Date.now() - start > TIMEOUT_MS - 5000 || old)) { held = false; releaseData(); }
          if (before && !held && pendingData === 0 && Date.now() - lastData > 800 && s.ns && s.path === target.replace(/^\/app\/events\?/, "/app/events?") && !s.shell && !s.big) settled += 1; else settled = 0;
          if (settled >= 5 || dataFailures.length) break;
        }
        await page.waitForTimeout(100);
      }
      held = false; releaseData();
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme).catch(() => {});
      await page.screenshot({ path: join(OUT, `${stem}-after.png`), fullPage: true }).catch(() => {});
      const after = await page.evaluate(PROBE).catch(() => null);
      writeFileSync(join(OUT, `${stem}-probe.json`), JSON.stringify({ before, after }, null, 2));
      const comparison = before && after ? compareLoading(before, after) : { late: [], shifts: [] };
      const incomplete = settled < 5 || dataFailures.length > 0 || !after?.ns;
      const evidence = { theme, before: before ? `${stem}-before.png` : null, after: `${stem}-after.png`, pendingData, dataFailures, incomplete, checks: comparison };
      const reachedNs = seen.some((s) => s.ns && s.path === target);
      results.push({ key: r.key, width, mode, ...evidence, status: old ? "OLD" : incomplete ? "timeout" : !before ? "no-loading-sample" : !reachedNs ? "no-ns" : comparison.late.length ? "TITLE-LATE" : comparison.shifts.length ? "SHIFT" : "ok", ms: Date.now() - start, note: old ? `shell=${old.shell} big=${old.big} at ${old.path}` : reachedNs ? "" : `last ${JSON.stringify(seen.at(-1) ?? null)}` });
      console.log(`${theme} ${r.key.padEnd(26)} ${String(width).padEnd(5)} ${mode.padEnd(7)} ${results.at(-1).status} ${results.at(-1).note ?? ""}`);
    }
  }
  await page.close();
}
await browser.close();
const findings = results.filter(r => r.key !== "control(old)").flatMap(r => [...(r.checks?.late ?? []), ...(r.checks?.shifts ?? [])].map(f => ({ page: r.key, width: r.width, mode: r.mode, theme: r.theme, ...f })));
writeFileSync(join(OUT, "findings.json"), JSON.stringify(findings, null, 2));
const productResults = results.filter(r => r.key !== "control(old)");
const summary = { total: productResults.length, passed: productResults.filter(r => r.status === "ok").length,
  OLD: productResults.filter(r => r.status === "OLD").length, "TITLE-LATE": findings.filter(f => f.kind === "TITLE-LATE").length,
  SHIFT: findings.filter(f => f.kind === "SHIFT").length, unavailable: productResults.filter(r => ["no-ns", "no-loading-sample", "timeout"].includes(r.status)).length };
writeFileSync(join(OUT, "results.json"), JSON.stringify({ ids, summary, results }, null, 2));
console.log(`TITLE-LATE ${findings.filter(f => f.kind === "TITLE-LATE").length} / SHIFT ${findings.filter(f => f.kind === "SHIFT").length}`);
const bad = results.filter((r) => r.status === "OLD" && r.key !== "control(old)");
const control = results.filter((r) => r.key === "control(old)");
if (CONTROL) console.log(`对照（应为 OLD）：${control.map((r) => `${r.width}/${r.mode}=${r.status}`).join(" ")}`);
if (CONTROL && control.some((r) => r.status !== "OLD" && r.status !== "skip")) { console.error("对照页没被判成旧风格：检查失效"); process.exit(3); }
const odd = results.filter((r) => r.status === "no-ns");
console.log(`\n合计 ${results.length}：旧风格 ${bad.length}、没到新风格 ${odd.length}、跳过 ${results.filter((r) => r.status === "skip").length}`);
process.exit(bad.length || findings.length || results.some(r => r.key !== "control(old)" && r.status !== "ok" && r.status !== "skip") ? 1 : 0);

} catch (error) {
  const message = String(error).split("Call log:")[0].trim();
  writeFileSync(join(OUT, "results.json"), JSON.stringify({ error: message, stage: "sweep", counts: null, note: "扫描未完成；没有测到不能解释为 OLD / TITLE-LATE / SHIFT = 0" }, null, 2));
  console.error(message);
  await browser?.close().catch(() => {});
  process.exitCode = 2;
}
