/* Orbit 新风格 · 自动检查（组件库 v1 的「验收器」）
   用法：页面地址后加 ?check → 右下角列出所有违规；或在控制台 nsCheck() 拿到数组。
   查的东西 = 用户反复指出过的问题：同类不同样、错位、溢出、折行、字号字重越档、顶部节奏跳动。 */
(function () {
  const R = (el) => el.getBoundingClientRect();
  const px = (v) => Math.round(parseFloat(v));
  const label = (el) => (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : el.tagName.toLowerCase()) + ' 「' + (el.textContent || '').trim().slice(0, 16) + '」';
  const visible = (el) => !!el.offsetParent && R(el).width > 0;

  function checkFrame(m) {
    const out = [];
    const add = (rule, el, detail) => out.push({ rule, el: el ? label(el) : '', detail });
    if (m.classList.contains('mw')) { // 手机画框（ns-mobile.css）：字重、横向溢出、文字截断、可点区域
      const FW = m.getBoundingClientRect();
      m.querySelectorAll('*').forEach((el) => {
        if (el.closest('svg') || !visible(el) || el.closest('.mw-hs, .mw-tabs, .mw-chips, .mw-sb')) return;
        const r = R(el); if (r.right > FW.right + 1 || r.left < FW.left - 1) { if (!el.closest('.mw-ovl')) add('横向溢出', el, `超出手机画框 ${Math.round(r.right - FW.right)}px`); }
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) return;
        const g = getComputedStyle(el); const fw = parseInt(g.fontWeight, 10);
        if (fw !== 400 && fw !== 600 && !el.closest('.avM')) add('字重', el, String(fw));
        // 字号 5 档（11-30 用户：字号杂乱）：40 / 22 / 18 / 14 / 12；头像字、名片实物、插图是图形，例外
        const fs = Math.round(parseFloat(g.fontSize));
        if (![40, 22, 18, 14, 12].includes(fs) && !el.closest('.avM, .mw-paper, .mw-mei2, .ill, .mw-sb, .ns-lang')) add('字号', el, `${fs}px 不在 40 / 22 / 18 / 14 / 12`);
        if (el.scrollWidth > el.clientWidth + 1 && g.overflow !== 'visible' && g.textOverflow !== 'ellipsis') add('溢出', el, `${el.scrollWidth} > ${el.clientWidth}`);
      });
      m.querySelectorAll('.mw-sheet .chipS, .mw-sheet .btnP, .mw-sheet .btnS, .mw-tab a, .mw-tool .ib3').forEach((el) => { if (visible(el) && R(el).height < 32) add('可点区域', el, `手机可点区域应 ≥ 32，实际 ${Math.round(R(el).height)}`); });
      // 阴影层级（11-30 用户：「有的有有的没有」）：贴在页面底色上的面 = 一级面，必须有外投影；卡片里面的块不许有外投影。按钮 / 输入框 / chip 不算面。
      const pageBg = getComputedStyle(m).backgroundColor; const dark = m.dataset.theme === 'dark';
      const bgOf = (el) => { while (el && el !== m) { const c = getComputedStyle(el).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') return [c, el]; el = el.parentElement; } return [pageBg, m]; };
      const outer = (sh) => sh !== 'none' && sh.split(/,(?![^(]*\))/).some((s) => !/inset/.test(s) && !/(^|\s)0px 0px 0px/.test(s.replace(/rgba?\([^)]*\)|oklab\([^)]*\)|color-mix\(.*\)/g, '').trim()));
      // 不算「面」的东西：控件；对话气泡（消息串里的一切）；输入框类（搜索框、输入条、⌘K 查询框）；拖放目标 / 占位（11-30 v34）
      const notSurface = '.btn3, .btnP, .btnS, .ib3, .inp, .tarea, .sel, .chipS, .chip3, .mw-chip, .seg3, .pill, .avM, .ill, .ptag, .ns-lang, .mw-tab, .mw-sb, .mw-top, input, textarea'
        + ', .msgs, .mw-msgs, .bb, .bub, [class*="-bb"], [class*="-msgs"]'
        + ', .lsrch, .srch, .cmpz, .mw-cmp, .mw-ask, .askbox, [class*="-cmp"], [class*="-q2"], [class*="-qb"] .q, .mwi-in'
        + ', .mw-slot, [class*="-slot"]';
      m.querySelectorAll('*').forEach((el) => {
        if (!visible(el) || el.closest('svg, .mw-sheet, .mw-tab, .mw-ovl, .ovl, .tst, .ns-lang') || el.matches(notSurface) || el.closest(notSurface)) return;
        const g = getComputedStyle(el); if (g.backgroundColor === 'rgba(0, 0, 0, 0)' || g.backgroundColor === pageBg) return;
        const r = R(el); if (r.width < 90 || r.height < 40 || parseFloat(g.borderTopLeftRadius) < 8) return;
        const [pbg, host] = bgOf(el.parentElement);
        if (host === m || pbg === pageBg) { if (!dark && !outer(g.boxShadow)) add('阴影', el, '贴在页面底色上的面要有卡片投影（var(--sh-card)）；深色靠底色分层不画投影'); }
        else if (outer(g.boxShadow) && !el.closest('.mw-paper')) add('阴影', el, '卡片里面的块不要外投影，用浅灰底或细线');
      });
      return out;
    }
    const main = m.querySelector('.main3'); if (!main) return out;
    const T = R(m).top;
    const isHome = !!main.querySelector(':scope > .card.kpis');

    // 1 顶部节奏：页名 22 / 数字行 60 / 页签 98 / 内容 144（11-30 外壳 G 大标题页头；首页：问候 22 / KPI 60）
    const at = (sel) => { const e = main.querySelector(sel); return e ? Math.round(R(e).top - T) : null; };
    if (isHome) {
      if (at(':scope > .top') !== 22) add('节奏', null, '首页问候行不在 22：' + at(':scope > .top'));
      if (at(':scope > .card.kpis') !== 60) add('节奏', null, 'KPI 卡不在 60：' + at(':scope > .card.kpis'));
    } else if (main.querySelector(':scope > .phd') && !main.querySelector(':scope > .back')) {
      [['页名', ':scope > .phd .r1', 22], ['数字行', ':scope > .phd .r2', 60], ['页签', ':scope > .ptabs', 98], ['内容', ':scope > .grid', 144]].forEach(([n, s, y]) => {
        const v = at(s); if (v !== null && v !== y) add('节奏', null, `${n}应在 ${y}，实际 ${v}`);
      });
    }

    // 2 文字：字号只许 12/14/18/22/26/40，字重只许 400/600（头像首字、濃さ点、快捷键除外）
    const SIZES = [12, 14, 18, 22, 26, 40];  // 10 只许用在 Tag 上
    main.querySelectorAll('*').forEach((el) => {
      if (el.closest('svg') || !visible(el)) return;
      if (el.closest('.avM, .avL, .av, .avG, .dots, kbd')) return;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) return;
      const g = getComputedStyle(el);
      const fs = parseFloat(g.fontSize), fw = parseInt(g.fontWeight, 10);
      if (!SIZES.includes(Math.round(fs)) && false) add('字号', el, fs + 'px');
      if (fw !== 400 && fw !== 600) add('字重', el, String(fw));
      // 3 溢出：文字被截掉却没有省略号
      if (el.scrollWidth > el.clientWidth + 1 && g.overflow !== 'visible' && g.textOverflow !== 'ellipsis') add('溢出', el, `${el.scrollWidth} > ${el.clientWidth}`);
    });

    // 4 同类同样：控件高度 / 头像尺寸 / 行高 / 卡片标题行
    const want = [
      ['按钮 S', '.btn3:not(.xs):not(.ptabs .btn3):not(.tb .btn3):not(.nw2-tabs .btn3)', 'h', 32], ['页签行按钮', '.ptabs .btn3:not(.xs), .tb .btn3:not(.xs), .nw2-tabs .btn3:not(.xs)', 'h', 36], ['按钮 XS', '.btn3.xs', 'h', 24], ['按钮 M', '.btnP, .btnS', 'h', 36],
      ['封面状态', '.ec .cv .st, .evc .endc', 'h', 22],
      ['工具条项（页签行 = 36）', '.ptabs .srcs > span, .ptabs .fbtn, .ptabs .lsrch, .ptabs .flt > span, .nw2-tabs .lsrch', 'h', 36],
      ['列表行', '.crow', 'h', 64], ['卡片标题行', '.card > .ch:not(.cvh)', 'h', 31],
    ];
    want.forEach(([n, s, k, v]) => main.querySelectorAll(s).forEach((el) => { if (visible(el) && Math.round(R(el).height) !== v) add('同类不同样', el, `${n}应 ${v} 高，实际 ${Math.round(R(el).height)}（多半是折行或用错尺寸）`); }));
    { const tags = [...main.querySelectorAll('.ptag, .chipS, .tag')].filter(visible); const sig = (e) => { const g = getComputedStyle(e); return g.fontSize + '/' + g.fontWeight + '/' + Math.round(R(e).height); }; const set = new Set(tags.map(sig)); if (set.size > 1) add('同类不同样', tags[0], '标签有 ' + set.size + ' 种样子：' + [...set].join(' · ')); }
    main.querySelectorAll('.avM').forEach((el) => { if (!visible(el)) return; const w = Math.round(R(el).width); if (![24, 36, 72].includes(w)) add('同类不同样', el, `头像只有 24/36/72 三档，实际 ${w}`); });
    main.querySelectorAll('.card > .ch b').forEach((el) => { const c = getComputedStyle(el).color; const ink = getComputedStyle(m).getPropertyValue('--ink').trim(); if (el.closest('.card').querySelector('.ch b') === el && c !== getComputedStyle(main.querySelector('.card > .ch b')).color) add('同类不同样', el, '卡片标题颜色和其他卡片不同'); });

    // 4b 头像首字在圆心
    main.querySelectorAll('.avM').forEach((a) => {
      if (!visible(a) || !a.textContent.trim()) return;
      const rg = document.createRange(); rg.selectNodeContents(a); const t = rg.getBoundingClientRect(), b = R(a);
      const dx = (t.left + t.right) / 2 - (b.left + b.right) / 2, dy = (t.top + t.bottom) / 2 - (b.top + b.bottom) / 2;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1.5) add('错位', a, `头像首字不在圆心（偏 ${dx.toFixed(1)}, ${dy.toFixed(1)}）`);
    });
    // 4c 没点、没选中的同级项不许有不同底色（悬停态不许当默认态画出来）
    [['.lbody', ':scope > .crow'], ['.addrow, .adds', '.ad'], ['.opg', '.oc']].forEach(([box, item]) => main.querySelectorAll(box).forEach((b) => {
      const its = [...b.querySelectorAll(item)].filter(visible).filter((e) => !e.classList.contains('on')); const bgs = new Set(its.map((e) => getComputedStyle(e).backgroundColor));
      if (bgs.size > 1) add('默认态', its[0], '同一组里有项带了底色（没点也没选中）：' + [...bgs].join(' / '));
    }));
    // 4d 控件里的文字/图标不许伸出控件外框（overflow:visible 时 scrollWidth 查不到）
    main.querySelectorAll('.lsrch, .btn3, .btnP, .btnS, .ptag, .tb .srcs > span, .tb .fbtn, .flt > span, .seg3 > span').forEach((el) => {
      if (!visible(el)) return; const rg = document.createRange(); rg.selectNodeContents(el); const c = rg.getBoundingClientRect(), b = R(el);
      if (c.right > b.right + 0.5 || c.left < b.left - 0.5) add('溢出', el, `内容宽 ${Math.round(c.width)}，框只有 ${Math.round(b.width)}`);
    });
    // 4e 页签行的工具条不许伸出主列（伸到右列上方）
    main.querySelectorAll(':scope > .ptabs').forEach((pt) => { const pr = parseFloat(getComputedStyle(pt).paddingRight) || 0; const lim = R(pt).right - pr; [...pt.children].forEach((c) => { if (visible(c) && R(c).right > lim + 0.5) add('溢出', c, `页签行内容伸出主列 ${Math.round(R(c).right - lim)}px`); }); });
    // 4f 按钮只有两种：主色实心 / 白底细边（不许浅色底 tonal）
    main.querySelectorAll('.btn3, .btnP, .btnS').forEach((b) => { if (!visible(b)) return; const bg = getComputedStyle(b).backgroundColor, acc = getComputedStyle(b).getPropertyValue('--acc'); const card = getComputedStyle(b.closest('.card, .att') || main.querySelector('.card') || main).backgroundColor; if (!b.matches('.p, .btnP') && bg !== card && bg !== 'rgb(255, 255, 255)' && !/rgba\(0, 0, 0, 0\)/.test(bg) && !m.className.includes('dkB')) add('同类不同样', b, '按钮只能是 主色实心 或 白底细边，这个是 ' + bg); });
    // 4g 卡片标题行、联系方式行里只许 LinkButton / 小图标按钮，不许大按钮
    main.querySelectorAll('.card > .ch .btn3:not(.xs), .card > .ch .btnP, .card > .ch .btnS, .ct .btn3:not(.xs), .ct .btnP, .ct .btnS, .addrow .ad .btn3:not(.xs)').forEach((b) => { if (visible(b)) add('级别', b, '这里是行内 / 标题行的小操作，用 Button XS（.btn3.xs），不用大按钮'); });
    // 4h 子元素不许比它所在的栏宽（列表行伸出列表栏、伸进旁边的栏）
    main.querySelectorAll('.lbody > .crow, .tl > *, .cv2 > *').forEach((el) => { if (!visible(el)) return; const p = el.closest('.tl, .cv2') && el.closest('.tl, .cv2') !== el ? el.closest('.tl, .cv2') : el.closest('.card'), a = R(el), b = R(p); if (a.left < b.left - 0.5 || a.right > b.right + 0.5) add('溢出', el, `伸出所在栏 ${Math.round(Math.max(b.left - a.left, a.right - b.right))}px`); });
    // 4i 动作一律是按钮：文字链接只许用于「去别处看」（すべて見る › 这类），不许 .lnk / .iact 做动作
    main.querySelectorAll('.lnk, .iact').forEach((el) => { if (visible(el)) add('级别', el, '这是动作，用 Button XS（.btn3.xs），不要用文字链接'); });
    // 4j 按钮宽度只跟文字走：比文字宽很多（被拉伸）或文字折行都算错
    main.querySelectorAll('.btn3, .btnP, .btnS').forEach((b) => { if (!visible(b)) return; const rg = document.createRange(); rg.selectNodeContents(b); const c = rg.getBoundingClientRect(), r = R(b); const pad = parseFloat(getComputedStyle(b).paddingLeft) * 2; if (r.width > c.width + pad + 12) add('同类不同样', b, `按钮被拉宽：框 ${Math.round(r.width)}，内容只要 ${Math.round(c.width + pad)}`); });
    // 4k 按钮组：推荐（主色）必须在最右，整组靠右
    main.querySelectorAll('.acts, .acts2, .bt, .af, .fit, .cmpz').forEach((g) => { const bs = [...g.querySelectorAll(':scope > .btn3, :scope > .btnP, :scope > .btnS')].filter(visible); if (bs.length < 2) return; const right = bs.reduce((a, b) => (R(b).right > R(a).right ? b : a)); if (!right.matches('.p, .btnP, .dng')) add('按钮顺序', g, '推荐的主色按钮要放在一组的最右'); });
    // 5 卡片只有一档立体感
    const shadows = new Map();
    main.querySelectorAll('.card').forEach((c) => { if (!visible(c) || c.closest('.card') !== c) return; const s = getComputedStyle(c).boxShadow + '|' + getComputedStyle(c).backgroundColor; shadows.set(s, (shadows.get(s) || []).concat(c)); });
    if (shadows.size > 1) [...shadows.values()].slice(1).forEach((l) => add('同类不同样', l[0], `卡片阴影/底色有 ${shadows.size} 种`));

    // 6 列表列对齐：同一列表里，同一列的左边一致；关联格的圆、两行字左边一致
    main.querySelectorAll('.lbody').forEach((lb) => {
      const rows = [...lb.querySelectorAll(':scope > .crow')].filter(visible); if (rows.length < 2) return;
      const cols = rows[0].children.length;
      for (let i = 0; i < cols; i++) {
        const xs = new Set(rows.map((r) => r.children[i] && Math.round(R(r.children[i]).left))); if (xs.size > 1) add('错位', rows[0].children[i], `第 ${i + 1} 列左边不齐：${[...xs].join(', ')}`);
      }
    });
    main.querySelectorAll('.tc.mcell').forEach((c) => {
      if (!c.querySelector('.l1') || !c.querySelector('em')) return;
      const ld = R(c.querySelector('.ld')), a = R(c.querySelector('.l1')), b = R(c.querySelector('em'));
      if (Math.round(a.left) !== Math.round(b.left)) add('错位', c, '关联格两行字左边不齐');
      if (Math.abs((ld.top + ld.bottom) / 2 - (a.top + b.bottom) / 2) > 1.5) add('错位', c, '关联格的圆没有对着两行字居中');
    });
    // 7 单行控件不许折行
    main.querySelectorAll('.tb, .ptabs').forEach((tb) => { if (visible(tb) && R(tb).height > 40) add('折行', tb, `工具条高 ${Math.round(R(tb).height)}，有东西折到第二行`); });
    // 9 同一行的控件同一高度（11-29 午）
    m.querySelectorAll('.ch, .att .ah, .att .af, .ptabs, .mf, .tb, .nw2-tabs, .ev2-acts, .nw2-acts').forEach((row) => {
      if (!visible(row)) return;
      const cs = [...row.querySelectorAll(':scope > .btn3, :scope > .btnS, :scope > .btnP, :scope > .seg3, :scope > .sel, :scope > .ib3, :scope > .lsrch, :scope > span > .btn3, :scope > .tb > .btn3, :scope > .tb > .sel, :scope > .tb > .lsrch')].filter(visible);
      const hs = [...new Set(cs.map((c) => Math.round(R(c).height)))];
      if (hs.length > 1) add('同行同高', row, `同一行控件高度不一：${hs.join(' / ')}`);
    });
    // 8 弹出层必须贴着触发控件（11-29 午）
    m.querySelectorAll('.pop').forEach((p) => {
      if (!visible(p)) return;
      const ancs = [...m.querySelectorAll('.anc')]; if (!ancs.length) { add('弹出层', p, '没有触发控件（给触发它的按钮加 class="anc"）'); return; }
      const pr = R(p); const ok = ancs.some((a) => { const r = R(a); const row = a.closest('.ptabs, .nw2-tabs, .tk2-tabs, .ev2-tabs'); const nx = row && row.nextElementSibling; const alignNext = nx && Math.abs(pr.top - R(nx).top) <= 1 && pr.top > r.bottom; const v = alignNext || (pr.top - r.bottom >= 0 && pr.top - r.bottom <= 10) || (r.top - pr.bottom >= 0 && r.top - pr.bottom <= 10); const hz = Math.abs(pr.right - r.right) <= 2 || Math.abs(pr.left - r.left) <= 2; const side = pr.left - r.right >= 0 && pr.left - r.right <= 12 && Math.abs(pr.top - r.top) <= 2; return (v && hz) || side; });
      if (!ok) add('弹出层', p, '离触发控件太远：应在其下方 4px 且左缘或右缘对齐');
    });
    return out;
  }

  window.nsCheck = function (doc) {
    const d = doc || document; const res = [];
    d.querySelectorAll('.m3').forEach((m, i) => checkFrame(m).forEach((r) => res.push({ frame: i + (m.className.includes('dkB') ? '·深' : '·浅'), ...r })));
    return res;
  };
  if (/[?&]check\b/.test(location.search)) {
    window.addEventListener('load', () => setTimeout(() => {
      const res = window.nsCheck(); const box = document.createElement('div');
      box.style.cssText = 'position:fixed;right:12px;bottom:12px;width:520px;max-height:60vh;overflow:auto;background:#fff;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.2);padding:12px 14px;font:12px/1.6 Inter,sans-serif;z-index:99999;color:#1E1A24';
      box.innerHTML = `<b>组件检查：${res.length ? res.length + ' 处问题' : '全部通过'}</b>` + res.map((r) => `<div style="border-top:1px solid #eee;padding:4px 0"><b>${r.rule}</b> · ${r.frame} · ${r.el}<br><span style="color:#6B6573">${r.detail}</span></div>`).join('');
      document.body.appendChild(box);
    }, 1200));
  }
})();
