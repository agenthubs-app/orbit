// 打开三语批次的页面，点遍所有 [data-ctl] 切换，收集画框里全部日文文本节点（未在词典里的）。
// 用法：node docs/designs/redesign-2026-10/tools/i18n/extract.mjs <page.html>... → 写 i18n/<page>.todo.json（数组）
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire('/Users/li/work/orbit/repos/orbits/package.json');
const { chromium } = require('playwright');
const SUB = process.env.I18N_DIR || 'trilingual-web-desktop_2026-11-29';
const DIR = `/Users/li/work/orbit/docs/designs/redesign-2026-10/new-style/${SUB}`;
const VW = SUB.includes('mobile') ? 1200 : 1600;
const b = await chromium.launch();
for (const file of process.argv.slice(2)) {
  const p = await b.newPage({ viewport: { width: VW, height: 1000 } });
  await p.goto(`http://localhost:3320/redesign-2026-10/new-style/${SUB}/${file}?t=${Date.now()}`); await p.waitForTimeout(+(process.env.I18N_WAIT||1800));
  const all = new Set((await p.evaluate(() => window.NS && NS.i18nMissing ? NS.i18nMissing() : [])));
  const ctls = await p.$$eval('[data-ctl] button', (bs) => bs.map((x, i) => i));
  for (const i of ctls) { await p.evaluate((k) => document.querySelectorAll('[data-ctl] button')[k].click(), i); await p.waitForTimeout(250); (await p.evaluate(() => NS.i18nMissing())).forEach((t) => all.add(t)); }
  const name = file.replace(/\.html$/, '');
  writeFileSync(`${DIR}/i18n/${name}.todo.json`, JSON.stringify([...all], null, 0));
  console.log(name, all.size);
  await p.close();
}
await b.close();
