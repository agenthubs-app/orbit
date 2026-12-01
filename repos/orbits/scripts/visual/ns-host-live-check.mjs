#!/usr/bin/env node
// 主办方新风格页面（H1–H4）用真实数据（不开 ORBIT_REDESIGN_MOCK）打开一遍：是不是新风格、有没有读失败 / 报错、截图留证。
// 用法：node scripts/visual/ns-host-live-check.mjs --origin http://localhost:3058 --out <dir> [--storage <auth.json>]
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const ORIGIN = arg("origin", "http://localhost:3058");
const OUT = arg("out", "/tmp/ns-host-live");
const STORAGE = arg("storage", join(OUT, "..", ".ns-host-live-auth.json"));
const LOGIN = arg("login", "qa@orbit.test");
mkdirSync(OUT, { recursive: true });
const env = readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
const password = (env.match(/^ORBIT_PRIMARY_TEST_ACCOUNT_PASSWORD=(.*)$/m)?.[1] ?? "").replace(/^["']|["']$/g, "");

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(existsSync(STORAGE) ? { storageState: STORAGE } : {}) });
// 资料确认弹窗（旧版 [data-match-confirm-title] / 新风格 [data-match-confirm]）会挡住页面：旧版整块移除，新风格把弹窗和遮罩藏掉。
await ctx.addInitScript(() => { new MutationObserver(() => {
  for (const el of document.querySelectorAll("[data-orbit-2026-host]")) if (el.querySelector("[data-match-confirm-title]")) el.remove();
  for (const el of document.querySelectorAll("[data-match-confirm]")) { const dlg = el.closest('[role="dialog"]'); if (dlg && dlg.style.display !== "none") { dlg.style.display = "none"; const prev = dlg.previousElementSibling; if (prev && /ovl|scrim|overlay|mask/i.test(prev.className)) prev.style.display = "none"; } }
}).observe(document, { childList: true, subtree: true }); });
const page = await ctx.newPage();
const session = await (await ctx.request.get(`${ORIGIN}/api/auth/session`, { timeout: 180000 }).catch(() => null))?.text().catch(() => "");
if (!session?.includes(LOGIN)) {
  await page.goto(`${ORIGIN}/app/account/login`, { timeout: 180000 });
  await page.locator('input[type="email"]').first().waitFor({ timeout: 180000 });
  await page.locator('input[type="email"]').first().fill(LOGIN);
  await page.locator('input[type="password"]').first().fill(password);
  await page.locator('input[type="password"]').first().press("Enter");
  await page.waitForURL((u) => !u.pathname.startsWith("/app/account/login"), { timeout: 180000 });
  await ctx.storageState({ path: STORAGE });
}
const center = await (await ctx.request.get(`${ORIGIN}/api/host/center`, { timeout: 180000 })).json().catch(() => null);
const eventId = JSON.stringify(center ?? {}).match(/"eventId":"([^"]+)"/)?.[1] ?? null;
console.log("hosted event", eventId);

const routes = [
  ["hostCenter", "/app/events/center"], ["hostNew", "/app/events/center/new"], ["hostProfiles", "/app/events/center/profiles"],
  ...(eventId ? [["hostEdit", `/app/events/${eventId}/edit`], ["hostOps", `/app/events/${eventId}/operations`],
    ["hostMatching", `/app/events/${eventId}/operations?tab=matching`], ["hostPeople", `/app/events/${eventId}/operations?tab=people`],
    ["hostSetup", `/app/events/${eventId}/operations?tab=setup`], ["hostCheckin", `/app/events/${eventId}/operations/check-in`]] : []),
];
const ONLY = (arg("only", "") ?? "").split(",").filter(Boolean);
const results = [];
for (const width of (arg("widths", "1440,390")).split(",").map(Number)) {
  await page.setViewportSize({ width, height: width < 1024 ? 844 : 900 });
  for (const [key, url] of routes.filter(([k]) => !ONLY.length || ONLY.includes(k))) {
    const errors = [];
    const onErr = (e) => errors.push(String(e.message ?? e).slice(0, 160));
    page.on("pageerror", onErr);
    const res = await page.goto(`${ORIGIN}${url}`, { timeout: 180000, waitUntil: "domcontentloaded" }).catch((e) => ({ status: () => `ERR ${e.message.slice(0, 60)}` }));
    let state = null;
    for (let t = 0; t < 120; t++) {
      state = await page.evaluate(() => {
        const frame = document.querySelector(innerWidth < 1024 ? ".ns-root .ns-m" : ".ns-root .ns-d");
        const text = frame?.innerText?.replace(/\s+/g, " ") ?? "";
        return { ns: Boolean(frame), old: Boolean(document.querySelector("[data-orbit-2026-shell]")), len: text.length, text: text.slice(0, 120),
          fail: /読み込めません|読み込みに失敗|没能读取|读取失败|Failed to load|エラー|出错|Something went wrong|Application error/.test(document.body.innerText) };
      }).catch(() => null);
      if (state && (state.old || (state.ns && state.len > 150))) break;
      await page.waitForTimeout(500);
    }
    await page.screenshot({ path: join(OUT, `${key}-${width}.png`), fullPage: false }).catch(() => {});
    page.off("pageerror", onErr);
    const status = typeof res?.status === "function" ? res.status() : null;
    const verdict = !state ? "no-state" : state.old ? "OLD" : !state.ns ? "no-ns" : state.fail || errors.length ? "ERROR" : state.len < 150 ? "thin" : "ok";
    results.push({ key, width, url, status, verdict, errors, text: state?.text });
    console.log(`${key.padEnd(13)} ${width} ${String(status).padEnd(4)} ${verdict.padEnd(6)} ${errors.length ? `pageerror: ${errors[0]}` : ""} | ${state?.text ?? ""}`);
  }
}
await browser.close();
writeFileSync(join(OUT, "results.json"), JSON.stringify({ eventId, results }, null, 1));
const bad = results.filter((r) => r.verdict !== "ok");
console.log(`\n合计 ${results.length}：不正常 ${bad.length}`);
process.exit(bad.length ? 1 : 0);
