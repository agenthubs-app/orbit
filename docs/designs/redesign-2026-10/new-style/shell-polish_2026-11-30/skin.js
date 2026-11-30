/* 外壳改版方案的样式（对比页 shell-polish-proposal.html 和单页 view.html 共用） */
const S = 'html body .m3.m3.m3.m3';   /* 提高优先级，盖过 ns.css 的堆叠选择器 */

const GLYPH = (ring, core, sat) => `<svg viewBox="0 0 32 32" width="22" height="22" style="display:block"><ellipse cx="16" cy="16" rx="12.5" ry="6" transform="rotate(-28 16 16)" fill="none" stroke="${ring}" stroke-width="2.2"/><circle cx="16" cy="16" r="4.4" fill="${core}"/><circle cx="26.4" cy="10.3" r="2.3" fill="${sat}"/></svg>`;

/* 浮起方式 */
const RAISE = {
  soft: '0 0 0 1px rgba(20,20,30,.04), 0 1px 1px rgba(20,20,30,.04), 0 2px 4px rgba(20,20,30,.05), 0 8px 18px -6px rgba(20,20,30,.12)',
  key: 'inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(20,20,30,.06), 0 2px 0 rgba(20,20,30,.07), 0 6px 14px -6px rgba(20,20,30,.16)',
  edge: '0 0 0 1px rgba(20,20,30,.08), 0 1px 2px rgba(20,20,30,.06), 0 12px 24px -10px rgba(20,20,30,.20)',
  warm: 'inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(60,40,20,.05), 0 1px 2px rgba(60,40,20,.06), 0 10px 22px -10px rgba(60,40,20,.20)',
  deep: '0 0 0 1px rgba(20,20,30,.05), 0 2px 3px rgba(20,20,30,.06), 0 14px 28px -12px rgba(20,20,30,.26)',
  deepwarm: 'inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(60,40,20,.05), 0 2px 3px rgba(60,40,20,.07), 0 14px 28px -12px rgba(60,40,20,.28)',
  /* G：四周都有影子（不是只在底部），顶部白色高光 + 底部暗边，像实体按键 */
  lift: 'inset 0 1px 0 #fff, inset 0 -1px 0 rgba(60,40,20,.07), 0 0 0 1px rgba(60,40,20,.09), 0 1px 2px rgba(60,40,20,.10), 0 4px 10px -2px rgba(60,40,20,.13), 0 16px 32px -8px rgba(60,40,20,.20)',
};
/* 小控件（页签选中块 / 筛选按钮 / 搜索框）用的浮起：同强度、距离缩小 */
const RAISE_SM = {
  deep: '0 0 0 1px rgba(20,20,30,.06), 0 1px 2px rgba(20,20,30,.08), 0 6px 12px -6px rgba(20,20,30,.26)',
  deepwarm: 'inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(60,40,20,.06), 0 1px 2px rgba(60,40,20,.08), 0 6px 12px -6px rgba(60,40,20,.28)',
  lift: 'inset 0 1px 0 #fff, inset 0 -1px 0 rgba(60,40,20,.07), 0 0 0 1px rgba(60,40,20,.10), 0 1px 2px rgba(60,40,20,.12), 0 4px 8px -2px rgba(60,40,20,.16)',
};
const PRESS = {
  soft: '0 0 0 1px rgba(20,20,30,.05), 0 1px 1px rgba(20,20,30,.05)',
  key: 'inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(20,20,30,.07), 0 0 0 rgba(20,20,30,0)',
  edge: '0 0 0 1px rgba(20,20,30,.10), 0 1px 1px rgba(20,20,30,.06)',
  warm: 'inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(60,40,20,.06), 0 1px 1px rgba(60,40,20,.06)',
  deep: '0 0 0 1px rgba(20,20,30,.06), 0 1px 2px rgba(20,20,30,.08)',
  deepwarm: 'inset 0 1px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(60,40,20,.07), 0 1px 2px rgba(60,40,20,.08)',
  lift: 'inset 0 1px 3px rgba(60,40,20,.12), 0 0 0 1px rgba(60,40,20,.09)',
};

/* 方案：bg 底色 / raise 浮起 / logo / av 头像 / on 侧栏选中 */
const V = [
  { id: 'now', t: '现在', spec: '底色混 4% 主色 · 卡片轻阴影 · 主色方块 O · 主色描边头像', ref: '' },
  { id: 'f', t: 'F · D 底色 + A 标 + D 侧栏选中 + E 浮起（灰影）', ref: '你点的组合',
    spec: '底 #F3F1EC 暖白 · 卡片 = E 的强浮起（原样，中性灰阴影）· Logo = A 的墨色圆角块 + 白色轨道 · 侧栏选中 = D 的白块浮起 · 头像 = 按名字固定的卡通头像（同一个人永远是同一张；有真实照片时用照片）· 「5 人」行：增量改成无描边浅底标签，删掉重复的「今月追加」和竖线 · <b>页签、筛选、搜索框也浮起</b>：页签底槽下凹、选中块浮起；出どころ / 絞り込み / 搜索框 = 白色浮起，按下下沉',
    bg: '#F3F1EC', line: '#E6E2DA', raise: 'deep', logo: { bg: '#1D1D20', g: ['#fff', '#fff', '#fff'] }, av: 'warm', on: 'raised', controls: 1, toon: 1 },
  { id: 'g', t: 'G · F 的组合 + 四周都浮起', ref: 'F 的阴影只往下投，G 四周都有',
    spec: '和 F 一样：D 暖白底、A 墨色标、D 侧栏选中、卡通头像、页签筛选也浮起。只换浮起做法：F（=E）的影子用了负扩散，只在卡片底部露出来；G 改成四周一圈细边 + 近处小影 + 远处大影，顶部 1px 白高光、底部 1px 暗边，像实体按键。按下 = 影子收回、变成内凹',
    bg: '#F3F1EC', line: '#E6E2DA', raise: 'lift', logo: { bg: '#1D1D20', g: ['#fff', '#fff', '#fff'] }, av: 'warm', on: 'raised', controls: 1, toon: 1 },
  { id: 'f2', t: 'F2 · 同 F，浮起阴影改暖色', ref: '同强度，阴影带一点暖棕，和暖白底更融',
    spec: '与 F 只差一处：阴影颜色从中性灰换成暖棕（同样的深度和距离），卡片顶部多一道 1px 高光。暖底上灰影有时会显脏，可以对比看',
    bg: '#F3F1EC', line: '#E6E2DA', raise: 'deepwarm', logo: { bg: '#1D1D20', g: ['#fff', '#fff', '#fff'] }, av: 'warm', on: 'raised', controls: 1, toon: 1 },
  { id: 'a', t: 'A · 中性灰 + 柔和浮起 + 墨色标', ref: '对标 Apple / Linear',
    spec: '底 #EFEFF1 · 卡片多层柔影（贴地一圈 + 远处散影）· Logo = 墨色圆角块 + 白色轨道图形 · 头像 = 墨色实心白字 · 侧栏选中 = 白块浮起',
    bg: '#EFEFF1', line: '#E3E3E6', raise: 'soft', logo: { bg: '#1D1D20', g: ['#fff', '#fff', '#fff'] }, av: 'ink', on: 'raised' },
  { id: 'b', t: 'B · 暖灰 + 按键边 + 白色浮起标', ref: '对标 Things / Craft',
    spec: '底 #F0EEEA 暖灰 · 卡片顶部高光 + 底部 2px 硬边（像按键，按下去硬边消失）· Logo = 白色浮起块 + 主色轨道 · 头像 = 白色浮起圆 + 墨色字 · 侧栏选中 = 白块浮起',
    bg: '#F0EEEA', line: '#E4E1DB', raise: 'key', logo: { bg: '#fff', raise: 1, g: ['var(--acc)', '#1D1D20', 'var(--acc)'] }, av: 'raised', on: 'raised' },
  { id: 'c', t: 'C · 冷灰 + 描边投影 + 无底块标', ref: '对标 Stripe / Vercel',
    spec: '底 #ECEEF1 冷灰 · 卡片 1px 细边 + 较远投影（层级最清楚）· Logo = 墨色轨道图形，无底块 · 头像 = 主色浅底 + 主色深字 · 侧栏选中 = 主色浅底',
    bg: '#ECEEF1', line: '#DFE2E7', raise: 'edge', logo: { bg: 'transparent', g: ['#1D1D20', '#1D1D20', 'var(--acc)'] }, av: 'soft', on: 'tint' },
  { id: 'd', t: 'D · 暖白 + 暖色浮起 + 主色标', ref: '对标 Arc / Airbnb',
    spec: '底 #F3F1EC 暖白 · 卡片暖色阴影 + 顶部高光 · Logo = 主色圆角块 + 白色轨道图形（保留主色，但换成图形不是字母）· 头像 = 浅暖灰实心 · 侧栏选中 = 白块浮起',
    bg: '#F3F1EC', line: '#E6E2DA', raise: 'warm', logo: { bg: 'var(--acc)', g: ['#fff', '#fff', '#fff'] }, av: 'warm', on: 'raised' },
  { id: 'e', t: 'E · 深一点的灰 + 强浮起', ref: '对标 iOS 分组列表 / Raycast',
    spec: '底 #E8E8EB（最深）· 卡片浮起最明显 · Logo = 白色浮起块 + 墨色轨道 · 头像 = 中灰实心 · 侧栏底与页面同色、选中 = 白块浮起',
    bg: '#E8E8EB', line: '#DCDCE0', raise: 'deep', logo: { bg: '#fff', raise: 1, g: ['#1D1D20', '#1D1D20', '#1D1D20'] }, av: 'gray', on: 'raised' },
];

const AV = {
  ink: 'background:#1D1D20!important;color:#fff!important;box-shadow:none!important;border:0!important;',
  raised: 'background:#fff!important;color:#1D1D20!important;border:0!important;box-shadow:0 0 0 1px rgba(20,20,30,.07),0 2px 0 rgba(20,20,30,.06),0 4px 10px -4px rgba(20,20,30,.18)!important;',
  soft: 'background:color-mix(in oklab,var(--acc) 15%,white)!important;color:color-mix(in oklab,var(--acc) 80%,black)!important;border:0!important;box-shadow:none!important;',
  warm: 'background:#E4DED4!important;color:#4A3F33!important;border:0!important;box-shadow:none!important;',
  gray: 'background:#C9C9CF!important;color:#1D1D20!important;border:0!important;box-shadow:none!important;',
};

function css(v) {
  if (v.id === 'now') return `${S} .card:active, ${S} .raised > *:active { transform: translateY(1px); }`;
  const r = RAISE[v.raise], p = PRESS[v.raise];
  const onCss = v.on === 'raised'
    ? `background:#fff!important;color:#1D1D20!important;box-shadow:${v.raise === 'lift' ? RAISE_SM.lift : RAISE.soft}!important;`
    : `background:color-mix(in oklab,var(--acc) 12%,white)!important;color:color-mix(in oklab,var(--acc) 80%,black)!important;`;
  return `
  ${S}, html body .m3.mw { --pg: ${v.bg} !important; --line: ${v.line} !important; --sh: ${r} !important; --sh-card: ${r} !important; --card: #fff !important; }
  html, body { background: ${v.bg} !important; }
  ${S} .card, ${S} .raised > *, ${S} .mw-hero, ${S} .listcard { box-shadow: ${r} !important; border: 0 !important; transition: transform .12s ease, box-shadow .12s ease; }
  ${S} .card:active, ${S} .raised > *:active { transform: translateY(${v.raise === 'key' ? 2 : 1}px) scale(.995); box-shadow: ${p} !important; }
  ${S} .side3 { background: transparent !important; }
  ${S} .side3 a.on { ${onCss} }
  ${S} .side3 .lg, ${S} .mw-shell .lg { background: ${v.logo.bg} !important; ${v.logo.raise ? `box-shadow:${RAISE.key}!important;` : 'box-shadow:none!important;'} display:grid!important; place-items:center!important; color: transparent !important; }
  ${S} .mw-shell .avM.self { ${AV[v.av]} }
  ${S} .mw-tab { background: color-mix(in oklab, ${v.bg} 88%, transparent) !important; }
  ${v.controls ? ctl(v) : ''}
  ${v.toon ? toonCss() : ''}`;
}
/* 卡通头像 + 「5 人」行 */
function toonCss() {
  return `
  ${S} .avM { background: transparent !important; color: transparent !important; overflow: hidden; padding: 0 !important; border: 0 !important; box-shadow: none !important; }
  ${S} .avM svg { display: block; width: 100%; height: 100%; }
  ${S} .avs2 .avM { box-shadow: 0 0 0 2px var(--pg) !important; }
  ${S} .mw-shell .avM.self { box-shadow: 0 0 0 1px rgba(60,40,20,.08), 0 2px 6px -2px rgba(60,40,20,.25) !important; }
  html body .m3.m3.m3.m3 .pill, html body .m3.m3.m3.m3 .pill.up { box-shadow: none !important; border-radius: 999px !important; background: color-mix(in oklab, var(--acc) 11%, white) !important; color: color-mix(in oklab, var(--acc) 82%, black) !important; font-weight: 600 !important; padding: 0 8px !important; }
  html body .m3.m3.m3.m3 .pill.flat { background: rgba(60,40,20,.06) !important; color: var(--ink-2) !important; }
  ${S} .pill .ar { font-style: normal; }
  ${S} .phd .ctx { border-left: 0 !important; padding-left: 0 !important; margin-left: -6px; }
  ${S} .phd .ctx .lb { display: none !important; }`;
}
/* 按名字生成固定的卡通头像（同一个人永远同一张） */
function hash(t) { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }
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
function toon(seed) { const h = hash(seed); return human(h % 8, (h >>> 4) % 8); }

/* 页签 + 筛选 + 搜索框 + 次要按钮：强浮起 */
function ctl(v) {
  const sm = RAISE_SM[v.raise], pr = PRESS[v.raise];
  const well = 'color-mix(in oklab, ' + v.bg + ' 80%, #CFC9BE)';
  return `
  ${S} .seg3 { background: ${well} !important; box-shadow: inset 0 1px 2px rgba(60,40,20,.10) !important; padding: 3px !important; }
  ${S} .seg3 > span { background: transparent !important; color: var(--ink-2) !important; box-shadow: none !important; }
  ${S} .seg3 > span.on { background: #fff !important; color: var(--ink) !important; box-shadow: ${sm} !important; }
  ${S} .seg3 > span.on i { background: var(--acc) !important; color: #fff !important; }
  ${S} .lsrch, ${S} .srcs > span, ${S} .fbtn, ${S} .btn3:not(.p), ${S} .mw-v .ib3:not(.mw-shell .ib3) { background: #fff !important; box-shadow: ${sm} !important; border: 0 !important; transition: transform .12s ease, box-shadow .12s ease; }
  ${S} .lsrch:active, ${S} .srcs > span:active, ${S} .fbtn:active, ${S} .btn3:active, ${S} .mw-v .ib3:not(.mw-shell .ib3):active { transform: translateY(1px); box-shadow: ${pr} !important; }
  ${S} .btn3.p { box-shadow: 0 1px 0 rgba(255,255,255,.25) inset, 0 1px 2px rgba(20,20,60,.15), 0 6px 12px -6px color-mix(in oklab, var(--acc) 70%, transparent) !important; transition: transform .12s ease; }
  ${S} .btn3.p:active { transform: translateY(1px); }
  ${S} .mw-v .lsrch + .ib3 { border-radius: 12px !important; }`;
}

/* 把方案套到一个设计稿文档上：只留一个画面，叠加样式，换 Logo 和头像 */
function skinDoc(doc, v, kind, bid) {
  const board = kind === 'd' ? doc.getElementById(bid || 'nL') : doc.querySelector('.m3.mw');
  if (!board) return null;
  doc.body.replaceChildren(board);
  doc.documentElement.dataset.accent = 'indigo';
  doc.body.style.margin = '0';
  board.style.margin = '0';
  const st = doc.createElement('style'); st.textContent = css(v); doc.head.appendChild(st);
  if (v.toon) doc.querySelectorAll('.avM').forEach((a) => { const t = a.textContent.trim(); a.innerHTML = toon(a.classList.contains('self') ? 'self-佐藤' : 'p-' + t); });
  if (v.logo) doc.querySelectorAll('.side3 .lg, .mw-shell .lg').forEach((l) => { l.innerHTML = GLYPH(...v.logo.g); });
  return board;
}
