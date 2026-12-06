// NS iOrbit（inbox-iorbit-mobile.html 画板 7–10）新出现的类，App 版。数值 = 画板逐元素 getComputedStyle（浅 / 深，2026-11-30 抽取）。
// .mw-nav .t（上下文行：会话名 18/24 + 一句 12/16 · 右 .ib3 36）· .card.mw-hero（今月の会話 + 额度条 .mw-meter）· .mw-hello · .mw-cmp（输入条；dock = 悬浮胶囊）·
// .mw-q（建议问题行）· .mw-tiles.c2 · .mw-mi（会话行：ピン / 空白 · 标题 · 右时间；cur = 主色浅底）· 对话卡 .card.io（.q 提问气泡 · .concl · .att 附件卡 · .refs2）。
// 通用的 .card / .avM / .ptag / .btn3.xs / .mw-sk / .lsrch / .mw-empty 在 ./components.tsx、./home-components.tsx、./inbox-components.tsx。
import type { ReactNode } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsAvatar, NsCard, NsTag } from "./components";
import type { NsRichPart } from "./home-components";
import { NsRichText } from "./home-components";
import { interHas } from "./inter-coverage";
import { NsText } from "./NsText";
import { createNsStyles } from "./theme";

const px = (n: number) => n as IconSize;
const cjk = (text: string) => [...text].some((ch) => !interHas(ch.codePointAt(0)!));

/** .mw-nav（iOrbit 上下文行）：左 .t（标题 18/24 + 一句 12/16）或 ‹ 返回 + 标题；右 .ib3 36 / .btn3 32（＋ 新規）。 */
export function NsContextNav({ title, sub, back, actions, button, titleOffsetX }: {
  title: string; sub?: string | null | undefined; titleOffsetX?: number | undefined; back?: { label: string; onPress: () => void; icon?: ReactNode } | undefined;
  actions?: readonly { key: string; icon: IconName; label: string; onPress: () => void; testID?: string }[];
  button?: { label: string; icon: IconName; onPress: () => void; testID?: string } | undefined;
}) {
  const { s, c } = useStyles();
  return (
    <View style={s.nav}>
      {back ? (
        <UiPressable testID="ns-nav-back" accessibilityRole="button" accessibilityLabel={back.label} onPress={back.onPress} hitSlop={4} style={s.bk}>
          {back.icon ?? <Icon name="left" size={px(18)} color={c.ink2} />}
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.bkText}>{back.label}</NsText>
        </UiPressable>
      ) : null}
      <View style={[s.navT, titleOffsetX ? { transform: [{ translateX: titleOffsetX }] } : null]}>
        <NsText accessibilityRole="header" maxFontSizeMultiplier={1} numberOfLines={1} style={s.navTitle}>{title}</NsText>
        {sub ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.navSub}>{sub}</NsText> : null}
      </View>
      {(actions ?? []).map((a) => (
        <UiPressable key={a.key} testID={a.testID} accessibilityRole="button" accessibilityLabel={a.label} onPress={a.onPress} hitSlop={4} style={({ pressed }) => [s.ib, pressed && s.pressed]}>
          <Icon name={a.icon} size={px(16)} color={c.ink2} />
        </UiPressable>
      ))}
      {button ? (
        <UiPressable testID={button.testID} accessibilityRole="button" accessibilityLabel={button.label} onPress={button.onPress} style={({ pressed }) => [s.navBtn, pressed && s.pressed]}>
          <Icon name={button.icon} size={px(16)} color={c.ink} />
          <NsText maxFontSizeMultiplier={1} style={s.navBtnText}>{button.label}</NsText>
        </UiPressable>
      ) : null}
    </View>
  );
}

/** .card.mw-hero（iOrbit）：「今月の会話」· 40 大数字 + 回 · あと n 回 胶囊 · 右下额度条（8 高，主色浅调）。 */
export function NsUsageHero({ label, used, unit, left, percent }: { label: string; used: number; unit: string; left: string; percent: number }) {
  // 深色画板的胶囊字是 400（浅色 600），实测 2026-11-30。
  const { s, c, dark } = useStyles();
  return (
    <NsCard testID="ns-iorbit-usage" style={s.hero}>
      <View style={s.heroLabel}><Icon name="sparkle" size={px(14)} color={c.ink2} /><NsText maxFontSizeMultiplier={1} style={s.small}>{label}</NsText></View>
      <View style={s.heroRow}>
        <View style={s.heroValue}>
          <NsText maxFontSizeMultiplier={1} style={s.big}>{used}<NsText style={s.unit}>{` ${unit}`}</NsText></NsText>
          <View style={s.heroD}><View style={s.pill}><PillText text={left} style={s.pillText} bold={!dark} /></View></View>
        </View>
        <View style={s.meter}><View style={[s.meterFill, { width: `${Math.max(0, Math.min(100, percent))}%` }]} /></View>
      </View>
    </NsCard>
  );
}

/** .pill 的字体栈是「Inter, sans-serif」（不是 Noto）：日文落到系统 sans-serif——macOS Chrome / iOS 都是 Hiragino Sans（600 → W6）。 */
function PillText({ text, style, bold }: { text: string; style: object; bold: boolean }) {
  const runs: { t: string; inter: boolean }[] = [];
  for (const ch of text) {
    const inter = interHas(ch.codePointAt(0)!);
    const last = runs[runs.length - 1];
    if (last && last.inter === inter) last.t += ch; else runs.push({ t: ch, inter });
  }
  return (
    <Text allowFontScaling={false} style={[style, { fontFamily: bold ? "Inter-SemiBold" : "Inter-Regular", fontWeight: "normal" }]}>
      {runs.map((r, i) => (r.inter ? <Text key={i}>{r.t}</Text> : <Text key={i} style={{ fontFamily: bold ? "HiraginoSans-W6" : "HiraginoSans-W3" }}>{r.t}</Text>))}
    </Text>
  );
}

/** .mw-hello：问候 18/26 + 一句 14/22 灰。 */
export function NsHello({ title, line }: { title: string; line: string }) {
  const { s } = useStyles();
  return (
    <View style={s.hello}>
      <NsText maxFontSizeMultiplier={1} style={s.helloTitle}>{title}</NsText>
      {/* Chrome（ja）允许「く|ださい」这类断行，iOS standard 不允许 → none（同人物页资料值）。 */}
      <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={s.helloLine}>{line}</NsText>
    </View>
  );
}

/** .mw-cmp（iOrbit 输入条）：＋（参照）· 一行输入 · 音声 · 「質問する」。dock = 悬浮胶囊（圆角 22 + 投影，图标按钮不浮起）。
 *  App 没有可用的 ＋ / 音声 时只占位不画（同 Web：不支持的按钮不画、位置保留）。 */
export function NsComposer({ value, onChangeText, placeholder, sendLabel, onSend, sendDisabled = false, editable = true, dock = false, round = false, onPlus, plusLabel, onMic, micLabel, testID = "ns-iorbit-input" }: {
  value: string; onChangeText: (text: string) => void; placeholder: string; sendLabel: string; onSend: () => void; sendDisabled?: boolean; editable?: boolean; dock?: boolean;
  /** iOrbit 全屏层（画板 19–26）：发送 = 36 正圆只图标（12-05 晚 用户），占位字 = ink-3。 */
  round?: boolean;
  onPlus?: (() => void) | undefined; plusLabel?: string; onMic?: (() => void) | undefined; micLabel?: string; testID?: string;
}) {
  const { s, c } = useStyles();
  const ib = (icon: IconName, label: string | undefined, onPress: (() => void) | undefined) => onPress
    ? <UiPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.cib, s.lastLine, !dock && s.cibLift, pressed && s.pressed]}><Icon name={icon} size={px(16)} color={c.ink2} /></UiPressable>
    : <View style={[s.cib, s.lastLine, !dock && s.cibLift, s.hidden]} />;
  return (
    <View style={[s.cmp, dock && s.cmpDock]}>
      {ib("plus", plusLabel, onPlus)}
      <View style={[s.grow, s.lastLine]}>
        {value ? null : <View pointerEvents="none" style={s.ph}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.phText, round && s.phRound]}>{placeholder}</NsText></View>}
        <TextInput testID={testID} value={value} onChangeText={onChangeText} editable={editable} multiline accessibilityLabel={placeholder} maxFontSizeMultiplier={1} style={s.input} />
      </View>
      {ib("mic", micLabel, onMic)}
      <UiPressable testID={`${testID}-send`} accessibilityRole="button" accessibilityLabel={sendLabel} accessibilityState={{ disabled: sendDisabled }} disabled={sendDisabled} onPress={onSend}
        style={[s.send, s.lastLine, round && s.sendRound, sendDisabled && s.sendOff]}>
        <Icon name="send" size={px(16)} color="#FFFFFF" />
        {round ? null : <NsText maxFontSizeMultiplier={1} style={s.sendText}>{sendLabel}</NsText>}
      </UiPressable>
    </View>
  );
}

/** .mw-q：建议问题一行（44 高，28 主色浅底图标块 · 14 字 · ›；最后一行没有底线）。 */
export function NsQuestionRows({ items }: { items: readonly { key: string; icon: IconName; label: string; onPress: () => void }[] }) {
  const { s, c, dark } = useStyles();
  return (
    <View>
      {items.map((it, i) => (
        <UiPressable key={it.key} testID={`ns-iorbit-q-${it.key}`} accessibilityRole="button" accessibilityLabel={it.label} onPress={it.onPress} style={[s.q, i < items.length - 1 && s.qLine]}>
          <View style={s.qi}><Icon name={it.icon} size={px(14)} color={dark ? c.acc : c.accInk} /></View>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.qText}>{it.label}</NsText>
          <Icon name="right" size={px(14)} color={c.ink2} />
        </UiPressable>
      ))}
    </View>
  );
}

/** .mw-tiles.c2：2×2 浅灰块（28 圆图标 · 12/16 粗体 · 12/16 灰两行）。 */
export function NsCapTiles({ items }: { items: readonly { key: string; icon: IconName; title: string; line: string }[] }) {
  const { s, c, dark } = useStyles();
  return (
    <View style={s.tiles}>
      {[0, 2].map((at) => (
        <View key={at} style={s.tileRow}>
          {items.slice(at, at + 2).map((it) => (
            <View key={it.key} style={s.tile}>
              <View style={s.ai}><Icon name={it.icon} size={px(14)} color={dark ? c.acc : c.accInk} /></View>
              <NsText maxFontSizeMultiplier={1} style={s.tileTitle}>{it.title}</NsText>
              <NsText maxFontSizeMultiplier={1} style={s.tileLine}>{it.line}</NsText>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** .mw-mi（会话一行，48 高）：ピン留め = pin 18 灰，其余空白 18 · 标题 14 · 右 12 灰时间；cur = 当前会话（主色浅底、标题 600）。 */
export function NsConvRow({ title, when, pinned, current = false, onPress, onLongPress, testID }: { title: string; when: string; pinned: boolean; current?: boolean; onPress: () => void; onLongPress?: (() => void) | undefined; testID?: string }) {
  const { s, c } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={`${title} ${when}`} accessibilityState={{ selected: current }} onPress={onPress} {...(onLongPress ? { onLongPress } : {})} style={[s.mi, current && s.miCur]}>
      {pinned ? <Icon name="pin" size={px(18)} color={c.ink2} /> : <View style={s.blank} />}
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.miText, current && s.miTextCur]}>{title}</NsText>
      <NsText maxFontSizeMultiplier={1} style={[s.miWhen, cjk(when) ? s.miWhenCjk : null]}>{when}</NsText>
    </UiPressable>
  );
}

/** .mw-empty（居中，44 图标）：一句粗体 + 一句灰字。 */
export function NsBigEmpty({ icon, title, line }: { icon: IconName; title: string; line: string }) {
  const { s, c } = useStyles();
  return (
    <View style={s.empty}>
      <View style={s.emptyIc}><Icon name={icon} size={px(20)} color={c.ink2} /></View>
      <NsText maxFontSizeMultiplier={1} style={s.emptyTitle}>{title}</NsText>
      <NsText maxFontSizeMultiplier={1} style={s.emptyLine}>{line}</NsText>
    </View>
  );
}

// ——— 对话卡（画板 7）———

/** .card.io > .thr2：一问一答（间距 14）。 */
export function NsAnswerCard({ children, testID }: { children: ReactNode; testID?: string }) {
  const { s } = useStyles();
  return <NsCard {...(testID ? { testID } : {})} style={s.io}><View style={s.thr}>{children}</View></NsCard>;
}
/** .q：你的问题 = 右侧主色浅底气泡（宽 86%）。 */
export function NsQuestionBubble({ text }: { text: string }) {
  const { s } = useStyles();
  return <View style={s.qRow}><View style={s.qb}><NsText selectable maxFontSizeMultiplier={1} style={s.qbText}>{text}</NsText></View></View>;
}
/** .ans：结论 14/22（粗体 600）+ 附件卡 + 参照（间距 12）。 */
export function NsAnswer({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.ans}>{children}</View>;
}
export function NsConclusion({ parts }: { parts: readonly NsRichPart[] }) {
  const { s } = useStyles();
  return <NsText selectable maxFontSizeMultiplier={1} style={s.concl}><NsRichText parts={parts} boldStyle={s.conclB} /></NsText>;
}
/** .att：附件卡（1px 描边 12 圆角）：.ah 40（图标 15 · 14/600 标题 · 件数 · 右标签）· 正文 · .af 浅灰脚（一句 + 右对齐 XS 按钮）。 */
export function NsAttachment({ icon, title, count, tag, children, note, buttons }: {
  icon: IconName; title: string; count?: string | undefined; tag?: string | undefined; children: ReactNode; note?: string | undefined; buttons?: ReactNode;
}) {
  const { s, c } = useStyles();
  return (
    <View style={s.att}>
      {/* 1px 内描边在子元素底色下面（Chrome 的 inset 阴影画在子元素背景之下：浅灰脚盖住了描边）；iOS 的 inset 画在子视图上面 → 单独垫一层。 */}
      <View pointerEvents="none" style={s.attRing} />
      <View style={s.ah}>
        <Icon name={icon} size={px(15)} color={c.ink2} />
        <NsText maxFontSizeMultiplier={1} style={s.ahTitle}>{title}</NsText>
        {count ? <NsText maxFontSizeMultiplier={1} style={s.small}>{count}</NsText> : null}
        <View style={s.grow} />
        {tag ? <NsTag label={tag} /> : null}
      </View>
      {children}
      {buttons || note !== undefined ? (
        <View style={s.af}>
          {/* .nt 独占一行（空的时候高 0，按钮行仍在下一行）。 */}
          {note ? <NsText maxFontSizeMultiplier={1} style={[s.small, s.afNote]}>{note}</NsText> : note === "" ? <View style={s.afNote} /> : null}
          <View style={s.afBtns}>{buttons}</View>
        </View>
      ) : null}
    </View>
  );
}
/** .ati：附件卡里的一行（头像 24 · 标题 14/600 + 一句 12 · XS 按钮 · × 24）。 */
export function NsAttItem({ initial, seed, title, meta, first, right }: { initial: string; seed?: string | undefined; title: string; meta: string; first: boolean; right?: ReactNode }) {
  const { s } = useStyles();
  return (
    <View style={[s.ati, !first && s.atiLine]}>
      <NsAvatar text={initial} seed={seed} size={24 as 26} />
      <View style={s.atiText}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.atiTitle}>{title}</NsText>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small}>{meta}</NsText>
      </View>
      {right}
    </View>
  );
}
export function NsAttBody({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.ab}>{children}</View>;
}
/** .ab.drf2：草稿正文（件名 14/600 · 本文 14/21 灰，三行截断）。 */
export function NsDraftBody({ subject, body }: { subject: string; body: string }) {
  const { s } = useStyles();
  return (
    <View style={s.drf}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.drfSubject}>{subject}</NsText>
      <NsText maxFontSizeMultiplier={1} numberOfLines={3} style={s.drfBody}>{body}</NsText>
    </View>
  );
}
/** .ib3.xs：24 小图标按钮（浮起）。 */
export function NsTinyIcon({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { s, c } = useStyles();
  return <UiPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [s.tib, pressed && s.pressed]}><Icon name={icon} size={px(13)} color={c.ink2} /></UiPressable>;
}
/** .refs2：参照一行（book 13 · 12 灰 · 右 .ib3.xs）。 */
export function NsRefs({ text, action }: { text: string; action?: ReactNode }) {
  const { s, c } = useStyles();
  return (
    <View style={s.refs}>
      <Icon name="book" size={px(13)} color={c.ink2} />
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small, s.shrink]}>{text}</NsText>
      <View style={s.grow} />
      {action}
    </View>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  hidden: { opacity: 0 },
  pressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
  small: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  // .mw-nav：44 高，左 18 右 14，间距 4（在 .mw-v 里 margin 0 −6 −2 −4）。
  nav: { flexDirection: "row", alignItems: "center", gap: 4, height: 44, paddingLeft: 18, paddingRight: 14, marginLeft: -4, marginRight: -6, marginBottom: -2 },
  bk: { flexDirection: "row", alignItems: "center", gap: 2, height: 36, paddingLeft: 2, paddingRight: 8 },
  bkText: { color: c.ink2, fontSize: 14, lineHeight: 20 },
  navT: { flex: 1, minWidth: 0 },
  navTitle: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  navSub: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  ib: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  navBtn: { height: 32, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, borderRadius: 8, backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  navBtnText: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  // .card.mw-hero：padding 12 14 14；第一行 20；第二行 左数字块（.v 上 2、间距 4）+ 右额度条（底对齐，左间距 14）。
  hero: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14 },
  heroLabel: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
  heroRow: { flexDirection: "row", alignItems: "flex-end", gap: 14 },
  heroValue: { paddingTop: 2, gap: 4 },
  // 40/44 + 内联 12 的「回」（Noto 参与）：行盒 54 高、基线在 36.5——同人脈页大数字，下补 10。
  big: { color: c.ink, fontSize: 40, lineHeight: 44, marginBottom: 10, fontWeight: "600", letterSpacing: -1.2 },
  unit: { color: c.ink2, fontSize: 12, fontWeight: "400", letterSpacing: 0 },
  heroD: { flexDirection: "row", alignItems: "center", height: 20 },
  pill: { height: 20, paddingHorizontal: 8, borderRadius: 999, justifyContent: "center", backgroundColor: dark ? c.accSoft : "rgba(68, 34, 17, 0.06)" },
  // .m3 .pill 带 font-feature-settings: "tnum"（ns.css），等宽数字的「1」比比例字宽。
  pillText: { color: dark ? c.accInk : c.ink2, fontSize: 12, lineHeight: 20, fontWeight: "600", fontVariant: ["tabular-nums"] },
  meter: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: dark ? "#2A2A2F" : c.well, marginBottom: 0 },
  meterFill: { height: 8, borderRadius: 4, backgroundColor: dark ? "#424C7F" : "#97A7EC" },
  hello: { gap: 4, paddingTop: 12, paddingHorizontal: 2, paddingBottom: 4 },
  helloTitle: { color: c.ink, fontSize: 18, lineHeight: 26, fontWeight: "600" },
  helloLine: { color: c.ink2, fontSize: 14, lineHeight: 22 },
  // 多行（12-05 用户，对标 Claude）：输入框 1 行起随内容长高，最多 6 行（6 × 20 + 上下 6 = 132）后框内滚动；
  // 行尾对齐：+ / 麦克风 / 发送贴最后一行（flex-end）。32 高的件下留 2，和 36 发送钮在单行时仍同一中线（与改前 center 逐像素相同）。
  cmp: { minHeight: 44, flexDirection: "row", alignItems: "flex-end", gap: 4, paddingTop: 4, paddingBottom: 4, paddingLeft: 12, paddingRight: 6, borderRadius: 12,
    backgroundColor: dark ? c.well : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.12)" : c.line2}` },
  cmpDock: { borderRadius: 22, boxShadow: dark ? "inset 0 0 0 1px rgba(255, 255, 255, 0.12)" : `inset 0 0 0 1px ${c.line2}, 0 12px 30px -14px rgba(29, 20, 49, 0.35)` },
  cib: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cibLift: { backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  ph: { position: "absolute", left: 0, right: 0, top: 6, height: 20 },
  phText: { color: c.ink2, fontSize: 14, lineHeight: 20 },
  lastLine: { marginBottom: 2 },
  input: { minHeight: 32, maxHeight: 132, paddingTop: 6, paddingBottom: 6, paddingLeft: 0, paddingRight: 0, color: c.ink, fontSize: 14, lineHeight: 20, fontFamily: "NotoSansJP-Regular" },
  send: { height: 32, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, borderRadius: 8, backgroundColor: c.acc, ...(c.primaryShadow ? { boxShadow: c.primaryShadow } : {}) },
  sendRound: { width: 36, height: 36, paddingHorizontal: 0, gap: 0, borderRadius: 18, justifyContent: "center", marginBottom: 0 },
  phRound: { color: c.ink3 },
  sendOff: { opacity: 0.85 },
  sendText: { color: "#FFFFFF", fontSize: 14, lineHeight: 20, fontWeight: "600" },
  q: { height: 44, flexDirection: "row", alignItems: "center", gap: 10 },
  // 带 1px 底线的 44 行：内容区 43、居中落在 .5——Chrome 落到下一个 3x 像素、RN 落到上一个（3x 量墨迹差 2/3pt）→ 上补 4/3。
  qLine: { borderBottomWidth: 1, borderBottomColor: c.line, paddingTop: 4 / 3 },
  qi: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: c.accSoft },
  qText: { flex: 1, color: c.ink, fontSize: 14, lineHeight: 20 },
  tiles: { gap: 8 },
  tileRow: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, gap: 4, padding: 10, borderRadius: 12, backgroundColor: c.well },
  ai: { width: 28, height: 28, borderRadius: 14, marginBottom: 2, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "#2A2A2F" : "#FFFFFF" },
  tileTitle: { color: c.ink, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  tileLine: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  mi: { height: 48, flexDirection: "row", alignItems: "center", gap: 12 },
  miCur: { marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: dark ? "rgba(105, 122, 222, 0.18)" : c.accSoft },
  blank: { width: 18 },
  miText: { flex: 1, color: c.ink, fontSize: 14, lineHeight: 20 },
  miTextCur: { fontWeight: "600" },
  // em：line-height normal（纯数字 Inter = 15；「月」等日文 Noto 参与 = 17、基线 14 → 15 + 上补 2）。
  miWhen: { color: c.ink2, fontSize: 12, lineHeight: 15 },
  miWhenCjk: { paddingTop: 2 },
  empty: { alignItems: "center", gap: 4, paddingTop: 16, paddingHorizontal: 8, paddingBottom: 12 },
  emptyIc: { width: 44, height: 44, borderRadius: 22, marginBottom: 6, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  emptyTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textAlign: "center" },
  emptyLine: { color: c.ink2, fontSize: 12, lineHeight: 18, textAlign: "center" },
  io: { padding: 14 },
  thr: { gap: 14 },
  qRow: { flexDirection: "row", justifyContent: "flex-end" },
  qb: { maxWidth: "86%", paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.accSoft }, // 12-05 画板 23 深色 = --acc-soft（旧 rgba(109,96,138,.24)）
  qbText: { color: c.ink, fontSize: 14, lineHeight: 22 },
  ans: { gap: 12 },
  concl: { color: c.ink, fontSize: 14, lineHeight: 22 },
  conclB: { fontWeight: "600" },
  att: { borderRadius: 12, overflow: "hidden", backgroundColor: dark ? "transparent" : c.card },
  attRing: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: 12, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.12)" : c.line2}` },
  // 同 qLine：40 高 + 底线 1 → 内容区 39 居中落在 .5，上补 4/3。
  ah: { height: 40, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingTop: 2 / 3, borderBottomWidth: 1, borderBottomColor: c.line },
  ahTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  ab: { paddingHorizontal: 12 },
  ati: { height: 52, flexDirection: "row", alignItems: "center", gap: 8 },
  // 52 高 + 顶线 1 → 内容区 51 居中落在 .5（3x 量墨迹差 1/3pt）→ 上补 2/3。
  atiLine: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 2 / 3 },
  atiText: { flex: 1, minWidth: 0 },
  atiTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  af: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.well },
  afNote: { width: "100%" },
  afBtns: { flex: 1, flexDirection: "row", justifyContent: "flex-end", gap: 6 },
  drf: { paddingVertical: 10, paddingHorizontal: 12 },
  drfSubject: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", marginBottom: 4 },
  drfBody: { color: c.ink2, fontSize: 14, lineHeight: 21 },
  tib: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  refs: { height: 24, flexDirection: "row", alignItems: "center", gap: 6 },
}));
