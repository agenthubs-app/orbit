// Orbit 一级页加载测速片段（instant-load-2026-12 基线用）
// 用法：在已登录生产的内置浏览器窗格（mcp__Claude_Browser__javascript_tool）里执行。
// 原始 JSON 存进本标签页 sessionStorage（键 orbitPerf:<name>，整页导航后仍在），全部量完后用
//   JSON.stringify(Object.fromEntries(Object.keys(sessionStorage).filter(k=>k.startsWith('orbitPerf:')).map(k=>[k,JSON.parse(sessionStorage[k])])))
// 一次读出落盘到 baseline-raw/，再清掉这些键。（生产 https 页面 fetch 本机 127.0.0.1 会被 Chrome 本地网络访问限制挡住，不能直接回传。）
// 因窗格每次执行都要带上代码，可先把本文件全文存入 sessionStorage.__orbitSnip，之后每次只执行 eval(sessionStorage.__orbitSnip)。
//
// 页面（新风格 NsShell 导航，ns-routes.ts）：
//   首页 /app/home · 人脈 /app/contacts · イベント /app/events · 計画 /app/tasks?tab=plan
//   受信箱 /app/inbox · 設定 /app/settings · 活动详情 /app/events/<id>
//
// ───────────────────────────── 1. 冷载（整页加载）─────────────────────────────
// 步骤：navigate 到目标 URL（窗格内整页加载；静态 JS/CSS/字体为热缓存，HTML/API 每次真请求）→ 立刻执行下面整段。
// 每页 3 次，取中位数。窗格宽度先 resize_window 到 1440x900（电脑）。
// "内容就绪" = 页面上没有可见的 .bone 骨架和 [aria-busy=true]，且 DOM 静止 400ms 的起点（NsBone 约定见 orbit-ns/ns-loading.tsx）。
const SINK = null;
const keep = (name, out) => { try { sessionStorage.setItem("orbitPerf:" + name, JSON.stringify(out)); } catch (e) { out.storeError = String(e); } };
async function orbitCollect(name) {
  const visibleBusy = () => [...document.querySelectorAll('.bone,[aria-busy="true"]')].some(e => e.offsetParent !== null || e.getClientRects().length > 0);
  let lastMut = performance.now();
  const mo = new MutationObserver(() => { lastMut = performance.now(); });
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "aria-busy"] });
  const lcp = [], lt = [], ev = [];
  const obs = (type, arr, extra = {}) => { try { new PerformanceObserver(l => arr.push(...l.getEntries())).observe({ type, buffered: true, ...extra }); } catch (e) {} };
  obs("largest-contentful-paint", lcp); obs("longtask", lt); obs("long-animation-frame", lt); obs("event", ev, { durationThreshold: 16 });
  // 等：无骨架 + 资源静止 2s + DOM 静止 400ms，最多 25s
  const t0 = performance.now(); let readyAt = null;
  while (performance.now() - t0 < 25000) {
    await new Promise(r => setTimeout(r, 100));
    const res = performance.getEntriesByType("resource");
    const lastEnd = Math.max(0, ...res.map(r => r.responseEnd));
    const now = performance.now();
    if (!visibleBusy() && now - lastMut > 400) { if (readyAt == null) readyAt = Math.max(lastMut, urlAt); // 内容就绪不早于 URL 变化 } else readyAt = null;
    if (readyAt != null && now - lastEnd > 2000 && document.readyState === "complete") break;
  }
  mo.disconnect();
  const nav = performance.getEntriesByType("navigation")[0];
  const paint = Object.fromEntries(performance.getEntriesByType("paint").map(p => [p.name, Math.round(p.startTime)]));
  const kind = r => { const u = new URL(r.name); const p = u.pathname;
    if (u.origin !== location.origin) return "3p";
    if (p.startsWith("/api/")) return "api"; if (/\.js$/.test(p)) return "js"; if (/\.css$/.test(p)) return "css";
    if (/\.(woff2?|ttf|otf)$/.test(p)) return "font"; if (/\.(png|jpe?g|webp|avif|svg|gif|ico)$/.test(p) || p.startsWith("/_next/image")) return "img"; return r.initiatorType === "fetch" ? "fetch" : "other"; };
  const res = performance.getEntriesByType("resource").map(r => ({
    path: (() => { const u = new URL(r.name); return u.origin === location.origin ? u.pathname + u.search : u.href; })(),
    kind: kind(r), init: r.initiatorType, start: Math.round(r.startTime), ttfb: Math.round(r.responseStart), end: Math.round(r.responseEnd),
    dur: Math.round(r.duration), wait: Math.round(r.responseStart - (r.requestStart || r.startTime)),
    xfer: r.transferSize, enc: r.encodedBodySize, dec: r.decodedBodySize, proto: r.nextHopProtocol,
    st: (r.serverTiming || []).map(s => `${s.name}:${Math.round(s.duration)}`).join(",") }));
  // API 串行层：B 在某个 A 结束后 120ms 内才开始 → 视为依赖 A（启发式）
  const api = res.filter(r => r.kind === "api").sort((a, b) => a.start - b.start);
  for (const b of api) { let L = 1, dep = null; for (const a of api) { if (a === b) continue; if (a.end <= b.start + 2 && b.start - a.end < 120 && (a.layer || 1) + 1 > L) { L = (a.layer || 1) + 1; dep = a.path; } } b.layer = L; b.after = dep; }
  const fcp = paint["first-contentful-paint"] || 0;
  const longs = lt.map(e => ({ s: Math.round(e.startTime), d: Math.round(e.duration) }));
  const sum = (k, f) => res.filter(r => r.kind === k).reduce((s, r) => s + r[f], 0);
  const out = {
    name, url: location.href, at: new Date().toISOString(), vw: innerWidth, vh: innerHeight, ua: navigator.userAgent,
    navType: nav.type, ttfb: Math.round(nav.responseStart), docWait: Math.round(nav.responseStart - nav.requestStart),
    docXfer: nav.transferSize, docEnc: nav.encodedBodySize, docDec: nav.decodedBodySize,
    dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd), fcp,
    lcp: lcp.length ? Math.round(lcp[lcp.length - 1].startTime) : null, lcpEl: lcp.length ? (lcp[lcp.length - 1].element?.tagName + "." + (lcp[lcp.length - 1].element?.className || "")).slice(0, 80) : null,
    contentReady: readyAt != null ? Math.round(readyAt) : null,
    longTasks: longs, tbt: longs.filter(l => l.s + l.d > fcp).reduce((s, l) => s + Math.max(0, l.d - 50), 0),
    lastLongTaskEnd: longs.length ? Math.max(...longs.map(l => l.s + l.d)) : 0,
    reqCount: res.length + 1, apiCount: api.length, apiLayers: api.length ? Math.max(...api.map(a => a.layer)) : 0,
    firstApiStart: api.length ? api[0].start : null, lastApiEnd: api.length ? Math.max(...api.map(a => a.end)) : null,
    bytes: Object.fromEntries(["js", "css", "font", "api", "img"].map(k => [k, { n: res.filter(r => r.kind === k).length, xfer: sum(k, "xfer"), enc: sum(k, "enc"), dec: sum(k, "dec") }])),
    api, resources: res,
  };
  // 原始数据：API 全量；静态资源只在每页第 1 次（name 以 -1 结尾）全量存，其余只留汇总
  if (!/-1$/.test(name)) out.resources = undefined;
  keep(name, out);
  const { api: _a, resources: _r, longTasks: _l, ua: _u, ...summary } = out;
  summary.apiBrief = out.api.map(a => `${a.layer}|${a.start}-${a.end}|${a.path.slice(0, 60)}`);
  return summary;
}
// 例：await orbitCollect("desk-home-1")

// ───────────────────────────── 2. 页面切换（客户端导航）─────────────────────────────
// 前提：已整页加载并等就绪的一级页（如 /app/home）。点击 NsShell 侧栏链接（a[href=target]，用 el.click() 触发 Next Link），
// 记录：URL 变化时间、内容就绪（无可见骨架 + DOM 静止 400ms）、点击后新发的请求及最后一个结束时间。
async function orbitSwitch(name, target) {
  const visibleBusy = () => [...document.querySelectorAll('.bone,[aria-busy="true"]')].some(e => e.getClientRects().length > 0);
  const a = [...document.querySelectorAll(`a[href="${target}"]`)].find(e => e.getClientRects().length > 0);
  if (!a) return { name, error: "no visible link " + target };
  let lastMut = 0, urlAt = null, firstMut = null;
  const mo = new MutationObserver(() => { const n = performance.now(); lastMut = n; if (firstMut == null) firstMut = n; });
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "aria-busy"] });
  const from = location.pathname + location.search;
  const t0 = performance.now(); lastMut = t0; a.click();
  let readyAt = null;
  while (performance.now() - t0 < 20000) {
    await new Promise(r => setTimeout(r, 30)); // 不用 rAF：窗格隐藏时 rAF 停摆会卡死
    const now = performance.now();
    if (urlAt == null && location.pathname + location.search !== from) urlAt = now;
    if (urlAt != null && !visibleBusy() && now - lastMut > 400) { readyAt = Math.max(lastMut, urlAt); // 内容就绪不早于 URL 变化 const res = performance.getEntriesByType("resource").filter(r => r.startTime >= t0); const le = Math.max(0, ...res.map(r => r.responseEnd)); if (now - le > 1000) break; }
  }
  mo.disconnect();
  const reqs = performance.getEntriesByType("resource").filter(r => r.startTime >= t0).map(r => ({ path: new URL(r.name).pathname + new URL(r.name).search, start: Math.round(r.startTime - t0), end: Math.round(r.responseEnd - t0), xfer: r.transferSize, enc: r.encodedBodySize }));
  const out = { name, from, to: location.pathname + location.search, urlChange: urlAt && Math.round(urlAt - t0), firstDomChange: firstMut && Math.round(firstMut - t0), contentReady: readyAt && Math.round(readyAt - t0), reqCount: reqs.length, lastReqEnd: reqs.length ? Math.max(...reqs.map(r => r.end)) : 0, reqs };
  keep(name, out);
  const { reqs: _q, ...summary } = out; summary.apiBrief = reqs.filter(r => r.path.startsWith("/api/")).map(r => `${r.start}-${r.end}|${r.path.slice(0, 60)}`); return summary;
}
// 例：先 navigate /app/home 并 await orbitCollect("warmup")，再 await orbitSwitch("sw-home-contacts-1", "/app/contacts")
// 返回首页再切下一个：navigate /app/home（整页）后重复；或在当前页点 "/app/home" 链接（记为反向切换）。

// ───────────────────────────── 3. 手机 Slow 4G 估算（离线，node 跑）─────────────────────────────
// 见 estimate-slow4g.mjs：读 baseline-raw/desk-*.json，按 Lighthouse Slow 4G（RTT 150ms、下行 1.6Mbps、上行 750kbps、CPU 4x）重放瀑布。
