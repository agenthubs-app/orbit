// NS（新风格）イベント 一级页用到的手机组件，App 版。每个组件对应 kit/ns-mobile.css 里的同名类（注释里写类名），
// 数值 = 在 Chrome 里对 events-mobile.html 画板逐元素取 getComputedStyle（scripts/visual/ns-dump.mjs），不是目测。
// 通用的 .card / .avM / .mw-tool 在 ./components.tsx，.mw-sec / .card.mw-list .ch 在 ./home-components.tsx；这里只放本页新出现的类。
import type { ReactNode } from "react";
import { Image, StyleSheet, TextInput, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsAvatar, NsCard } from "./components";
import { NsRichText, NsSmallButton, type NsRichPart } from "./home-components";
import { NsText } from "./NsText";
import { createNsStyles } from "./theme";

const px = (n: number) => n as IconSize;

export interface NsCoverCardData {
  id: string;
  /** 封面图（可直接给 Image 的地址）；null = 只画 --well 底。 */
  cover: string | null;
  /** 「12月」 */
  month: string;
  /** 「6」 */
  day: string;
  title: string;
  /** 「12/6（土）18:30 · 勝どき」 */
  when: string;
  /** 封面右上的牌（参加予定 / 早割あと 2 日 / 終了）；null = 不画。 */
  badge: string | null;
  /** 第二行灰字（事实，数字粗体）；null = 不画这一行。 */
  facts: readonly NsRichPart[] | null;
  /** 「参加 48 名」；null = 左边空。 */
  count: string | null;
  /** 主催名；null = 右边空。 */
  host: string | null;
}

/** .card.mw-cover：大封面活动卡（封面 140 + 日期块 .dtc + 状态牌 .st；标题 18/26 · 两行 12/18 灰字 · .mw-line 参加人数 / 主催）。 */
export function NsCoverCard({ data, onPress, testID, alignHostToEnd = false }: { data: NsCoverCardData; onPress: () => void; testID?: string; alignHostToEnd?: boolean }) {
  const { s } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={data.title} onPress={onPress} style={s.cover}>
      <View style={s.clip}>
        <View style={s.cv}>
          {data.cover ? <Image source={{ uri: data.cover }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : null}
          <View style={s.dtc}>
            <NsText maxFontSizeMultiplier={1} style={s.dtcMonth}>{data.month}</NsText>
            <NsText maxFontSizeMultiplier={1} style={s.dtcDay}>{data.day}</NsText>
          </View>
          {data.badge ? <View style={s.st}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.stText}>{data.badge}</NsText></View> : null}
        </View>
        <View style={s.bd}>
          <NsText maxFontSizeMultiplier={1} style={s.title}>{data.title}</NsText>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.p}>{data.when}</NsText>
          {data.facts ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.p}><NsRichText parts={data.facts} boldStyle={s.pBold} /></NsText> : null}
          <View style={s.line}>
            <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.lineText}>{data.count ?? ""}</NsText>
            <View style={s.grow} />
            <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.lineText, s.shrink, alignHostToEnd && s.hostEnd]}>{data.host ?? ""}</NsText>
          </View>
        </View>
      </View>
    </UiPressable>
  );
}

/** .card > .ch（卡头只有标题，下边距 10）——URL で評価 卡。 */
export function NsTitledCard({ title, children, testID }: { title: string; children: ReactNode; testID?: string }) {
  const { s } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.tcard}>
      <View style={s.ch}><NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.chTitle}>{title}</NsText></View>
      <View style={s.stack}>{children}</View>
    </NsCard>
  );
}

/** .mw-inb：一行 = .inp（44 高浅灰输入框，左图标）+ .btnP（44 高主按钮）。 */
export function NsInputButton({ icon, placeholder, value, onChangeText, onSubmit, buttonLabel, busy = false, testID }: {
  icon: IconName; placeholder: string; value: string; onChangeText: (text: string) => void; onSubmit: () => void; buttonLabel: string; busy?: boolean; testID?: string;
}) {
  const { s, c } = useStyles();
  return (
    <View style={s.inb}>
      <View style={s.inp}>
        <Icon name={icon} size={px(14)} color={c.ink2} />
        {/* 设计稿的占位文字是墨色（.inp 没有 .ph），且「Peatix」「URL」等拉丁字母用 Inter：原生占位只能用一种字体，
            所以空着时把占位画成 NsText（Inter / Noto 逐字回退，同设计稿）叠在输入框上；输入框本身用 Noto（同 NsSearchToolbar）。 */}
        {value ? null : <View pointerEvents="none" style={s.ph}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.phText}>{placeholder}</NsText></View>}
        <TextInput testID={testID} value={value} onChangeText={onChangeText} onSubmitEditing={onSubmit}
          accessibilityLabel={placeholder} returnKeyType="go" autoCapitalize="none" autoCorrect={false} keyboardType="url" inputMode="url"
          maxFontSizeMultiplier={1} style={s.input} />
      </View>
      <UiPressable testID={testID ? `${testID}-submit` : undefined} accessibilityRole="button" accessibilityLabel={buttonLabel} accessibilityState={{ busy }} onPress={onSubmit} style={s.btnP}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.btnPText}>{buttonLabel}</NsText>
      </UiPressable>
    </View>
  );
}

/** .mw-note（卡里不缩进的一行 12/18 灰字）。 */
export function NsCardNote({ text }: { text: string }) {
  const { s } = useStyles();
  return <NsText maxFontSizeMultiplier={1} style={s.note}>{text}</NsText>;
}

/** .mw-smp：「这里以后长这样」的淡色示例（不可点）。 */
export function NsSample({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.smp}>{children}</View>;
}

/** .mw-row（头像 · 名字 / 一句灰字 · 右 ›）——フォロー中の主催 一行。sample = 示例行（头像浅灰底）。seed = 人像头像（主办方 "user:<ID>"）。 */
export function NsLinkRow({ initial, seed, title, sub, onPress, sample = false, testID }: {
  initial: string; seed?: string | undefined; title: string; sub: string; onPress?: (() => void) | undefined; sample?: boolean; testID?: string;
}) {
  const { s, c } = useStyles();
  const body = (
    <>
      <NsAvatar text={initial} seed={seed} well={sample} />
      <View style={s.rowMain}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowTitle}>{title}</NsText>
        <View style={s.rowSub}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small}>{sub}</NsText></View>
      </View>
      <Icon name="right" size={px(14)} color={c.ink2} />
    </>
  );
  return onPress
    ? <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={s.row}>{body}</UiPressable>
    : <View testID={testID} style={s.row}>{body}</View>;
}

/** 该当なし：.mw-empty（图标 · 一句粗体 · 一句灰字）+ 「条件を広げると」各一行（.mw-ic · 文字 / +n件 · .btn3.xs）。
 *  events-detail-mobile「探す · 該当なし」画板的同款（一级页画板里没有；与 Web NS 同结构）。 */
export function NsEventsEmpty({ title, hint, widen }: {
  title: string; hint?: string | undefined;
  widen: readonly { key: string; icon: IconName; label: string; extra: string; action: string; onPress: () => void }[];
}) {
  const { s, c } = useStyles();
  return (
    <NsCard testID="ns-events-empty" style={s.tcard}>
      <View style={s.empty}>
        <View style={s.ic}><Icon name="search" size={px(16)} color={c.ink2} /></View>
        <NsText maxFontSizeMultiplier={1} style={s.emptyTitle}>{title}</NsText>
        {hint ? <NsText maxFontSizeMultiplier={1} style={s.small}>{hint}</NsText> : null}
      </View>
      {widen.map((w) => (
        <View key={w.key} style={s.row}>
          <View style={s.ic}><Icon name={w.icon} size={px(16)} color={c.ink2} /></View>
          <View style={s.rowMain}>
            <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowTitle}>{w.label}</NsText>
            <View style={s.rowSub}><NsText maxFontSizeMultiplier={1} style={s.small}>{w.extra}</NsText></View>
          </View>
          <NsSmallButton testID={`ns-events-widen-${w.key}`} label={w.action} onPress={w.onPress} />
        </View>
      ))}
    </NsCard>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  // --lift 的顶部白高光 Chrome 画在封面下面（看不见），iOS 的 inset 阴影画在子视图上面——c.lift 本来就不含这层（见 tokens.ts）。
  cover: { borderRadius: 16, backgroundColor: c.card, boxShadow: c.lift },
  clip: { borderRadius: 16, overflow: "hidden" },
  cv: { height: 140, backgroundColor: c.well },
  // .dtc：左上 12，最小宽 40，内边距 3 6 4，圆角 8，卡面色底（深色画板月份字 = 主色）。
  dtc: { position: "absolute", left: 12, top: 12, minWidth: 40, alignItems: "center", paddingTop: 3, paddingHorizontal: 6, paddingBottom: 4, borderRadius: 8, backgroundColor: c.card },
  dtcMonth: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 14, fontWeight: "600" },
  // .dtc b：Inter 18/22（画板实测「11」宽 15.2 = 比例数字，没开 tnum）。
  dtcDay: { color: c.ink, fontSize: 18, lineHeight: 22, fontWeight: "600" },
  // .st：右上 12，22 高，左右 8，圆角 6，深色半透明牌（浅 / 深一样）。
  st: { position: "absolute", right: 12, top: 12, height: 22, paddingHorizontal: 8, borderRadius: 6, justifyContent: "center", backgroundColor: "rgba(20, 18, 24, 0.66)" },
  stText: { color: "#FFFFFF", fontSize: 12, lineHeight: 20, fontWeight: "600" },
  bd: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14, gap: 6 },
  title: { color: c.ink, fontSize: 18, lineHeight: 26, fontWeight: "600" },
  p: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  pBold: { color: c.ink, fontWeight: "600" },
  // .mw-line：28 高、居中、间距 8，12 灰字。
  line: { flexDirection: "row", alignItems: "center", gap: 8, height: 28 },
  // Keep the CSS right edge when TextKit rounds an intrinsic text frame up.
  hostEnd: { textAlign: "right" },
  lineText: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  tcard: { paddingVertical: 12, paddingHorizontal: 14 },
  // .ch 31 高、标题居中落在 5.5：Chrome 取整到 6（同 NsListCard）。下边距 10。
  ch: { flexDirection: "row", alignItems: "flex-start", height: 31, marginBottom: 10 },
  chTitle: { color: dark ? "#FFFFFF" : c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", marginTop: 6 },
  stack: { gap: 10 },
  inb: { flexDirection: "row", alignItems: "center", gap: 8, height: 44 },
  inp: { flex: 1, height: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well },
  // 原生输入框按 Noto 的 ascent / descent 垂直居中，设计稿 14/20 的基线按 Inter 支柱：上移 4/3pt（同 NsSearchToolbar）。
  input: { flex: 1, height: 44, padding: 0, color: c.ink, fontSize: 14, fontFamily: "NotoSansJP-Regular", transform: [{ translateY: -4 / 3 }] },
  // 占位：.inp 左内边距 14 + 图标 14 + 间距 8 = 36；14/20 居中在 44 里（上 12）。
  ph: { position: "absolute", left: 36, right: 14, top: 12, height: 20 },
  phText: { color: c.ink, fontSize: 14, lineHeight: 20 },
  btnP: { height: 44, paddingHorizontal: 16, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.acc },
  // 深色主色三分法：填色上一律白字。
  btnPText: { color: "#FFFFFF", fontSize: 14, lineHeight: 20, fontWeight: "600" },
  note: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  smp: { opacity: 0.45 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, minHeight: 60 },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  rowSub: { flexDirection: "row", alignItems: "center", height: 20 },
  small: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  empty: { alignItems: "center", gap: 4, paddingVertical: 12 },
  emptyTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  ic: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
}));
