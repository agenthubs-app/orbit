// 用产品文案（product-copy.json）预填：完全一致 → 直接用；含 {变量} 的模板 → 正则匹配后代入。
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
const DIR = `/Users/li/work/orbit/docs/designs/redesign-2026-10/new-style/${process.env.I18N_DIR || 'trilingual-web-desktop_2026-11-29'}/i18n`;
const pc = JSON.parse(readFileSync('/Users/li/work/orbit/docs/designs/redesign-2026-10/tools/i18n/product-copy.json', 'utf8'));
const tmpl = Object.entries(pc).filter(([k]) => /\{\w+\}/.test(k) && k.replace(/\{\w+\}/g, '').replace(/[\s・·:：、。（）()]/g, '').length >= 3).map(([k, v]) => {
  const names = []; const src = k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\w+)\\?\}/g, (_, n) => { names.push(n); return '(.+?)'; });
  return { re: new RegExp(`^${src}$`), names, v, lit: k.replace(/\{\w+\}/g, '').length };
});
let tot = 0, hit = 0;
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.todo.json'))) {
  const name = f.replace('.todo.json', '');
  const todo = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'));
  const out = existsSync(`${DIR}/${name}.json`) ? JSON.parse(readFileSync(`${DIR}/${name}.json`, 'utf8')) : {};
  const rest = [];
  for (const t of todo) {
    tot++;
    if (out[t]) { hit++; continue; }
    if (pc[t]) { out[t] = { ...pc[t], src: 'product' }; hit++; continue; }
    const m = tmpl.find((x) => x.re.test(t) && x.lit / t.length >= 0.5 && !t.match(x.re).slice(1).some((g) => /[\u3040-\u30ff]{6,}/.test(g)));
    if (m) { const g = t.match(m.re).slice(1); const fill = (s) => m.names.reduce((a, n, i) => a.replace(`{${n}}`, g[i]), s); out[t] = { zh: fill(m.v.zh), en: fill(m.v.en), src: 'product-tmpl' }; hit++; continue; }
    rest.push(t);
  }
  writeFileSync(`${DIR}/${name}.json`, JSON.stringify(out, null, 1));
  writeFileSync(`${DIR}/${name}.todo.json`, JSON.stringify(rest, null, 0));
  console.log(name, 'product', Object.keys(out).length, 'todo', rest.length);
}
console.log('total', tot, 'from product', hit);
