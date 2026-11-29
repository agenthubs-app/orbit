// 从产品代码收集现成的三语文案：任何对象字面量里同时有 ja / zh / en 三个字符串的，记成 ja → {zh, en}。
// 用法：node docs/designs/redesign-2026-10/tools/i18n/harvest-product-copy.mjs > docs/designs/redesign-2026-10/tools/i18n/product-copy.json
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOTS = ['/Users/li/work/orbit/repos/orbits/app', '/Users/li/work/orbit/repos/orbits/shared', '/Users/li/work/orbit/repos/orbits/features'];
const files = [];
const walk = (d) => { for (const e of readdirSync(d)) { if (e === 'node_modules' || e.startsWith('.')) continue; const p = join(d, e); const st = statSync(p); if (st.isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(e) && !/\.test\./.test(e)) files.push(p); } };
ROOTS.forEach(walk);
const str = String.raw`"((?:[^"\\]|\\.)*)"`;
const re = new RegExp(String.raw`\{[^{}]*?\b(ja|zh|en)\s*:\s*${str}[^{}]*?\b(ja|zh|en)\s*:\s*${str}[^{}]*?\b(ja|zh|en)\s*:\s*${str}[^{}]*?\}`, 'g');
const out = {};
for (const f of files) {
  const s = readFileSync(f, 'utf8');
  if (!s.includes('ja:')) continue;
  for (const m of s.matchAll(re)) {
    const o = { [m[1]]: m[2], [m[3]]: m[4], [m[5]]: m[6] };
    if (!o.ja || !o.zh || !o.en) continue;
    const un = (x) => JSON.parse(`"${x}"`);
    const ja = un(o.ja);
    if (!out[ja]) out[ja] = { zh: un(o.zh), en: un(o.en) };
  }
}
process.stdout.write(JSON.stringify(out, null, 0));
process.stderr.write(`${Object.keys(out).length} entries from ${files.length} files\n`);
