"use client";

// 新风格 1:1 的最底层：根节点（.ns-root + 字体变量 + kit CSS）、画框（.m3）、图标、界面文字（{ ja, zh, en }，ns-text.ts）。
// 组件输出与设计稿同样的标签和类名（WEB-1TO1-PLAN §1.2）；样式全部来自 ./kit（sync-ns-kit.mjs 生成，不手改）。
import "./kit/tokens.css";
import "./kit/ui.css";
import "./kit/ns.css";
import "./kit/ns-mobile.css";
import "./frame.css";
import "./product.css";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../shared/contract/language";
import { useOrbitLanguage } from "../orbit-language-context";
import { NS_FONT_CLASSES } from "./fonts";
import { NS_ICONS } from "./kit/icons.generated";
import { nsText, type NsMsg, type NsTextFn, type NsVars } from "./ns-text";

/** kit `ic(name)`：同一段 SVG。 */
export function I({ n, cls = "" }: { n: string; cls?: string }) {
  return <svg className={`i ${cls}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: NS_ICONS[n] ?? "" }} />;
}

export type { NsMsg, NsText, NsTextFn, NsVars } from "./ns-text";
export { NS_LIST_SEP } from "./ns-text";

/** 手机画框（NsRoot 的 mobile 一侧）里为 true：英文取 NsText.enShort（有的话）。 */
const NsCompactContext = createContext(false);

/** 界面文字按当前语言取（{ ja, zh, en }；带 {参数} 时填 vars）；string = 数据，原样显示。手机画框里英文用 enShort（有的话）。 */
export function useNsText(): NsTextFn {
  const language = useOrbitLanguage().language as OrbitLanguage;
  const compact = useContext(NsCompactContext);
  return useCallback((m: NsMsg, vars?: NsVars) => nsText(m, language, vars, compact), [language, compact]);
}

/** 在渲染处取文字：页面顶层 useNsText() 在 NsRoot 外求值（compact=false），手机 JSX 里要用 enShort 的词条写成 <NsT m={…} />。 */
export function NsT({ m, vars }: { m: NsMsg; vars?: NsVars }) {
  return <>{useNsText()(m, vars)}</>;
}

/**
 * 新风格页面的根：电脑画框（≥1024）+ 手机画框（<1024）两份 DOM，按断点只显示一份（frame.css）。
 * 类名照设计稿画框：电脑 `m3 norail refined f1`，手机再加 `mw`；`dkB dkB2` 只在深色下生效，常带。
 * 画框不带 data-theme：kit 的 `[data-theme]` 选择器同时认 html[data-theme]（sync-ns-kit.mjs themeSelector），跟产品主题走。
 */
/** 主色（kit `--brand` 预设）。11-30 用户定：标准主色 = インディゴ；設定 › 言語と外観 的选择接入前一律用标准色。 */
export type NsAccent = "indigo" | "plum" | "teal" | "coral" | "graphite";
export const NS_DEFAULT_ACCENT: NsAccent = "indigo";

/** rootClass：页面扩展样式的作用域类（ns-x-<区>，kit ns-ext-* / ns-mobile-ext-* 只作用于它下面）。 */
/** frameClass：电脑画框 .m3 上的设计稿画框类（如认证区的 `au-f au-vnf`）；不传时 DOM 不变。 */
// 站内走过几步新风格页面（地址变了才算）：手机「返回」有站内上一页时退回去，没有时才去上级页（nsCanGoBack）。
let nsLastPath: string | null = null;
let nsInAppSteps = 0;
/** 本次打开网站以后，是否从别的新风格页面走到了现在这页（是 → 手机返回用浏览器后退，回到来的地方）。 */
export const nsCanGoBack = () => nsInAppSteps > 0 && typeof window !== "undefined" && window.history.length > 1;

export function NsRoot({ desktop, mobile, desktopStyle, accent, rootClass, frameClass }: { desktop: ReactNode; mobile: ReactNode; desktopStyle?: CSSProperties; accent?: NsAccent; rootClass?: string; frameClass?: string }) {
  const pathname = usePathname();
  useEffect(() => {
    if (nsLastPath !== null && nsLastPath !== pathname) nsInAppSteps += 1;
    nsLastPath = pathname;
  }, [pathname]);
  // kit 里 plum 是 --brand 的初始值（没有 data-accent），其余四个用 .m3[data-accent=…]。
  // 12-01 主色按账号保存：平时不在画框上写 data-accent，由根 layout 在 <html> 上直出账号的主色（features/account-appearance/cookie.ts；
  // 默认 indigo 也写、plum = 不写 → kit 初始 --brand）。只有显式传 accent（设计稿示例、色板预览）时才在画框上固定。
  const accentAttr = accent === undefined || accent === "plum" ? undefined : accent;
  return (
    <div className={`ns-root ${NS_FONT_CLASSES}${rootClass ? ` ${rootClass}` : ""}`}>
      <div className={`m3 norail refined dkB dkB2 f1 ns-d${frameClass ? ` ${frameClass}` : ""}`} data-accent={accentAttr} style={desktopStyle}>{desktop}</div>
      <div className="m3 norail refined f1 mw dkB dkB2 ns-m" data-accent={accentAttr}><NsCompactContext.Provider value>{mobile}</NsCompactContext.Provider></div>
    </div>
  );
}
