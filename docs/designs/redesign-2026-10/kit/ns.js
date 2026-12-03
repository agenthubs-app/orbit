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
   词典 = 同目录 i18n/<页面名>.json：{ "日文原文": { "zh": "…", "en": "…" } }，键是画框（.m3）里一个文本节点去掉首尾空白后的全文；同页同字不同义时，给祖先元素加 data-i18n-ctx="x"，先查「全文@x」再查全文（12-01）。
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
        const cx = n.parentElement && n.parentElement.closest('[data-i18n-ctx]'); const ck = cx ? `${k}@${cx.dataset.i18nCtx}` : null;
        const t = lang === 'ja' ? null : (ck && dict[ck] && dict[ck][lang]) || (dict[k] && dict[k][lang]);
        // 词条译文写成空串 = 该语言不显示（如英文去掉单位「人」「回」）：清空文字并隐藏只装它的元素（12-01）
        const blank = lang !== 'ja' && dict[ck || ''] ? dict[ck][lang] === '' : lang !== 'ja' && dict[k] && dict[k][lang] === '';
        const v = blank ? '' : t ? o.replace(k, t) : o;
        if (n.nodeValue !== v) n.nodeValue = v;
        const pe = n.parentElement; if (pe && pe !== f) { if (blank && !pe.textContent.trim()) pe.hidden = true; else if (pe.hidden && pe.dataset.i18nHid !== undefined) pe.hidden = false; if (blank) pe.dataset.i18nHid = ''; }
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

/* ===== 11-30 外壳 G：Logo 图形 + 人像头像（预览见 new-style/shell-polish_2026-11-30/）=====
   - .side3 .lg / .mw-shell .lg：放进白色轨道图形（底色是墨色块，见 ns.css 末尾）
   - .avM / .avL：首字换成人像。正式产品里 = 用户自己选的人像（4 男 4 女 + 8 底色）或照片；
     没注册的名片联系人按联系人 ID 固定随机一张。设计稿里没有这些数据，按「首字 + 颜色类」固定挑一张。 */
(function () {
  const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  /* 人像头像：4 种男生发型 + 4 种女生发型，用户自己选一个，再选一个底色（有照片时用照片）。
     预览里没有选择数据，所以按名字固定挑一个（toon）。 */
  const AV_BG = ['#F6E3D3', '#DCEBD8', '#DCE5F4', '#F3DDE3', '#E9E2F4', '#F5ECCB', '#D5EBE7', '#EDE2D4'];
  const AV_SET = [
    { id: 'm1', g: 'm', name: '短发', hair: '#2B2420', shirt: '#4F5BD5' },
    { id: 'm2', g: 'm', name: '侧分', hair: '#4A3426', shirt: '#2F6F5E' },
    { id: 'm3', g: 'm', name: '卷发', hair: '#1F1F25', shirt: '#C4573F' },
    { id: 'm4', g: 'm', name: '寸头·胡子', hair: '#5B3E2A', shirt: '#3B3A42' },
    { id: 'f1', g: 'f', name: '长直发', hair: '#2B2420', shirt: '#B4597A' },
    { id: 'f2', g: 'f', name: '短发波波', hair: '#7A5236', shirt: '#4F5BD5' },
    { id: 'f3', g: 'f', name: '马尾', hair: '#3A2A22', shirt: '#2F6F5E' },
    { id: 'f4', g: 'f', name: '丸子头', hair: '#1F1F25', shirt: '#B48A3C' },
  ];
  function human(i, b) {
    const a = AV_SET[i], bg = AV_BG[b % AV_BG.length], H = a.hair, skin = '#F4D1B5', E = '#2A211C';
    const back = {
      f1: `<path d="M9.4 35V19.6C9.4 13 14 8.6 20 8.6s10.6 4.4 10.6 11V35Z" fill="${H}"/>`,
      f2: `<path d="M9.6 27.6C9 25 8.8 22.4 8.8 19.6 8.8 13.2 13.6 8.8 20 8.8s11.2 4.4 11.2 10.8c0 2.8-.2 5.4-.8 8Z" fill="${H}"/>`,
      f3: `<path d="M27.4 12.6c4.4.4 6.6 3.8 6 8.6-.4 3.6-1.8 6.2-3.8 7.6.8-3 1-6.2-.2-9.2Z" fill="${H}"/>`,
      f4: `<circle cx="20" cy="8.2" r="4.4" fill="${H}"/>`,
    }[a.id] || '';
    const front = {
      m1: `<path d="M11.2 19.6c-.7-6.4 3.4-10.2 8.8-10.2s9.5 3.8 8.8 10.2c-1.2-2.8-3.8-4.6-8.8-4.6s-7.6 1.8-8.8 4.6Z" fill="${H}"/>`,
      m2: `<path d="M11 20.2c-1-6.8 3.4-11 9.2-11 5.4 0 9.8 3.4 8.8 10.4-.6-2.2-1.6-3.8-3-4.8-3.4.6-7.6-.2-10.4-2.6-.6 2.6-2.2 5.4-4.6 8Z" fill="${H}"/>`,
      m3: [[13, 14.2, 3.4], [16.4, 11.4, 3.6], [20.4, 10.4, 3.8], [24.4, 11.4, 3.6], [27.4, 14.4, 3.3], [11.5, 18, 2.4], [28.6, 18, 2.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${H}"/>`).join(''),
      m4: `<path d="M11.6 17.8c.6-5 4-7.8 8.4-7.8s7.8 2.8 8.4 7.8c-2.2-1.4-5-2.2-8.4-2.2s-6.2.8-8.4 2.2Z" fill="${H}" opacity=".9"/><path d="M12.2 23c.8 5 4 7.4 7.8 7.4s7-2.4 7.8-7.4c-1 1.8-2.4 2.8-3.8 3-1.2.1-2.4-.7-4-.7s-2.8.8-4 .7c-1.4-.2-2.8-1.2-3.8-3Z" fill="${H}"/>`,
      f1: `<path d="M11.2 19.4c.2-5.6 3.8-8.8 8.8-8.8s8.6 3.2 8.8 8.8c-2.8-.4-5.6-2.2-7.4-4.6-1.8 2.8-5.4 4.4-10.2 4.6Z" fill="${H}"/>`,
      f2: `<path d="M11.2 18.6c.4-5.2 4-8.4 8.8-8.4s8.4 3.2 8.8 8.4c-1.6-.6-2.6-1.6-3.2-2.8-1.4 1.6-3.4 2.4-5.6 2.4s-4.2-.8-5.6-2.4c-.6 1.2-1.6 2.2-3.2 2.8Z" fill="${H}"/>`,
      f3: `<path d="M11.2 19.8c-.6-6.4 3.6-10.4 8.8-10.4 5 0 9.2 3.6 8.8 9.8-1.6-2-3.6-3.4-6-3.8-2.6 2-6.6 3.4-11.6 4.4Z" fill="${H}"/><circle cx="28.2" cy="13.6" r="1.5" fill="#E9564C"/>`,
      f4: `<path d="M11.2 19.6c-.4-6.2 3.8-10 8.8-10s9.2 3.8 8.8 10c-1.4-3.2-4.6-5-8.8-5s-7.4 1.8-8.8 5Z" fill="${H}"/><path d="M11.4 19.4c-.6 2-.4 4.2.4 5.8M28.6 19.4c.6 2 .4 4.2-.4 5.8" stroke="${H}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
    }[a.id];
    const mouth = a.id === 'm4'
      ? `<path d="M18.2 25.6c1 .7 2.6.7 3.6 0" fill="none" stroke="#F4E1D2" stroke-width="1" stroke-linecap="round"/>`
      : `<path d="M18 25.2c1.1 1 2.9 1 4 0" fill="none" stroke="${E}" stroke-width="1" stroke-linecap="round"/>`;
    const blush = a.g === 'f' ? `<ellipse cx="14.6" cy="23.8" rx="1.8" ry="1" fill="#EE8E8E" opacity=".4"/><ellipse cx="25.4" cy="23.8" rx="1.8" ry="1" fill="#EE8E8E" opacity=".4"/>` : '';
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${bg}"/><clipPath id="hc${i}${b}"><circle cx="20" cy="20" r="20"/></clipPath><g clip-path="url(#hc${i}${b})">${back}
      <path d="M6.4 42c.8-7.2 6.4-10.8 13.6-10.8S32.8 34.8 33.6 42Z" fill="${a.shirt}"/>
      <rect x="17.3" y="26.4" width="5.4" height="6" rx="2.2" fill="#E8BE9E"/>
      <ellipse cx="20" cy="20.4" rx="8.8" ry="9.8" fill="${skin}"/>
      <ellipse cx="11.4" cy="21.2" rx="1.4" ry="2" fill="${skin}"/><ellipse cx="28.6" cy="21.2" rx="1.4" ry="2" fill="${skin}"/>
      ${front}
      <ellipse cx="16.6" cy="21" rx="1.15" ry="1.4" fill="${E}"/><ellipse cx="23.4" cy="21" rx="1.15" ry="1.4" fill="${E}"/>
      ${blush}${mouth}</g></svg>`;
  }

  /* 2026-12-03 新 logo：用户提供的原件 Orbit_logo_vector.svg 的路径原样搬入（不重画），品牌蓝；App src/ns/orbit-logo-path.ts 同源。 */
  const GLYPH = '<svg viewBox="2216.41323 1567.24782 37930.03578 26226.70906" aria-hidden="true"><path fill="#1047D9" d="M21148.00000,2308.74362 C20692.00000,2330.07150 20235.00000,2380.19203 19782.00000,2460.17160 C19330.00000,2540.15117 18882.00000,2649.98979 18446.00000,2792.88662 C18010.00000,2934.71706 17585.00000,3108.53933 17178.00000,3314.35342 C16771.00000,3521.23391 16382.00000,3762.23902 16017.00000,4036.30235 C15653.00000,4311.43207 15315.00000,4622.81920 14997.00000,4960.86619 C14680.00000,5298.91318 14383.00000,5663.62002 14098.00000,6043.25638 C13813.00000,6421.82635 13540.00000,6815.32584 13270.00000,7210.95812 C13001.00000,7606.59040 12736.00000,8004.35546 12466.00000,8393.58938 C12196.00000,8781.75689 11922.00000,9160.32686 11636.00000,9517.56895 C11349.00000,9874.81103 11051.00000,10210.72523 10739.00000,10525.31154 C10428.00000,10838.83146 10104.00000,11132.08989 9768.00000,11404.02043 C9431.00000,11675.95097 9081.00000,11924.42084 8721.00000,12165.42594 C8361.00000,12406.43105 7991.00000,12642.10419 7614.00000,12892.70684 C7237.00000,13143.30950 6852.00000,13412.04086 6467.00000,13711.69765 C6081.00000,14011.35444 5698.00000,14337.67109 5334.00000,14686.38202 C4969.00000,15035.09295 4624.00000,15405.13177 4315.00000,15793.29928 C4006.00000,16181.46680 3734.00000,16586.69663 3515.00000,17004.72319 C3296.00000,17421.68335 3131.00000,17852.50664 3036.00000,18289.72829 C2942.00000,18726.94995 2923.00000,19172.70276 2972.00000,19614.18999 C3022.00000,20054.61083 3139.00000,20490.76609 3313.00000,20905.59346 C3486.00000,21320.42084 3717.00000,21713.92033 3994.00000,22071.16241 C4271.00000,22428.40449 4594.00000,22749.38917 4953.00000,23017.05414 C5312.00000,23285.78550 5706.00000,23497.99796 6125.00000,23655.82431 C6545.00000,23813.65066 6989.00000,23919.22370 7450.00000,23990.67211 C7910.00000,24062.12053 8385.00000,24098.37794 8866.00000,24115.44025 C9347.00000,24132.50255 9834.00000,24130.36977 10316.00000,24125.03779 C10798.00000,24119.70582 11274.00000,24112.24106 11741.00000,24115.44025 C12207.00000,24117.57303 12665.00000,24130.36977 13112.00000,24163.42799 C13560.00000,24197.55260 13997.00000,24250.87232 14422.00000,24337.25026 C14848.00000,24423.62819 15262.00000,24540.93156 15663.00000,24700.89070 C16064.00000,24861.91624 16450.00000,25071.99591 16834.00000,25301.27068 C17218.00000,25530.54545 17602.00000,25777.94893 18002.00000,26006.15730 C18402.00000,26233.29928 18822.00000,26436.98059 19264.00000,26596.93973 C19705.00000,26756.89888 20163.00000,26876.33504 20624.00000,26955.24821 C21084.00000,27033.09499 21544.00000,27069.35240 21997.00000,27064.02043 C22449.00000,27058.68846 22896.00000,27012.83350 23334.00000,26930.72114 C23772.00000,26848.60878 24203.00000,26730.23902 24624.00000,26578.81103 C25045.00000,26427.38304 25456.00000,26243.96323 25857.00000,26031.75077 C26257.00000,25819.53830 26647.00000,25578.53320 27023.00000,25314.06742 C27400.00000,25048.53524 27763.00000,24759.54239 28113.00000,24450.28805 C28462.00000,24139.96731 28797.00000,23810.45148 29116.00000,23463.87334 C29436.00000,23117.29520 29739.00000,22754.72114 30024.00000,22379.35036 C30310.00000,22005.04597 30577.00000,21617.94484 30826.00000,21222.31256 C31075.00000,20826.68029 31300.00000,20419.31767 31523.00000,20022.61900 C31746.00000,19626.98672 31969.00000,19243.08478 32221.00000,18899.70582 C32473.00000,18556.32686 32759.00000,18262.00204 33084.00000,18009.26660 C33409.00000,17756.53115 33768.00000,17537.92033 34149.00000,17316.11032 C34530.00000,17095.36670 34932.00000,16868.22472 35342.00000,16609.09091 C35751.00000,16349.95710 36166.00000,16064.16343 36566.00000,15753.84270 C36967.00000,15443.52196 37353.00000,15109.74055 37705.00000,14755.69765 C38057.00000,14401.65475 38375.00000,14027.35036 38638.00000,13634.91726 C38901.00000,13242.48417 39110.00000,12834.05516 39245.00000,12410.69663 C39379.00000,11987.33810 39435.00000,11546.91726 39412.00000,11104.36364 C39389.00000,10661.81001 39291.00000,10217.12360 39130.00000,9788.43309 C38970.00000,9359.74259 38747.00000,8948.11440 38475.00000,8571.67722 C38202.00000,8195.24004 37880.00000,7852.92748 37521.00000,7563.93463 C37162.00000,7274.94178 36765.00000,7042.46782 36345.00000,6875.04392 C35924.00000,6707.62002 35479.00000,6599.91420 35021.00000,6527.39939 C34563.00000,6453.81818 34093.00000,6415.42799 33622.00000,6386.63534 C33151.00000,6357.84270 32679.00000,6339.71399 32219.00000,6306.65577 C31759.00000,6273.59755 31311.00000,6224.54341 30884.00000,6139.23187 C30457.00000,6053.92033 30047.00000,5934.48417 29653.00000,5774.52503 C29258.00000,5614.56588 28879.00000,5410.88458 28511.00000,5165.61389 C28142.00000,4919.27681 27782.00000,4639.88151 27418.00000,4360.48621 C27054.00000,4081.09091 26686.00000,3802.76200 26302.00000,3561.75689 C25918.00000,3319.68539 25518.00000,3116.00409 25106.00000,2946.44740 C24693.00000,2776.89070 24267.00000,2642.52503 23833.00000,2540.15117 C23398.00000,2438.84372 22955.00000,2370.59448 22506.00000,2332.20429 C22057.00000,2293.81410 21603.00000,2287.41573 21148.00000,2308.74362 Z M27607.00000,20681.65066 C27953.00000,20653.92441 28184.00000,20770.16139 28107.00000,21042.09193 C28030.00000,21312.95608 27683.00000,21717.11951 27316.00000,22094.62308 C26948.00000,22472.12666 26593.00000,22803.77528 26244.00000,23086.36977 C25895.00000,23370.03064 25546.00000,23608.90296 25170.00000,23813.65066 C24794.00000,24018.39837 24384.00000,24192.22063 23946.00000,24332.98468 C23508.00000,24472.68233 23047.00000,24577.18897 22587.00000,24636.90705 C22126.00000,24697.69152 21665.00000,24712.62104 21226.00000,24675.29724 C20787.00000,24636.90705 20371.00000,24545.19714 20001.00000,24391.63636 C19630.00000,24237.00919 19289.00000,24016.26558 19255.00000,23792.32278 C19221.00000,23568.37998 19532.00000,23344.43718 19937.00000,23165.28294 C20343.00000,22987.19510 20823.00000,22862.42697 21305.00000,22761.11951 C21788.00000,22658.74566 22275.00000,22578.76609 22706.00000,22487.05618 C23137.00000,22395.34627 23513.00000,22291.90603 23886.00000,22162.87232 C24259.00000,22033.83861 24629.00000,21878.14505 25048.00000,21681.92850 C25467.00000,21485.71195 25934.00000,21248.97242 26383.00000,21054.88866 C26831.00000,20860.80490 27262.00000,20708.31052 27607.00000,20681.65066 Z M10095.00000,13514.41471 C10416.00000,13497.35240 10711.00000,13651.97957 10856.00000,14017.75281 C11001.00000,14383.52605 10973.00000,14987.10521 10967.00000,15538.43105 C10962.00000,16089.75689 10980.00000,16588.82942 11040.00000,17060.17569 C11101.00000,17530.45557 11203.00000,17973.00919 11364.00000,18410.23085 C11526.00000,18848.51890 11744.00000,19281.47497 11977.00000,19759.21961 C12210.00000,20235.89785 12456.00000,20753.09908 12466.00000,21102.87640 C12476.00000,21452.65373 12219.00000,21609.41369 11833.00000,21662.73340 C11446.00000,21716.05312 10934.00000,21669.13177 10443.00000,21616.87845 C9952.00000,21565.69152 9481.00000,21508.10623 9033.00000,21406.79877 C8586.00000,21304.42492 8160.00000,21157.26251 7760.00000,20926.92135 C7360.00000,20696.58018 6982.00000,20377.72829 6680.00000,20011.95506 C6379.00000,19645.11542 6154.00000,19231.35444 6060.00000,18812.26149 C5967.00000,18392.10215 6021.00000,17975.14198 6187.00000,17562.44740 C6353.00000,17149.75281 6624.00000,16740.25741 6943.00000,16328.62921 C7261.00000,15915.93463 7622.00000,15493.64249 7983.00000,15085.21348 C8345.00000,14676.78447 8712.00000,14292.88253 9069.00000,14006.02247 C9427.00000,13720.22880 9774.00000,13531.47702 10095.00000,13514.41471 Z M31415.00000,8353.06639 C31596.00000,8134.45557 31946.00000,8057.67518 32364.00000,8067.27273 C32783.00000,8075.80388 33267.00000,8169.64658 33722.00000,8296.54750 C34177.00000,8423.44842 34610.00000,8590.87232 34987.00000,8804.15117 C35364.00000,9017.43003 35684.00000,9275.49745 35913.00000,9581.55260 C36143.00000,9888.67416 36287.00000,10240.58427 36352.00000,10617.02145 C36418.00000,10992.39224 36405.00000,11391.22370 36320.00000,11792.18795 C36236.00000,12193.15220 36081.00000,12595.18284 35861.00000,12976.95199 C35642.00000,13357.65475 35358.00000,13719.16241 35018.00000,14036.94791 C34678.00000,14354.73340 34278.00000,14629.86313 33903.00000,14834.61083 C33528.00000,15039.35853 33180.00000,15190.78652 32929.00000,15157.72829 C32678.00000,15123.60368 32544.00000,14851.67314 32474.00000,14441.11134 C32404.00000,14031.61593 32387.00000,13504.81716 32336.00000,13030.27171 C32286.00000,12555.72625 32193.00000,12152.62921 32074.00000,11768.72727 C31956.00000,11385.89173 31813.00000,11019.05209 31665.00000,10609.55669 C31518.00000,10201.12768 31365.00000,9745.77732 31294.00000,9338.41471 C31223.00000,8931.05209 31234.00000,8570.61083 31415.00000,8353.06639 Z M19941.00000,4978.99489 C20389.00000,4885.15220 20834.00000,4839.29724 21276.00000,4839.29724 C21717.00000,4838.23085 22153.00000,4883.01941 22582.00000,4966.19816 C23012.00000,5049.37692 23433.00000,5172.01226 23844.00000,5328.77222 C24255.00000,5485.53218 24656.00000,5676.41675 25043.00000,5896.09397 C25430.00000,6115.77120 25804.00000,6365.30746 26161.00000,6638.30439 C26518.00000,6911.30133 26859.00000,7208.82533 27180.00000,7524.47804 C27502.00000,7841.19714 27803.00000,8174.97855 28083.00000,8524.75587 C28362.00000,8873.46680 28619.00000,9238.17365 28851.00000,9619.94280 C29083.00000,10001.71195 29291.00000,10400.54341 29471.00000,10819.63636 C29651.00000,11239.79571 29804.00000,11678.08376 29928.00000,12139.83248 C30051.00000,12600.51481 30147.00000,13088.92339 30204.00000,13584.79673 C30261.00000,14080.67007 30279.00000,14580.80899 30243.00000,15056.42084 C30207.00000,15533.09908 30118.00000,15984.18386 29960.00000,16379.81614 C29803.00000,16776.51481 29572.00000,17112.42901 29277.00000,17387.55873 C28982.00000,17661.62206 28628.00000,17882.36568 28239.00000,18068.98468 C27850.00000,18254.53728 27426.00000,18407.03166 26991.00000,18545.66292 C26557.00000,18683.22778 26113.00000,18809.06231 25684.00000,18941.29520 C25254.00000,19073.52809 24837.00000,19212.15935 24428.00000,19350.79060 C24019.00000,19489.42186 23618.00000,19628.05312 23218.00000,19762.41879 C22819.00000,19896.78447 22422.00000,20024.75179 22021.00000,20144.18795 C21620.00000,20262.55771 21215.00000,20368.13075 20803.00000,20468.37181 C20391.00000,20568.61287 19971.00000,20662.45557 19541.00000,20757.36466 C19110.00000,20852.27375 18668.00000,20947.18284 18211.00000,21050.62308 C17755.00000,21152.99694 17273.00000,21277.76507 16815.00000,21357.74464 C16356.00000,21436.65781 15926.00000,21461.18488 15584.00000,21348.14709 C15242.00000,21234.04290 14977.00000,20995.17058 14750.00000,20683.78345 C14523.00000,20371.32993 14329.00000,19989.56078 14142.00000,19577.93258 C13954.00000,19167.37079 13779.00000,18720.55158 13625.00000,18253.47089 C13470.00000,17785.32380 13336.00000,17296.91522 13229.00000,16798.90909 C13122.00000,16300.90296 13042.00000,15795.43207 12997.00000,15294.22676 C12952.00000,14793.02145 12941.00000,14296.08172 12971.00000,13817.27068 C13002.00000,13339.52605 13074.00000,12878.84372 13194.00000,12449.08682 C13315.00000,12019.32993 13484.00000,11621.56486 13708.00000,11267.52196 C13933.00000,10913.47906 14214.00000,10604.22472 14533.00000,10331.22778 C14852.00000,10058.23085 15209.00000,9821.49132 15586.00000,9611.41164 C15963.00000,9401.33197 16360.00000,9217.91216 16758.00000,9052.62104 C17156.00000,8887.32993 17551.00000,8739.10112 17942.00000,8601.53626 C18332.00000,8462.90501 18721.00000,8334.93769 19122.00000,8210.16956 C19523.00000,8084.33504 19936.00000,7962.76609 20373.00000,7835.86517 C20810.00000,7708.96425 21278.00000,7577.79775 21770.00000,7437.03371 C22262.00000,7296.26966 22755.00000,7151.24004 23079.00000,7022.20633 C23403.00000,6892.10623 23523.00000,6779.06844 23413.00000,6706.55363 C23304.00000,6634.03882 22995.00000,6603.11338 22580.00000,6639.37079 C22166.00000,6676.69459 21647.00000,6776.93565 21152.00000,6885.70787 C20656.00000,6995.54648 20213.00000,7098.98672 19834.00000,7197.09499 C19456.00000,7295.20327 19114.00000,7400.77630 18708.00000,7566.06742 C18302.00000,7732.42492 17811.00000,7975.56282 17341.00000,8174.97855 C16872.00000,8374.39428 16424.00000,8524.75587 16120.00000,8507.69356 C15816.00000,8491.69765 15704.00000,8288.01634 15808.00000,7963.83248 C15912.00000,7639.64862 16147.00000,7270.67620 16421.00000,6950.75792 C16696.00000,6630.83963 17029.00000,6336.51481 17402.00000,6076.31461 C17774.00000,5816.11440 18185.00000,5588.97242 18615.00000,5403.41982 C19046.00000,5217.86721 19494.00000,5073.90398 19941.00000,4978.99489 Z"/></svg>';
  window.NS = window.NS || {};
  NS.human = human; NS.AV_SET = AV_SET; NS.AV_BG = AV_BG;
  /* 12-02 · 电脑左栏账号入口（产品 NsShell G2e，0c43a01c0）：「設定」正上方 = 本人头像 + 名字，点开账号菜单（.pop/.mi/.sep）。
     DOM 与产品一致：<a role="button" data-ns-me-trigger><span class="avM xs self">佐</span><span>名字</span></a>；样式沿用 .side3 a。 */
  const ME = '佐藤 健';
  const rail = () => {
    document.querySelectorAll('.m3 .side3').forEach((s) => {
      if (s.querySelector('[data-ns-me-trigger]')) return;
      const links = s.querySelectorAll(':scope > a'); const set = links[links.length - 1];
      if (!set || set.classList.contains('ns-sch')) return;
      const a = document.createElement('a');
      a.setAttribute('role', 'button'); a.setAttribute('data-ns-me-trigger', ''); a.setAttribute('aria-haspopup', 'menu'); a.title = ME;
      a.innerHTML = `<span class="avM xs self">${ME[0]}</span><span>${ME}</span>`;
      s.insertBefore(a, set);
    });
  };
  const apply = () => {
    rail();
    document.querySelectorAll('.m3 :is(.side3, .mw-shell, .mw-brand, .st2-brand) .lg:not(.g), .m3 .au-lg:not(.g)').forEach((l) => { l.classList.add('g'); l.innerHTML = GLYPH; });
    document.querySelectorAll('.m3 :is(.avM, .avL):not(.hum)').forEach((a) => {
      const t = (a.textContent || '').trim();
      if (!t || t.length > 2 || /^[+\d…]/.test(t) || a.querySelector('img, svg')) return;   // 只换「首字」头像；组头像、+3 之类不动
      const h = hash((a.classList.contains('self') ? 'self:' : '') + t + '|' + [...a.classList].filter((c) => /^mc\d|^[btpa]$/.test(c)).join(''));
      a.classList.add('hum'); a.setAttribute('title', t); a.innerHTML = human(h % 8, (h >>> 4) % 8);
    });
  };
  let t = 0;
  const schedule = () => { clearTimeout(t); t = setTimeout(apply, 20); };
  let on = false;
  const start = () => { if (on || !document.body) return; on = true; apply(); new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true }); };
  /* 正常页面等 DOMContentLoaded；被 document.write 整页写入时（预览单页）这个事件可能不来，再用 load 和轮询兜底 */
  if (document.body) start(); else { document.addEventListener('DOMContentLoaded', start); window.addEventListener('load', start); const poll = setInterval(() => { if (document.body) { clearInterval(poll); start(); } }, 50); }
})();
