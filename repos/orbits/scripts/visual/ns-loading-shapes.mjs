// Serialized into the browser. Pair each bone with the same content slot, never
// with the nearest unrelated rectangle. Missing/replaced slots remain findings.
export function loadingShapes(previous = null) {
  const root = document.querySelector(innerWidth >= 1024 ? '.ns-root .ns-d' : '.ns-root .ns-m');
  if (!root || !root.getBoundingClientRect().width) return { slots: [], missing: true };
  const rect = node => {
    const r = node.getBoundingClientRect();
    return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
  };
  const path = node => {
    const indices = [];
    for (; node && node !== root; node = node.parentElement) indices.unshift([...node.parentElement.children].indexOf(node));
    return indices;
  };
  const resolve = indices => indices.reduce((node, index) => node?.children[index], root);
  const children = node => [...node.childNodes].filter(n => n.nodeType !== Node.COMMENT_NODE && (n.nodeType !== Node.TEXT_NODE || n.textContent.trim()));
  const signature = el => `${el.tagName}.${el.classList[0] ?? ''}`;
  const columns = el => [...el.querySelectorAll(':scope > i')].map(rect);
  const kind = (node, box) => {
    const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    if (el.matches('img,.avM,.mw-av') || (box.width === box.height && parseFloat(getComputedStyle(el).borderRadius) >= box.width / 2)) return 'avatar';
    if (el.matches('button,[role="button"],.btn3,.btnP,.btnS')) return 'button';
    if (node.nodeType === Node.TEXT_NODE) return /^[\d\s,.%–−/+]+$/.test(node.textContent.trim()) ? 'number' : 'text';
    if (el.matches('.bone')) return box.width > box.height * 1.3 ? 'text' : 'block';
    return 'block';
  };
  const measure = (node, descriptor) => {
    if (!node) return { ...descriptor, missing: true };
    let box;
    if (node.nodeType === Node.TEXT_NODE) { const range = document.createRange(); range.selectNodeContents(node); box = rect(range); }
    else box = rect(node);
    return { ...descriptor, ...box, type: kind(node, box), loading: node.nodeType === Node.ELEMENT_NODE && node.matches('.bone'), text: node.textContent?.trim().slice(0, 100) };
  };
  if (previous) return { slots: previous.slots.map(slot => {
    if (slot.marker) {
      const el = root.querySelector(`[data-ns-loading-key="${slot.marker}"]`);
      if (!el) return { ...slot, missing: true };
      const range = document.createRange(); range.selectNodeContents(el);
      return { ...slot, ...rect(range), type: el.dataset.nsLoadingType, loading: !!el.querySelector('.bone') };
    }
    const parent = resolve(slot.parent);
    if (slot.chart) {
      if (!parent) return { ...slot, missing: true };
      return { ...slot, ...rect(parent), type: 'chart', bars: parent.querySelectorAll(':scope > i').length, columns: columns(parent), loading: !!parent.querySelector('.bone') };
    }
    if (parent && slot.signature !== signature(parent)) return { key: slot.key, missing: true };
    const node = parent && children(parent)[slot.index];
    return measure(node, { key: slot.key, parent: slot.parent, index: slot.index, label: slot.label });
  }) };
  const charts = new Set();
  const visible = el => {
    if (!el.getBoundingClientRect().width || !el.getBoundingClientRect().height) return false;
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) <= 0.05) return false;
    }
    return true;
  };
  return { slots: [...root.querySelectorAll('.bone')].filter(visible).flatMap((bone, index) => {
    const chart = bone.closest('.mw-bars,.spark,.mcol');
    if (chart) {
      if (charts.has(chart)) return [];
      charts.add(chart);
      return [{ key: `chart:${path(chart).join('.')}`, parent: path(chart), chart: true, label: chart.className, ...rect(chart), type: 'chart', bars: chart.querySelectorAll(':scope > i').length, columns: columns(chart) }];
    }
    const parent = bone.parentElement;
    const marked = bone.closest('[data-ns-loading-key]');
    if (marked) return [{ ...measure(bone, { key: marked.dataset.nsLoadingKey, marker: marked.dataset.nsLoadingKey, label: marked.dataset.nsLoadingKey }), type: marked.dataset.nsLoadingType }];
    return [measure(bone, { key: `bone:${index}`, parent: path(parent), signature: signature(parent), index: children(parent).indexOf(bone), label: `${parent.tagName.toLowerCase()}.${parent.className}` })];
  }) };
}

export function compareShapes(before, after, { size = 4, shift = 2 } = {}) {
  return before.slots.map(a => {
    const b = after.slots.find(slot => slot.key === a.key);
    if (!b || b.missing) return { key: a.key, block: a.label, status: 'UNPAIRED', before: a, after: b ?? null };
    const delta = Object.fromEntries(['x', 'y', 'width', 'height'].map(axis => [axis, Math.round((b[axis] - a[axis]) * 100) / 100]));
    // Number and text placeholders are both line bars. Charts may vary in
    // height with data, but their column count and container cannot change.
    const sameType = a.type === b.type || (a.type === 'text' && b.type === 'number');
    const wrongColumnWidth = a.chart && a.columns.some((column, i) => b.columns[i] && Math.abs(column.width - b.columns[i].width) > size);
    const status = b.loading ? 'STILL-LOADING' : !sameType || (a.chart && a.bars !== b.bars) ? 'SHAPE' : wrongColumnWidth || Math.abs(delta.width) > size || Math.abs(delta.height) > size ? 'SIZE' : Math.abs(delta.x) > shift || Math.abs(delta.y) > shift ? 'SHIFT' : 'ok';
    return { key: a.key, block: a.label, status, before: a, after: b, delta };
  });
}
