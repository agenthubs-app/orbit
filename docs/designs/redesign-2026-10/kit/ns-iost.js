/* iost 叠放的可点演示（收起 ⇄ 展开，FLIP）· 12-05 · 参数见 iorbit-new-style-proposal.html 画板 5–12 的「动效」 */
{
/* 可点演示：FLIP，参数同上文「动效」 */
const EASE = { std: 'cubic-bezier(.2,0,0,1)', acc: 'cubic-bezier(.3,0,.8,.15)' };
const I = (n) => ic(n);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
window.iostToggle = (st) => {
  if (!st || st.dataset.busy) return;
  const open = st.classList.contains('col');
  const n = +st.dataset.n, cards = [...st.querySelectorAll('.sc')], hd = st.querySelector('.hd');
  const before = cards.map((c) => c.getBoundingClientRect()), h0 = st.getBoundingClientRect().height;
  st.classList.toggle('col', !open); st.classList.toggle('exp', open); st.classList.remove('n2', 'n3'); if (!open) st.classList.add(`n${Math.min(n, 3)}`);
  const top = cards[0].querySelector('.r'); top.innerHTML = open ? I('right') : `+${n - 1}${I('down')}`;
  const after = cards.map((c) => c.getBoundingClientRect()), h1 = st.getBoundingClientRect().height;
  st.dataset.busy = 1; const done = () => delete st.dataset.busy;
  if (reduce) { st.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 }).onfinish = done; return; }
  const dur = open ? 240 : 200, ease = open ? EASE.std : EASE.acc;
  st.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: dur, easing: ease });
  const order = open ? cards.map((_, k) => k) : cards.map((_, k) => k).reverse();
  order.forEach((k, j) => {
    const b = before[k], a = after[k], c = cards[k];
    const sx = b.width / a.width, sy = b.height / a.height;
    const delay = k === 0 ? 0 : (open ? (k - 1) * 30 : j * 20 + 80);
    c.animate([{ transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${sx}, ${sy})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: dur, easing: ease, delay: open ? delay : 0, fill: 'backwards' });
    if (k > 0 && open) [...c.children].forEach((e) => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: delay + dur - 80 - 120 + 80, fill: 'backwards' }));
  });
  if (open && hd) hd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: dur - 60, fill: 'backwards' });
  setTimeout(done, dur + 150);
};
document.addEventListener('click', (e) => {
  const st = e.target.closest('#iw5 .iost, .mwdemo .iost');
  if (!st) { document.querySelectorAll('#iw5 .iost.exp, .mwdemo .iost.exp').forEach(window.iostToggle); return; }
  if (st.classList.contains('col') || e.target.closest('[data-fold]')) window.iostToggle(st);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('#iw5 .iost.exp, .mwdemo .iost.exp').forEach(window.iostToggle); });
}
