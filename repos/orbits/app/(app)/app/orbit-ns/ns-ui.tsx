"use client";

// 新风格 1:1 的最底层：根节点（.ns-root + 字体变量 + kit CSS）、画框（.m3）、图标、三语查词。
// 组件输出与设计稿同样的标签和类名（WEB-1TO1-PLAN §1.2）；样式全部来自 ./kit（sync-ns-kit.mjs 生成，不手改）。
import "./kit/tokens.css";
import "./kit/ui.css";
import "./kit/ns.css";
import "./kit/ns-mobile.css";
import "./frame.css";
import "./product.css";

import { useCallback, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../shared/contract/language";
import { useOrbitLanguage } from "../orbit-language-context";
import { NS_FONT_CLASSES } from "./fonts";
import { NS_ICONS } from "./kit/icons.generated";

/** kit `ic(name)`：同一段 SVG。 */
export function I({ n, cls = "" }: { n: string; cls?: string }) {
  return <svg className={`i ${cls}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: NS_ICONS[n] ?? "" }} />;
}

export type NsDict = Readonly<Record<string, { zh: string; en: string }>>;

/** 设计稿三语词典：按日文原文查 zh / en（trilingual-web-desktop_2026-11-29/i18n/<页>.json）；查不到就用原文。 */
export function useNsT(...dicts: NsDict[]): (ja: string) => string {
  const language = useOrbitLanguage().language as OrbitLanguage;
  return useCallback((ja: string) => {
    if (language === "ja") return ja;
    for (const d of dicts) { const hit = d[ja]; if (hit) return language === "zh" ? hit.zh : hit.en; }
    return ja;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, ...dicts]);
}

/**
 * 新风格页面的根：电脑画框（≥1024）+ 手机画框（<1024）两份 DOM，按断点只显示一份（frame.css）。
 * 类名照设计稿画框：电脑 `m3 norail refined f1`，手机再加 `mw`；`dkB dkB2` 只在深色下生效，常带。
 * 画框不带 data-theme：kit 的 `[data-theme]` 选择器同时认 html[data-theme]（sync-ns-kit.mjs themeSelector），跟产品主题走。
 */
/** 主色（kit `--brand` 预设）。11-30 用户定：标准主色 = インディゴ；設定 › 言語と外観 的选择接入前一律用标准色。 */
export type NsAccent = "indigo" | "plum" | "teal" | "coral" | "graphite";
export const NS_DEFAULT_ACCENT: NsAccent = "indigo";

export function NsRoot({ desktop, mobile, desktopStyle, accent = NS_DEFAULT_ACCENT }: { desktop: ReactNode; mobile: ReactNode; desktopStyle?: CSSProperties; accent?: NsAccent }) {
  // kit 里 plum 是 --brand 的初始值（没有 data-accent），其余四个用 .m3[data-accent=…]。
  const accentAttr = accent === "plum" ? undefined : accent;
  return (
    <div className={`ns-root ${NS_FONT_CLASSES}`}>
      <div className="m3 norail refined dkB dkB2 f1 ns-d" data-accent={accentAttr} style={desktopStyle}>{desktop}</div>
      <div className="m3 norail refined f1 mw dkB dkB2 ns-m" data-accent={accentAttr}>{mobile}</div>
    </div>
  );
}
