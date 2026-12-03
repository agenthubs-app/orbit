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
// LD4: --manifest scripts/visual/ns-loading-ld4.json --shapes --control
//       --control-route '/app/tasks?view=all' --widths 390,1440 --modes direct
// 退出码：失败 / 超阈值 = 1；扫描未完成 = 2；负对照失效 = 3。
import { loadingProbe as PROBE, compareLoading } from "./ns-loading-probe.mjs";
import { loadingShapes, compareShapes } from "./ns-loading-shapes.mjs";
import { settleLoadingRead } from "./ns-loading-requests.mjs";
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : fallback; };
const ORIGIN = arg("origin", "http://localhost:3058");
const OUT = arg("out", "/tmp/ns-loading-sweep");
const ONLY = arg("only", "")?.split(",").filter(Boolean) ?? [];
const PROVIDED_IDS = arg('ids', null) ? JSON.parse(readFileSync(arg('ids'), 'utf8')) : {};
const MODES = (arg("modes", "direct,rail,push")).split(",");
const THEMES = arg("themes", "light").split(",");
const WIDTHS = (arg("widths", "1440,390")).split(",").map(Number);
const DELAY_MS = Number(arg("delay", "1500"));
const TIMEOUT_MS = Number(arg("timeout", "40000"));
const LOGIN = arg("login", "qa@orbit.test");
mkdirSync(OUT, { recursive: true });

// 一级页（左栏 / 底栏有入口）。
const RAIL = new Set(["/app/home", "/app/contacts", "/app/agent", "/app/events", "/app/tasks", "/app/inbox", "/app/settings"]);

/** 页面键 → 路由（{contact} 等占位由登录后读到的真实 id 填）。没有可用 id 的跳过并记录。 */
const MANIFEST = arg("manifest", null) ? JSON.parse(readFileSync(arg("manifest"), "utf8")) : null;
const ROUTES = MANIFEST ? MANIFEST.routes : {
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
const results = [];
try {
browser = await chromium.launch();
// 登录状态存下来复用（连续登录会碰到登录限流）。
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(existsSync(STORAGE) ? { storageState: STORAGE } : {}) });
// 首次打开时的「匹配资料确认」弹窗会挡住点击（门禁同款处理）。
await ctx.addInitScript(() => { new MutationObserver(() => { for (const el of document.querySelectorAll("[data-orbit-2026-host]")) if (el.querySelector("[data-match-confirm-title]")) el.remove(); }).observe(document, { childList: true, subtree: true }); });
const login = await ctx.newPage();
console.log('Checking saved session');
let signedIn = false;
let session;
if (existsSync(STORAGE)) {
  const sessionResponse = await ctx.request.get(`${ORIGIN}/api/auth/session`, { timeout: 30000 });
  if (!sessionResponse.ok()) throw new Error(`session endpoint returned ${sessionResponse.status()}`);
  session = await sessionResponse.json();
  signedIn = session?.user?.email === LOGIN;
}
if (!signedIn) {
const envPath = new URL("../../.env.local", import.meta.url);
const env = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";
const password = (env.match(/^ORBIT_PRIMARY_TEST_ACCOUNT_PASSWORD=(.*)$/m)?.[1] ?? "").replace(/^["']|["']$/g, "");
if (!password) throw new Error("no ORBIT_PRIMARY_TEST_ACCOUNT_PASSWORD in .env.local");
console.log('Signing in');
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
if (session?.user?.id) await ctx.addInitScript(id => localStorage.setItem(`orbit.match-fields.confirmed:${id}`, "1"), session.user.id);
let ids = { event: null, task: null, contact: null, ...PROVIDED_IDS };
const needsIds = Object.entries(ROUTES).some(([key, url]) => (!ONLY.length || ONLY.includes(key)) && url.includes("{"));
if (needsIds) {
console.log('Discovering read-only route IDs');
// Discover identifiers directly through authenticated, bounded GETs. A background
// poll on /app/home must not hold the entire audit at networkidle.
const discoveryFailures = [];
const read = async path => {
  try {
    const response = await ctx.request.get(`${ORIGIN}${path}`, { timeout: 30000 });
    if (!response.ok()) { discoveryFailures.push({path,status:response.status()}); return null; }
    return await response.json();
  } catch (error) { discoveryFailures.push({path,error:String(error).split('Call log:')[0].trim()}); return null; }
};
const today = new Date();
const monthFrom = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)).toISOString();
const monthTo = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)).toISOString();
const calendarQuery = new URLSearchParams({scope:'calendar',from:monthFrom,to:monthTo,language:'ja'});
const [up, past, tasks, contacts, hosts, profiles, schedule, notifications] = await Promise.all([
  read('/api/events/mine?range=upcoming'), read('/api/events/mine?range=past&limit=50'), read('/api/tasks/page'), read('/api/contacts/page?limit=1'),
  read('/api/host/center?page=1'), read('/api/host/organizer-profiles'), read(`/api/schedule-items?${calendarQuery}`), read('/api/inbox/notifications?language=ja&history=true'),
]);
const event = [...(up?.data?.items ?? []), ...(past?.data?.items ?? [])].find(item => item.eventId && !String(item.eventId).startsWith('assessment:'));
ids.event = event?.eventId ?? null;
ids.task = tasks?.data?.items?.[0]?.id ?? null;
ids.contact = contacts?.data?.items?.[0]?.id ?? null;
ids.host = hosts?.data?.events?.[0]?.eventId ?? null;
ids.organizer = profiles?.data?.profiles?.[0]?.slug ?? null;
ids.meeting = schedule?.data?.scheduleItems?.find(item => item.kind === 'meeting')?.sourceId ?? null;
ids.source = notifications?.data?.items?.find(item => item.target?.status === 'available' && item.sources?.length)?.id ?? null;
// Save discovery evidence for explicit attribution when a dataset has no record.
writeFileSync(join(OUT, 'id-discovery.json'), JSON.stringify({ up, past, tasks, contacts, hosts, profiles, schedule, notifications, discoveryFailures }, null, 2));

}
Object.assign(ids, PROVIDED_IDS);
await login.close();
console.log("ids", JSON.stringify(ids));

// --control：旧 Task 全部列表仍由 NS_OLD_WHEN 保留旧壳。
// exports 已进入 NS_LIVE_READY，不能再作为负对照。必须判为 OLD。
const CONTROL = process.argv.includes("--control");
const routes = Object.entries({ ...ROUTES, ...(CONTROL ? { "control(old)": arg("control-route", "/app/tasks?view=all") } : {}) }).filter(([k]) => !ONLY.length || ONLY.includes(k) || k === "control(old)").map(([key, tpl]) => {
  const miss = [...tpl.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((n) => !ids[n]);
  return { key, url: miss.length ? null : tpl.replace(/\{(\w+)\}/g, (_, n) => encodeURIComponent(ids[n])), miss };
});

for (const theme of THEMES) for (const r of routes) for (const width of WIDTHS) {
  if (!r.url) { results.push({ key: r.key, width, mode: "-", status: "skip", note: `no id: ${r.miss.join(",")}` }); continue; }
  for (const mode of MODES) {
    if (mode === "rail" && !RAIL.has(r.url.split("?")[0])) continue;
    // A fresh document isolates each sample from the previous page's URL-sync
    // effects, in-flight reads and HMR refreshes. Cookies remain in the QA context.
    const page = await ctx.newPage();
    const evaluate = (...args) => Promise.race([page.evaluate(...args), new Promise((_, reject) => { const timer = setTimeout(() => reject(new Error("browser evaluation timed out")), 8000); timer.unref(); })]);
    await page.setViewportSize({ width, height: width < 1024 ? 844 : 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript((theme) => { document.documentElement.dataset.theme = theme; }, theme);
    let held = false, releaseData = () => {}, pendingData = 0, lastData = 0, runSerial = 0, dataFailures = [], pendingReadPaths = new Map(), cancelledReadPaths = [];
    // 数据请求人为变慢：RSC / 文档 / API 每个延迟 DELAY_MS（脚本、样式不延迟）。
    await page.route("**/*", async (route) => {
      const req = route.request();
      const u = req.url();
      const slow = req.resourceType() === "document" || req.headers()["rsc"] === "1" || u.includes("_rsc=") || /\/api\//.test(u);
      const requestRun = runSerial;
      const data = /\/api\//.test(u) && !/\/api\/auth\//.test(u);
      if (data) {
        pendingData++;
        pendingReadPaths.set(req, new URL(u).pathname);
        if (held) await new Promise(resolve => {
          const previous = releaseData;
          releaseData = () => { previous(); resolve(); };
        });
      } else if (slow) await new Promise((r) => setTimeout(r, DELAY_MS));
      // Await completion, including an aborted/superseded read. Such a read
      // has no response event, so waitForResponse would leak the pending counter.
      const finished = data ? settleLoadingRead(req).then(result => {
        if (requestRun !== runSerial) return;
        if (result.kind === "cancelled") cancelledReadPaths.push(new URL(u).pathname);
        else if (result.kind === "failed") dataFailures.push(`${new URL(u).pathname}: ${result.status ?? result.failure}`);
      }) : Promise.resolve();
      await route.continue().catch(() => {});
      await finished;
      if (data && requestRun === runSerial) { pendingData--; pendingReadPaths.delete(req); lastData = Date.now(); }
    });
    try {
      // 起点：首页（已加载完）。
      if (mode !== "direct") { await page.goto(`${ORIGIN}/app/home`, { timeout: 180000 }); await page.waitForTimeout(DELAY_MS * 2 + 1500); }
      const target = r.url;
      runSerial++;
      held = true; releaseData = () => {}; pendingData = 0; dataFailures = []; cancelledReadPaths = []; pendingReadPaths.clear(); lastData = Date.now();
      const start = Date.now();
      let before = null, beforeShapes = null, capturedAt = 0, navigationError = null;
      const stem = `${r.key}-${width}-${mode}-${theme}`;
      if (mode === "direct") page.goto(`${ORIGIN}${target}`, { timeout: TIMEOUT_MS, waitUntil: "domcontentloaded" }).catch(error => { navigationError = String(error).split("Call log:")[0].trim(); });
      else if (mode === "rail") {
        const sel = width < 1024 ? `.ns-m a[href="${target}"]` : `.ns-d a[href="${target}"]`;
        const link = page.locator(sel).first();
        if (await link.count() === 0) { results.push({ key: r.key, width, mode, status: "skip", note: `no ${width < 1024 ? "tab" : "rail"} link` }); continue; }
        await link.click({ timeout: 15000 }).catch(() => {});
      } else await page.evaluate((u) => window.next?.router?.push(u), target);
      const seen = [];
      let old = null, settled = 0;
      while (Date.now() - start < TIMEOUT_MS || (before && Date.now() - capturedAt < TIMEOUT_MS)) {
        const s = await evaluate(PROBE).catch(() => null);
        if (s) {
          seen.push(s);
          if (s.path === target && (s.shell || s.big) && !old) { old = s; await page.screenshot({ path: join(OUT, `${stem}-old.png`), timeout: 10000, animations: "disabled" }).catch(() => {}); }
          if (old) break;
          if (!before && s.ns && s.path === target && pendingData > 0) {
            await Promise.race([page.evaluate(() => document.fonts.ready), page.waitForTimeout(5000)]);
            await evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
            await page.screenshot({ path: join(OUT, `${stem}-before.png`), fullPage: true, timeout: 10000, animations: "disabled" });
            before = await evaluate(PROBE);
            if (process.argv.includes("--shapes")) beforeShapes = await evaluate(loadingShapes);
            capturedAt = Date.now();
          }
          if (held && ((before && Date.now() - capturedAt >= DELAY_MS) || Date.now() - start > TIMEOUT_MS - 5000 || old)) { held = false; releaseData(); }
          if (before && !held && pendingData === 0 && Date.now() - lastData > 800 && s.ns && s.ready && s.path === target.replace(/^\/app\/events\?/, "/app/events?") && !s.shell && !s.big) settled += 1; else settled = 0;
          if (settled >= 5 || dataFailures.length) break;
        }
        await page.waitForTimeout(100);
      }
      held = false; releaseData();
      await evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme).catch(() => {});
      await page.screenshot({ path: join(OUT, `${stem}-after.png`), fullPage: true, timeout: 10000, animations: "disabled" }).catch(() => {});
      const after = await evaluate(PROBE).catch(() => null);
      const afterShapes = beforeShapes ? await evaluate(loadingShapes, beforeShapes).catch(() => null) : null;
      const shapes = beforeShapes && afterShapes ? compareShapes(beforeShapes, afterShapes, MANIFEST?.thresholds) : [];
      writeFileSync(join(OUT, `${stem}-probe.json`), JSON.stringify({ before, after, beforeShapes, afterShapes, shapes }, null, 2));
      const comparison = before && after ? compareLoading(before, after, MANIFEST?.thresholds?.shift ?? 0.5) : { late: [], shifts: [] };
      const incomplete = settled < 5 || dataFailures.length > 0 || !after?.ns;
      const shapeFailure = shapes.find(shape => shape.status !== "ok");
      const evidence = { theme, requestedPath: target, before: before ? `${stem}-before.png` : null, after: `${stem}-after.png`, pendingData, pendingReadPaths: [...pendingReadPaths.values()], cancelledReadPaths: [...cancelledReadPaths], dataFailures: [...dataFailures], navigationError, actualPath: after?.path, incomplete, skeletonAtMs: capturedAt ? capturedAt - start : null, checks: comparison, shapes };
      const reachedNs = seen.some((s) => s.ns && s.path === target);
      results.push({ key: r.key, width, mode, ...evidence, status: old ? "OLD" : dataFailures.length ? "data-error" : incomplete ? "timeout" : !before ? "no-loading-sample" : !reachedNs ? "no-ns" : comparison.late.length ? "TITLE-LATE" : comparison.shifts.length ? "SHIFT" : shapeFailure?.status ?? (process.argv.includes("--shapes") && !shapes.length ? "no-shape-sample" : "ok"), ms: Date.now() - start, note: old ? `shell=${old.shell} big=${old.big} at ${old.path}` : reachedNs ? "" : `last ${JSON.stringify(seen.at(-1) ?? null)}` });
      writeFileSync(join(OUT, "progress.json"), JSON.stringify(results, null, 2));
      console.log(`${theme} ${r.key.padEnd(26)} ${String(width).padEnd(5)} ${mode.padEnd(7)} ${results.at(-1).status} ${results.at(-1).note ?? ""}`);
    } catch (error) {
      const reason = String(error).split("Call log:")[0].trim();
      results.push({key:r.key,width,mode,theme,status:"unavailable",reason});
      writeFileSync(join(OUT, "progress.json"), JSON.stringify(results, null, 2));
      console.log(`${theme} ${r.key} ${width} ${mode} unavailable: ${reason}`);
    } finally {
      held = false; releaseData();
      await page.close();
    }
  }
}
await browser.close();
const findings = results.filter(r => r.key !== "control(old)").flatMap(r => [...(r.checks?.late ?? []), ...(r.checks?.shifts ?? [])].map(f => ({ page: r.key, width: r.width, mode: r.mode, theme: r.theme, ...f })));
writeFileSync(join(OUT, "findings.json"), JSON.stringify(findings, null, 2));
const productResults = results.filter(r => r.key !== "control(old)");
const shapeRows = productResults.flatMap(r => (r.shapes ?? []).map(s => ({ page: r.key, width: r.width, mode: r.mode, ...s })));
writeFileSync(join(OUT, "shapes.json"), JSON.stringify(shapeRows, null, 2));
const dims = r => r && !r.missing ? `${r.width?.toFixed(2)} × ${r.height?.toFixed(2)} (${r.type}${r.chart ? `; ${r.bars} bars` : ''})` : 'missing';
// Every requested page/viewport gets a row, including missing IDs and absent
// samples. A zero-slot audit is never silently reported as a shape pass.
const matrix = productResults.map(r => ({page:r.key,width:r.width,mode:r.mode,status:r.status,before:r.before,after:r.after,blocks:r.shapes?.length??0,failures:r.shapes?.filter(s=>s.status!=='ok').length??0,note:r.reason||r.note||(!r.before?'No skeleton frame':!r.shapes?.length?'No pairable skeleton slots; inspect page state':'' )}));
writeFileSync(join(OUT,'matrix.json'), JSON.stringify(matrix,null,2));
writeFileSync(join(OUT, 'shapes.md'), ['| Page | Width | Skeleton frame | Data frame | Paired blocks | Findings | Status / reason |', '|---|---:|---|---|---:|---:|---|', ...matrix.map(r=>`| ${r.page} | ${r.width} | ${r.before??'missing'} | ${r.after??'missing'} | ${r.blocks} | ${r.failures} | ${r.status}: ${r.note} |`), '', '| Page | Width | Block | Skeleton | Data | Delta | Result |', '|---|---:|---|---|---|---|---|', ...shapeRows.map(s => `| ${s.page} | ${s.width} | ${s.key} · ${s.block} | ${dims(s.before)} | ${dims(s.after)} | ${JSON.stringify(s.delta ?? {})} | ${s.status} |`)].join('\n'));

const summary = { total: productResults.length, passed: productResults.filter(r => r.status === "ok").length,
  OLD: productResults.filter(r => r.status === "OLD").length, "TITLE-LATE": findings.filter(f => f.kind === "TITLE-LATE").length,
  SHIFT: findings.filter(f => f.kind === "SHIFT").length, unavailable: productResults.filter(r => ["no-ns", "no-loading-sample", "no-shape-sample", "timeout", "skip", "unavailable", "data-error"].includes(r.status)).length };
writeFileSync(join(OUT, "results.json"), JSON.stringify({ ids, summary, results }, null, 2));
console.log(`TITLE-LATE ${findings.filter(f => f.kind === "TITLE-LATE").length} / SHIFT ${findings.filter(f => f.kind === "SHIFT").length}`);
const bad = results.filter((r) => r.status === "OLD" && r.key !== "control(old)");
const control = results.filter((r) => r.key === "control(old)");
if (CONTROL) console.log(`对照（应为 OLD）：${control.map((r) => `${r.width}/${r.mode}=${r.status}`).join(" ")}`);
if (CONTROL && control.some((r) => r.status !== "OLD" && r.status !== "skip")) { console.error("对照页没被判成旧风格：检查失效"); process.exit(3); }
const odd = results.filter((r) => r.status === "no-ns");
console.log(`\n合计 ${results.length}：旧风格 ${bad.length}、没到新风格 ${odd.length}、跳过 ${results.filter((r) => r.status === "skip").length}`);
process.exit(bad.length || findings.length || shapeRows.some(r => r.status !== "ok") || results.some(r => r.key !== "control(old)" && r.status !== "ok" && (process.argv.includes('--shapes') || r.status !== "skip")) ? 1 : 0);

} catch (error) {
  const message = String(error).split("Call log:")[0].split("Browser logs:")[0].trim();
  const unavailable = Object.keys(ROUTES).filter(key => !ONLY.length || ONLY.includes(key)).flatMap(key => WIDTHS.flatMap(width => MODES.map(mode => results.find(row => row.key === key && row.width === width && row.mode === mode) ?? { key, width, mode, status: 'unavailable', reason: message })));
  writeFileSync(join(OUT, "results.json"), JSON.stringify({ error: message, stage: "sweep", counts: null, completed: results, unavailable, note: "扫描未完成；没有测到不能解释为 OLD / TITLE-LATE / SHIFT = 0" }, null, 2));
  writeFileSync(join(OUT, 'matrix.json'), JSON.stringify(unavailable, null, 2));
  if (process.argv.includes('--shapes')) writeFileSync(join(OUT, 'shapes.md'), ['| Page | Width | Skeleton | Data | Result |', '|---|---:|---|---|---|', ...unavailable.map(row => `| ${row.key} | ${row.width} | ${row.before ?? "未取得"} | ${row.after ?? "未取得"} | ${row.status} |`)].join('\n'));
  console.error(message);
  await browser?.close().catch(() => {});
  process.exitCode = 2;
}
