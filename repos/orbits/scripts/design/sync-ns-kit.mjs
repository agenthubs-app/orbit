#!/usr/bin/env node
// 新风格 1:1 落地（docs/designs/redesign-2026-10/sprints/NS-new-style/WEB-1TO1-PLAN.md §1）：
// 把设计稿 kit 的 CSS 原样拷进产品，只做三处机械改写，保证产品与设计稿的层叠顺序、特异度完全一致：
//   1) 每条选择器前加 `:where(.ns-root)`（零特异度）——样式只作用于新风格子树，不漏到旧页面；
//      `html` 选择器保留原样、在其后插入 `:where(.ns-root)`；`:root` / `body` 映射为 `.ns-root` 这一层本身。
//   2) 字体名 "Inter" / "Noto Sans JP" / "Noto Sans SC" → next/font 变量（同一份 Google 字体文件，构建时自托管）。
//   3) `[data-theme="x"]` 同时认 html[data-theme]（themeSelector）。
//   4) 文件头写来源与内容哈希（--check 比对用）。
//   5) 三语字体的 `html[data-i18n][lang…]` → `html[lang][lang…]`（产品 <html> 只有 lang，见 i18nSelector）。
// 用法：node scripts/design/sync-ns-kit.mjs           写入 app/(app)/app/orbit-ns/kit/
//       node scripts/design/sync-ns-kit.mjs --check   只检查产品副本是否与 kit 一致（不一致退出码 1）
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const here = dirname(fileURLToPath(import.meta.url));
const ORBITS = resolve(here, "../..");
const KIT = resolve(ORBITS, "../../docs/designs/redesign-2026-10/kit");
const OUT = resolve(ORBITS, "app/(app)/app/orbit-ns/kit");
const SCOPE = ":where(.ns-root)";

// 设计稿页面的加载顺序：tokens → ui → ns → ns-mobile → 各页 ext。
const BASE = ["tokens.css", "ui.css", "ns.css", "ns-mobile.css"];
const EXT = readdirSync(KIT).filter((f) => /^ns(-mobile)?-ext-[a-z0-9-]+\.css$/u.test(f)).sort();

const FONT_VARS = [
  [/"Noto Sans JP"|'Noto Sans JP'/gu, "var(--ns-font-jp)"],
  [/"Noto Sans SC"|'Noto Sans SC'/gu, "var(--ns-font-sc)"],
  [/"Inter"|'Inter'/gu, "var(--ns-font-inter)"],
];

/** Split a selector list on top-level commas (commas inside :is() / :not() / [attr="a,b"] stay). */
function splitList(selector) {
  const out = [];
  let depth = 0, quote = null, start = 0;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (quote) { if (c === quote && selector[i - 1] !== "\\") quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) { out.push(selector.slice(start, i)); start = i + 1; }
  }
  out.push(selector.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}

/** Length of the first compound selector (up to the first top-level combinator / whitespace). */
function firstCompoundLength(sel) {
  let depth = 0, quote = null;
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (depth === 0 && /[\s>+~]/u.test(c)) return i;
  }
  return sel.length;
}

export function scopeSelector(sel) {
  const n = firstCompoundLength(sel);
  const head = sel.slice(0, n), rest = sel.slice(n);
  if (/^html(?![\w-])/u.test(head)) {
    // `html body X`（11-30 外壳 G 一节）：body 在 .ns-root 外面，作用域插在 body 之后；html / body 两个元素选择器都保留（特异度不变）。
    const body = rest.match(/^\s+body(?![\w-])(?=[\s>+~]|$)/u);
    if (body) return `${head}${body[0]} ${SCOPE}${rest.slice(body[0].length)}`;
    return `${head} ${SCOPE}${rest}`;
  }
  if (/^:root(?![\w-])/u.test(head)) return `${SCOPE}${head.slice(5)}${rest}`;
  if (/^body(?![\w-])/u.test(head)) return `${SCOPE}${head.slice(4)}${rest}`;
  return `${SCOPE} ${sel}`;
}

/**
 * 设计稿每块画框自带 data-theme；产品的主题在 html[data-theme]（orbit-theme-init 首屏前写好）。把 `[data-theme="x"]`
 * 改成 `:is([data-theme="x"], :where(html[data-theme="x"]) *|.m3)`：特异度与原来相同（:is 取最大 = 一个类 / 属性选择器），
 * 画框不带 data-theme 也能跟产品主题走，首屏不闪、不需要脚本。
 */
export function themeSelector(sel) {
  return sel.replace(/(^|[\s>+~(,])?\[data-theme="(light|dark)"\]/gu, (_, before, t) => before === undefined
    // 挂在别的简单选择器上（`.m3[data-theme]`）：元素已由前面的类限定，只换主题来源。
    ? `:is([data-theme="${t}"], :where(html[data-theme="${t}"]) *)`
    // 单独成一节（`[data-theme] .x`、tokens 的 `[data-theme]`）：设计稿里只有画框带它 → 限定到画框 .m3，
    // 否则 token 会落到每个元素上、打断变量继承。
    : `${before}:is([data-theme="${t}"], :where(html[data-theme="${t}"]) .m3)`)
    // 不带值的 `[data-theme]`（ui.css 的文字色）同理限定到画框。
    .replace(/(^|[\s>+~(,])\[data-theme\](?![=\w-])/gu, (_, before) => `${before}:is([data-theme], :where(html[data-theme]) .m3)`);
}

/**
 * 三语字体（NSW5）：设计稿三语页在 <html data-i18n="页名" lang="ja|zh-CN|en"> 上切字体栈（ns.css「三语字体」一节）。
 * 产品的 <html> 没有 data-i18n，但 lang 由根 layout / OrbitLanguageProvider 按当前语言写好（ja / zh-CN / en）。
 * 把 `html[data-i18n]` 换成 `html[lang]`：同样一个属性选择器，特异度不变；ja 不命中 zh / en 两条，日文像素不变。
 */
export function i18nSelector(sel) {
  return sel.replace(/^html\[data-i18n\](?=\[lang)/u, "html[lang]");
}

/**
 * 页面扩展样式（ns-ext-<区>.css / ns-mobile-ext-<区>.css）在设计稿里只被自己那一页加载；产品里 CSS 是全局的，
 * 所以给它们的主体（最后一节）加 `:where(.ns-x-<区>, .ns-x-<区> *)`（零特异度）：只作用于标了 ns-x-<区> 的元素及其子孙。
 * 用法：借用别页的浮层（如 人脈 的絞り込み Popover 来自 network-detail 稿）时，在浮层根元素上加 ns-x-network。
 */
export function extScope(file) {
  const m = file.match(/^ns(?:-mobile)?-ext-([a-z0-9-]+)\.css$/u);
  return m ? `ns-x-${m[1]}` : null;
}
function subjectScoped(sel, cls) {
  const where = `:where(.${cls}, .${cls} *)`;
  const pseudo = sel.search(/::[a-z-]+(\([^)]*\))?\s*$/u);
  return pseudo >= 0 ? `${sel.slice(0, pseudo)}${where}${sel.slice(pseudo)}` : `${sel}${where}`;
}

function transform(css, from) {
  const root = postcss.parse(css, { from });
  const ext = extScope(from);
  root.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && /keyframes$/u.test(rule.parent.name)) return;
    rule.selector = splitList(rule.selector).map(i18nSelector).map(scopeSelector).map(themeSelector).map((sel) => (ext ? subjectScoped(sel, ext) : sel)).join(",\n");
  });
  root.walkDecls((decl) => {
    if (decl.prop === "font-family" || decl.prop === "font" || decl.prop.startsWith("--")) {
      for (const [re, to] of FONT_VARS) decl.value = decl.value.replace(re, to);
    }
  });
  return root.toString();
}

const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);
const files = [...BASE, ...EXT];
const check = process.argv.includes("--check");
let stale = 0;
if (!check) mkdirSync(OUT, { recursive: true });
for (const f of files) {
  const src = readFileSync(join(KIT, f), "utf8");
  const header = `/* GENERATED by scripts/design/sync-ns-kit.mjs from docs/designs/redesign-2026-10/kit/${f} (sha256:${hash(src)}). Do not edit; edit the kit and re-run. */\n`;
  const out = header + transform(src, f);
  const target = join(OUT, f);
  if (check) {
    const cur = existsSync(target) ? readFileSync(target, "utf8") : "";
    if (cur !== out) { stale++; console.error(`stale: ${f}`); }
  } else writeFileSync(target, out);
}
// 图标：kit.js 的 P 表 + ns.js 补的图标（与设计稿 ic(name) 输出同一段 SVG）。
{
  const kitJs = readFileSync(join(KIT, "kit.js"), "utf8");
  const nsJs = readFileSync(join(KIT, "ns.js"), "utf8");
  const p = kitJs.match(/const P = (\{[\s\S]*?\n {2}\});\n {2}window\.ic/u);
  const x = nsJs.match(/const X = (\{[^\n]*\});/u);
  if (!p || !x) throw new Error("icon tables not found in kit.js / ns.js");
  const icons = { ...Function(`return (${p[1]})`)(), ...Function(`return (${x[1]})`)() };
  const out = `// GENERATED by scripts/design/sync-ns-kit.mjs from kit.js + ns.js (sha256:${hash(p[1] + x[1])}). Do not edit.\nexport const NS_ICONS: Record<string, string> = ${JSON.stringify(icons, null, 1)};\n`;
  const target = join(OUT, "icons.generated.ts");
  if (check) { if (!existsSync(target) || readFileSync(target, "utf8") !== out) { stale++; console.error("stale: icons.generated.ts"); } }
  else writeFileSync(target, out);
}
// 11-30 外壳 G：Logo 图形（GLYPH）+ 人像头像（ns.js 的 AV_BG / AV_SET / human）。在这里执行 ns.js 那段原文，
// 把 8 张人像按「底色占位 __BG__ + 剪裁 id 占位 __ID__」各出一份模板，产品用 nsHuman(i, b) 填回（ns-ui.tsx），输出与设计稿 NS.human(i, b) 同一段 SVG。
{
  const nsJs = readFileSync(join(KIT, "ns.js"), "utf8");
  const bg = nsJs.match(/ {2}const AV_BG = \[[^\n]*\];/u);
  const set = nsJs.match(/ {2}const AV_SET = \[[\s\S]*?\n {2}\];/u);
  const fn = nsJs.match(/ {2}function human\(i, b\) \{[\s\S]*?\n {2}\}\n/u);
  const glyph = nsJs.match(/ {2}const GLYPH = ('[^\n]*');/u);
  if (!bg || !set || !fn || !glyph) throw new Error("avatar / logo tables not found in ns.js");
  const { human, AV_BG } = Function(`${bg[0]}\n${set[0]}\n${fn[0]}\nreturn { human, AV_BG };`)();
  const palette = [...AV_BG];
  AV_BG.splice(0, AV_BG.length, "__BG__");
  const tpl = Array.from({ length: 8 }, (_, i) => human(i, 0).split(`hc${i}0`).join("__ID__"));
  const logo = Function(`return ${glyph[1]}`)();
  const out = `// GENERATED by scripts/design/sync-ns-kit.mjs from ns.js (sha256:${hash(bg[0] + set[0] + fn[0] + glyph[1])}). Do not edit.\n`
    + `// NS_HUMAN_TPL[i]：设计稿 NS.human(i, b) 的输出，底色写成 __BG__、剪裁 id 写成 __ID__（= hc<i><b>）。\n`
    + `export const NS_LOGO_GLYPH = ${JSON.stringify(logo)};\n`
    + `export const NS_AV_BG: readonly string[] = ${JSON.stringify(palette)};\n`
    + `export const NS_HUMAN_TPL: readonly string[] = ${JSON.stringify(tpl, null, 1)};\n`;
  const target = join(OUT, "avatars.generated.ts");
  if (check) { if (!existsSync(target) || readFileSync(target, "utf8") !== out) { stale++; console.error("stale: avatars.generated.ts"); } }
  else writeFileSync(target, out);
}
// 三语词典（设计稿 trilingual-web-desktop 的 i18n/<页>.json：日文原文 → zh / en）：去掉 src 等注记，按页拷贝。
{
  const I18N = resolve(KIT, "../new-style/trilingual-web-desktop_2026-11-29/i18n");
  const outDir = join(OUT, "i18n");
  if (!check) mkdirSync(outDir, { recursive: true });
  const dictionaries = readdirSync(I18N).filter((n) => n.endsWith(".json") && !n.endsWith(".todo.json")).sort().map(f => [f, join(I18N, f)]);
  dictionaries.push(["task-detail-mobile.json", resolve(I18N, "../../trilingual-web-mobile_2026-11-30/i18n/task-detail-mobile.json")]);
  for (const [f, source] of dictionaries) {
    const dict = JSON.parse(readFileSync(source, "utf8"));
    const slim = Object.fromEntries(Object.entries(dict).filter(([, v]) => v && (v.zh || v.en)).map(([k, v]) => [k, { zh: v.zh ?? k, en: v.en ?? k }]));
    const out = JSON.stringify(slim, null, 1) + "\n";
    const target = join(outDir, f);
    if (check) { if (!existsSync(target) || readFileSync(target, "utf8") !== out) { stale++; console.error(`stale: i18n/${f}`); } }
    else writeFileSync(target, out);
  }
}
if (check) { if (stale) { console.error(`${stale} file(s) out of date; run node scripts/design/sync-ns-kit.mjs`); process.exit(1); } console.log(`ok: ${files.length} files in sync`); }
else console.log(`wrote ${files.length} files to ${OUT}`);
