#!/usr/bin/env node
/* 新风格设计稿 · 命令行检查（给设计助手用）
   用法：
     node docs/designs/redesign-2026-10/kit/run-ns-check.mjs <file.html> [--click "<css selector>"]... [--shot out.png] [--width 1600]
   - 打开 http://localhost:3320/redesign-2026-10/<file.html>（本机已有静态服务；没有就先 python3 -m http.server 3320 -d docs/designs）
   - 依次点击 --click 给的选择器（用来切到某个状态，比如 '[data-ctl=mode] [data-v=gallery]'）
   - 跑 kit/ns-check.js 的 nsCheck()，打印所有问题；0 问题时退出码 0，否则 1
   - --shot 存整页截图（png），方便用眼睛核对 */
import { createRequire } from 'node:module';
const require = createRequire('/Users/li/work/orbit/repos/orbits/package.json');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));
const clicks = []; let shot = null; let width = 1600;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--click') clicks.push(args[++i]);
  if (args[i] === '--shot') shot = args[++i];
  if (args[i] === '--width') width = Number(args[++i]);
}
if (!file) { console.error('usage: run-ns-check.mjs <file.html> [--click sel]... [--shot out.png]'); process.exit(2); }
const url = `http://localhost:3320/redesign-2026-10/${file.replace(/^.*redesign-2026-10\//, '')}?t=${Date.now()}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(2200);
for (const sel of clicks) { await page.click(sel); await page.waitForTimeout(400); }
const res = await page.evaluate(() => (window.nsCheck ? window.nsCheck() : null));
if (shot) await page.screenshot({ path: shot, fullPage: true });
await browser.close();
if (errors.length) { console.log('JS 错误：\n' + errors.join('\n')); }
if (!res) { console.log('页面里没有 nsCheck（没引用 kit/ns-check.js？）'); process.exit(1); }
if (!res.length && !errors.length) { console.log(`OK · ${file} · 0 问题`); process.exit(0); }
console.log(`${file} · ${res.length} 处问题`);
res.forEach((r) => console.log(`- [${r.rule}] ${r.frame} ${r.el} — ${r.detail}`));
process.exit(1);
