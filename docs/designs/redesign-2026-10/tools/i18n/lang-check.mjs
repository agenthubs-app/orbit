// 三语手机稿检查：同一页按 ja / zh / en 各渲染一次，找出「换成中文 / 英文后才出现」的版面问题。
// 用法：node docs/designs/redesign-2026-10/tools/i18n/lang-check.mjs <目录名> [page.html ...] [--json out.json]
//   目录名如 trilingual-web-mobile_2026-11-30；不给页面就查目录里除 index 外的全部页面。
// 查的东西（只报 zh / en 相对 ja 新增的）：
//   ① nsCheck() 的问题（横向溢出 / 溢出 / 同高 / 可点区域 …）
//   ② 折行：按钮、页签、chip、标签等单行控件在 ja 是一行，zh / en 变成多行（高度变大）
//   ③ 截断：带省略号（text-overflow: ellipsis）的文字在 zh / en 被截断，而 ja 没有
//   ④ 漏翻：画框里还剩日文（NS.i18nMissing）
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync } from 'node:fs';
const require = createRequire('/Users/li/work/orbit/repos/orbits/package.json');
const { chromium } = require('playwright');
const argv = process.argv.slice(2);
const jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
const pos = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--json');
const SUB = pos[0];
const ROOT = '/Users/li/work/orbit/docs/designs/redesign-2026-10/new-style';
const pages = pos.length > 1 ? pos.slice(1) : readdirSync(`${ROOT}/${SUB}`).filter((f) => f.endsWith('.html') && f !== 'index.html');
const WAIT = +(process.env.LC_WAIT || 5000);

function probe() {
  const CTL = '.btnP, .btnS, .btn3, .chipS, .chip, .pill, .seg3 > span, .mw-tab a, .mw-tabs a, .mw-tabs span, .tabs3 > span, .mw-actbar a, .mw-actbar button, button, .lbl, .tag, .badge, .st2-st';
  const frames = [...document.querySelectorAll('.m3.mw')];
  return frames.map((m, fi) => {
    const els = [...m.querySelectorAll('*')];
    const ctl = []; const ell = [];
    els.forEach((el, ei) => {
      if (!el.offsetParent) return;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (el.matches(CTL)) ctl.push([ei, Math.round(el.getBoundingClientRect().height), (el.textContent || '').trim().slice(0, 30)]);
      if (own) { const g = getComputedStyle(el); if (g.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) ell.push([ei, (el.textContent || '').trim().slice(0, 40)]); }
    });
    const head = m.closest('.brd')?.querySelector('.bh b')?.textContent?.trim() || `画框 ${fi + 1}`;
    return { fi, head, ctl, ell };
  });
}

const browser = await chromium.launch();
const report = [];
for (const file of pages) {
  const res = {};
  for (const lang of ['ja', 'zh', 'en']) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 } });
    await ctx.addInitScript((l) => { try { localStorage.setItem('orbit-ns-lang', l); } catch (e) {} }, lang);
    const p = await ctx.newPage();
    await p.goto(`http://localhost:3320/redesign-2026-10/new-style/${SUB}/${file}?t=${Date.now()}`, { waitUntil: 'load' });
    await p.waitForTimeout(WAIT);
    const frames = await p.evaluate(probe);
    const check = await p.evaluate(() => {
      if (!window.nsCheck) return [];
      const all = window.nsCheck(); // [{ rule, el, detail, frame? }] 或按画框分组，兼容两种
      return (Array.isArray(all) ? all : []).map((x) => `画框${x.frame}｜${x.rule}｜${x.el}｜${x.detail}`);
    });
    const missing = lang === 'ja' ? [] : await p.evaluate(() => (window.NS && NS.i18nMissing ? NS.i18nMissing() : []));
    res[lang] = { frames, check, missing };
    await ctx.close();
  }
  const out = { file, problems: [] };
  for (const lang of ['zh', 'en']) {
    const L = res[lang];
    const jaCheck = new Set(res.ja.check.map((s) => s.replace(/「.*?」/, '')));
    L.check.filter((s) => !jaCheck.has(s.replace(/「.*?」/, ''))).forEach((s) => out.problems.push({ lang, kind: '检查器', what: s }));
    L.frames.forEach((f) => {
      const jf = res.ja.frames[f.fi]; if (!jf) return;
      const jh = new Map(jf.ctl.map(([i, h]) => [i, h]));
      f.ctl.forEach(([i, h, t]) => { const b = jh.get(i); if (b && h > b + 4) out.problems.push({ lang, kind: '折行', board: f.head, what: `「${t}」高 ${b}→${h}` }); });
      const je = new Set(jf.ell.map(([i]) => i));
      f.ell.filter(([i]) => !je.has(i)).forEach(([, t]) => out.problems.push({ lang, kind: '截断', board: f.head, what: `「${t}」` }));
    });
    if (L.missing.length) out.problems.push({ lang, kind: '漏翻', what: `${L.missing.length} 条：${L.missing.slice(0, 5).join(' / ')}` });
  }
  report.push(out);
  const by = {}; out.problems.forEach((x) => { const k = `${x.lang}·${x.kind}`; by[k] = (by[k] || 0) + 1; });
  console.log(`${file}  ${out.problems.length ? Object.entries(by).map(([k, v]) => `${k} ${v}`).join('  ') : '✓ 无新增问题'}`);
}
await browser.close();
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 1));
