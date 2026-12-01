// 新风格页的文字（仓库规则 tests/ui/no-hardcoded-copy.test.ts：界面文字一律写成 { ja, zh, en }）。
// 界面文字 = NsText（带 {参数} 时填 vars）；数据（人名、公司、备忘、活动标题等接口给的字）= 普通 string，原样显示。
// 设计稿三语词典 kit/i18n/*.json 是写这些对象时的出处（sync-ns-kit.mjs 生成），运行时不再按日文查词。
import type { OrbitLanguage } from "../../../../shared/contract/language";

/** enShort：只有英文手机（.ns-m 画框）用的短写（12-01 设计协调：孤立数字「N 点 / N 人」、加减器标签 人数 / 配点、受付系），ja / zh 不分电脑手机。 */
export type NsText = { readonly ja: string; readonly zh: string; readonly en: string; readonly enShort?: string };
export type NsVars = Readonly<Record<string, string | number>>;
/** 一句文字：界面文字（NsText）/ 数据（string）/ 带参数的界面文字（参数可再是一句文字）/ 几句用「 · 」连起来。 */
export type NsMsg = string | NsText | { readonly t: NsText; readonly p: Readonly<Record<string, string | number | NsText>> } | { readonly j: readonly NsMsg[] };

const fill = (text: string, vars: Readonly<Record<string, string | number>> | undefined) =>
  vars ? Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), text) : text;

export const pickNsText = (text: NsText, language: OrbitLanguage | string, compact = false): string => (language === "ja" ? text.ja : language === "zh" ? text.zh : compact && text.enShort !== undefined ? text.enShort : text.en);

/** 按语言取一句文字；NsText 里的 {参数} 用 vars 填。 */
export function nsText(m: NsMsg, language: OrbitLanguage | string, vars?: NsVars, compact = false): string {
  if (typeof m === "string") return m;
  if ("j" in m) return m.j.map((x) => nsText(x, language, undefined, compact)).join(" · ");
  if ("t" in m) {
    const p: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(m.p)) p[k] = typeof v === "object" ? pickNsText(v, language, compact) : v;
    return fill(pickNsText(m.t, language, compact), { ...p, ...vars });
  }
  return fill(pickNsText(m, language, compact), vars);
}

export type NsTextFn = (m: NsMsg, vars?: NsVars) => string;

/** 列举用的分隔（「会社・役職・自己紹介」）。 */
export const NS_LIST_SEP: NsText = { ja: "・", zh: "、", en: ", " };
