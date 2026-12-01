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

  const GLYPH = '<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="16" rx="12.5" ry="6" transform="rotate(-28 16 16)" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="16" cy="16" r="4.6" fill="#fff"/><circle cx="26.4" cy="10.3" r="2.4" fill="#fff"/></svg>';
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
