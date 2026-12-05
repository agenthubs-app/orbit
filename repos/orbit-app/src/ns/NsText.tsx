// NS 文字：和设计稿同款字体（11-30 用户定：App 内置 Inter + Noto Sans JP / SC，不再用系统字）。
// 设计稿字体栈「Inter, Noto Sans JP」在 Chrome 里逐字回退：Inter 有的字符用 Inter，没有的用 Noto。
// 这里按 Inter 的 cmap（inter-coverage.ts）把字符串拆成段，每段指定字面；中文界面的 Noto 用 SC。
// 字重只有 400 / 600（字面里已带粗细，fontWeight 置 normal，不再叠合成粗体）。
// 相邻全角标点的半角挤压沿用 UiText 的 trimmedPunctuation（= Chrome text-spacing-trim）。
import { Children, Fragment, isValidElement, useRef, useState, type ReactNode } from "react";
import {
  Platform, StyleSheet, Text as RNText, useWindowDimensions,
  type LayoutChangeEvent, type LayoutRectangle, type TextLayoutEvent, type TextProps, type TextStyle,
} from "react-native";

import { trimmedPunctuation, UI_TEXT_MAX_FONT_SCALE } from "../components/ui/Text";
import { useOrbitLocale } from "../i18n/OrbitLocaleContext";
import { interHas } from "./inter-coverage";
import { ellipsisBoundaries, nextEllipsisProbe, takeTextPrefix, type EllipsisProbe } from "./ns-text-ellipsis";
import { nsFont } from "./tokens";
export { useNsFontsReady } from "./fonts";

const NOTO = {
  ja: { regular: "NotoSansJP-Regular", semibold: "NotoSansJP-SemiBold" },
  zh: { regular: "NotoSansSC-Regular", semibold: "NotoSansSC-SemiBold" },
} as const;



const COLON_LIKE = new Set(["：", "；"]); // ：；
const OPENING_BRACKETS = new Set([..."「『（【〔［｛〈《"]); // 「『（【〔［｛〈《（与 UiText 的 OPENING 相同）

const semibold = (weight: TextStyle["fontWeight"]) => String(weight ?? "400") === "600";

export type NsRichPart = { b: string } | { t: string };
type RichTextProps = { parts: readonly NsRichPart[]; boldStyle: object };

function richRuns({ parts, boldStyle }: RichTextProps) {
  return parts.map((part, index) => ("b" in part
    ? <NsText key={index} style={boldStyle}>{part.b}</NsText>
    : <NsText key={index}>{part.t}</NsText>));
}

export function NsRichText(props: RichTextProps) {
  return <>{richRuns(props)}</>;
}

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
    // 「：「」「；「」：Noto Sans JP 的全角冒号 / 分号字形居中，Chrome 的 text-spacing-trim 把它们当普通字、不与后面的开括号挤压
    // （G1「根拠：「代表取締役」」、C5「例：「営業は…」」3x 实测都差半个字宽）。Noto Sans SC 的冒号靠左，按标点挤压，所以只在非中文时去掉。
    if (language !== "zh") for (const i of [...trimmed]) if (COLON_LIKE.has(text[i]!) && OPENING_BRACKETS.has(text[i + 1]!)) trimmed.delete(i);
    const halfOpenAt = new Set<number>();
    for (const i of trimmed) {
      const here = text.codePointAt(i)!;
      const next = i + String.fromCodePoint(here).length;
      if (text[next] === "\u300c" && interHas(here)) halfOpenAt.add(next);
    }
    const parts: ReactNode[] = [];
    let run = "";
    let runInter: boolean | null = null;
    let at = 0;
    const flush = () => {
      if (run) parts.push(<RNText key={at} style={runInter ? inter : noto}>{run}</RNText>);
      run = "";
    };
    let index = 0;
    for (const raw of text) {
      // 「· + 「」之类：Chrome 的挤压 = 对「「」开 OpenType halt（左半格去掉、字形左移半格）。原做法是在前一个字上加负字距，
      // 但前一个字是 Inter 的窄字（· 3.67pt）时 CoreText 把负字距截到字宽，少移 2.33pt、整段折行跟着变。
      // 这时改用半角形「｢」（U+FF62）：Noto Sans JP / SC 里它与 halt 后的「「」逐像素相同（Chrome 实测 2026-11-30），前一个字不再加字距。
      const halfOpen = raw === "\u300c" && halfOpenAt.has(index);
      const ch = halfOpen ? "\uff62" : raw;
      const isInter = !halfOpen && interHas(ch.codePointAt(0)!);
      if (trimmed.has(index) && !halfOpenAt.has(index + raw.length)) {
        flush();
        parts.push(<RNText key={`${index}t`} style={[isInter ? inter : noto, { letterSpacing: trimSpacing }]}>{ch}</RNText>);
        runInter = null;
      } else {
        if (runInter !== null && runInter !== isInter) flush();
        if (!run) at = index;
        runInter = isInter;
        run += ch;
      }
      index += raw.length;
    }
    flush();
    return parts;
  };
  const renderRuns = (nodes: ReactNode) => Children.map(nodes, (child) =>
    typeof child === "string" || typeof child === "number" ? split(String(child)) : child);
  const nativeProps: TextProps = { ...props, lineBreakStrategyIOS, maxFontSizeMultiplier, style: [style, inter] };
  const limit = props.numberOfLines ?? 0;
  if (Platform.OS === "ios" && limit > 0 && (!props.ellipsizeMode || props.ellipsizeMode === "tail") && !props.adjustsFontSizeToFit) {
    const inline = Children.toArray(children).flatMap<ReactNode>(child =>
      isValidElement<RichTextProps>(child) && child.type === NsRichText ? richRuns(child.props) : [child]);
    const text = inlineContent(inline);
    if (text) {
      // CSS places the overflow marker independently of the preceding glyph.
      // An explicit kern value keeps TextKit from shaping that pair together.
      return <MeasuredTail nativeProps={nativeProps} limit={limit} text={text} nodes={inline}
        renderRuns={renderRuns} fontKey={JSON.stringify([language, flat.fontSize, flat.lineHeight, flat.letterSpacing, flat.fontVariant, inter.fontFamily, inlineStyles(inline)])}
        token={<RNText style={[inter, { letterSpacing: flat.letterSpacing ?? 0 }]}>{"\u2026"}</RNText>} />;
    }
  }
  return <RNText {...nativeProps}>{renderRuns(children)}</RNText>;
}

function inlineContent(nodes: ReactNode): string | null {
  let text = "";
  for (const child of Children.toArray(nodes)) {
    if (typeof child === "string" || typeof child === "number") {
      text += child;
      continue;
    }
    if (!isValidElement<TextProps>(child) || (child.type !== NsText && child.type !== RNText && child.type !== Fragment)) return null;
    const content = inlineContent(child.props.children);
    if (content === null) return null;
    text += content;
  }
  return text;
}

function inlineStyles(nodes: ReactNode): unknown[] {
  return Children.toArray(nodes).flatMap(child => isValidElement<TextProps>(child)
    ? [[StyleSheet.flatten(child.props.style), inlineStyles(child.props.children)]]
    : []);
}

type Resolution = { kind: "full" } | { kind: "tail"; end: number | null };
type TailProps = {
  nativeProps: TextProps;
  limit: number;
  text: string;
  nodes: ReactNode;
  renderRuns: (nodes: ReactNode) => ReactNode;
  fontKey: string;
  token: ReactNode;
};

function MeasuredTail({ nativeProps, limit, text, nodes, renderRuns, fontKey, token }: TailProps) {
  const { fontScale } = useWindowDimensions();
  const [frame, setFrame] = useState<LayoutRectangle | null>(null);
  const [measured, setMeasured] = useState<{ key: string; result: Resolution } | null>(null);
  const { style, onLayout, onTextLayout, ...rest } = nativeProps;
  const key = JSON.stringify([text, frame?.width, fontKey, fontScale, limit, nativeProps.lineBreakStrategyIOS, nativeProps.allowFontScaling, nativeProps.maxFontSizeMultiplier]);
  const activeKey = useRef(key);
  activeKey.current = key;
  const result = measured?.key === key ? measured.result : null;
  const handleLayout = (event: LayoutChangeEvent) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    setFrame(previous => previous?.x === x && previous.y === y && previous.width === width && previous.height === height
      ? previous : { x, y, width, height });
    onLayout?.(event);
  };
  // The original Text remains in flow to preserve Yoga's sizing and baseline.
  // Only the fitted text is painted, using the original native frame.
  const hidden = result?.kind !== "full";
  const preview = (end: number | null) => end === null ? null : <>{renderRuns(takeTextPrefix(nodes, end))}{token}</>;
  return <>
    <RNText {...rest} onLayout={handleLayout}
      {...(hidden ? { accessible: false, "aria-hidden": true, testID: undefined } : { onTextLayout })}
      style={[style, hidden && styles.hidden]}>
      {renderRuns(nodes)}
    </RNText>
    {frame && result?.kind === "tail" ? (
      <RNText {...rest} accessibilityLabel={rest.accessibilityLabel ?? text} ellipsizeMode="clip" onTextLayout={onTextLayout}
        style={[style, styles.absolute, { left: frame.x, top: frame.y, width: frame.width, height: frame.height }]}>
        {preview(result.end)}
      </RNText>
    ) : null}
    {frame && frame.width > 0 && !result ? (
      <TextProbe key={key} nativeProps={nativeProps} width={frame.width} text={text} limit={limit}
        full={renderRuns(nodes)} preview={preview} onResolve={(next) => {
          if (activeKey.current === key) setMeasured({ key, result: next });
        }} />
    ) : null}
  </>;
}

function TextProbe({ nativeProps, width, text, limit, full, preview, onResolve }: {
  nativeProps: TextProps;
  width: number;
  text: string;
  limit: number;
  full: ReactNode;
  preview: (end: number) => ReactNode;
  onResolve: (result: Resolution) => void;
}) {
  const [probe, setProbe] = useState<Extract<EllipsisProbe, { kind: "measure" }> | null>(null);
  const [ends] = useState(() => ellipsisBoundaries(text));
  const end = probe ? ends[probe.index]! : null;
  const measure = (event: TextLayoutEvent) => {
    const lines = event.nativeEvent.lines;
    const length = end === null ? text.length : end + 1;
    const fits = lines.length <= limit && lines.reduce((sum, line) => sum + line.text.length, 0) >= length &&
      lines.every(line => line.width <= width + 0.01);
    if (!probe && fits) {
      onResolve({ kind: "full" });
      return;
    }
    const next = probe ? nextEllipsisProbe(probe, fits)
      : nextEllipsisProbe({ low: 0, high: ends.length - 2, best: null });
    if (next.kind === "done") onResolve({ kind: "tail", end: next.index === null ? null : ends[next.index]! });
    else setProbe(next);
  };
  return <RNText key={end ?? "full"} accessible={false} aria-hidden numberOfLines={0}
    allowFontScaling={nativeProps.allowFontScaling} maxFontSizeMultiplier={nativeProps.maxFontSizeMultiplier}
    lineBreakStrategyIOS={nativeProps.lineBreakStrategyIOS} onTextLayout={measure}
    style={[nativeProps.style, styles.absolute, styles.hidden, { left: 0, top: 0, width, height: undefined, transform: undefined }]}>
    {end === null ? full : preview(end)}
  </RNText>;
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  absolute: {
    position: "absolute",
    start: undefined, end: undefined, right: undefined, bottom: undefined,
    margin: 0, marginHorizontal: 0, marginVertical: 0, marginTop: 0, marginBottom: 0,
    marginLeft: 0, marginRight: 0, marginStart: 0, marginEnd: 0,
    minWidth: 0, minHeight: 0, maxWidth: undefined, maxHeight: undefined,
  },
});
