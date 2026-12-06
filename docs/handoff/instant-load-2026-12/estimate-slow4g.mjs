// 读取 baseline-raw/ 下的实测数据，输出：电脑实测中位数表 + 手机 Slow 4G 估算表 + 每页 API 瀑布 + 页面切换表（markdown）。
// 用法：node docs/handoff/instant-load-2026-12/estimate-slow4g.mjs > /tmp/out.md
// 估算模型（Lighthouse Slow 4G：RTT 150ms、下行 1.6Mbps≈204.8KB/s、CPU 4x）见 BASELINE.md「方法」。
import fs from "node:fs";
import path from "node:path";
const dir = path.join(path.dirname(new URL(import.meta.url).pathname), "baseline-raw");
const R = n => { try { return JSON.parse(fs.readFileSync(path.join(dir, n + ".json"), "utf8")); } catch { return null; } };
const med = a => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) / 2)] : null; };
const KB = b => Math.round(b / 1024);
const RTT = 150, BW = 1.6e6 / 8, CPU = 4; // bytes/s
const pages = [["home", "首页 /app/home"], ["contacts", "人脈 /app/contacts"], ["events", "イベント /app/events"], ["plan", "計画 /app/tasks?tab=plan"], ["inbox", "受信箱 /app/inbox"], ["settings", "設定 /app/settings"], ["eventdetail", "活动详情 /app/events/<id>"]];
// 人工核对后的真实串行依赖层数（启发式 apiLayers 会把"恰好紧跟 /api/changes 开始"的并发批也算一层，见 BASELINE.md）
const trueLayers = { home: 2, contacts: 2, events: 1, plan: 2, inbox: 1, settings: 1, eventdetail: 2 };
const out = [];
out.push("| 页面 | TTFB | FCP | LCP | 内容就绪 | 可交互≈ | 请求数 | API 数 | 串行层 | JS KB | CSS KB | 字体 KB |");
out.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
const est = [];
for (const [k, label] of pages) {
  const runs = [1, 2, 3].map(i => R(`desk-${k}-${i}`)).filter(Boolean);
  const r1 = runs[0];
  const m = f => med(runs.map(f));
  const ready = m(r => r.contentReady);
  const inter = m(r => Math.max(r.contentReady || 0, r.lastLongTaskEnd || 0));
  const b = r1.bytes;
  out.push(`| ${label} | ${m(r => r.ttfb)} | ${m(r => r.fcp)} | ${m(r => r.lcp)} | ${ready} | ${inter} | ${m(r => r.reqCount)} | ${m(r => r.apiCount)} | ${trueLayers[k]} | ${KB(b.js.enc)} (解压 ${KB(b.js.dec)}) | ${KB(b.css.enc)} | ${KB(b.font.enc)} |`);
  // ── Slow 4G 估算（用中位数那次 + run1 的资源字节）
  const docServer = m(r => r.docWait);
  const docBytes = r1.docEnc;
  const ttfbE = 3 * RTT /*DNS+TCP+TLS*/ + RTT /*请求*/ + docServer;
  const docDl = docBytes / BW * 1000;
  const staticBytes = b.js.enc + b.css.enc + b.font.enc;
  const staticDlCold = staticBytes / BW * 1000 + RTT;
  const respEnd = m(r => r.ttfb) + 5;
  const preFcpCpu = Math.max(0, m(r => r.fcp) - respEnd);
  const firstReal = r => Math.min(...r.api.filter(a => a.path !== "/api/changes").map(a => a.start));
  const preApiCpu = Math.max(0, m(firstReal) - respEnd);
  const postApiCpu = Math.max(0, m(r => (r.contentReady || 0) - (r.lastApiEnd || 0)));
  // API 阶段：按层，每层 = RTT + 该层最慢服务器等待 + 该层字节/带宽
  const mid = runs.slice().sort((a, b2) => a.contentReady - b2.contentReady)[Math.floor((runs.length - 1) / 2)];
  const apis = mid.api.filter(a => !a.path.startsWith("/api/event-covers") && a.path !== "/api/changes");
  const byLayer = {};
  // 层：用人工层数，把 after 链上的请求归到第 2 层
  for (const a of apis) { const L = a.after && !/\/api\/changes$/.test(a.after) ? 2 : 1; (byLayer[L] ||= []).push(a); }
  let apiPhase = 0;
  for (const L of Object.keys(byLayer).sort()) { const g = byLayer[L]; apiPhase += RTT + Math.max(...g.map(a => a.wait)) + g.reduce((s, a) => s + a.enc, 0) / BW * 1000; }
  const fcpWarm = ttfbE + docDl + preFcpCpu * CPU;
  const fcpCold = fcpWarm + staticDlCold;
  const readyWarm = Math.max(ttfbE + docDl + preApiCpu * CPU + apiPhase + postApiCpu * CPU, ttfbE + docDl + preFcpCpu * CPU);
  const readyCold = readyWarm + staticDlCold;
  const lcpExtra = Math.max(0, m(r => r.lcp) - ready);
  const coverBytes = (r1.api.find(a => a.path.startsWith("/api/event-covers")) || { enc: 0 }).enc; // LCP 元素是封面图的页面，首访要下载封面
  const rsc = r1.resources.filter(x => x.path.includes("_rsc=")).length;
  est.push({ label, ttfbE, fcpWarm, fcpCold, readyWarm, readyCold, lcpWarm: Math.max(fcpWarm, readyWarm) + lcpExtra, lcpCold: Math.max(fcpCold, readyCold) + lcpExtra + (coverBytes ? coverBytes / BW * 1000 + RTT : 0), rsc, apiPhase, staticDlCold, cpu: (preApiCpu + postApiCpu) * CPU, staticKB: KB(staticBytes) });
}
out.push("");
out.push("| 页面（手机估算） | TTFB | FCP 回访/首访 | LCP 回访/首访 | 内容就绪 回访/首访 | 其中：API 阶段 | CPU(4x) | 首访静态下载 | RSC 预取数 |");
out.push("|---|---|---|---|---|---|---|---|---|");
const r0 = x => Math.round(x / 10) * 10;
for (const e of est) out.push(`| ${e.label} | ${r0(e.ttfbE)} | ${r0(e.fcpWarm)} / ${r0(e.fcpCold)} | ${r0(e.lcpWarm)} / ${r0(e.lcpCold)} | ${r0(e.readyWarm)} / ${r0(e.readyCold)} | ${r0(e.apiPhase)} | ${r0(e.cpu)} | ${r0(e.staticDlCold)}（${e.staticKB} KB） | ${e.rsc} |`);
// ── 页面切换
out.push("");
out.push("| 切换 | 次数 | URL 变化 | 内容就绪（中位） | 内容就绪各次 | 新请求数 | 最后请求结束 |");
out.push("|---|---|---|---|---|---|---|");
const sw = fs.readdirSync(dir).filter(f => f.startsWith("sw-") && !f.includes("warm")).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const groups = {};
for (const s of sw) { if (s.error || s.urlChange == null) continue; const g = s.name.replace(/^sw-|-\d+$/g, ""); (groups[g] ||= []).push(s); }
for (const [g, a] of Object.entries(groups)) {
  // 第 1 轮（-1）在窗格可见性不稳定时跑，URL 变化≈200ms 偏慢，且就绪口径未含 URL 变化；只作参考
  const good = a.filter(s => !/-1$/.test(s.name));
  const use = good.length ? good : a;
  out.push(`| ${g} | ${use.length}${good.length ? "" : "（仅第1轮）"} | ${med(use.map(s => s.urlChange))} | ${med(use.map(s => Math.max(s.contentReady || 0, s.urlChange || 0)))} | ${use.map(s => Math.max(s.contentReady || 0, s.urlChange || 0)).join("/")} | ${use.map(s => s.reqCount).join("/")} | ${use.map(s => s.lastReqEnd).join("/")} |`);
}
// ── API 瀑布（每页 run1）
out.push("");
for (const [k, label] of pages) {
  const r1 = R(`desk-${k}-1`);
  out.push(`#### ${label}（desk-${k}-1，HTML 到达 ${r1.ttfb}ms，FCP ${r1.fcp}ms，内容就绪 ${r1.contentReady}ms）`);
  out.push("| 开始 | 首字节 | 结束 | 服务器等待 | 压缩 B | 解压 B | 层 | 紧跟在…之后 | 路径 |");
  out.push("|---|---|---|---|---|---|---|---|---|");
  for (const a of r1.api) out.push(`| ${a.start} | ${a.ttfb} | ${a.end} | ${a.wait} | ${a.enc} | ${a.dec} | ${a.layer} | ${a.after ? a.after.slice(0, 40) : ""} | \`${a.path.slice(0, 90)}\` |`);
  const m1 = R(`mob-${k}-1`);
  if (m1) out.push(`\n手机布局（375×812 实测一次）：API ${m1.apiCount} 个，与电脑${JSON.stringify(m1.api.map(a => a.path.split("?")[0]).sort()) === JSON.stringify(r1.api.map(a => a.path.split("?")[0]).sort()) ? "完全相同" : "不同：" + m1.api.map(a => a.path.slice(0, 50)).join(", ")}；请求总数 ${m1.reqCount}（电脑 ${r1.reqCount}）；FCP ${m1.fcp} / 内容就绪 ${m1.contentReady}。`);
  out.push("");
}
console.log(out.join("\n"));
