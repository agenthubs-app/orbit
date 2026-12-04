// A2: kit/ns-mobile.css values, extracted from network-detail-mobile.html 1–8.
import type { ReactNode } from "react";
import { StyleSheet, View, Text as NativeText, type TextProps, type StyleProp, type TextStyle } from "react-native";
import { UiPressable } from "../components/ui/Pressable";
import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import Svg, { Circle, Path, Rect } from "../components/ui/svg";
import { NsText } from "./NsText";
import { NsCard, NsTag } from "./components";
import { interHas } from "./inter-coverage";
import { nsFont } from "./tokens";
import { NsHuman, nsAvatarPick } from "./human";
import { createNsStyles } from "./theme";
import { analysisText, AX } from "./pages/network-analysis/ns-network-analysis-model";
import type { NsAnalysisBar, NsAnalysisPerson, NsMsg } from "./pages/network-analysis/ns-network-analysis-types";
import { useOrbitLocale } from "../i18n/OrbitLocaleContext";

export function useAnalysisText() { const { language } = useOrbitLocale(); return (value: NsMsg | null | undefined, p?: Record<string, string | number>) => analysisText(value, language, p); }
export function AnalysisText({ children, small = false, muted = false, bold = false, style, lines, lineBreakStrategyIOS }: { children: ReactNode; small?: boolean; muted?: boolean; bold?: boolean; style?: StyleProp<TextStyle>; lines?: number; lineBreakStrategyIOS?: TextProps["lineBreakStrategyIOS"] }) {
  const { s } = useAnalysisStyles();
  return <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS={lineBreakStrategyIOS ?? "none"} {...(lines ? { numberOfLines: lines } : {})} style={[s.text, small && s.small, muted && s.muted, bold && s.bold, style]}>{children}</NsText>;
}
/** The design's Inter,sans-serif resolves Japanese to HiraKakuProN-W6 (CDP verified). */
export function AnalysisSystemText({ children, style }: { children: string; style: StyleProp<TextStyle> }) {
  const { language } = useOrbitLocale();
  const runs: { text: string; inter: boolean }[] = [];
  for (const char of children) {
    const inter = interHas(char.codePointAt(0)!); const previous = runs.at(-1);
    if (previous?.inter === inter) previous.text += char; else runs.push({ text: char, inter });
  }
  return <NsText maxFontSizeMultiplier={1} style={style}>{runs.map((run, index) => <NativeText key={index} style={run.inter ? { fontFamily: nsFont.semibold, fontWeight: "normal" } : { fontFamily: language === "zh" ? "PingFangSC-Semibold" : "HiraKakuProN-W6", fontWeight: "normal" }}>{run.text}</NativeText>)}</NsText>;
}
export function AnalysisRich({ text, style }: { text: string; style?: StyleProp<TextStyle> }) { return <AnalysisText style={style}>{text.split("**").map((part, i) => i % 2 ? <NsText key={i} style={{ fontWeight: "600", ...(/^[\d.,%]+$/u.test(part) ? { fontVariant: ["tabular-nums"] as TextStyle["fontVariant"], letterSpacing: -0.02 * (StyleSheet.flatten(style)?.fontSize ?? 14) } : {}) }}>{part}</NsText> : part)}</AnalysisText>; }
export function AnalysisCard({ title, hint, badge, list = false, children, footer, numericHint = false }: { title?: string | undefined; hint?: string | undefined; numericHint?: boolean; badge?: ReactNode; list?: boolean; children: ReactNode; footer?: ReactNode }) {
  const { s, c, dark } = useAnalysisStyles(); return <NsCard style={s.card}>{title ? <View style={[s.ch, list && s.chList]}><AnalysisText bold style={{ color: dark ? "#FFFFFF" : c.ink, transform: [{ translateY: 2 / 3 }] }}>{title}</AnalysisText>{badge}<View style={s.grow} />{hint ? numericHint ? <AnalysisSystemText style={[s.text, s.small, { fontWeight: "600", letterSpacing: -0.24, fontVariant: ["tabular-nums"], transform: [{ translateY: 2 / 3 }, { translateX: 1 / 3 }] }]}>{hint}</AnalysisSystemText> : <AnalysisText small style={{ transform: [{ translateY: 2 / 3 }, { translateX: 1 / 3 }] }}>{hint}</AnalysisText> : null}</View> : null}{children}{footer}</NsCard>;
}
export function AnalysisButton({ label, onPress, icon, primary = false, flat = false, soft = false, brand = false, large = false, raisedPrimary = false, disabled = false, testID }: { label: string; onPress?: (() => void) | undefined; icon?: IconName | undefined; primary?: boolean; flat?: boolean; soft?: boolean; brand?: boolean; large?: boolean; raisedPrimary?: boolean; disabled?: boolean; testID?: string }) {
  const { s, c, dark } = useAnalysisStyles(); const color = primary ? "#FFFFFF" : brand ? c.acc : soft ? (dark ? c.acc : c.accInk) : c.ink;
  return <UiPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled || !onPress} onPress={event => { event.stopPropagation(); onPress?.(); }} testID={testID} style={[s.button, flat && s.flatButton, soft && s.softButton, primary && s.primaryButton, raisedPrimary && { boxShadow: c.primaryShadow ?? "none" }, large && s.largeButton, disabled && { opacity: 0.5 }]}>{icon ? <Icon name={icon} size={(large ? 15 : 12) as IconSize} color={color} /> : null}<AnalysisText bold style={{ color, fontSize: large ? 14 : 12, transform: !large && [...label].every(char => interHas(char.codePointAt(0)!)) ? [{ translateX: 1 / 3 }] : [] }}>{label}</AnalysisText></UiPressable>;
}
export function AnalysisButtons({ children }: { children: ReactNode }) { const { s } = useAnalysisStyles(); return <View style={s.buttons}>{children}</View>; }
export function AnalysisNote({ children, icon = "flag" }: { children: ReactNode; icon?: IconName }) { const { s, c } = useAnalysisStyles(); return <View style={s.note}><View style={{ marginTop: 2 }}><Icon name={icon} size={13 as IconSize} color={c.ink2} /></View><AnalysisText small muted style={{ lineHeight: 18, flex: 1 }}>{children}</AnalysisText></View>; }
export function AnalysisBars({ bars, max, onPick, percent = false }: { bars: NsAnalysisBar[]; max: number; onPick?: ((bar: NsAnalysisBar) => void) | undefined; percent?: boolean }) {
  const { s, c } = useAnalysisStyles(); const t = useAnalysisText();
  return <View style={s.bars}>{bars.map(b => <UiPressable key={b.key} accessibilityRole="button" accessibilityLabel={`${t(b.label)} ${b.n}${percent ? "%" : ""}`} disabled={!onPick || !b.href} onPress={() => onPick?.(b)} style={s.barRow}><AnalysisText small muted={Boolean(b.kind)} style={s.barLabel}>{t(b.label)}</AnalysisText><View style={s.track}><View style={[s.fill, { width: `${Math.max(b.n / Math.max(1, max) * 100, b.n ? 3 : 0)}%`, backgroundColor: b.kind ? c.ink4 : b.plan ? c.acc : c.acc2 }]} /></View><AnalysisText bold style={s.barNumber}>{`${b.n}${percent ? "%" : ""}`}</AnalysisText></UiPressable>)}</View>;
}
export function AnalysisPips({ have, want }: { have: number; want: number }) { const { s, c } = useAnalysisStyles(); const count = Math.min(40, Math.max(0, want)); return <View style={s.pips}>{Array.from({ length: count }, (_, k) => <View key={k} style={[s.pip, { backgroundColor: k < Math.round(Math.min(have, want) / Math.max(1, want) * count) ? c.acc : c.well }]} />)}</View>; }
export function AnalysisAvatar({ initial, seed, size = 32 }: { initial: string; seed?: string | undefined; size?: number }) { const [i, b] = nsAvatarPick(initial, seed, false); return <NsHuman i={i} b={b} size={size} />; }
export function AnalysisPerson({ person, onOpen, action, insight = false }: { person: NsAnalysisPerson; onOpen?: ((id: string) => void) | undefined; action?: ReactNode; insight?: boolean }) {
  const { s, c } = useAnalysisStyles(); const t = useAnalysisText(); const next = insight && person.next ? t(AX.nextPrefix, { s: t(person.next) }) : null; const inlineMeta = Boolean(person.org || insight && person.tier);
  // CSS's 12px inline metadata expands the title box to 21px; its glyph baseline stays put.
  return <UiPressable accessibilityRole="button" accessibilityLabel={person.name} disabled={!person.id || !onOpen} onPress={() => person.id && onOpen?.(person.id)} testID={`analysis-person-${person.id}`} style={s.person}>
    <AnalysisAvatar initial={person.initial} seed={person.id ?? undefined} /><View style={s.grow}><View style={{ minHeight: inlineMeta ? 21 : 20 }}><AnalysisText bold lines={1}>{person.name}{inlineMeta ? " " : null}{inlineMeta ? <NsText style={s.smallOrg}>{`${person.org}${insight && person.tier ? ` · ${t(person.tier)}` : ""}`}</NsText> : null}</AnalysisText></View>
      <View style={s.personSub}>{person.tag ? <NsTag label={t(person.tag)} tone={person.tagKind === "ask" || person.tagKind === "offer" ? "plain" : person.tagKind} /> : null}<AnalysisText small muted={!person.strong} bold={person.strong ?? false} lines={1} style={{ flexShrink: 1, lineHeight: 20 }}>{next ?? t(person.line ?? person.tier)}</AnalysisText></View></View>
    {action ?? (insight ? <Icon name="right" size={14 as IconSize} color={c.ink3} /> : person.touch ? <View style={s.touch}><AnalysisText bold style={{ transform: [{ translateX: 1 / 3 }] }}>{t(person.touch.when)}</AnalysisText><AnalysisText small muted style={{ lineHeight: 20 }}>{t(person.touch.how)}</AnalysisText></View> : null)}
  </UiPressable>;
}
export function AnalysisObservations({ rows, onOpen }: { rows: { text: NsMsg; basis: NsMsg; people?: { id: string; name: string }[] }[]; onOpen?: ((id: string) => void) | undefined }) {
  const { s, c, dark } = useAnalysisStyles(); const t = useAnalysisText(); return <View style={s.observations}>{rows.map((o, k) => <View key={k} style={s.observation}><View style={s.numberCircle}><AnalysisText small bold style={{ color: dark ? c.acc : c.accInk, transform: [{ translateY: 2 / 3 }] }}>{k + 1}</AnalysisText></View><View style={s.grow}><AnalysisRich text={t(o.text)} />{t(o.basis) ? <AnalysisText small muted style={{ lineHeight: 18 }}>{`${t(AX.basis)}${t(o.basis).replace(new RegExp(`^${t(AX.basis)}`), "")}`}</AnalysisText> : null}{o.people?.map(p => <NsText key={p.id} style={[s.small, { color: c.accInk }]} onPress={() => onOpen?.(p.id)}>{p.name}</NsText>)}</View></View>)}</View>;
}
export const useAnalysisStyles = createNsStyles((c, dark) => StyleSheet.create({
  text: { color: c.ink, fontSize: 14, lineHeight: 20 }, small: { fontSize: 12, lineHeight: 20 }, muted: { color: c.ink2 }, bold: { fontWeight: "600" }, grow: { flex: 1, minWidth: 0 },
  card: { paddingHorizontal: 14, paddingVertical: 12 }, ch: { flexDirection: "row", alignItems: "center", gap: 8, height: 31, marginBottom: 10 }, chList: { marginBottom: 2 },
  stack: { gap: 10 }, stackLarge: { gap: 14 }, stackSmall: { gap: 6 }, row: { flexDirection: "row", alignItems: "center", gap: 8 },
  buttons: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 12 },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, height: 24, borderRadius: 6, paddingHorizontal: 8, backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  flatButton: { boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}`, backgroundColor: dark ? "transparent" : c.card }, softButton: { backgroundColor: dark ? c.ctlBg : c.accSoft, boxShadow: dark ? c.liftSm : "none" }, primaryButton: { backgroundColor: c.acc, boxShadow: "none" }, largeButton: { height: 36, paddingHorizontal: 14, borderRadius: 8, gap: 6 },
  note: { flexDirection: "row", alignItems: "flex-start", gap: 6 }, bars: { gap: 2 }, barRow: { height: 32, flexDirection: "row", alignItems: "center", gap: 8 }, barLabel: { width: 84 }, barNumber: { width: 32, textAlign: "right", lineHeight: 20, transform: [{ translateY: 2 / 3 }] }, track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: c.well }, fill: { height: 8, borderRadius: 4 },
  pips: { flexDirection: "row", gap: 3, height: 6 }, pip: { flex: 1, borderRadius: 3 },
  person: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, paddingVertical: 9 }, personSub: { marginTop: 2, flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 }, smallOrg: { color: c.ink2, fontSize: 12, fontWeight: "400" }, touch: { gap: 1, alignItems: "flex-end" },
  observations: { gap: 8 }, observation: { flexDirection: "row", alignItems: "flex-start", gap: 10 }, numberCircle: { width: 24, height: 24, borderRadius: 12, boxShadow: `inset 0 0 0 1.5px ${c.acc}`, alignItems: "center", justifyContent: "center" },
}));

/** Icons present in the page's design extension but absent from the generated shared catalogue. */
export function AnalysisPageIcon({ name, size = 15, color }: { name: "mobile" | "alert" | "wallet" | "building"; size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">{name === "wallet" ? <><Path d="M4 7.5a2 2 0 0 1 2-2h11v3" /><Rect x={4} y={8.5} width={16.5} height={11} rx={2.5} /><Circle cx={16} cy={14} r={1.2} fill={color} /></> : name === "building" ? <Path d="M5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 15 5v15.5M15 9.5h3.5A1.5 1.5 0 0 1 20 11v9.5M3.5 20.5h17M8.5 7.5h3M8.5 11h3M8.5 14.5h3" /> : name === "mobile" ? <><Rect x={7} y={2.5} width={10} height={19} rx={2.5} /><Path d="M11 18.5h2" /></> : <><Path d="M12 4.5 20.5 19h-17Z" /><Path d="M12 10v4M12 16.8v.2" /></>}</Svg>;
}
