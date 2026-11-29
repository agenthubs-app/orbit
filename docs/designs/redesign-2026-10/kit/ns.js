/* 防闪：① 主色在脚本一执行就套上（不等页面加载完）；② 字体（Inter + Noto Sans JP）全部到位前先不显示画框，
   到位后一次性显示——避免「先用系统字体画、再换成 Noto」造成的字号和卡片高度跳动。最多等 2 秒。 */
(function () {
  const root = document.documentElement;
  try { const k = localStorage.getItem('orbit-ns-accent') || 'indigo'; if (k !== 'plum') root.dataset.accent = k; /* 11-30 用户：标准主色改为インディゴ（蓝），プラム 灰紫看着没精神 */ const bg = localStorage.getItem('orbit-ns-bg'); if (bg === 'neutral') root.dataset.bg = 'neutral'; } catch (e) {}
  root.classList.add('ns-wait');
  const st = document.createElement('style'); st.textContent = 'html.ns-wait .m3{visibility:hidden}'; document.head.appendChild(st);
  const show = () => root.classList.remove('ns-wait');
  setTimeout(show, 2000);
  window.addEventListener('load', () => { (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(show)); });
})();
/* ===== 组件模板（markup 也组件化：页面只调用，不手写结构） ===== */
window.NS = window.NS || {};
/* MetaCell：列表行右侧「关联 / 最终接点」格。左 24px 圆（头像或图标），右两行小字（标签 / 日期），两行都在圆的右边。
   lead: NS.av('山','mc3') 或 NS.icon('ticket')；tone: '' | 'warn' | 'hot' */
NS.av = (a, mc) => `<span class="avM ${mc}">${a}</span>`;
NS.icon = (n) => `<span class="lic">${ic(n)}</span>`;
NS.meta = (lead, label, sub, tone = '') => `<div class="tc mcell"><span class="ld">${lead}</span><span class="tx"><span class="l1 ${tone}">${label}</span><em class="${tone}">${sub}</em></span></div>`;

/* Orbit 新风格 · 共用脚本（所有新风格页面引用这一个）。
   1) 文字规范（type-system-new-style.html）
   2) 主色切换：只改 html[data-accent]，ns.css 里由 --brand 推出全部主色相关颜色；选择记在 localStorage，页面之间通用。

   新风格文字规范（type-system-new-style.html，2026-11-29 定）在原型里的统一落地：
   字号只有 22 / 14 / 12 + 大数字（≥ 20 原样保留）；字重只有 400 / 600；文字颜色 ink / ink-2（ink-3 并入 ink-2）。
   只作用于 .m3 画框内；画面重新渲染（切换按钮）后自动再跑。 */
(function () {
  const snap = (el) => {
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight, 10);
    if (!fs) return;
    if (fs < 15 || (fs < 20 && !el.closest('.v, .hm, .kpi'))) {
      const to = fs >= 13.5 ? 14 : 12;
      if (fs !== to) el.style.setProperty('font-size', to + 'px', 'important');
    }
    if (fw && fw !== 400 && fw !== 600) el.style.setProperty('font-weight', fw >= 550 ? '600' : '400', 'important');
  };
  const run = (root) => {
    (root || document).querySelectorAll('.m3').forEach((frame) => {
      frame.style.setProperty('--ink-3', 'var(--ink-2)');
      frame.querySelectorAll('h2').forEach((h) => { h.style.setProperty('font-size', '22px', 'important'); h.style.setProperty('line-height', '28px', 'important'); h.style.setProperty('font-weight', '600', 'important'); });
      frame.querySelectorAll('.dt b, .dtc b').forEach((b) => { b.style.setProperty('font-size', '18px', 'important'); b.style.setProperty('line-height', '22px', 'important'); b.style.setProperty('font-weight', '600', 'important'); });
      frame.querySelectorAll('*').forEach((el) => {
        if (el.closest('svg') || el.closest('h2') || el.closest('.dt b, .dtc b')) return;
        if (el.matches('.avM, .avL, .av, .n-av, .avG, .dots, .dots *, kbd')) return;  // 头像首字、濃さ小点、快捷键提示：属于图形，不按文字档统一
        if (!el.childNodes.length) return;
        const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (hasText) snap(el);
      });
    });
  };
  let t = 0;
  const schedule = () => { clearTimeout(t); t = setTimeout(() => run(), 30); };
  window.orbitNormalizeType = run;
  /* 11-29 起不再自动运行：文字规范已经写进 ns.css，页面第一次画出来就是最终字号（之前刷新会闪一下）。
     orbitNormalizeType() 只留作检查用：手动跑一次，如果它还改了东西，说明 CSS 里有漏网的字号。 */

  /* ---- 主色切换（演示「用户改主色」只需改一个值）---- */
  const ACCENTS = [['plum', '#6E628A', 'プラム'], ['indigo', '#4F5BD5', 'インディゴ（標準）'], ['teal', '#1F7F73', 'ティール'], ['coral', '#C4573F', 'コーラル'], ['graphite', '#3B3A42', 'グラファイト']];
  const setAccent = (k) => { if (k === 'plum') delete document.documentElement.dataset.accent; else document.documentElement.dataset.accent = k; try { localStorage.setItem('orbit-ns-accent', k); } catch (e) {} document.querySelectorAll('.ns-acc button').forEach((b) => b.classList.toggle('on', b.dataset.k === k)); };
  window.addEventListener('load', () => {
    if (!document.querySelector('.m3')) return;
    const bar = document.createElement('div');
    bar.className = 'ns-acc';
    bar.innerHTML = '<span>主色</span>' + ACCENTS.map(([k, c, l]) => `<button data-k="${k}" title="${l}" style="--c:${c}"></button>`).join('');
    bar.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:9999;display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:12px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.06),0 8px 24px -8px rgba(0,0,0,.25);font:600 12px -apple-system,system-ui,sans-serif;color:#555';
    document.body.appendChild(bar);
    const st = document.createElement('style');
    st.textContent = '.ns-acc > button{width:20px;height:20px;border-radius:50%;background:var(--c);border:0;cursor:pointer;box-shadow:inset 0 0 0 2px rgba(255,255,255,.6)}.ns-acc > button.on{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--c)}';
    document.head.appendChild(st);
    bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setAccent(b.dataset.k); });
    let k = 'indigo'; try { k = localStorage.getItem('orbit-ns-accent') || 'indigo'; } catch (e) {}
    setAccent(k);
    try { localStorage.removeItem('orbit-ns-tag'); } catch (e) {}
    /* 背景：跟随主色 / 中性灰 */
    const bgw = document.createElement('span'); bgw.className = 'ns-bgsw';
    bgw.innerHTML = '<span style="margin-left:8px">背景</span><button data-b="tint">跟随主色</button><button data-b="neutral">中性灰</button>';
    bar.appendChild(bgw);
    const st3 = document.createElement('style'); st3.textContent = '.ns-bgsw{display:flex;gap:4px;align-items:center;white-space:nowrap}.ns-bgsw span{white-space:nowrap}.ns-bgsw button{white-space:nowrap;flex:none;height:22px;padding:0 8px;border-radius:6px;border:0;background:#f2f2f3;font:600 11px -apple-system,system-ui,sans-serif;color:#555;cursor:pointer}.ns-bgsw button.on{background:#333;color:#fff}'; document.head.appendChild(st3);
    const setBg = (b) => { if (b === 'neutral') document.documentElement.dataset.bg = 'neutral'; else delete document.documentElement.dataset.bg; try { localStorage.setItem('orbit-ns-bg', b); } catch (e) {} bgw.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.b === b)); };
    bgw.addEventListener('click', (e) => { const x = e.target.closest('button[data-b]'); if (x) setBg(x.dataset.b); });
    setBg(document.documentElement.dataset.bg === 'neutral' ? 'neutral' : 'tint');
  });
})();

/* 11-29 午 · 弹出菜单 / Popover 一律贴着触发它的控件（用户：「下拉菜单离 button 那么远干吗」）
   用法：触发控件加 class="anc"（显示为按下态），弹出层 .pop 不写坐标；本函数把它放到：
   触发控件下方 4px，右缘对齐（默认）；data-align="left" = 左缘对齐；data-side="top" = 放在上方（输入条的 @ 候补）；页签行里的下拉：菜单顶边对齐下面内容（卡片）的顶边，不悬在两者之间；data-side="right" = 悬停卡片，贴在触发卡片右侧 8px、顶边对齐。
   一块画框里有多个 .anc / .pop 时按出现顺序一一对应。对标 macOS / Linear / Notion 的菜单。 */
(function () {
  const place = () => {
    document.querySelectorAll('.m3').forEach((f) => {
      const ancs = [...f.querySelectorAll('.anc')]; const pops = [...f.querySelectorAll('.pop')];
      pops.forEach((p, i) => {
        const a = ancs[i] || ancs[ancs.length - 1]; if (!a) return;
        const op = p.offsetParent || f; const o = op.getBoundingClientRect(); const r = a.getBoundingClientRect();
        p.style.right = 'auto'; p.style.bottom = 'auto';
        const w = p.offsetWidth, h = p.offsetHeight;
        let left = p.dataset.align === 'left' ? r.left - o.left : r.right - o.left - w;
        let top = p.dataset.side === 'top' ? r.top - o.top - 4 - h : r.bottom - o.top + 4;
        if (p.dataset.side === 'right') { left = r.right - o.left + 8; top = r.top - o.top; }
        const row = a.closest('.ptabs, .nw2-tabs, .tk2-tabs, .ev2-tabs'); const nx = row && row.nextElementSibling;
        if (!p.dataset.side && nx) { const nt = nx.getBoundingClientRect().top; if (nt - r.bottom >= 0 && nt - r.bottom <= 40) top = nt - o.top; }
        p.style.left = Math.round(left) + 'px'; p.style.top = Math.round(top) + 'px';
      });
    });
  };
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(place, 30); };
  window.NS = window.NS || {}; window.NS.place = place;
  const start = () => { place(); new MutationObserver((ms) => { if (ms.some((m) => !(m.target.classList && m.target.classList.contains('pop')))) later(); }).observe(document.body, { childList: true, subtree: true }); (document.fonts ? document.fonts.ready : Promise.resolve()).then(place); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* 11-29 午 · 补图标：smartphone（スマホ / App 用；电话号码才用 phone） */
(function () {
  const X = { mobile: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>', copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>' };
  const base = window.ic;
  if (base) window.ic = (n, cls = '') => (X[n] ? `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${X[n]}</svg>` : base(n, cls));
})();

/* 11-29 · 三语切换（只在 <html data-i18n="页面名"> 的页面启用，如 new-style/trilingual-web-desktop_…/）
   词典 = 同目录 i18n/<页面名>.json：{ "日文原文": { "zh": "…", "en": "…" } }，键是画框（.m3）里一个文本节点去掉首尾空白后的全文。
   切换：浮动条「言語」或 localStorage orbit-ns-lang（ja / zh / en）；页面重绘（切主题等）后自动再翻译。 */
(function () {
  const page = document.documentElement.dataset.i18n; if (!page) return;
  let dict = null; let lang = 'ja';
  try { lang = localStorage.getItem('orbit-ns-lang') || 'ja'; } catch (e) {}
  const orig = new WeakMap(); let busy = false;
  const apply = () => {
    if (!dict) return; busy = true;
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
    document.querySelectorAll('.m3').forEach((f) => {
      const w = document.createTreeWalker(f, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!orig.has(n)) orig.set(n, n.nodeValue);
        const o = orig.get(n); const k = o.trim(); if (!k) continue;
        const t = lang === 'ja' ? null : dict[k] && dict[k][lang];
        const v = t ? o.replace(k, t) : o;
        if (n.nodeValue !== v) n.nodeValue = v;
      }
    });
    busy = false;
    if (window.NS && window.NS.place) setTimeout(window.NS.place, 0);
  };
  window.NS = window.NS || {}; window.NS.setLang = (l) => { lang = l; try { localStorage.setItem('orbit-ns-lang', l); } catch (e) {} apply(); document.querySelectorAll('.ns-lang button').forEach((b) => b.classList.toggle('on', b.dataset.l === l)); };
  window.NS.i18nMissing = () => { const miss = new Set(); document.querySelectorAll('.m3').forEach((f) => { const w = document.createTreeWalker(f, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const k = (orig.get(n) ?? n.nodeValue).trim(); if (k && /[぀-ヿ㐀-鿿]/.test(k) && !(dict && dict[k])) miss.add(k); } }); return [...miss]; };
  let t = 0; new MutationObserver(() => { if (!busy) { clearTimeout(t); t = setTimeout(apply, 20); } }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  fetch(`i18n/${page}.json?t=${Date.now()}`).then((r) => (r.ok ? r.json() : {})).then((d) => { dict = d; apply(); }).catch(() => { dict = {}; });
  const bar = () => {
    const host = document.querySelector('.ns-acc'); if (!host || document.querySelector('.ns-lang')) return;
    const w = document.createElement('div'); w.className = 'ns-lang';
    w.innerHTML = '<span>言語</span>' + [['ja', '日本語'], ['zh', '中文'], ['en', 'EN']].map(([k, l]) => `<button data-l="${k}" class="${k === lang ? 'on' : ''}">${l}</button>`).join('');
    w.addEventListener('click', (e) => { const b = e.target.closest('button[data-l]'); if (b) window.NS.setLang(b.dataset.l); });
    host.appendChild(w);
    const st = document.createElement('style'); st.textContent = '.ns-lang{display:flex;gap:4px;align-items:center;white-space:nowrap;margin-left:6px}.ns-lang span{white-space:nowrap}.ns-lang button{height:22px;padding:0 8px;border-radius:6px;border:0;background:#f2f2f3;font:600 11px -apple-system,system-ui,sans-serif;color:#555;cursor:pointer;white-space:nowrap}.ns-lang button.on{background:#333;color:#fff}'; document.head.appendChild(st);
  };
  window.addEventListener('load', () => setTimeout(bar, 30));
})();
