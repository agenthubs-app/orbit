// NS（新风格）人物ページ（contact-mobile.html）用到的手机组件，App 版。每个组件对应 kit/ns-mobile.css 里的同名类（注释里写类名），
// 数值 = 在 Chrome 里对 contact-mobile.html 画板 1–7 逐元素取 getComputedStyle（scripts/visual/ns-dump.mjs），不是目测。
// 通用的 .card / .ptag / .btn3.xs / .mw-empty.inl / .mw-sheet / Toast 在 ./components.tsx、./home-components.tsx、./controls.tsx、./task-components.tsx；
// 这里只放人物页新出现的类：.mw-hd.c + .mw-nums + .mw-pips · .mw-add.raised.c.q4（图标）· .mw-nudge + .mw-cal · .mw-fit · .mw-tl · .mw-kv.st.i ·
// .mw-li.nr（连絡先）· .mw-obj + .mw-mi（その他の操作 面板）· 骨架 .mw-bones / .bone。
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import Svg, { Circle, Path, Rect } from "../components/ui/svg";
import { NsCard, NsTag, type NsTagTone } from "./components";
import { NsSmallButton } from "./home-components";
import { NsHuman, nsAvatarPick, type NsAvatarChoice } from "./human";
import { NsText } from "./NsText";
import { NsCardIcon } from "./task-components";
import { createNsStyles } from "./theme";

const px = (n: number) => n as IconSize;

/** 人物页用到、App 图标集里没有同形的 kit 图标（路径照 kit/kit.js 抄）。 */
type KitOnly = "hand" | "building" | "msg" | "lineapp" | "wechat" | "card" | "copy";
export type NsContactIconName = IconName | KitOnly;
const KIT_PATHS: Record<Exclude<KitOnly, "card" | "lineapp" | "wechat" | "copy">, string> = {
  hand: "M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7.5a6.5 6.5 0 0 1-6.5 6.5h-.3a6 6 0 0 1-4.9-2.6L3.7 14a1.5 1.5 0 0 1 2.4-1.8L8 14.5",
  building: "M5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 15 5v15.5M15 9.5h3.5A1.5 1.5 0 0 1 20 11v9.5M3.5 20.5h17M8.5 7.5h3M8.5 11h3M8.5 14.5h3",
  msg: "M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5v-3.5h0a1.5 1.5 0 0 1-1.5-1.5Z",
};
export function NsContactIcon({ name, size, color }: { name: NsContactIconName; size: number; color: string }) {
  const svg = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "card") return <NsCardIcon size={size} color={color} />;
  if (name === "hand" || name === "building" || name === "msg") return <Svg {...svg}><Path d={KIT_PATHS[name]} /></Svg>;
  // kit.js 的 X.copy（与 App 图标集的 copy 形状不同：后面一张在左上、圆角 2）。
  if (name === "copy") return <Svg {...svg}><Rect x={9} y={9} width={12} height={12} rx={2} /><Path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" /></Svg>;
  if (name === "lineapp") return (
    <Svg {...svg}>
      <Path d="M12 4C6.8 4 3 7.2 3 11.1c0 3.5 3 6.4 7.1 7l.3 2.4c.1.5.6.7 1 .4 2.4-1.7 6.4-4.6 7.6-6.3.9-1.1 1.4-2.3 1.4-3.5C21 7.2 17.2 4 12 4Z" />
      <Path d="M7.5 9.3v3.6h1.8M10.8 9.3v3.6M12.8 12.9V9.3l2.3 3.6V9.3M16.8 9.3h-1.3v3.6h1.3M15.5 11.1h1.2" strokeWidth={1.2} />
    </Svg>
  );
  if (name === "wechat") return (
    <Svg {...svg}>
      <Path d="M9.5 4.5C5.9 4.5 3 6.9 3 9.9c0 1.7.9 3.1 2.3 4.1l-.5 1.9 2.2-1.2c.8.2 1.6.4 2.5.4" />
      <Path d="M15.2 9.5c-3.2 0-5.8 2.1-5.8 4.7s2.6 4.7 5.8 4.7c.7 0 1.4-.1 2-.3l1.9 1-.4-1.6c1.3-.9 2.2-2.3 2.2-3.8 0-2.6-2.6-4.7-5.7-4.7Z" />
      <Circle cx={7.2} cy={8.6} r={0.7} fill={color} stroke="none" />
      <Circle cx={11.2} cy={8.6} r={0.7} fill={color} stroke="none" />
      <Circle cx={13.4} cy={13.6} r={0.6} fill={color} stroke="none" />
      <Circle cx={17} cy={13.6} r={0.6} fill={color} stroke="none" />
    </Svg>
  );
  return <Icon name={name} size={px(size)} color={color} />;
}

/** .card.mw-hd.c：头卡居中（名字 22/28 · 会社 · 役職 14/20 灰 · 下面 .mw-nums）。 */
export function NsHeadCard({ name, org, children, testID }: { name: string; org: string; children?: ReactNode; testID?: string }) {
  const { s } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.hd}>
      <View style={s.id}>
        <NsText accessibilityRole="header" maxFontSizeMultiplier={1} numberOfLines={1} style={s.h2}>{name}</NsText>
        {org ? <NsText maxFontSizeMultiplier={1} style={s.org}>{org}</NsText> : null}
      </View>
      {children}
    </NsCard>
  );
}

export type NsNumCell = { key: string; label: string; value: number; unit: string } | { key: string; label: string; pips: number };
/** .mw-nums：2–3 格（12 名称 + 18/600 数字 + 12 单位；关系强度 = .mw-pips 三格 14×6）。 */
export function NsNums({ cells }: { cells: readonly NsNumCell[] }) {
  const { s } = useStyles();
  return (
    <View style={s.nums}>
      {cells.map((cell) => (
        <View key={cell.key} accessible accessibilityLabel={"value" in cell ? `${cell.label} ${cell.value}${cell.unit}` : `${cell.label} ${cell.pips}/3`} style={s.num}>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.numLabel}>{cell.label}</NsText>
          {"value" in cell ? (
            // b 18/24 + 内联 small 12（左 2）：行盒撑到 26，基线仍在 24 行的 18（同 .mw-mini 的补法）。
            <View style={s.numValue}>
              <NsText maxFontSizeMultiplier={1} style={s.numText}>{cell.value}</NsText>
              {cell.unit ? <NsText maxFontSizeMultiplier={1} style={s.numUnit}>{cell.unit}</NsText> : null}
            </View>
          ) : (
            <View style={s.pips}>{[0, 1, 2].map((k) => <View key={k} style={[s.pip, k < cell.pips && s.pipOn]} />)}</View>
          )}
        </View>
      ))}
    </View>
  );
}

/** .mw-add.raised.c.q4（人物页）：一行四个动作块（30 圆底主色图标 + 名字 12/16/600）；off = 不可用（半透明、不可点）。 */
export function NsActionTiles({ items }: { items: readonly { key: string; icon: IconName; label: string; onPress?: (() => void) | undefined; off?: boolean; testID?: string }[] }) {
  const { s, dark } = useStyles();
  return (
    <View style={s.tiles}>
      {items.map((it) => (
        <UiPressable key={it.key} testID={it.testID} accessibilityRole="button" accessibilityLabel={it.label} accessibilityState={{ disabled: Boolean(it.off) }}
          disabled={Boolean(it.off) || !it.onPress} onPress={it.onPress ?? (() => undefined)} style={({ pressed }) => [s.tile, it.off && s.off, pressed && !it.off && s.tilePressed]}>
          <View style={s.ai}><Icon name={it.icon} size={15} color={dark ? "#7E8FE3" : "#4551B4"} /></View>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.tileText}>{it.label}</NsText>
        </UiPressable>
      ))}
    </View>
  );
}

export interface NsNudgeButton { key: string; label: string; icon: IconName; primary?: boolean; onPress: () => void }
/** .card.mw-nudge（人物页「次の一手」提醒卡）：日期块 .mw-cal（或 .th.ic 图标块）+ 标题 / 一句 · 18 一句 · 为什么（12/18 灰）· 依据标签 · 按钮行。 */
export function NsNudgeCard({ cal, icon, title, sub, headline, text, tags, buttons, testID }: {
  cal: { month: string; day: string } | null; icon: NsContactIconName; title: string; sub: string | null; headline: string | null; text: string | null;
  tags: readonly { label: string; tone: NsTagTone }[]; buttons: readonly NsNudgeButton[]; testID?: string;
}) {
  const { s, c, dark } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.nudge}>
      <View style={s.ctx}>
        {cal ? (
          <View style={s.cal}>
            <View style={s.calHead}><NsText maxFontSizeMultiplier={1} style={s.calMonth}>{cal.month}</NsText></View>
            <NsText maxFontSizeMultiplier={1} style={s.calDay}>{cal.day}</NsText>
          </View>
        ) : <View style={s.th}><NsContactIcon name={icon} size={16} color={dark ? c.acc : c.accInk} /></View>}
        <View style={s.ctxMain}>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.ctxTitle}>{title}</NsText>
          {sub ? <NsText maxFontSizeMultiplier={1} style={s.ctxSub}>{sub}</NsText> : null}
        </View>
      </View>
      {headline ? <NsText maxFontSizeMultiplier={1} style={s.h4}>{headline}</NsText> : null}
      {text ? <NsText maxFontSizeMultiplier={1} style={s.p}>{text}</NsText> : null}
      {tags.length ? <View style={s.pts}>{tags.map((tag) => <NsTag key={tag.label} label={tag.label} tone={tag.tone} />)}</View> : null}
      <View style={s.ft}>
        <View style={s.grow} />
        {buttons.map((b) => <NsSmallButton key={b.key} testID={`ns-contact-nudge-${b.key}`} label={b.label} icon={b.icon} primary={b.primary ?? false} onPress={b.onPress} />)}
      </View>
    </NsCard>
  );
}

/** .card.mw-fit：プランの確認待ち（28 圆主色图标 · 一句问题 14/600 + 依据 12/18 · 右 XS 按钮「違う」「当てはまる」，与文字竖直居中）。 */
export function NsFitCard({ question, basis, noLabel, yesLabel, onNo, onYes, busy = false, testID }: {
  question: string; basis: string; noLabel: string; yesLabel: string; onNo: () => void; onYes: () => void; busy?: boolean; testID?: string;
}) {
  const { s, c, dark } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.fit}>
      <View style={s.fitIc}><NsContactIcon name="target" size={14} color={dark ? c.acc : c.accInk} /></View>
      <View style={s.fitMain}>
        <NsText maxFontSizeMultiplier={1} style={s.b14}>{question}</NsText>
        {basis ? <NsText maxFontSizeMultiplier={1} style={s.p18}>{basis}</NsText> : null}
      </View>
      <View style={[s.fitBtns, busy && s.busy]} pointerEvents={busy ? "none" : "auto"}>
        <NsSmallButton {...(testID ? { testID: `${testID}-no` } : {})} label={noLabel} onPress={onNo} />
        <NsSmallButton {...(testID ? { testID: `${testID}-yes` } : {})} label={yesLabel} primary onPress={onYes} />
      </View>
    </NsCard>
  );
}

export interface NsTimelineEntry { id: string; icon: NsContactIconName; title: string; body: string; date: string }
/** .card > .mw-tl：时间线（28 圆图标 + 竖线 · 标题 14/600 + 一句 12/18 灰 · 右日期 12/18 灰）；第一条 = 最新（主色浅底图标）。 */
export function NsTimelineCard({ entries, testID }: { entries: readonly NsTimelineEntry[]; testID?: string }) {
  const { s, c, dark } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.plain}>
      <View style={s.tl}>
        <View style={s.tlLine} />
        {entries.map((e, i) => (
          <View key={e.id} style={s.tlRow} testID={testID ? `${testID}-${e.id}` : undefined}>
            <View style={[s.tlIc, i === 0 && s.tlIcOn]}><NsContactIcon name={e.icon} size={14} color={i === 0 ? (dark ? c.acc : c.accInk) : c.ink2} /></View>
            <View style={s.tlMain}>
              <NsText maxFontSizeMultiplier={1} style={s.b14}>{e.title}</NsText>
              {e.body ? <NsText maxFontSizeMultiplier={1} style={s.p18}>{e.body}</NsText> : null}
            </View>
            <NsText maxFontSizeMultiplier={1} style={s.tlTime}>{e.date}</NsText>
          </View>
        ))}
      </View>
    </NsCard>
  );
}

export interface NsKvRow { key: string; icon: NsContactIconName; label: string; value: string | null; small?: string | null | undefined; src?: string | null | undefined }
/** .card > .mw-kv.st.i：资料键值（28 圆图标 · 标签 14/600 + 右来源 12 灰 · 下一行值 12/18；没填 = 浅灰「未入力」）。 */
export function NsKvCard({ rows, noneLabel, testID }: { rows: readonly NsKvRow[]; noneLabel: string; testID?: string }) {
  const { s, c } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.plain}>
      {rows.map((r) => (
        <View key={r.key} style={s.kv} testID={testID ? `${testID}-${r.key}` : undefined}>
          <View style={s.kvIc}><NsContactIcon name={r.icon} size={14} color={c.ink2} /></View>
          <View style={s.kvMain}>
            <View style={s.kvHead}>
              <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.b14, s.grow]}>{r.label}</NsText>
              {r.src ? <NsText maxFontSizeMultiplier={1} style={s.src}>{r.src}</NsText> : null}
            </View>
            {r.value ? (
              <View>
                <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={s.v}>{r.value}</NsText>
                {r.small ? <NsText maxFontSizeMultiplier={1} style={s.p18}>{r.small}</NsText> : null}
              </View>
            ) : <View style={s.vNone}><NsText maxFontSizeMultiplier={1} style={s.p18}>{noneLabel}</NsText></View>}
          </View>
        </View>
      ))}
    </NsCard>
  );
}

export interface NsMethodRowData { key: string; icon: NsContactIconName; value: string; onPress: () => void; onCopy: () => void }
/** .card > .mw-li.nr：连絡先一行（32 圆灰图标 · 值 14/20 · 右 .ib3.s 32 复制）；整行可点。 */
export function NsMethodsCard({ rows, copyLabel, testID }: { rows: readonly NsMethodRowData[]; copyLabel: string; testID?: string }) {
  const { s, c } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.plain}>
      {rows.map((r) => (
        <UiPressable key={r.key} testID={testID ? `${testID}-${r.key}` : undefined} accessibilityRole="button" accessibilityLabel={r.value} onPress={r.onPress} style={s.li}>
          <View style={s.liIc}><NsContactIcon name={r.icon} size={15} color={c.ink2} /></View>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.v14, s.grow]}>{r.value}</NsText>
          <UiPressable testID={testID ? `${testID}-${r.key}-copy` : undefined} accessibilityRole="button" accessibilityLabel={`${copyLabel} ${r.value}`} onPress={r.onCopy} hitSlop={6}
            style={({ pressed }) => [s.copy, pressed && s.ctlPressed]}>
            <NsContactIcon name="copy" size={15} color={c.ink2} />
          </UiPressable>
        </UiPressable>
      ))}
    </NsCard>
  );
}

/** .mw-obj：面板里的对象预览（浅灰块 · 36 人像 · 名字 14/600 + 一行 12/16 灰）。 */
export function NsObjPreview({ initial, seed, choice, name, sub }: { initial: string; seed?: string | null | undefined; choice?: NsAvatarChoice | null | undefined; name: string; sub: string }) {
  const { s } = useStyles();
  const [i, b] = nsAvatarPick(initial, seed, false, choice);
  return (
    <View style={s.obj}>
      {/* .avM.hum 36：人像下垫 1px 内描边（同 NsAvatar）。 */}
      <View style={s.objAv}>
        <View style={[StyleSheet.absoluteFill, s.objRing]} />
        <NsHuman i={i} b={b} size={36} />
      </View>
      <View style={s.objMain}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.b14}>{name}</NsText>
        {sub ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.objSub}>{sub}</NsText> : null}
      </View>
    </View>
  );
}

/** .mw-ml > .mw-mi：面板菜单行（48 高 · 18 灰图标占 36 宽 · 14 墨色字）。 */
export function NsMenuList({ items }: { items: readonly { key: string; icon: IconName; label: string; onPress: () => void }[] }) {
  const { s, c } = useStyles();
  return (
    <View style={s.ml}>
      {items.map((it) => (
        <UiPressable key={it.key} testID={`ns-contact-menu-${it.key}`} accessibilityRole="menuitem" accessibilityLabel={it.label} onPress={it.onPress} style={s.mi}>
          <View style={s.miIc}><Icon name={it.icon} size={px(18)} color={c.ink2} /></View>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.v14, s.grow]}>{it.label}</NsText>
        </UiPressable>
      ))}
    </View>
  );
}

/** 骨架（画板 7 · 読み込み中）：.mw-bones（.bone 12 高 / .bone.t 18 高，间距 8）。align = 居中（头卡）或靠左。 */
function Bones({ widths, center = false }: { widths: readonly (readonly [w: `${number}%`, tall: boolean])[]; center?: boolean }) {
  const { s } = useStyles();
  return <View style={[s.bones, center && s.bonesCenter]}>{widths.map(([w, tall], k) => <View key={k} style={[s.bone, tall && s.boneT, { width: w }]} />)}</View>;
}
export function NsContactSkeleton({ tiles }: { tiles: ReactNode }) {
  const { s } = useStyles();
  return (
    <>
      <NsCard style={s.hd}>
        <Bones center widths={[["46%", true], ["70%", false]]} />
        <View style={s.nums}>{[0, 1, 2].map((k) => <View key={k} style={s.num}><Bones center widths={[["60%", false], ["40%", true]]} /></View>)}</View>
      </NsCard>
      {tiles}
      <NsCard style={s.nudge}>
        <View style={s.ctx}><View style={s.boneTh} /><View style={s.ctxMain}><Bones widths={[["40%", false], ["64%", false]]} /></View></View>
        <Bones widths={[["80%", true], ["56%", false]]} />
      </NsCard>
      <NsCard style={s.plain}>
        <View style={s.tl}>
          <View style={s.tlLine} />
          {[0, 1, 2].map((k) => (
            <View key={k} style={s.tlRow}>
              <View style={[s.tlIc, k === 0 ? s.tlIcOn : s.boneIc]} />
              <View style={s.tlMain0}><Bones widths={[["58%", false], ["86%", false]]} /></View>
            </View>
          ))}
        </View>
      </NsCard>
    </>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  b14: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  v14: { color: c.ink, fontSize: 14, lineHeight: 20 },
  p18: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  plain: { paddingVertical: 12, paddingHorizontal: 14 },
  // .card.mw-hd.c：padding 16 14 14，.id 与 .mw-nums 之间 gap 4 + margin 12。
  hd: { paddingTop: 16, paddingHorizontal: 14, paddingBottom: 14, alignItems: "center" },
  id: { alignItems: "center", gap: 2, alignSelf: "stretch" },
  h2: { color: c.ink, fontSize: 22, lineHeight: 28, fontWeight: "600", textAlign: "center" },
  org: { color: c.ink2, fontSize: 14, lineHeight: 20, textAlign: "center" },
  nums: { flexDirection: "row", gap: 12, marginTop: 16, alignSelf: "stretch" },
  num: { flex: 1, minWidth: 0, gap: 1, alignItems: "center" },
  numLabel: { color: c.ink2, fontSize: 12, lineHeight: 16, textAlign: "center" },
  numValue: { flexDirection: "row", alignItems: "flex-start", height: 26 },
  numText: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  numUnit: { color: c.ink2, fontSize: 12, lineHeight: 15, marginTop: 6, marginLeft: 2 },
  pips: { flexDirection: "row", gap: 3, marginTop: 4 },
  pip: { width: 14, height: 6, borderRadius: 3, backgroundColor: dark ? c.bar : c.well },
  pipOn: { backgroundColor: c.acc },
  tiles: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, minWidth: 0, alignItems: "center", gap: 6, paddingTop: 12, paddingHorizontal: 4, paddingBottom: 10, borderRadius: 14, backgroundColor: c.card, boxShadow: c.lift },
  tilePressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
  off: { opacity: 0.5 },
  // .ai：30 圆、下边距 2；深色 = 填色 #6A7BDF 22% 透明底 + 图标 #7E8FE3（画板实测）。
  ai: { width: 30, height: 30, borderRadius: 15, marginBottom: 2, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "rgba(105, 123, 223, 0.22)" : "#E4E9FB" },
  tileText: { color: c.ink, fontSize: 12, lineHeight: 16, fontWeight: "600", textAlign: "center" },
  nudge: { gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  // .ctx：44 | 1fr | 0（末列空 span 仍占一个 10 的间距 → 中间列宽 = 334 − 44 − 20）。
  ctx: { flexDirection: "row", alignItems: "center", gap: 10, height: 44, paddingRight: 10 },
  // .mw-cal：44 方块、8 圆角、纸色 + 投影 + 1px 内描边；月份 16 高主色条（白字，深色画板为黑字），日 18/28 Inter。
  cal: { width: 44, height: 44, borderRadius: 8, overflow: "hidden", backgroundColor: "#FBFBFA",
    boxShadow: "0 2px 6px -2px rgba(20, 17, 29, 0.35), inset 0 0 0 1px rgba(17, 17, 34, 0.06)" },
  calHead: { height: 16, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" },
  calMonth: { color: dark ? "#000000" : "#FFFFFF", fontSize: 12, lineHeight: 16, fontWeight: "600", textAlign: "center" },
  calDay: { color: "#2A2630", fontSize: 18, lineHeight: 28, fontWeight: "600", textAlign: "center" },
  // .th.ic：44 方块 10 圆角主色浅底 + 16 图标（真实数据没有日期时用）。
  th: { width: 44, height: 44, borderRadius: 10, backgroundColor: c.accSoft, alignItems: "center", justifyContent: "center" },
  ctxMain: { flex: 1, minWidth: 0 },
  ctxTitle: { color: c.ink, fontSize: 12, lineHeight: 20, fontWeight: "600" },
  ctxSub: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  h4: { color: c.ink, fontSize: 18, lineHeight: 26, fontWeight: "600" },
  // .mw-p.s：12/18 灰，上贴 −4。
  p: { color: c.ink2, fontSize: 12, lineHeight: 18, marginTop: -4 },
  pts: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  ft: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 10 },
  fit: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  fitIc: { width: 28, height: 28, borderRadius: 14, alignSelf: "flex-start", alignItems: "center", justifyContent: "center", backgroundColor: c.accSoft },
  fitMain: { flex: 1, minWidth: 0, gap: 2 },
  fitBtns: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 },
  busy: { opacity: 0.6 },
  // .mw-tl：上边距 2；竖线 left 13.5 · top 14 · bottom 20（1px --line）；每条 padding 7 0、28 | 1fr | auto、间距 10。
  tl: { marginTop: 2 },
  tlLine: { position: "absolute", left: 13.5, top: 14, bottom: 20, width: 1, backgroundColor: c.line },
  tlRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 7 },
  tlIc: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.well, boxShadow: `0 0 0 3px ${c.card}` },
  tlIcOn: { backgroundColor: c.accSoft },
  tlMain: { flex: 1, minWidth: 0, gap: 2, paddingTop: 4 },
  tlMain0: { flex: 1, minWidth: 0, marginRight: 10 },
  tlTime: { color: c.ink2, fontSize: 12, lineHeight: 18, paddingTop: 5 },
  // .mw-kv.st.i：28 | 1fr | auto、间距 2 10、padding 7 0；图标上 1；值从第二列起跨到右（宽 296）。
  kv: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 7 },
  kvIc: { width: 28, height: 28, borderRadius: 14, marginTop: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  kvMain: { flex: 1, minWidth: 0, gap: 2 },
  kvHead: { flexDirection: "row", alignItems: "center", gap: 10, height: 20 },
  src: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  v: { color: c.ink, fontSize: 12, lineHeight: 18 },
  vNone: { paddingVertical: 2 },
  li: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4, minHeight: 48 },
  liIc: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  // .ib3.s：32 浮起控件（浅 10 圆角 + --lift-sm；深 #202024 + 1px .12）。
  copy: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  ctlPressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
  obj: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.well },
  objAv: { width: 36, height: 36, borderRadius: 18 },
  objRing: { borderRadius: 18, boxShadow: `inset 0 0 0 1px ${c.chipRing}` },
  objMain: { flex: 1, minWidth: 0, gap: 1 },
  objSub: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  // .mw-ml：上贴 −4；.mw-mi 48 高、左右 12、间距 10；图标框 36 宽（svg 36 × 18，图形 18 居中）。
  ml: { marginTop: -4 },
  mi: { flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingHorizontal: 12 },
  miIc: { width: 36, height: 18, alignItems: "center", justifyContent: "center" },
  bones: { gap: 8, alignSelf: "stretch" },
  bonesCenter: { alignItems: "center" },
  bone: { height: 12, borderRadius: 6, backgroundColor: c.well },
  boneT: { height: 18 },
  boneTh: { width: 44, height: 44, borderRadius: 10, backgroundColor: c.well },
  boneIc: { backgroundColor: c.well },
}));
