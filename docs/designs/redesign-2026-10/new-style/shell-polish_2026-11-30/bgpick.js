/* 底色体验切换器（view.html 用）：常见软件的底色一键换，阴影色调跟着底色冷暖走。
   选择记在 localStorage（orbit-skin-bg），电脑版和手机版共用；地址 ?bg=<id> 也可以直接指定。 */
const BGS = [
  { id: 'white', name: '纯白', hex: '#FFFFFF', tone: 'n', ref: 'Notion / Google' },
  { id: 'snow', name: '近白', hex: '#FAFAFA', tone: 'n', ref: 'Vercel / Linear 浅色' },
  { id: 'paper', name: '纸白', hex: '#FAF9F6', tone: 'w', ref: 'Things / Bear' },
  { id: 'ivory', name: '象牙', hex: '#F7F5F0', tone: 'w', ref: 'Craft / Readwise' },
  { id: 'beige', name: '米色', hex: '#F3F1EC', tone: 'w', ref: '现在（G）' },
  { id: 'paperA', name: '纸白 A', hex: '#F8F8F6', tone: 'n', ref: '12-05 候选：几乎中性、带一点暖；阴影中性灰' },
  { id: 'coolB', name: '冷白 B', hex: '#F7F8F9', tone: 'c', ref: '12-05 候选：略偏冷；阴影蓝灰' },
  { id: 'claude', name: 'Claude', hex: '#FAF9F5', tone: 'w', acc: '#D97757', ref: 'Claude / Claude Code 桌面：暖白底 + 陶土橙主色 #D97757' },
  { id: 'sand', name: '深米', hex: '#EFECE5', tone: 'w', ref: 'Claude 网页' },
  { id: 'zinc', name: '浅灰', hex: '#F4F4F5', tone: 'n', ref: 'Stripe / shadcn' },
  { id: 'ios', name: '系统灰', hex: '#F2F2F7', tone: 'c', ref: 'iOS 设置 / Apple' },
  { id: 'gh', name: '冷灰', hex: '#F6F8FA', tone: 'c', ref: 'GitHub' },
  { id: 'slate', name: '蓝灰', hex: '#F1F3F6', tone: 'c', ref: 'Slack / Jira' },
  { id: 'mid', name: '中灰', hex: '#ECECEE', tone: 'n', ref: 'Raycast / 浮起最明显' },
];
const TINT = { w: '60,40,20', n: '20,20,24', c: '20,30,50' };

function bgCss(b, kind) {
  const t = TINT[b.tone], S = 'html body .m3.m3.m3.m3.m3';
  const lift = `inset 0 1px 0 #fff, inset 0 -1px 0 rgba(${t},.07), 0 0 0 1px rgba(${t},.09), 0 1px 2px rgba(${t},.10), 0 4px 10px -2px rgba(${t},.13), 0 16px 32px -8px rgba(${t},.20)`;
  const sm = `inset 0 1px 0 #fff, inset 0 -1px 0 rgba(${t},.07), 0 0 0 1px rgba(${t},.10), 0 1px 2px rgba(${t},.12), 0 4px 8px -2px rgba(${t},.16)`;
  const pr = `inset 0 1px 3px rgba(${t},.12), 0 0 0 1px rgba(${t},.09)`;
  const line = `color-mix(in oklab, ${b.hex} 100%, rgb(${t}) 7%)`;
  const deep = `color-mix(in oklab, ${b.hex} 100%, rgb(${t}) 6%)`;   /* 侧栏区域 */
  const outer = `color-mix(in oklab, ${b.hex} 100%, rgb(${t}) 11%)`; /* 1440 以外的留白 */
  const well = `color-mix(in oklab, ${b.hex} 100%, rgb(${t}) 9%)`;   /* 页签底槽 */
  return `
  ${S}, html body .m3.mw { --pg: ${b.hex} !important; --line: ${line} !important; --sh-card: ${lift} !important; }
  ${b.acc ? `${S}, html body .m3.mw { --acc: ${b.acc} !important; --acc-ink: color-mix(in oklab, ${b.acc} 82%, #000) !important; --acc-soft: color-mix(in oklab, ${b.acc} 14%, #fff) !important; }` : ''}
  html, body { background: ${kind === 'd' ? outer : b.hex} !important; }
  ${kind === 'd' ? `html body #${window.BID || 'nL'} { background: ${deep} !important; box-shadow: 0 0 0 1px rgba(${t},.08), 0 0 40px -8px rgba(${t},.18) !important; }
  html body #${window.BID || 'nL'} > .main3 { background: ${b.hex} !important; box-shadow: 0 0 0 1px rgba(${t},.08) !important; }` : `html body .m3.mw { background: ${b.hex} !important; }`}
  ${S} .card, ${S} .raised > *, ${S} .mw-hero, ${S} .listcard { box-shadow: ${lift} !important; }
  ${S} .card:active, ${S} .raised > *:active { box-shadow: ${pr} !important; }
  ${S} .side3 a.on, ${S} .seg3 > span.on, ${S} .lsrch, ${S} .srcs > span, ${S} .fbtn, ${S} .btn3:not(.p), ${S} .mw-v .ib3:not(.mw-shell .ib3) { box-shadow: ${sm} !important; }
  ${S} .lsrch:active, ${S} .srcs > span:active, ${S} .fbtn:active, ${S} .btn3:not(.p):active { box-shadow: ${pr} !important; }
  ${S} .seg3 { background: ${well} !important; box-shadow: inset 0 1px 2px rgba(${t},.10) !important; }
  ${S} .seg3 > span:not(.on) { box-shadow: none !important; }
  ${S} .mw-shell .avM.self { box-shadow: 0 0 0 1px rgba(${t},.08), 0 2px 6px -2px rgba(${t},.25) !important; }`;
}

function bgPick(kind) {
  const q = new URLSearchParams(location.search);
  const only = (q.get('only') || '').split(',').filter(Boolean);
  const LIST = only.length ? BGS.filter((x) => only.includes(x.id)) : BGS;
  let cur = q.get('bg') || localStorage.getItem('orbit-skin-bg') || 'beige';
  if (!LIST.some((x) => x.id === cur)) cur = LIST[0].id;
  const st = document.createElement('style'); document.head.appendChild(st);
  if (q.get('clean')) { const b = BGS.find((x) => x.id === cur) || BGS[4]; st.textContent = bgCss(b, kind) + 'body > .ns-acc{display:none!important}'; return; }
  const box = document.createElement('div');
  box.style.cssText = kind === 'd'
    ? 'position:fixed;left:12px;bottom:12px;z-index:99;background:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 0 0 1px rgba(0,0,0,.08),0 8px 24px -8px rgba(0,0,0,.25);font:12px/1.4 Inter,"Noto Sans JP",system-ui,sans-serif;color:#1D1D20;width:236px'
    : 'position:fixed;left:10px;right:10px;top:8px;z-index:99;background:rgba(255,255,255,.94);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-radius:14px;padding:8px 10px;box-shadow:0 0 0 1px rgba(0,0,0,.08),0 8px 24px -8px rgba(0,0,0,.25);font:12px/1.4 Inter,"Noto Sans JP",system-ui,sans-serif;color:#1D1D20';
  document.body.appendChild(box);
  let open = kind === 'd';
  const render = () => {
    const b = BGS.find((x) => x.id === cur) || BGS[4];
    st.textContent = bgCss(b, kind);
    localStorage.setItem('orbit-skin-bg', b.id);
    box.innerHTML = `<div style="display:flex;align-items:center;gap:8px;cursor:pointer" data-t>
        <span style="width:16px;height:16px;border-radius:5px;background:${b.hex};box-shadow:0 0 0 1px rgba(0,0,0,.15)"></span>
        <b style="font-weight:600">底色：${b.name}</b><span style="color:#8A8A91">${b.hex}</span><span style="margin-left:auto;color:#8A8A91">${open ? '收起' : '换'}</span></div>
      ${open ? `<div style="color:#8A8A91;margin:2px 0 8px">${b.ref}</div>
      <div style="display:grid;grid-template-columns:repeat(${kind === 'd' ? 2 : 3},minmax(0,1fr));gap:6px">${LIST.map((x) => `<span data-b="${x.id}" style="display:flex;align-items:center;gap:6px;padding:5px 6px;border-radius:8px;cursor:pointer;${x.id === cur ? 'background:#1D1D20;color:#fff' : 'background:#F4F4F5'}"><i style="flex:none;width:14px;height:14px;border-radius:4px;background:${x.hex};box-shadow:0 0 0 1px rgba(0,0,0,.18)"></i>${x.name}</span>`).join('')}</div>` : ''}`;
  };
  box.addEventListener('click', (e) => {
    const s = e.target.closest('[data-b]');
    if (s) { cur = s.dataset.b; render(); return; }
    if (e.target.closest('[data-t]')) { open = !open; render(); }
  });
  render();
}
