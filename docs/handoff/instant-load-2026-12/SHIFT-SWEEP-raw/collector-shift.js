(() => {
  if (window.__S) return "already";
  const sel = (n) => {
    if (!n || !n.tagName) return n ? n.nodeName : null;
    let s = n.tagName.toLowerCase();
    if (n.id) s += "#" + n.id;
    const c = (typeof n.className === "string" ? n.className : (n.getAttribute && n.getAttribute("class")) || "").trim().split(/\s+/).filter(Boolean).slice(0, 3);
    if (c.length) s += "." + c.join(".");
    const p = n.parentElement;
    let ps = "";
    if (p) { const pc = (typeof p.className === "string" ? p.className : "").trim().split(/\s+/).filter(Boolean).slice(0, 2); ps = p.tagName.toLowerCase() + (pc.length ? "." + pc.join(".") : "") + ">"; }
    const txt = (n.innerText || n.textContent || "").trim().replace(/\s+/g, " ").slice(0, 24);
    return (ps + s).slice(0, 110) + (txt ? ` "${txt}"` : "");
  };
  const R = (r) => r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null;
  const S = { ls: [], t0: 0, label: "" };
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) S.ls.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), input: e.hadRecentInput,
        src: (e.sources || []).slice(0, 4).map((s) => ({ n: sel(s.node), p: R(s.previousRect), c: R(s.currentRect) })) });
    }).observe({ type: "layout-shift", buffered: true });
  } catch (e) { S.err = String(e); }
  let scrolledAt = -1e9;
  addEventListener("scroll", () => { scrolledAt = performance.now(); }, { capture: true, passive: true });
  const Q = "h1,h2,h3,[role=tablist],[role=tab],button,section,article,li,nav,header,aside,[class*=card],[class*=tab]";
  S.start = (label) => {
    S.label = label; S.t0 = performance.now(); S.url = location.pathname + location.search;
    S.frames = 0; S.jumpFrames = 0; S.boneFrames = 0; S.boneFirst = null; S.boneLast = null; S.movers = new Map();
    S.sh0 = document.documentElement.scrollHeight; S.sy0 = scrollY; S.sc = []; S.ws = [];
    let prev = new WeakMap(); S.run = true; const gen = S.gen = (S.gen||0)+1;
    const loop = () => {
      if (!S.run || gen !== S.gen) return;
      const now = performance.now(); S.frames++;
      const scrolling = now - scrolledAt < 120;
      const els = [...document.querySelectorAll(Q)];
      const next = new WeakMap(); let jumped = false; let n = 0;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
        if (++n > 150) break;
        const v = [r.left, r.top, r.width, r.height];
        next.set(el, v);
        const pv = prev.get(el);
        if (pv && !scrolling) {
          const dy = Math.abs(v[1] - pv[1]), dx = Math.abs(v[0] - pv[0]), dw = Math.abs(v[2] - pv[2]), dh = Math.abs(v[3] - pv[3]);
          if (dy > 2 || dx > 2 || dw > 2) {
            jumped = true;
            const k = sel(el); const m = S.movers.get(k) || { n: 0, dy: 0, dx: 0, dw: 0, dh: 0, t: [] };
            m.n++; m.dy = Math.max(m.dy, dy); m.dx = Math.max(m.dx, dx); m.dw = Math.max(m.dw, dw); m.dh = Math.max(m.dh, dh);
            if (m.t.length < 4) m.t.push(Math.round(now - S.t0)); S.movers.set(k, m);
          }
        }
      }
      prev = next;
      if (jumped) S.jumpFrames++;
      const bone = [...document.querySelectorAll('.bone,[aria-busy="true"]')].some((e) => e.getClientRects().length > 0);
      if (bone) { S.boneFrames++; S.boneFirst ??= Math.round(now - S.t0); S.boneLast = Math.round(now - S.t0); }
      const sy = Math.round(scrollY);
      const sce = document.scrollingElement;
      const inner = [...document.querySelectorAll("main,[class*=scroll]")].filter(e => e.scrollHeight > e.clientHeight + 4).slice(0, 2).map(e => e.scrollTop);
      const key = sy + "|" + inner.join(",");
      if (!S.sc.length || S.sc[S.sc.length - 1].k !== key) S.sc.push({ k: key, t: Math.round(now - S.t0) });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return "started " + label;
  };
  S.stop = () => {
    S.run = false;
    const t0abs = S.t0;
    const ents = S.ls.filter((e) => e.t >= t0abs - 50);
    const cls = ents.filter((e) => !e.input).reduce((a, e) => a + e.v, 0);
    const clsAll = ents.reduce((a, e) => a + e.v, 0);
    const movers = [...S.movers.entries()].map(([k, m]) => ({ el: k, ...m, dy: Math.round(m.dy), dx: Math.round(m.dx), dw: Math.round(m.dw), dh: Math.round(m.dh) }))
      .sort((a, b) => (b.dy + b.dx + b.dw) * Math.min(b.n, 3) - (a.dy + a.dx + a.dw) * Math.min(a.n, 3)).slice(0, 6);
    return { label: S.label, url: S.url, vw: innerWidth, vh: innerHeight, cls: +cls.toFixed(4), clsAll: +clsAll.toFixed(4), nShift: ents.length,
      shifts: ents.sort((a, b) => b.v - a.v).slice(0, 5).map((e) => ({ ...e, t: Math.round(e.t - t0abs) })),
      frames: S.frames, jumpFrames: S.jumpFrames, movers, bone: S.boneFrames ? [S.boneFirst, S.boneLast, S.boneFrames] : null,
      sh: [S.sh0, document.documentElement.scrollHeight], scroll: S.sc.slice(0, 6) };
  };
  // cold: entries since navigation start
  S.cold = (label) => { const r = S.start(label); S.t0 = 0; return r; };
  window.__S = S;
  return "ok";
})()
