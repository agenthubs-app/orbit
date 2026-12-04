// 面談の詳細 · 新风格（overlays-settings-mobile.html 画板 79 詳細 / 80 動かす / 81 キャンセル；Web = orbit-ns/settings/meeting/NsMeetingScreen）。
// 只画 MdVm；数据从哪来由调用方定（showcase = fixtures/ns-meeting-detail-mobile，真实页 = NsMeetingDetailScreen）。
// 某块没有数据（vm 里为 null）就整块不画，不编造。
import { type ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsButton, NsButtonRow, NsSheet } from "../../controls";
import { interHas } from "../../inter-coverage";
import { NsTag } from "../../components";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsText } from "../../NsText";
import { ObChip, ObFrame, ObText } from "../../onboarding-components";
import { createNsStyles } from "../../theme";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MdVm } from "./meeting-detail-model";

const px = (n: number) => n as IconSize;

export interface MdActs {
  back: () => void; keep: () => void; move: () => void; copy: () => void; join: () => void; redo: () => void; cancel: () => void; edit: () => void;
  closeSheet: () => void; pickDay: (day: number) => void; pickTime: (time: string) => void; removePick: (id: string) => void; propose: () => void;
  cancelOnly: () => void; cancelAndDraft: () => void;
}
export const MD_NOOP: MdActs = {
  back: () => {}, keep: () => {}, move: () => {}, copy: () => {}, join: () => {}, redo: () => {}, cancel: () => {}, edit: () => {},
  closeSheet: () => {}, pickDay: () => {}, pickTime: () => {}, removePick: () => {}, propose: () => {}, cancelOnly: () => {}, cancelAndDraft: () => {},
};

export function NsMeetingDetailView({ vm, acts, y = 0, sheet = null }: { vm: MdVm; acts: MdActs; y?: number; sheet?: "move" | "cancel" | null }) {
  const { s, c, dark } = useStyles();
  const c2 = vm.copy;
  return (
    <>
      <ObFrame y={y} testID="meeting-detail"
        footer={(
          <View style={s.bar}>
            <UiPressable accessibilityRole="button" accessibilityLabel={c2.cancel} onPress={acts.cancel} pressedScale={1} style={[s.btnS, s.grow]} testID="meeting-detail-cancel"><ObText strong>{c2.cancel}</ObText></UiPressable>
            <UiPressable accessibilityRole="button" accessibilityLabel={c2.edit} onPress={acts.edit} pressedScale={1} style={[s.btnS, s.grow]} testID="meeting-detail-edit"><Icon name="pen" size={px(15)} color={c.ink} /><ObText strong>{c2.edit}</ObText></UiPressable>
          </View>
        )}>
        <View style={s.nav}>
          <UiPressable accessibilityRole="button" accessibilityLabel={c2.back} onPress={acts.back} pressedScale={1} style={s.back} testID="meeting-detail-back">
            <Icon name="left" size={px(18)} color={c.ink2} /><ObText tone="ink2">{c2.back}</ObText>
          </UiPressable>
        </View>
        <View style={[s.card, s.head]}>
          <View style={s.id}>
            <View style={s.titleRow}>
              <ObText size={22} line={28} strong accessibilityRole="header">{vm.title}</ObText>
              {vm.status ? <NsTag label={vm.status} tone="goal" /> : null}
            </View>
            <ObText tone="ink2" style={s.center}>{vm.sub}</ObText>
          </View>
          <View style={s.nums}>
            {vm.nums.map((n) => (
              <View key={n.label} style={s.num}>
                <ObText size={12} line={16} tone="ink2" style={s.center}>{n.label}</ObText>
                <NsText maxFontSizeMultiplier={1} style={[s.numValue, { color: c.ink }]}>
                  {n.value}{n.unit ? <NsText style={[s.numUnit, { color: c.ink2 }]}>{`\u2006${n.unit}`}</NsText> : null}
                </NsText>
              </View>
            ))}
          </View>
        </View>
        {vm.conflict ? (
          <View style={[s.bnr, s.lift]} accessibilityRole="alert">
            <View style={s.bnrIc}><Icon name="calendar" size={px(14)} color={dark ? c.acc : c.accInk} /></View>
            <View style={s.bnrText}>
              <ObText strong>{vm.conflict.text}</ObText>
              <ObText size={12} line={18} tone="ink2">{vm.conflict.source}</ObText>
              <View style={s.bnrBtns}>
                <Xs label={c2.keep} tone="ink2" onPress={acts.keep} />
                <Xs label={c2.move} tone="primary" onPress={acts.move} testID="meeting-detail-move" />
              </View>
            </View>
          </View>
        ) : null}
        {vm.day || vm.link ? (
          <Card title={c2.dayPlan} end={vm.day ? <ObText size={12}>{vm.day.range}</ObText> : null}>
            {vm.day ? (
              <View style={s.day}>
                {vm.day.lanes.map((lane) => (
                  <View key={lane.label} style={s.lane}>
                    <View style={[lane.me ? s.me : s.ot, { left: `${lane.left}%`, width: `${lane.width}%` }]}>
                      <ObText size={12} line={lane.me ? 18 : 26} strong={lane.me} tone={lane.me ? "white" : "ink2"} numberOfLines={1} style={[s.laneText, lane.me && dark && s.meDark]}>{lane.label}</ObText>
                    </View>
                  </View>
                ))}
                <View style={s.axis}>{vm.day.axis.map((a) => <ObText key={a} size={12} line={15} tone="ink3">{a}</ObText>)}</View>
              </View>
            ) : null}
            {vm.link ? (
              <View style={s.row}>
                <View style={s.ic}><VideoIcon color={c.ink2} /></View>
                <View style={s.rowText}><ObText strong numberOfLines={1}>{vm.link.title}</ObText><ObText size={12} tone="ink2" numberOfLines={1}>{vm.link.url}</ObText></View>
                <View style={s.rowEnd}>
                  <Xs label={c2.copy} tone="soft" onPress={acts.copy} />
                  <Xs label={c2.join} tone="primary" onPress={acts.join} />
                </View>
              </View>
            ) : null}
          </Card>
        ) : null}
        {vm.points ? (
          <Card title={c2.discuss} end={<><ObText size={12}>{c2.byIorbit}</ObText><Xs label={c2.redo} icon="refresh" tone="ink" onPress={acts.redo} /></>}>
            <View style={s.points}>
              {vm.points.map((p, i) => (
                <View key={p.title} style={s.point}>
                  <View style={[s.pointN, { boxShadow: `inset 0 0 0 1.5px ${c.acc}` }]}><ObText size={12} line={24} strong tone={dark ? "acc" : "accInk"}>{String(i + 1)}</ObText></View>
                  <View style={s.pointText}><ObText strong>{p.title}</ObText><ObText size={12} line={18} tone="ink2">{p.basis}</ObText></View>
                </View>
              ))}
            </View>
          </Card>
        ) : null}
        {vm.memo ? <Card title={c2.memo}><ObText line={22}>{vm.memo}</ObText></Card> : null}
        {vm.related ? (
          <Card title={c2.related} list>
            <View style={[s.row, s.rowList]}>
              <View style={s.ic}><Icon name="ticket" size={px(15)} color={c.ink2} /></View>
              <View style={s.rowText}><ObText strong numberOfLines={1}>{vm.related.title}</ObText><ObText size={12} tone="ink2" numberOfLines={1}>{vm.related.sub}</ObText></View>
            </View>
          </Card>
        ) : null}
      </ObFrame>
      {vm.move ? (
        <NsSheet visible={sheet === "move"} onClose={acts.closeSheet} title={vm.move.title} subtitle={vm.move.sub} closeLabel={c2.close} testID="meeting-detail-move-sheet"
          footer={<><NsButton label={c2.close} onPress={acts.closeSheet} /><NsButton primary label={c2.propose} onPress={acts.propose} /></>}>
          <View style={s.sheetBody}>
            <Obj initial={vm.initial} name={vm.title} sub={vm.move.current} />
            <View style={s.dp}>
              <View style={s.dpHead}>
                <ObText strong>{vm.move.month}</ObText>
                <View />
                <View style={s.ib}><Icon name="left" size={px(13)} color={c.ink2} /></View>
                <View style={s.ib}><Icon name="right" size={px(13)} color={c.ink2} /></View>
              </View>
              <View style={s.cal}>
                {vm.move.weekdays.map((w, i) => <View key={`w${i}`} style={s.calW}><ObText size={12} tone="ink2">{w}</ObText></View>)}
                {vm.move.cells.map((cell, i) => (
                  <UiPressable key={`d${i}`} accessibilityRole="button" accessibilityLabel={cell.day ? String(cell.day) : ""} disabled={!cell.day || cell.off} onPress={() => cell.day && acts.pickDay(cell.day)} pressedScale={1} style={s.calCell}>
                    {cell.day ? (
                      <View style={[s.calDay, cell.picked && s.calPicked]}>
                        <ObText strong={cell.picked} tone={cell.picked ? "white" : cell.off ? "ink2" : "ink"} style={s.calNum}>{String(cell.day)}</ObText>
                        {cell.has ? <View style={[s.calDot, { backgroundColor: cell.picked ? "#FFFFFF" : c.acc }]} /> : null}
                      </View>
                    ) : null}
                  </UiPressable>
                ))}
              </View>
              <View style={s.grp}><GroupText style={[s.grpText, { color: c.ink }]}>{vm.move.freeTitle}</GroupText></View>
              <View style={s.tm}>
                {vm.move.times.map((t) => (
                  <UiPressable key={t.time} accessibilityRole="button" accessibilityLabel={t.time} accessibilityState={{ selected: t.on }} onPress={() => acts.pickTime(t.time)} pressedScale={1} style={[s.tmCell, t.on && s.tmOn]}>
                    <ObText strong={t.on} tone={t.on ? "white" : "ink"} style={s.calNum}>{t.time}</ObText>
                  </UiPressable>
                ))}
              </View>
              <View style={s.grp}><GroupText style={[s.grpText, { color: c.ink }]}>{vm.move.pickedTitle}</GroupText></View>
              <View style={s.choice}>{vm.move.picked.map((p) => <ObChip key={p.id} label={p.label} on remove role="button" onPress={() => acts.removePick(p.id)} />)}</View>
            </View>
          </View>
        </NsSheet>
      ) : null}
      {vm.cancel ? (
        <NsSheet visible={sheet === "cancel"} onClose={acts.closeSheet} title={c2.cancelTitle} closeLabel={c2.close} testID="meeting-detail-cancel-sheet"
          footer={<NsButton primary label={c2.cancelAndDraft} onPress={acts.cancelAndDraft} />}>
          <View style={s.sheetBody}>
            <Obj initial={vm.initial} name={vm.title} sub={vm.cancel.when} />
            <View style={s.ul}>
              {([["x", c2.cancelDelete], ["mail", c2.cancelDraft], ["check", c2.cancelKeep]] as [IconName, string][]).map(([icon, text]) => (
                <View key={icon} style={s.li}><View style={s.liIc}><Icon name={icon} size={px(14)} color={c.acc} /></View><ObText size={12} line={18} tone="ink2" style={s.liText}>{text}</ObText></View>
              ))}
            </View>
            {vm.cancel.draft ? <View style={s.draft}><ObText size={12} line={18} tone="ink2">{vm.cancel.draft}</ObText></View> : null}
            <View style={s.innerBtns}><NsButtonRow><NsButton label={c2.goBack} onPress={acts.closeSheet} /><NsButton label={c2.cancelOnly} onPress={acts.cancelOnly} /></NsButtonRow></View>
          </View>
        </NsSheet>
      ) : null}
    </>
  );
}

function Card({ title, end, list = false, children }: { title: string; end?: ReactNode; list?: boolean; children: ReactNode }) {
  const { s } = useStyles();
  return (
    <View style={[s.card, s.lift]}>
      <View style={[s.ch, list && s.chList]}><ObText strong>{title}</ObText><View style={s.sp} />{end}</View>
      {children}
    </View>
  );
}

/** .btn3.xs：ink2 = 次要（灰字）；soft = 主色浅底；primary = 主色。 */
function Xs({ label, icon, tone, onPress, testID }: { label: string; icon?: IconName; tone: "ink" | "ink2" | "soft" | "primary"; onPress: () => void; testID?: string }) {
  const { s, c, dark } = useStyles();
  const color = tone === "primary" ? "#FFFFFF" : tone === "soft" ? (dark ? c.acc : "#4551B4") : tone === "ink2" ? c.ink2 : c.ink;
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} pressedScale={1}
      style={[s.xs, tone === "primary" ? s.xsP : tone === "soft" ? s.xsSoft : s.xsS]}>
      {icon ? <Icon name={icon} size={px(12)} color={color} /> : null}
      <ObText size={12} line={18} strong style={{ color }} numberOfLines={1}>{label}</ObText>
    </UiPressable>
  );
}

/** .mw-obj（对方：36 人像 + 1px 细圈）。 */
function Obj({ initial, name, sub }: { initial: string; name: string; sub: string }) {
  const { s, c } = useStyles();
  const [i, b] = nsAvatarPick(initial, null);
  return (
    <View style={s.obj}>
      <View style={s.av}><NsHuman i={i} b={b} size={36} /><View pointerEvents="none" style={[StyleSheet.absoluteFill, s.avRing, { boxShadow: `inset 0 0 0 1px ${c.line2}` }]} /></View>
      <View style={s.objText}><ObText strong numberOfLines={1}>{name}</ObText><ObText size={12} line={16} tone="ink2" numberOfLines={1}>{sub}</ObText></View>
    </View>
  );
}

/** video（kit icons.generated.ts；App 图标表里没有，这里照原形画）。 */
function VideoIcon({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3.5} y={6.5} width={12} height={11} rx={2.5} /><Path d="m15.5 10.5 5-3v9l-5-3" />
    </Svg>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 8, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 26, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${dark ? "rgba(255, 255, 255, 0.08)" : c.line}` },
  btnS: { height: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 12, borderRadius: 10, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}` },
  grow: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", height: 44, paddingLeft: 18, paddingRight: 14, marginLeft: -4, marginRight: -6, marginBottom: -2 },
  back: { flexDirection: "row", alignItems: "center", gap: 2, height: 36, paddingLeft: 2, paddingRight: 8 },
  card: { borderRadius: 16, backgroundColor: c.card, paddingVertical: 12, paddingHorizontal: 14 },
  lift: { boxShadow: c.lift },
  head: { paddingTop: 16, paddingBottom: 14, boxShadow: c.lift, alignItems: "stretch" },
  id: { gap: 2, alignItems: "center" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  center: { textAlign: "center" },
  nums: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 10, marginTop: 16 },
  num: { width: "47.9%", flexGrow: 1, gap: 1, alignItems: "center" },
  // .mw-nums b 18/24；格高按 26 排（与画板逐行对齐），字形放回 24 行高的位置。
  numValue: { fontSize: 18, lineHeight: 24, marginBottom: 2, fontWeight: "600", textAlign: "center" },
  numUnit: { fontSize: 12, fontWeight: "400" },
  bnr: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.card },
  bnrText: { flex: 1, minWidth: 0, gap: 2 },
  bnrBtns: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 12 },
  // 卡头字形比 Chrome 高 2 物理像素（3x 实测，卡边与下文对齐）：整行下移 2/3pt，不改占位。
  ch: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 31, marginBottom: 10, transform: [{ translateY: 2 / 3 }] },
  chList: { marginBottom: 2 },
  sp: { flex: 1 },
  day: { gap: 6 },
  lane: { height: 26, borderRadius: 6, backgroundColor: c.well },
  me: { position: "absolute", top: 0, height: 18, borderRadius: 6, paddingHorizontal: 6, overflow: "hidden", backgroundColor: c.acc, justifyContent: "center" },
  ot: { position: "absolute", top: 0, height: 26, borderRadius: 6, paddingHorizontal: 6, backgroundColor: dark ? "#2A2A2F" : "#FFFFFF", ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line2}` }), justifyContent: "center", overflow: "hidden" },
  // CSS 是 nowrap + overflow hidden：字只在真放不下时才省略。RN 的单行量宽比 Chrome 略宽，字可伸进右内边距（框本身裁切）。
  laneText: { marginRight: -6 },
  meDark: { color: "#000000" },
  bnrIc: { width: 28, height: 28, borderRadius: 14, backgroundColor: dark ? "#2A2A2F" : c.accSoft, alignItems: "center", justifyContent: "center" },
  axis: { flexDirection: "row", justifyContent: "space-between", transform: [{ translateX: 1 / 3 }] }, // 同 cal：刻度字整体比 Chrome 左 1 物理像素
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  rowList: { paddingVertical: 9 },
  ic: { width: 32, height: 32, borderRadius: 10, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowEnd: { flexDirection: "row", alignItems: "center", gap: 8 },
  points: { gap: 8 },
  point: { flexDirection: "row", gap: 10 },
  pointN: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  pointText: { flex: 1, minWidth: 0 },
  xs: { height: 24, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, borderRadius: 6, flexShrink: 0 },
  xsS: { backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  xsSoft: { backgroundColor: dark ? c.accSoft : "#E4E9FB", boxShadow: c.liftSm },
  xsP: { backgroundColor: c.acc, ...(c.primaryShadow ? { boxShadow: c.primaryShadow } : {}) },
  // .mw-btns.w 面板脚 = 栅格 gap 12 + margin-top 12（24）；NsButtonRow 自带 marginTop 16，正文底再补 8，正文里的按钮行收 4。
  sheetBody: { gap: 12, paddingBottom: 8 },
  innerBtns: { marginTop: -4 },
  obj: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: dark ? "#2A2A2F" : c.well },
  av: { width: 36, height: 36, borderRadius: 18, overflow: "hidden" },
  avRing: { borderRadius: 18 },
  objText: { flex: 1, minWidth: 0, gap: 1 },
  dp: { gap: 10 },
  dpHead: { flexDirection: "row", alignItems: "center", gap: 6, height: 24 },
  ib: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "transparent" : "#FFFFFF", boxShadow: `inset 0 0 0 1px ${c.line}` },
  // 7 等分 / 4 等分的格位被 RN 取整到 1/3pt，数字整体比 Chrome 左 1 物理像素（3x 逐字形实测）：整块右移 1/3pt。
  cal: { flexDirection: "row", flexWrap: "wrap", rowGap: 4, transform: [{ translateX: 1 / 3 }] },
  calW: { width: `${100 / 7}%`, height: 20, alignItems: "center", justifyContent: "center" },
  calCell: { width: `${100 / 7}%`, height: 36, alignItems: "center", justifyContent: "center" },
  // .cal / .tm span 是 36 高的 grid 居中、行高 normal：数字比 RN 20 行高居中低 1pt。单位前 .mw-nums small margin-left 2 = U+2006（12px 下 2pt）。
  calNum: { transform: [{ translateY: 1 }] },
  calDay: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  calPicked: { backgroundColor: c.acc },
  calDot: { position: "absolute", bottom: 3, width: 4, height: 4, borderRadius: 2 },
  grp: { paddingTop: 10, paddingBottom: 2, marginBottom: 4, height: 32, justifyContent: "center" },
  grpText: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  tm: { flexDirection: "row", flexWrap: "wrap", gap: 6, transform: [{ translateX: 1 / 3 }] },
  tmCell: { width: 81, height: 36, borderRadius: 10, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  tmOn: { backgroundColor: c.acc },
  choice: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  ul: { gap: 8 },
  li: { flexDirection: "row", gap: 8, paddingHorizontal: 12 },
  liIc: { width: 16, paddingTop: 2 },
  liText: { flex: 1 },
  draft: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.well },
}));

/** .mw-grp.t = Inter, sans-serif：中日文落到系统黑体（同 task-todo 的 TodoGroupText）。画板里数字是等宽数字（3x 实测「1」宽 20 物理像素 = Inter tnum）。 */
function GroupText({ children, style }: { children: string; style: StyleProp<TextStyle> }) {
  const { language } = useOrbitLocale();
  const runs: { text: string; inter: boolean }[] = [];
  for (const ch of children) {
    const inter = interHas(ch.codePointAt(0)!);
    const last = runs[runs.length - 1];
    if (last?.inter === inter) last.text += ch; else runs.push({ text: ch, inter });
  }
  return (
    <NsText maxFontSizeMultiplier={1} style={style}>
      {runs.map((r, i) => <Text key={i} style={r.inter ? { fontVariant: ["tabular-nums"] } : { fontFamily: language === "zh" ? "PingFangSC-Semibold" : "HiraginoSans-W6", fontWeight: "normal" }}>{r.text}</Text>)}
    </NsText>
  );
}
