// NS 文字：和设计稿同款字体（11-30 用户定：App 内置 Inter + Noto Sans JP / SC，不再用系统字）。
// 设计稿字体栈「Inter, Noto Sans JP」在 Chrome 里逐字回退：Inter 有的字符用 Inter，没有的用 Noto。
// 这里按 Inter 的 cmap（inter-coverage.ts）把字符串拆成段，每段指定字面；中文界面的 Noto 用 SC。
// 字重只有 400 / 600（字面里已带粗细，fontWeight 置 normal，不再叠合成粗体）。
// 相邻全角标点的半角挤压沿用 UiText 的 trimmedPunctuation（= Chrome text-spacing-trim）。
import { Children, type ReactNode } from "react";
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from "react-native";

import { trimmedPunctuation, UI_TEXT_MAX_FONT_SCALE } from "../components/ui/Text";
import { useOrbitLocale } from "../i18n/OrbitLocaleContext";
import { interHas } from "./inter-coverage";
import { nsFont } from "./tokens";
export { useNsFontsReady } from "./fonts";

const NOTO = {
  ja: { regular: "NotoSansJP-Regular", semibold: "NotoSansJP-SemiBold" },
  zh: { regular: "NotoSansSC-Regular", semibold: "NotoSansSC-SemiBold" },
} as const;



const semibold = (weight: TextStyle["fontWeight"]) => String(weight ?? "400") === "600";

export function NsText({ style, children, lineBreakStrategyIOS = "standard", maxFontSizeMultiplier = UI_TEXT_MAX_FONT_SCALE, ...props }: TextProps) {
  const { language } = useOrbitLocale();
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  const bold = semibold(flat.fontWeight);
  const inter = { fontFamily: bold ? nsFont.semibold : nsFont.regular, fontWeight: "normal" } as const;
  const notoSet = language === "zh" ? NOTO.zh : NOTO.ja;
  const noto = { fontFamily: bold ? notoSet.semibold : notoSet.regular, fontWeight: "normal" } as const;
  const trimSpacing = (flat.letterSpacing ?? 0) - (flat.fontSize ?? 14) / 2;
  const split = (text: string): ReactNode[] => {
    const trimmed = trimmedPunctuation(text);
    const parts: ReactNode[] = [];
    let run = "";
    let runInter: boolean | null = null;
    let at = 0;
    const flush = () => {
      if (run) parts.push(<RNText key={at} style={runInter ? inter : noto}>{run}</RNText>);
      run = "";
    };
    let index = 0;
    for (const ch of text) {
      const isInter = interHas(ch.codePointAt(0)!);
      if (trimmed.has(index)) {
        flush();
        parts.push(<RNText key={`${index}t`} style={[isInter ? inter : noto, { letterSpacing: trimSpacing }]}>{ch}</RNText>);
        runInter = null;
      } else {
        if (runInter !== null && runInter !== isInter) flush();
        if (!run) at = index;
        runInter = isInter;
        run += ch;
      }
      index += ch.length;
    }
    flush();
    return parts;
  };
  return (
    <RNText lineBreakStrategyIOS={lineBreakStrategyIOS} maxFontSizeMultiplier={maxFontSizeMultiplier} {...props} style={[style, inter]}>
      {Children.map(children, (child) => (typeof child === "string" ? split(child) : typeof child === "number" ? split(String(child)) : child))}
    </RNText>
  );
}
