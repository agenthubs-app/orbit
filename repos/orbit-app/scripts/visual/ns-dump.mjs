// NS 抽数值：node scripts/visual/ns-dump.mjs <设计稿文件> <画板id如 b2> <light|dark> <输出前缀> → <前缀>-<主题>.png（3x 截图）+ .txt（每个元素的位置与计算样式，颜色已转 hex）
import { createRequire } from "node:module";
const require = createRequire(new URL("../../../orbits/package.json", import.meta.url));
const { chromium } = require("playwright");
const [,, file, boardId, theme = "light", out = "board"] = process.argv; // 设计稿预览需在 :3320（launch.json designs）
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1700, height: 1100 }, deviceScaleFactor: 3, locale: "ja-JP" });
const page = await ctx.newPage();
await page.goto(`${process.env.NS_DESIGN_BASE ?? "http://localhost:3320/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/"}${file}`, { waitUntil: "load" });
await page.evaluate(() => document.fonts?.ready);
await page.waitForTimeout(1500);
const sel = `#${boardId} .m3.mw[data-theme=${theme}]`;
const el = await page.$(sel);
await el.screenshot({ path: `${out}-${theme}.png` });
const tree = await el.evaluate((root) => {
  const R = root.getBoundingClientRect();
  const cv = document.createElement("canvas"); cv.width = cv.height = 1; const cx = cv.getContext("2d", { willReadFrequently: true });
  const hex = (c) => { cx.clearRect(0,0,1,1); cx.fillStyle = "#000"; cx.fillStyle = c; cx.fillRect(0,0,1,1); const [r,g,b,a] = cx.getImageData(0,0,1,1).data; const h = "#" + [r,g,b].map(x=>x.toString(16).padStart(2,"0")).join(""); return a === 255 ? h : h + "/" + (a/255).toFixed(2); };
  const fixc = (v) => v.replace(/(oklab|oklch|rgba?|color)\([^()]*(\([^()]*\))?[^()]*\)/g, (m) => hex(m));
  const inh = ["color","fontSize","fontWeight","lineHeight","fontFamily","letterSpacing","textAlign"];
  const lines = [];
  const props = ["display","position","flexDirection","alignItems","justifyContent","gap","padding","margin","width","height","borderRadius","border","borderTop","borderBottom","backgroundColor","backgroundImage","boxShadow","color","fontSize","fontWeight","lineHeight","letterSpacing","fontFamily","backdropFilter","opacity","gridTemplateColumns","textAlign"];
  const def = {};
  const walk = (n, d) => {
    const cs = getComputedStyle(n); const r = n.getBoundingClientRect();
    if (cs.display === "none") return;
    const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent.trim()).join("").slice(0, 30);
    const st = {};
    const pcs = n.parentElement ? getComputedStyle(n.parentElement) : null;
    for (const p of props) { let v = cs[p]; if (inh.includes(p) && pcs && pcs[p] === v && n !== root) continue; if (p==="width"||p==="height") continue; v = fixc(v); if (v && !["normal","none","0px","auto","static","block","rgba(0, 0, 0, 0)","#000000/0.00","visible","1","start","row","stretch"].includes(v) && !(p.startsWith("border") && p!=="borderRadius" && v.startsWith("0px"))) st[p] = v; }
    if (n.tagName === "svg") { lines.push(`${"  ".repeat(d)}svg ${Math.round((r.x-R.x)*10)/10},${Math.round((r.y-R.y)*10)/10} ${r.width}x${r.height} color=${hex(cs.color)} stroke=${fixc(cs.stroke)} sw=${cs.strokeWidth} ${n.querySelector("use")?.getAttribute("href")||""}`); return; }
    const pse = ["::before","::after"].map(ps => { const c = getComputedStyle(n, ps); return c.content && c.content !== "none" && c.content !== "normal" ? fixc(`${ps}{content:${c.content};w:${c.width};h:${c.height};bg:${c.backgroundColor};bgi:${c.backgroundImage.slice(0,80)};br:${c.borderRadius};pos:${c.position};${c.top}/${c.left}/${c.right}/${c.bottom};border:${c.border};shadow:${c.boxShadow};transform:${c.transform}}`) : ""; }).join("");
    lines.push(`${"  ".repeat(d)}${n.tagName.toLowerCase()}.${[...n.classList].join(".")} @${Math.round((r.x-R.x)*10)/10},${Math.round((r.y-R.y)*10)/10} ${Math.round(r.width*10)/10}x${Math.round(r.height*10)/10} ${own ? JSON.stringify(own) : ""} ${JSON.stringify(st)} ${pse}`);
    for (const c of n.children) walk(c, d + 1);
  };
  walk(root, 0);
  return lines.join("\n");
});
const fs = await import("node:fs");
fs.writeFileSync(`${out}-${theme}.txt`, tree);
await browser.close();
