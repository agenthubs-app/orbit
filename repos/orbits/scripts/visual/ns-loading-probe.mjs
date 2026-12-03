// Browser-side probe: self-contained so Playwright can serialize it.
export function loadingProbe() {
  const vis = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05 ? r : null;
  };
  const shell = [...document.querySelectorAll("[data-orbit-2026-shell]")].some(el => vis(el));
  let big = null;
  for (const el of document.querySelectorAll("[data-orbit-2026]")) {
    if (el.closest(".ns-root, [data-orbit-2026-host]")) continue;
    const r = vis(el);
    if (r && Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) > innerWidth * innerHeight * 0.05) {
      big = el.className?.toString().slice(0, 60) || "scope";
      break;
    }
  }
  // Select the breakpoint's surface before measuring: a hidden ancestor can
  // contain descendants with non-zero rects (for example display:contents).
  const surfaces = [...document.querySelectorAll(innerWidth >= 1024 ? ".ns-root .ns-d" : ".ns-root .ns-m")];
  const visible = el => {
    if (!vis(el)) return false;
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) <= 0.05) return false;
    }
    return true;
  };
  const active = surfaces.filter(visible);
  const opposite = [...document.querySelectorAll(innerWidth >= 1024 ? ".ns-root .ns-m" : ".ns-root .ns-d")];
  // During stylesheet arrival both responsive trees can briefly have boxes.
  // That is not a ready frame; otherwise mobile coordinates include desktop's height.
  const ns = active.length > 0 && !opposite.some(visible);
  const elements = selector => active.flatMap(surface => [...surface.querySelectorAll(selector)]).filter(visible);
  // A WeakMap follows the actual outer card through React updates. Inserting
  // a data-dependent card cannot renumber every subsequent card/title.
  const identities = window.__nsLoadingProbeIdentity ??= { nodes: new WeakMap(), serial: 0 };
  const identity = el => {
    if (!identities.nodes.has(el)) identities.nodes.set(el, `element:${++identities.serial}`);
    return identities.nodes.get(el);
  };
  const rect = el => { const r = el.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; };
  const text = el => {
    const clone = el.cloneNode(true);
    for (const data of clone.querySelectorAll("[data-ns-data-slot], .bone, .cnt3, i, svg")) data.remove();
    return clone.textContent.replace(/\s+/g, " ").trim();
  };
  const cardKey = el => el.getAttribute("data-ns-card") || identity(el);
  const pathIn = (el, anchor) => {
    const path = [];
    for (let node = el; node && node !== anchor; node = node.parentElement) {
      const siblings = [...node.parentElement.children].filter(sibling => sibling.tagName === node.tagName);
      path.unshift(`${node.tagName.toLowerCase()}:${siblings.indexOf(node)}`);
    }
    return path.join(">");
  };
  const titles = [];
  for (const selector of ["h2", ".seg3", ".ptabs", ".card .ch b"]) {
    for (const el of elements(selector)) {
      const card = el.closest(".card");
      const anchor = card ?? active.find(surface => surface.contains(el));
      const key = `${card ? cardKey(card) : "frame"}:${pathIn(el, anchor)}`;
      titles.push({ key, card: card ? cardKey(card) : null, selector, text: text(el), ...rect(el) });
    }
  }
  const cards = elements(".card").map(el => ({ key: cardKey(el), title: text(el.querySelector(".ch b") ?? el.querySelector("h2") ?? document.createElement("span")), ...rect(el) }));
  return { shell, big, ns, ready: document.readyState === "complete", path: location.pathname + location.search, titles, cards, bones: elements(".bone").length };

}

export function compareLoading(before, after, tolerance = 0.5) {
  const late = [], shifts = [];
  for (const title of after.titles) {
    const earlier = before.titles.find(t => t.key === title.key);
    // A newly inserted data-dependent card has no first-frame counterpart.
    if (!earlier && title.card && !before.cards.some(card => card.key === title.card)) continue;
    if (!earlier || earlier.text !== title.text || Math.abs(earlier.x - title.x) > tolerance || Math.abs(earlier.y - title.y) > tolerance) {
      late.push({ kind: "TITLE-LATE", key: title.key, before: earlier ?? null, after: title });
    }
  }
  const keys = before.cards.map(c => c.key);
  for (const key of keys) {
    const a = before.cards.find(c => c.key === key), b = after.cards.find(c => c.key === key);
    if (!b) continue; // Only compare cards that exist in both frames.
    const delta = a && b ? Object.fromEntries(["x", "y", "width", "height"].map(axis => [axis, Math.round((b[axis] - a[axis]) * 100) / 100])) : null;
    if (!a || !b || Object.values(delta).some(n => Math.abs(n) > tolerance)) shifts.push({ kind: "SHIFT", key, title: b?.title || a?.title || "", delta, before: a ?? null, after: b ?? null });
  }
  return { late, shifts };
}
