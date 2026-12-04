// NS（新风格）Task 一级页用到的手机组件，App 版。每个组件对应 kit/ns-mobile.css 里的同名类（注释里写类名），
// 数值 = 在 Chrome 里对 task-mobile.html 画板逐元素取 getComputedStyle（scripts/visual/ns-dump.mjs），不是目测。
// 通用的 .card / .ptag / .mw-sk / .btn3.xs / .mw-sec 在 ./components.tsx、./home-components.tsx；这里只放 Task 页新出现的类。
import type { ReactNode } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import Svg, { Circle, Path, Rect } from "../components/ui/svg";
import { NsCard, NsTag, type NsTagTone } from "./components";
import { NsRichText, NsSmallButton, type NsRichPart } from "./home-components";
import { interHas } from "./inter-coverage";
import { NsText, useNsFontsReady } from "./NsText";
import { createNsStyles } from "./theme";

const px = (n: number) => n as IconSize;

/** kit 图标「card」（名刺；App 图标集里没有同形的，路径照 kit.js 抄）。 */
export function NsCardIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3} y={5.5} width={18} height={13} rx={2.5} />
      <Circle cx={8.5} cy={11} r={2} />
      <Path d="M5.8 15.5c.5-1.4 1.5-2 2.7-2s2.2.6 2.7 2M14 10h4.5M14 13.5h3" />
    </Svg>
  );
}
/** kit 图标「msg」（同 home-components）。 */
function MsgIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5v-3.5h0a1.5 1.5 0 0 1-1.5-1.5Z" />
    </Svg>
  );
}
export type NsTaskIconName = IconName | "card" | "msg";
function AnyIcon({ name, size, color, strokeWidth }: { name: NsTaskIconName; size: number; color: string; strokeWidth?: number }) {
  if (name === "card") return <NsCardIcon size={size} color={color} />;
  if (name === "msg") return <MsgIcon size={size} color={color} />;
  return <Icon name={name} size={px(size)} color={color} {...(strokeWidth ? { strokeWidth } : {})} />;
}

/** .mw-sub：页名下一行灰字（12/20，缩进 14，上贴 −8），数字与期限超過 为墨色 600。 */
export function NsTaskSub({ parts }: { parts: readonly NsRichPart[] }) {
  const { s } = useStyles();
  return <View testID="ns-task-sub" style={s.sub}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}><NsRichText parts={parts} boldStyle={s.subBold} /></NsText></View>;
}

/** .mw-add.raised.c：一行三个入口块（30 圆底主色图标 + 名字 12/16/600）。 */
export function NsIconTiles({ items }: { items: readonly { icon: IconName; label: string; onPress: () => void; testID?: string }[] }) {
  const { s, dark } = useStyles();
  return (
    <View style={s.tiles}>
      {items.map((it) => (
        <UiPressable key={it.label} testID={it.testID} accessibilityRole="button" accessibilityLabel={it.label} onPress={it.onPress} style={({ pressed }) => [s.tile, pressed && s.tilePressed]}>
          <View style={s.ai}><Icon name={it.icon} size={15} color={dark ? "#7E8FE3" : "#4551B4"} /></View>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.tileText}>{it.label}</NsText>
        </UiPressable>
      ))}
    </View>
  );
}

export interface NsMoveButton { key: string; label: string; icon?: NsTaskIconName | undefined; primary?: boolean; onPress: () => void }

/** .card.mw-nudge（Task 版「今日の一手」）：卡头 + 翻页点 / 新用户缩略行 / 18 一句结论 / 依据（段落或图标一行）/ 草稿预览 / 按钮行。 */
export function NsMoveCard({ title, dots, ctx, headline, paragraph, line, draft, buttons, testID, allLabel, onAll }: {
  title: string; dots?: { count: number; index: number } | null | undefined; ctx?: { title: string; sub: string } | null | undefined; headline: string;
  /** .mw-p.s：12/18 段落（AI 的一手的依据）。 */
  paragraph?: string | null | undefined;
  /** .np：图标 16 + 一行 12/20（退回项的依据）。 */
  line?: { icon: NsTaskIconName; text: string } | null | undefined;
  draft?: { subject: string; body: string } | null | undefined;
  buttons: readonly NsMoveButton[]; testID?: string;
  /** G2b 首页「次の一手」：卡头右「すべて ›」（去 タスク）。不传 = 原样。 */
  allLabel?: string | undefined; onAll?: (() => void) | undefined;
}) {
  const { s, c } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.move}>
      <View style={s.ch}>
        <NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.chTitle}>{title}</NsText>
        <View style={s.grow} />
        {dots && dots.count > 1 ? (
          <View style={s.dots}>{Array.from({ length: Math.min(dots.count, 5) }, (_, i) => <View key={i} style={[s.dot, i === dots.index && s.dotOn]} />)}</View>
        ) : null}
        {allLabel && onAll ? (
          <UiPressable accessibilityRole="link" accessibilityLabel={`${title} ${allLabel}`} onPress={onAll} hitSlop={8} style={s.chLink}>
            <NsText maxFontSizeMultiplier={1} style={s.small2}>{allLabel}</NsText>
            <Icon name="right" size={px(13)} color={c.ink2} />
          </UiPressable>
        ) : null}
      </View>
      {ctx ? (
        <View style={s.ctx}>
          <View style={s.th}>
            <View style={s.mc}>{bar(14, 2.5, 4, 6, "#3A3640")}{bar(10, 1.5, 4, 10, "#9A96A0")}{bar(18, 1.5, 4, 16, "#B4B0BA")}{bar(5, 5, 27, 4, c.acc)}</View>
          </View>
          <View style={s.ctxMain}>
            <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.ctxTitle}>{ctx.title}</NsText>
            <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{ctx.sub}</NsText>
          </View>
        </View>
      ) : null}
      <NsText maxFontSizeMultiplier={1} style={s.h4}>{headline}</NsText>
      {paragraph ? <NsText maxFontSizeMultiplier={1} style={s.p}>{paragraph}</NsText> : null}
      {line ? (
        <View style={s.np}>
          <AnyIcon name={line.icon} size={16} color={c.ink2} />
          <View style={[s.line20, s.shrink]}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{line.text}</NsText></View>
        </View>
      ) : null}
      {draft ? (
        <View style={s.draft}>
          <NsText maxFontSizeMultiplier={1} style={s.draftSubject}>{draft.subject}</NsText>
          <NsText maxFontSizeMultiplier={1} numberOfLines={2} style={s.p18}>{draft.body}</NsText>
        </View>
      ) : null}
      <View style={s.ft}>
        <View style={s.grow} />
        {buttons.map((b) => <NsSmallButton key={b.key} testID={`ns-task-move-${b.key}`} label={b.label} {...(b.icon ? { icon: b.icon as IconName } : {})} primary={b.primary ?? false} onPress={b.onPress} />)}
      </View>
    </NsCard>
  );
}
const bar = (w: number, h: number, x: number, y: number, color: string) => <View style={{ position: "absolute", left: x, top: y, width: w, height: h, backgroundColor: color }} />;

/** .btn3.xs（.mw-dec 里的浅主色主动作）：24 高 · 12/600 · 6 圆角。 */
export function NsTintButton({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { s } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={s.tint}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.tintText}>{label}</NsText>
    </UiPressable>
  );
}

export interface NsDecisionRowData { key: string; icon: NsTaskIconName; title: string; sub: string; action?: { label: string; onPress: () => void } | null | undefined }

/** .card.mw-list.mw-dec：卡内一行一条（左 32 圆主色图标 · 标题 / 「出处 · 一句」· 右 浅主色 XS 主动作）。 */
export function NsDecisionCard({ rows, testID }: { rows: readonly NsDecisionRowData[]; testID?: string }) {
  const { s, c, dark } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.list}>
      {rows.map((r) => (
        <View key={r.key} style={s.row}>
          <View style={s.ic}>
            <View style={s.decisionGlyph}><AnyIcon name={r.icon} size={15} color={dark ? c.acc : c.accInk} /></View>
          </View>
          <View style={s.main}>
            <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowTitle}>{r.title}</NsText>
            <View style={s.line20}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small2, s.shrink]}>{r.sub}</NsText></View>
          </View>
          {r.action ? <NsTintButton testID={`ns-task-decision-${r.key}`} label={r.action.label} onPress={r.action.onPress} /> : null}
        </View>
      ))}
    </NsCard>
  );
}

/** .card.mw-line：一行卡（标题 14/600 · 右「✓ ありません」）。 */
export function NsLineCard({ title, none, testID, icon = "check" }: { title: string; none: string; testID?: string; /** G2b：图标换成种类（今週の予定 = calendar …）；默认 ✓。 */ icon?: NsTaskIconName }) {
  const { s, c } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.lineCard}>
      <NsText maxFontSizeMultiplier={1} style={s.rowTitle}>{title}</NsText>
      <View style={s.grow} />
      <View style={s.none}><AnyIcon name={icon} size={14} color={c.acc} /><NsText maxFontSizeMultiplier={1} style={s.small2}>{none}</NsText></View>
    </NsCard>
  );
}

/** .card.mw-list（名单卡，不画分隔线）。 */
export function NsPlainListCard({ children, testID }: { children: ReactNode; testID?: string }) {
  const { s } = useStyles();
  return <NsCard {...(testID ? { testID } : {})} style={s.list}>{children}</NsCard>;
}

/** .mw-row.add：名单第一行「＋ タスクを追加」（18 虚线圆 + 加号 · 14 灰字）。 */
export function NsAddRow({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { s, c } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.addRow}>
      <View style={s.ckAdd}><Icon name="plus" size={px(11)} color={c.ink3} strokeWidth={2.6} /></View>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.addText}>{label}</NsText>
    </UiPressable>
  );
}

/** .mw-row.t：任务一行 = ○ 勾 · 标题（14/400）/ 要点标签 + 一句（或种类）· 右：期限（一行或「日期 + 期限切れ」）。done = 勾了（主色实心 + 划线）。 */
export function NsTaskRow({ title, tag, memo, due, overdueLabel, done = false, checkLabel, onCheck, onPress, testID }: {
  title: string; tag?: { label: string; tone: NsTagTone } | undefined; memo?: string | undefined; due: string; overdueLabel?: string | undefined;
  done?: boolean; checkLabel: string; onCheck: () => void; onPress: () => void; testID?: string | undefined;
}) {
  const { s, c, dark } = useStyles();
  // .r.one span 是 line-height: normal：含日文时 Noto 参与行高（17、基线 14）→ 同 NsTodoRow 的补法。
  const cjk = [...due].some((ch) => !interHas(ch.codePointAt(0)!));
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={s.trow}>
      <UiPressable testID={testID ? `${testID}-check` : undefined} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={checkLabel}
        onPress={onCheck} hitSlop={12} style={[s.ck, done && s.ckOn]}>
        {done ? <Icon name="check" size={px(11)} color={dark ? c.pg : "#FFFFFF"} strokeWidth={3} /> : null}
      </UiPressable>
      <View style={s.main}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.ttitle, done && s.ttitleDone]}>{title}</NsText>
        {tag || memo ? (
          <View style={s.tsub}>
            {tag ? <NsTag label={tag.label} tone={tag.tone} /> : null}
            {memo ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small2, s.shrink]}>{memo}</NsText> : null}
          </View>
        ) : null}
      </View>
      <View style={s.tend}>
        {overdueLabel
          ? <><NsText maxFontSizeMultiplier={1} style={[s.due, s.dueStrong, cjk && s.dueCjk]}>{due}</NsText><NsText maxFontSizeMultiplier={1} style={s.overdue}>{overdueLabel}</NsText></>
          : <NsText maxFontSizeMultiplier={1} style={[s.due, cjk && s.dueCjkOne]}>{due}</NsText>}
      </View>
    </UiPressable>
  );
}

/** .mw-note.fill.acc：卡里的浅灰说明块（主色图标 14 + 12/18 灰字）。 */
export function NsFillNote({ icon, text }: { icon: NsTaskIconName; text: string }) {
  const { s, c } = useStyles();
  return (
    <View style={s.fill}>
      <AnyIcon name={icon} size={14} color={c.acc} />
      <NsText maxFontSizeMultiplier={1} style={[s.p18, s.grow]}>{text}</NsText>
    </View>
  );
}

/** .tst.mw-tst：底部胶囊上方的 Toast（深色底 44 高 · ✓ 15 · 14 白字 · 右「元に戻す」）。bottom = 离屏幕底的距离。 */
export function NsToast({ text, actionLabel, onAction, bottom, testID }: { text: string; actionLabel?: string | undefined; onAction?: (() => void) | undefined; bottom: number; testID?: string }) {
  const { s, dark } = useStyles();
  const tone = dark ? "#B8C4F4" : "#A9B7F0";
  // 画在 NsTabScreen 外面：字体没加载完时先不画（RN 的 Text 用了还没注册的字体会落到系统字，且加载后不重画）。
  const fontsReady = useNsFontsReady();
  if (!fontsReady) return null;
  return (
    <View pointerEvents="box-none" style={[s.toastWrap, { bottom }]}>
      <View testID={testID} accessibilityRole="alert" style={s.toast}>
        <Icon name="check" size={15} color={tone} />
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.toastText}>{text}</NsText>
        {actionLabel && onAction ? (
          <UiPressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction} hitSlop={8} style={s.toastAction}>
            <NsText maxFontSizeMultiplier={1} style={[s.toastActionText, { color: tone }]}>{actionLabel}</NsText>
          </UiPressable>
        ) : null}
      </View>
    </View>
  );
}

/** .inp：面板里的 44 高浅灰输入框（14 墨色字）。原生占位只能一种字体：空着时用 NsText 叠一层灰色占位（同 NsInputButton）。 */
export function NsFieldInput({ value, onChangeText, placeholder, onSubmit, testID }: { value: string; onChangeText: (text: string) => void; placeholder: string; onSubmit?: () => void; testID?: string }) {
  const { s } = useStyles();
  return (
    <View style={s.inp}>
      {value ? null : <View pointerEvents="none" style={s.ph}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.phText}>{placeholder}</NsText></View>}
      <TextInput testID={testID} value={value} onChangeText={onChangeText} accessibilityLabel={placeholder} returnKeyType="done" {...(onSubmit ? { onSubmitEditing: onSubmit } : {})}
        maxFontSizeMultiplier={1} style={s.input} />
    </View>
  );
}

/** .sel.ph：44 高浅灰选择框（左图标 · 灰字占位 · 右 ▾）。 */
export function NsSelectBox({ icon, placeholder, onPress }: { icon: IconName; placeholder: string; onPress?: () => void }) {
  const { s, c } = useStyles();
  return (
    <UiPressable accessibilityRole="button" accessibilityLabel={placeholder} disabled={!onPress} onPress={onPress ?? (() => undefined)} style={s.sel}>
      <Icon name={icon} size={px(14)} color={c.ink2} />
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.selText}>{placeholder}</NsText>
      <View style={s.grow} />
      <Icon name="down" size={px(14)} color={c.ink2} />
    </UiPressable>
  );
}

/** .mw-form：面板里的一列栏目（间距 14）。Task 稿的面板脚 .mw-btns 自带上边距 12（ext-mwt 没有清零）+ 面板间距 12 = 24，
 *  NsSheet 的脚离内容 16 → 这里下补 8。 */
export function NsForm({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.form}>{children}</View>;
}

/** .fld：栏目标签（12 灰，20 高）+ 任意内容。 */
export function NsField({ label, children }: { label: string; children: ReactNode }) {
  const { s } = useStyles();
  return (
    <View style={s.fld}>
      <View style={s.line20}><NsText maxFontSizeMultiplier={1} style={s.small2}>{label}</NsText></View>
      {children}
    </View>
  );
}

const useStyles = createNsStyles((c, dark) => {
  const shadow = { boxShadow: c.lift };
  return StyleSheet.create({
    grow: { flex: 1 },
    shrink: { flexShrink: 1 },
    line20: { height: 20, flexDirection: "row", alignItems: "center" },
    small2: { color: c.ink2, fontSize: 12, lineHeight: 20 },
    p18: { color: c.ink2, fontSize: 12, lineHeight: 18 },
    sub: { height: 20, marginTop: -8, paddingHorizontal: 14 },
    subBold: { color: c.ink, fontWeight: "600" },
    tiles: { flexDirection: "row", gap: 8 },
    tile: { flex: 1, minWidth: 0, alignItems: "center", gap: 4, paddingTop: 14, paddingHorizontal: 8, paddingBottom: 12, borderRadius: 14, backgroundColor: c.card, ...shadow },
    tilePressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
    // .ai：深色 = 填色 #6A7BDF 22% 透明底 + 图标 #7E8FE3（画板实测，a43faf9c0 主色三分法之后）。
    ai: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "rgba(106, 123, 223, 0.22)" : "#E4E9FB" },
    tileText: { color: c.ink, fontSize: 12, lineHeight: 16, fontWeight: "600", textAlign: "center" },
    move: { gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
    // .ch 31 高、标题居中落在 5.5：Chrome 取整到 6（同 NsListCard）。下边距 10。
    ch: { flexDirection: "row", alignItems: "flex-start", height: 31, marginBottom: 10 },
    chTitle: { color: dark ? "#FFFFFF" : c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", marginTop: 6 },
    // .mw-dots：6 高，选中 18 宽主色，其余 6 × 6（--ink-4），间距 5，居中在 31 里（12.5）。
    dots: { flexDirection: "row", alignItems: "center", gap: 5, height: 6, marginTop: 12.5 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.ink4 },
    dotOn: { width: 18, backgroundColor: c.acc },
    chLink: { flexDirection: "row", alignItems: "center", gap: 4, height: 20, marginTop: 6 },
    ctx: { flexDirection: "row", alignItems: "center", gap: 10, height: 44 },
    th: { width: 44, height: 44, borderRadius: 10, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
    mc: { width: 36, height: 22, borderRadius: 2, backgroundColor: "#FBFBFA", boxShadow: "0 2px 5px -1px rgba(0, 0, 0, 0.3)", transform: [{ rotate: "-6deg" }] },
    ctxMain: { flex: 1, minWidth: 0 },
    ctxTitle: { color: c.ink, fontSize: 12, lineHeight: 20, fontWeight: "600" },
    h4: { color: c.ink, fontSize: 18, lineHeight: 26, fontWeight: "600" },
    // .mw-p.s：12/18 灰，上贴 −4。
    p: { color: c.ink2, fontSize: 12, lineHeight: 18, marginTop: -4 },
    np: { flexDirection: "row", alignItems: "center", gap: 8 },
    draft: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.well },
    draftSubject: { color: c.ink, fontSize: 12, lineHeight: 18, fontWeight: "600", marginBottom: 2 },
    ft: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 10 },
    // 浅色 = 主色浅底；深色 = 浮起控件（#202024 + 1px .12）+ 主色字（外壳 G 深色细线）。
    tint: { height: 24, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, borderRadius: 6, flexShrink: 0,
      backgroundColor: dark ? c.ctlBg : "#E4E9FB", ...(dark ? { boxShadow: c.liftSm } : {}) },
    tintText: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 20, fontWeight: "600" },
    list: { paddingVertical: 12, paddingHorizontal: 14 },
    row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, minHeight: 60 },
    ic: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.accSoft },
    decisionGlyph: { transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }] },
    main: { flex: 1, minWidth: 0, gap: 2 },
    rowTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
    lineCard: { flexDirection: "row", alignItems: "center", gap: 8, height: 48, paddingHorizontal: 14 },
    none: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 },
    addRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, height: 38 },
    ckAdd: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderStyle: "dashed", borderColor: c.ink4, alignItems: "center", justifyContent: "center" },
    addText: { flex: 1, color: c.ink2, fontSize: 14, lineHeight: 20 },
    trow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, minHeight: 60 },
    ck: { width: 18, height: 18, borderRadius: 9, boxShadow: `inset 0 0 0 1.5px ${c.ink4}`, alignItems: "center", justifyContent: "center" },
    ckOn: { backgroundColor: c.acc, boxShadow: "none" },
    ttitle: { color: c.ink, fontSize: 14, lineHeight: 20 },
    ttitleDone: { color: c.ink3, textDecorationLine: "line-through" },
    tsub: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
    tend: { alignItems: "flex-end", gap: 1, flexShrink: 0 },
    due: { color: c.ink2, fontSize: 12, lineHeight: 15 },
    dueCjk: { paddingTop: 2 },
    dueCjkOne: { paddingTop: 3 },
    dueStrong: { color: c.ink, fontWeight: "600" },
    overdue: { color: c.ink, fontSize: 12, lineHeight: 20, fontWeight: "600" },
    fill: { flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.well },
    toastWrap: { position: "absolute", left: 14, right: 14 },
    toast: { flexDirection: "row", alignItems: "center", gap: 12, height: 44, paddingTop: 10, paddingRight: 8, paddingBottom: 10, paddingLeft: 14, borderRadius: 10,
      backgroundColor: "#1F1F22", boxShadow: "0 12px 30px -10px rgba(0, 0, 0, 0.4)" },
    toastText: { flex: 1, color: "#FFFFFF", fontSize: 14, lineHeight: 20 },
    toastAction: { paddingHorizontal: 8 },
    toastActionText: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
    inp: { height: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well },
    // 原生输入框按 Noto 的 ascent / descent 垂直居中，设计稿 14/20 的基线按 Inter 支柱：上移 4/3pt（同 NsSearchToolbar / NsInputButton）。
    input: { flex: 1, height: 44, padding: 0, color: c.ink, fontSize: 14, fontFamily: "NotoSansJP-Regular", transform: [{ translateY: -4 / 3 }] },
    ph: { position: "absolute", left: 14, right: 14, top: 12, height: 20 },
    phText: { color: c.ink2, fontSize: 14, lineHeight: 20 },
    sel: { height: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well },
    selText: { color: c.ink2, fontSize: 14, lineHeight: 20, flexShrink: 1 },
    form: { gap: 14, marginBottom: 8 },
    fld: { gap: 6 },
  });
});
