// NS（新风格）首页用到的手机组件，App 版。每个组件对应 kit/ns-mobile.css 里的同名类（注释里写类名），
// 数值 = 在 Chrome 里对 home-mobile.html 画板逐元素取 getComputedStyle（scripts/visual/ns-dump.mjs），不是目测。
// 通用的 .card / .avM / .ptag / .pill / .ill 在 ./components.tsx；这里只放首页新出现的类。
import type { ReactNode } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import Svg, { Path } from "../components/ui/svg";
import { NsAvatar, NsCard, NsDeltaPill, NsIll, NsTag, type NsIllKind, type NsTagTone } from "./components";
import { interHas } from "./inter-coverage";
import { NsRichText, NsText, type NsRichPart } from "./NsText";
import { createNsStyles } from "./theme";

export { NsRichText, type NsRichPart } from "./NsText";

const px = (n: number) => n as IconSize;

/** kit 图标「msg」（App 图标集里没有同形的；路径照 kit.js 抄）。 */
function MsgIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5v-3.5h0a1.5 1.5 0 0 1-1.5-1.5Z" />
    </Svg>
  );
}

/** .mw-sub：页名下一行灰字（12/20，缩进 14，上贴 −8）。 */
export function NsPageSub({ text }: { text: string }) {
  const { s } = useStyles();
  return <View style={s.sub}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.subText}>{text}</NsText></View>;
}

/** .btn3.xs（24 高 · 12/600 · 6 圆角）；primary = .p（主色底白字）。 */
export function NsSmallButton({ label, icon, primary = false, onPress, testID }: { label: string; icon?: IconName | "msg"; primary?: boolean; onPress: () => void; testID?: string }) {
  const { s, c } = useStyles();
  const color = primary ? "#FFFFFF" : c.ink;
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [s.btn, primary ? s.btnP : s.btnS, pressed && !primary && s.btnSPressed]}>
      {icon ? <Icon name={icon as IconName} size={px(12)} color={color} /> : null}
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.btnText, { color }]}>{label}</NsText>
    </UiPressable>
  );
}

/** .card.mw-list.mw-live：首页第 2 位的一条横条（会場モード / はじめの 2 ステップ）。
 *  左 = .mw-th 封面 44（会場）或 .mw-ic.acc 32 圆图标（引导）；右 = › 14，引导另有 .ib3.xs × 关闭。 */
export function NsLiveBar({ lead, title, sub, onPress, onClose, closeLabel, testID }: {
  lead: { kind: "cover"; uri: string | null } | { kind: "icon"; icon: IconName }; title: string; sub: string; onPress: () => void;
  onClose?: (() => void) | undefined; closeLabel?: string; testID?: string | undefined;
}) {
  const { s, c, dark } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.live}>
      <UiPressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={s.liveRow}>
        {lead.kind === "cover"
          ? <View style={s.th}>{lead.uri ? <Image source={{ uri: lead.uri }} resizeMode="cover" style={s.thImg} accessibilityIgnoresInvertColors /> : null}</View>
          : <View style={s.ic}><Icon name={lead.icon} size={15} color={dark ? c.acc : c.accInk} /></View>}
        <View style={s.liveMain}>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.liveTitle}>{title}</NsText>
          <View style={s.line20}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{sub}</NsText></View>
        </View>
        {onClose ? (
          <View style={s.liveEnd}>
            <UiPressable testID={testID ? `${testID}-close` : undefined} accessibilityRole="button" accessibilityLabel={closeLabel ?? ""} onPress={onClose} hitSlop={10} style={s.ibXs}>
              <Icon name="x" size={13} color={c.ink2} />
            </UiPressable>
            <Icon name="right" size={16} color={c.ink2} />
          </View>
        ) : <Icon name="right" size={px(14)} color={c.ink2} />}
      </UiPressable>
    </NsCard>
  );
}

export interface NsMiniStat {
  key: string;
  label: string;
  value: number;
  unit: string;
  /** 12 个月（旧 → 新），0–100。 */
  bars: number[];
  sub: { kind: "up"; n: number; tail: string } | { kind: "text"; text: string };
  onPress?: (() => void) | undefined;
}

export type NsMiniStatSlot = NsMiniStat | { pending: true; key: string; label: string };

/** .mw-mini.q2：两列小数字卡（标签 · 22 数字 + 单位 · 18 高迷你柱 · 一行）。 */
export function NsMiniStats({ items, compact = false, charts = true }: { items: readonly NsMiniStatSlot[]; /** G2b 編集モード：只画标签 + 数字（不画迷你柱与下行）。 */ compact?: boolean; charts?: boolean }) {
  const { s, c } = useStyles();
  const rows: NsMiniStatSlot[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return (
    <View style={s.mini}>
      {rows.map((row, r) => {
        // 有涨跌胶囊的格：胶囊按基线放进 20 的行，行盒撑到 20.5（Chrome 实测），同一行的格一起拉高。
        // 第一行 117.5 高时第二行落在 x.5：Chrome 把第二行的卡对齐到下一个整点、高度少 0.5（总高不变），这里照做。
        const pill = !compact && row.some((it) => "sub" in it && it.sub.kind === "up");
        const afterHalf = !compact && r > 0 && rows[r - 1]!.some((it) => "sub" in it && it.sub.kind === "up");
        return (
          <View key={r} style={[s.miniRow, afterHalf && { marginTop: 0.5 }]}>
            {row.map((it) => "pending" in it ? (
              <View key={it.key} style={s.miniCell}>
                <View style={s.line20}><NsText numberOfLines={1} style={s.small2}>{it.label}</NsText></View>
                <View style={s.miniValue}><View style={{ width: 40, height: 22, borderRadius: 6, backgroundColor: c.well }} /></View>
                {compact ? null : <>
                  {charts ? <View style={[s.mbars, { borderRadius: 6, backgroundColor: c.well }]} /> : null}
                  <View style={[s.miniSub, { borderRadius: 6, backgroundColor: c.well }, pill && !afterHalf && { height: 20.5 }]} />
                </>}
              </View>
            ) : (
              <UiPressable key={it.key} testID={`ns-home-kpi-${it.key}`} accessibilityRole={it.onPress ? "button" : "text"} accessibilityLabel={`${it.label} ${it.value}${it.unit}`}
                disabled={!it.onPress} onPress={it.onPress ?? (() => undefined)} style={s.miniCell}>
                <View style={s.line20}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{it.label}</NsText></View>
                {/* b 22/26 + 内联 small 12（左 2）：行盒 30，基线仍在 26 行的 21。 */}
                <View style={s.miniValue}>
                  <NsText maxFontSizeMultiplier={1} style={s.miniNum}>{it.value}</NsText>
                  {it.unit ? <NsText maxFontSizeMultiplier={1} style={s.miniUnit}>{it.unit}</NsText> : null}
                </View>
                {compact || !charts ? null : <NsMiniBars values={it.bars} />}
                {compact ? null : <View style={[s.miniSub, pill && !afterHalf && { height: 20.5 }]}>
                  {it.sub.kind === "up"
                    ? <><NsDeltaPill value={it.sub.n} />{it.sub.tail ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small2, s.pillTail]}>{it.sub.tail}</NsText> : null}</>
                    : <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{it.sub.text}</NsText>}
                </View>}
              </UiPressable>
            ))}
          </View>
        );
      })}
    </View>
  );
}

/** .mw-mini .mw-bars：18 高、柱距 2、圆角 2，最矮 3，最后一根主色。 */
export function NsMiniBars({ values }: { values: readonly number[] }) {
  const { s } = useStyles();
  return (
    <View style={s.mbars}>
      {values.map((v, i) => <View key={i} style={[s.mbar, i === values.length - 1 && s.barOn, { height: Math.max(3, (18 * Math.max(v, 4)) / 100) }]} />)}
    </View>
  );
}

/** .card.mw-list + .ch：卡头（14/600 标题 · .cnt3 数字 · 右「すべて ›」），下面放行。 */
export function NsListCard({ title, count, allLabel, onAll, children, testID }: {
  title: string; count?: number | undefined; allLabel?: string; onAll?: (() => void) | undefined; children: ReactNode; testID?: string | undefined;
}) {
  const { s, c } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.list}>
      <View style={s.ch}>
        <NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.chTitle}>{title}</NsText>
        {count !== undefined ? <View style={s.cnt}><NsText maxFontSizeMultiplier={1} style={s.cntText}>{count}</NsText></View> : null}
        <View style={s.grow} />
        {onAll && allLabel ? (
          <UiPressable accessibilityRole="link" accessibilityLabel={`${title} ${allLabel}`} onPress={onAll} hitSlop={8} style={s.chLink}>
            <NsText maxFontSizeMultiplier={1} style={s.small2}>{allLabel}</NsText>
            <Icon name="right" size={13} color={c.ink2} />
          </UiPressable>
        ) : null}
      </View>
      {children}
    </NsCard>
  );
}

/** .mw-row.t：今日やること一行 = ○ · 标题（14/400）/ 标签 + 一句 · 右：期限（一行或「日期 + 期限切れ」）。 */
export function NsTodoRow({ title, tag, memo, due, overdueLabel, onPress, testID }: {
  title: string; tag?: { label: string; tone: NsTagTone } | undefined; memo?: string | undefined; due: string; overdueLabel?: string | undefined; onPress: () => void; testID?: string | undefined;
}) {
  const { s } = useStyles();
  // .r.one span 是 line-height: normal：含日文时 Noto 参与行高（17、基线 14）→ 15 行高 + 上补 2（单独一行时补 3，见 dueCjkOne）；纯数字（Inter）= 15。
  const cjk = [...due].some((ch) => !interHas(ch.codePointAt(0)!));
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={s.trow}>
      <View style={s.ck} />
      <View style={s.tmain}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.ttitle}>{title}</NsText>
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

/** .mw-empty.inl：卡里的空状态（12/18 灰字两行 + 右 XS 主按钮）。 */
export function NsInlineEmpty({ text, action }: { text: string; action?: ReactNode }) {
  const { s } = useStyles();
  return (
    <View style={s.empty}>
      <NsText maxFontSizeMultiplier={1} style={s.emptyText}>{text}</NsText>
      {action}
    </View>
  );
}

/** .mw-sec：区标题（14/600 · 12 灰的件数或说明 · 右「すべて ›」）。x = .mw-sec.x（居中对齐、24 高，右边放进度与按钮）。 */
export function NsSection({ title, note, allLabel, onAll, x = false, children, testID }: {
  title: string; note?: string | undefined; allLabel?: string; onAll?: (() => void) | undefined; x?: boolean; children?: ReactNode; testID?: string | undefined;
}) {
  const { s, c } = useStyles();
  return (
    <View testID={testID} style={[s.sec, x && s.secX]}>
      <NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.secTitle}>{title}</NsText>
      {/* align-items: baseline：12 的说明比 14 的标题低 1。 */}
      {note ? <NsText maxFontSizeMultiplier={1} style={[s.small2, !x && s.secNote]}>{note}</NsText> : null}
      <View style={s.grow} />
      {onAll && allLabel ? (
        <UiPressable accessibilityRole="link" accessibilityLabel={`${title} ${allLabel}`} onPress={onAll} hitSlop={8} style={[s.secLink, !x && s.secNote]}>
          <NsText maxFontSizeMultiplier={1} style={s.small2}>{allLabel}</NsText>
          <Icon name="right" size={12} color={c.ink2} />
        </UiPressable>
      ) : null}
      {children}
    </View>
  );
}

/** .mw-sec.x .pg：完成度（40 × 4 细条 + 百分比）。 */
export function NsProgress({ percent }: { percent: number }) {
  const { s } = useStyles();
  return (
    <View style={s.pg}>
      <View style={s.pgTrack}><View style={[s.pgFill, { width: (40 * Math.max(0, Math.min(100, percent))) / 100 }]} /></View>
      <NsText maxFontSizeMultiplier={1} style={s.small2}>{`${percent}%`}</NsText>
    </View>
  );
}

export interface NsEventCardData {
  id: string;
  cover: string | null;
  month: string;
  day: string;
  title: string;
  when: string;
  status?: string | undefined;
  note?: string | undefined;
}

/** .mw-hs > .mw-ev：横滑活动卡（214 宽；封面 100 + 日期块 + 状态；标题 / 时间地点 / 主色一行）。 */
export function NsEventStrip({ items, onOpen }: { items: readonly NsEventCardData[]; onOpen: (id: string) => void }) {
  const { s } = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.hs} contentContainerStyle={s.hsContent}>
      {items.map((e) => (
        <UiPressable key={e.id} testID={`ns-home-event-${e.id}`} accessibilityRole="button" accessibilityLabel={e.title} onPress={() => onOpen(e.id)} style={s.ev}>
          <View style={s.evClip}>
            <View style={s.cv}>
              {e.cover ? <Image source={{ uri: e.cover }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : null}
              <View style={s.dtc}>
                <NsText maxFontSizeMultiplier={1} style={s.dtcMonth}>{e.month}</NsText>
                <NsText maxFontSizeMultiplier={1} style={s.dtcDay}>{e.day}</NsText>
              </View>
              {e.status ? <View style={s.st}><NsText maxFontSizeMultiplier={1} style={s.stText}>{e.status}</NsText></View> : null}
            </View>
            <View style={s.evBody}>
              <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.evTitle}>{e.title}</NsText>
              <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{e.when}</NsText>
              {e.note ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.evNote}>{e.note}</NsText> : null}
            </View>
          </View>
        </UiPressable>
      ))}
    </ScrollView>
  );
}

export type NsNudgeThumb = { kind: "cover"; uri: string | null } | { kind: "card" } | { kind: "steps"; fills: readonly [number, number, number] };
export type NsNudgeMiddle =
  | { kind: "people"; initials: readonly string[]; parts: readonly NsRichPart[] }
  | { kind: "note"; text: string }
  | { kind: "cover"; uri: string | null; parts: readonly NsRichPart[] }
  | { kind: "text"; parts: readonly NsRichPart[] };
export interface NsNudgeData {
  key: string;
  thumb: NsNudgeThumb;
  title: string;
  sub: string;
  headline: string;
  middle: NsNudgeMiddle | null;
  primary: string;
}

/** .card.mw-nudge：iOrbit 提醒卡（关联缩略 44 + 名称 + iOrbit 标 / 18 一句结论 / 头像叠或依据 / 「↻ 別の話題」+ 主按钮）。 */
export function NsNudgeCard({ data, sourceLabel, otherLabel, onOther, onPrimary, onOpen, testID, alignSourceToEnd = false }: {
  data: NsNudgeData; sourceLabel: string; otherLabel: string; alignSourceToEnd?: boolean; onOther?: (() => void) | undefined; onPrimary: () => void; onOpen?: (() => void) | undefined; testID?: string | undefined;
}) {
  const { s, c, dark } = useStyles();
  const t = data.thumb;
  const m = data.middle;
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.nudge}>
      <UiPressable accessibilityRole="button" accessibilityLabel={data.title} disabled={!onOpen} onPress={onOpen ?? (() => undefined)} style={s.ctx}>
        {t.kind === "cover" ? <View style={s.th}>{t.uri ? <Image source={{ uri: t.uri }} resizeMode="cover" style={s.thImg} accessibilityIgnoresInvertColors /> : null}</View>
          : t.kind === "card" ? (
            <View style={[s.th, s.thCenter]}>
              <View style={s.mc}>{bar(14, 2.5, 4, 6, "#3A3640")}{bar(10, 1.5, 4, 10, "#9A96A0")}{bar(18, 1.5, 4, 16, "#B4B0BA")}{bar(5, 5, 27, 4, c.acc)}</View>
            </View>
          ) : (
            <View style={[s.th, s.stp]}>
              {t.fills.map((f, i) => (
                <View key={i} style={[s.step, { height: [10, 18, 26][i] }]}>
                  {/* 细边画在填充下面（Chrome 的 ::after 盖在 inset 阴影之上；RN 的 inset 阴影会盖住子视图）。 */}
                  <View style={s.stepRing} />
                  <View style={[s.stepFill, { height: `${Math.max(0, Math.min(100, f))}%` }]} />
                </View>
              ))}
            </View>
          )}
        <View style={s.ctxMain}>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.ctxTitle}>{data.title}</NsText>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{data.sub}</NsText>
        </View>
        <View style={s.src}>
          <Icon name="sparkle" size={13} color={c.ink3} />
          <NsText maxFontSizeMultiplier={1} style={[s.srcText, { color: dark ? c.acc : c.accInk }, alignSourceToEnd && s.endText]}>{sourceLabel}</NsText>
        </View>
      </UiPressable>
      <NsText maxFontSizeMultiplier={1} style={s.h4}>{data.headline}</NsText>
      {m ? (
        <View style={s.np}>
          {m.kind === "people" ? <View style={s.avs}>{m.initials.map((a, i) => <View key={`${a}${i}`} style={i > 0 && s.avNext}><NsAvatar text={a} size={26} outline={c.card} /></View>)}</View> : null}
          {m.kind === "note" ? <Icon name="note" size={16} color={c.ink2} /> : null}
          {m.kind === "cover" ? <View style={s.th2}>{m.uri ? <Image source={{ uri: m.uri }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : null}</View> : null}
          {/* 文字行固定 20 高再居中（含粗体内联段时 RN 的文字盒比 20 高，居中会低 1.33）。 */}
          <View style={[s.line20, s.shrink]}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{m.kind === "note" ? m.text : <NsRichText parts={m.parts} boldStyle={s.npBold} />}</NsText></View>
        </View>
      ) : null}
      <View style={s.ft}>
        <View style={s.grow} />
        {onOther ? <NsSmallButton testID="ns-home-nudge-other" icon="refresh" label={otherLabel} onPress={onOther} /> : null}
        <NsSmallButton testID="ns-home-nudge-primary" primary label={data.primary} onPress={onPrimary} />
      </View>
    </NsCard>
  );
}
const bar = (w: number, h: number, x: number, y: number, color: string) => <View style={{ position: "absolute", left: x, top: y, width: w, height: h, backgroundColor: color }} />;

export interface NsPaperCardData {
  company: string;
  role: string;
  name: string;
  line: string;
  contacts: readonly { icon: "mail" | "msg"; text: string }[];
}

/** .mw-paper > .pc：日本名片版式的紹介カード（91:55 纸片 + 后面一张斜放的底纸）。纸是实物色，深色画板也不变。 */
export function NsPaperCard({ data, onPress, label, centerTextInCard = false }: { data: NsPaperCardData; onPress: () => void; label: string; centerTextInCard?: boolean }) {
  const { s } = useStyles();
  return (
    <UiPressable testID="ns-home-card" accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.paper}>
      <View style={s.paperBack} />
      <View style={s.pc}>
        <View style={s.co}><View style={s.coMark} /><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.coText}>{data.company}</NsText></View>
        <View style={s.nm}>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.nmRole, centerTextInCard && s.nmCentered]}>{data.role}</NsText>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.nmName, centerTextInCard && s.nmCentered]}>{data.name}</NsText>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.nmLine, centerTextInCard && s.nmCentered]}>{data.line}</NsText>
        </View>
        <View style={s.ct}>
          {data.contacts.map((ct) => (
            <View key={ct.text} style={s.ctItem}>
              {ct.icon === "msg" ? <MsgIcon size={11} color="#9C95A4" /> : <Icon name="mail" size={px(11)} color="#9C95A4" />}
              <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.ctText}>{ct.text}</NsText>
            </View>
          ))}
        </View>
      </View>
    </UiPressable>
  );
}

/** .mw-papernote：名片下一行（还差几项 + 「＋ 追加」）。 */
export function NsPaperNote({ text, actionLabel, onAction }: { text: string; actionLabel: string; onAction: () => void }) {
  const { s } = useStyles();
  return (
    <View style={s.pnote}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small2, s.shrink]}>{text}</NsText>
      <View style={s.grow} />
      <NsSmallButton testID="ns-home-card-add" icon="plus" label={actionLabel} onPress={onAction} />
    </View>
  );
}

/** .mw-add.raised.c：三张凸起小卡（实物插图 40 + 名字 + 一句）。 */
export function NsAddRaised({ items }: { items: readonly { kind: NsIllKind; label: string; sub: string; onPress: () => void; testID?: string }[] }) {
  const { s } = useStyles();
  return (
    <View style={s.add}>
      {items.map((it) => (
        <UiPressable key={it.label} testID={it.testID} accessibilityRole="button" accessibilityLabel={it.label} onPress={it.onPress} style={s.addTile}>
          <View style={s.addIll}><NsIll kind={it.kind} size="m" /></View>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.addTitle}>{it.label}</NsText>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.addSub}>{it.sub}</NsText>
        </UiPressable>
      ))}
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
    sub: { height: 20, marginTop: -8, paddingHorizontal: 14 },
    subText: { color: c.ink2, fontSize: 12, lineHeight: 20 },
    btn: { height: 24, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, borderRadius: 6, flexShrink: 0 },
    // 外壳 G：次要按钮浮起（--lift-sm；深色 #202024 + 1px .12），主按钮主色 + 主色投影（深色无投影）。
    btnS: { backgroundColor: c.ctlBg, boxShadow: c.liftSm },
    btnP: { backgroundColor: c.acc, ...(c.primaryShadow ? { boxShadow: c.primaryShadow } : {}) },
    btnSPressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
    btnText: { fontSize: 12, lineHeight: 20, fontWeight: "600" },
    live: { paddingVertical: 10, paddingHorizontal: 14 },
    liveRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, height: 60 },
    th: { width: 44, height: 44, marginVertical: -2, borderRadius: 10, overflow: "hidden", backgroundColor: c.well },
    thImg: { width: 44, height: 44 },
    thCenter: { alignItems: "center", justifyContent: "center", overflow: "visible" },
    ic: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.accSoft },
    liveMain: { flex: 1, minWidth: 0, gap: 2 },
    liveTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
    liveEnd: { flexDirection: "row", alignItems: "center", gap: 8 },
    // .mw-v 里的 .ib3.xs = 浮起控件（外壳 G）。
    ibXs: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm },
    mini: { gap: 8 },
    miniRow: { flexDirection: "row", gap: 8, alignItems: "stretch" },
    miniCell: { flex: 1, minWidth: 0, gap: 2, paddingTop: 10, paddingHorizontal: 10, paddingBottom: 9, borderRadius: 14, backgroundColor: c.card, ...shadow },
    miniValue: { flexDirection: "row", alignItems: "flex-start", height: 30 },
    miniNum: { color: c.ink, fontSize: 22, lineHeight: 26, fontWeight: "600", letterSpacing: -0.44 },
    // 「人」12px：基线与 26 行的数字同在 21（15 行高基线 12 + 上补 9）。
    miniUnit: { color: c.ink2, fontSize: 12, lineHeight: 15, marginTop: 9, marginLeft: 2 },
    miniSub: { height: 20, flexDirection: "row", alignItems: "flex-start" },
    // 胶囊后的「今月」：Chrome 的行盒按胶囊基线撑到 20.5，字比 RN 顶对齐低 2/3pt（3x 实测）。
    pillTail: { transform: [{ translateY: 2 / 3 }] },
    mbars: { flexDirection: "row", alignItems: "flex-end", gap: 2, height: 18, marginVertical: 2 },
    mbar: { flex: 1, borderRadius: 2, backgroundColor: c.bar },
    barOn: { backgroundColor: c.acc },
    list: { paddingVertical: 12, paddingHorizontal: 14 },
    // .ch 31 高、子项居中 → 20 高的字落在 5.5、18 高的 .cnt3 落在 6.5：Chrome 都取整到下一像素，RN 取整到上 → 直接放在 6 / 7（门禁实测）。
    ch: { flexDirection: "row", alignItems: "flex-start", gap: 8, height: 31, marginBottom: 2 },
    chTitle: { color: dark ? "#FFFFFF" : c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", marginTop: 6 },
    cnt: { marginTop: 7, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 5, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" },
    cntText: { color: dark ? "#1E1A24" : "#FFFFFF", fontSize: 12, lineHeight: 16, fontWeight: "600" },
    chLink: { flexDirection: "row", alignItems: "center", gap: 4, height: 20, marginTop: 6 },
    trow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, minHeight: 60 },
    ck: { width: 18, height: 18, borderRadius: 9, boxShadow: `inset 0 0 0 1.5px ${c.ink4}` },
    tmain: { flex: 1, minWidth: 0, gap: 2 },
    ttitle: { color: c.ink, fontSize: 14, lineHeight: 20 },
    tsub: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
    tend: { alignItems: "flex-end", gap: 1, flexShrink: 0 },
    // .r.one span：font 400 12px var(--num)（只换字体，不开 tnum）。
    due: { color: c.ink2, fontSize: 12, lineHeight: 15 },
    dueCjk: { paddingTop: 2 },
    // 单独一行（17 高）在 42 的行里居中落在 .5：Chrome 把基线取整到下一个像素（低 1/3pt）→ 18 高、上补 3。
    dueCjkOne: { paddingTop: 3 },
    dueStrong: { color: c.ink, fontWeight: "600" },
    overdue: { color: c.ink, fontSize: 12, lineHeight: 20, fontWeight: "600" },
    empty: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
    emptyText: { flex: 1, color: c.ink2, fontSize: 12, lineHeight: 18 },
    sec: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 12, marginTop: 4, marginBottom: -4, marginHorizontal: 2 },
    secX: { alignItems: "center", height: 24, marginBottom: -2 },
    secTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
    secNote: { marginTop: 1 },
    secLink: { flexDirection: "row", alignItems: "center", gap: 2, height: 20 },
    pg: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
    pgTrack: { width: 40, height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: c.line2 },
    pgFill: { height: 4, backgroundColor: c.acc },
    hs: { marginHorizontal: -16, flexGrow: 0 },
    hsContent: { paddingHorizontal: 16, paddingBottom: 2, gap: 10 },
    ev: { width: 214, borderRadius: 14, backgroundColor: c.card, ...shadow },
    evClip: { borderRadius: 14, overflow: "hidden" },
    cv: { height: 100, backgroundColor: c.well },
    dtc: { position: "absolute", left: 10, top: 10, minWidth: 38, alignItems: "center", paddingTop: 3, paddingHorizontal: 6, paddingBottom: 4, borderRadius: 8, backgroundColor: c.card },
    dtcMonth: { color: c.accInk, fontSize: 12, lineHeight: 14, fontWeight: "600" },
    dtcDay: { color: c.ink, fontSize: 18, lineHeight: 22, fontWeight: "600" },
    st: { position: "absolute", right: 10, top: 10, height: 22, paddingHorizontal: 8, borderRadius: 6, justifyContent: "center", backgroundColor: "rgba(20, 18, 24, 0.66)" },
    stText: { color: "#FFFFFF", fontSize: 12, lineHeight: 20, fontWeight: "600" },
    evBody: { paddingTop: 8, paddingHorizontal: 10, paddingBottom: 10, gap: 2 },
    evTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
    evNote: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 20, fontWeight: "600" },
    nudge: { gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
    ctx: { flexDirection: "row", alignItems: "center", gap: 10, height: 44 },
    ctxMain: { flex: 1, minWidth: 0 },
    ctxTitle: { color: c.ink, fontSize: 12, lineHeight: 20, fontWeight: "600" },
    src: { flexDirection: "row", alignItems: "center", gap: 4, height: 20 },
    // Preserve the right edge when TextKit rounds its intrinsic frame width up.
    endText: { textAlign: "right" },
    srcText: { fontSize: 12, lineHeight: 20, fontWeight: "600" },
    mc: { width: 36, height: 22, borderRadius: 2, backgroundColor: "#FBFBFA", boxShadow: "0 2px 5px -1px rgba(0, 0, 0, 0.3)", transform: [{ rotate: "-6deg" }] },
    stp: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 3, paddingVertical: 8, paddingHorizontal: 7 },
    step: { width: 8, borderRadius: 2, overflow: "hidden", justifyContent: "flex-end" },
    stepRing: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: 2, borderWidth: 1, borderColor: c.line2 },
    stepFill: { width: 8, backgroundColor: c.acc },
    h4: { color: c.ink, fontSize: 18, lineHeight: 26, fontWeight: "600" },
    np: { flexDirection: "row", alignItems: "center", gap: 8 },
    npBold: { color: c.ink, fontWeight: "600" },
    avs: { flexDirection: "row" },
    avNext: { marginLeft: -6 },
    th2: { width: 32, height: 24, borderRadius: 5, overflow: "hidden", backgroundColor: c.well },
    ft: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 10 },
    paper: { paddingRight: 6, paddingBottom: 10 },
    paperBack: { position: "absolute", left: 10, top: 8, right: 0, bottom: 0, borderRadius: 6, backgroundColor: "#F1EFF3", boxShadow: "0 1px 2px 0 rgba(30, 20, 50, 0.12)", transform: [{ rotate: "1.6deg" }] },
    // aspect-ratio 91 / 55：356 宽 → 215.16 高。
    // 设计 215.16（Chrome 取 215.2）；RN 取整到 3x 像素后下面整段低 1/3pt，而 Chrome 把下方文字落在整点上 → 取 215（门禁实测）。
    pc: { height: 215, borderRadius: 6, backgroundColor: "#FDFDFC", paddingTop: 14, paddingHorizontal: 16, paddingBottom: 12,
      boxShadow: "0 1px 2px 0 rgba(30, 20, 50, 0.10), 0 10px 22px -12px rgba(30, 20, 50, 0.38)" },
    co: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
    coMark: { width: 12, height: 12, borderRadius: 3, backgroundColor: c.acc },
    coText: { color: "#1E1A24", fontSize: 12, lineHeight: 20, fontWeight: "600", flexShrink: 1 },
    // 居中后 Chrome 落在 72.6（文字基线取整到下一像素），RN 取整到 72.0 → 下移 2/3pt（门禁实测）。
    nm: { flex: 1, alignItems: "center", justifyContent: "center", top: 2 / 3 },
    // Full-width TextKit centering avoids Yoga flooring a shrink-wrapped text frame.
    nmCentered: { alignSelf: "stretch", textAlign: "center" },
    nmRole: { color: "#67616F", fontSize: 12, lineHeight: 20 },
    nmName: { color: "#1E1A24", fontSize: 26, lineHeight: 32, fontWeight: "600", letterSpacing: 3.64, paddingLeft: 3.64 },
    nmLine: { color: "#67616F", fontSize: 12, lineHeight: 20, letterSpacing: 0.48 },
    ct: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 2 },
    ctItem: { flexDirection: "row", alignItems: "center", gap: 4, height: 20 },
    ctText: { color: "#3A3640", fontSize: 12, lineHeight: 20 },
    pnote: { flexDirection: "row", alignItems: "center", gap: 8, height: 24, marginTop: -2, marginHorizontal: 2, paddingHorizontal: 14 },
    add: { flexDirection: "row", gap: 8 },
    addTile: { flex: 1, minWidth: 0, alignItems: "center", gap: 4, paddingTop: 14, paddingHorizontal: 8, paddingBottom: 12, borderRadius: 14, backgroundColor: c.card, ...shadow },
    addIll: { marginBottom: 2 },
    addTitle: { color: c.ink, fontSize: 12, lineHeight: 16, fontWeight: "600", textAlign: "center" },
    addSub: { color: c.ink2, fontSize: 12, lineHeight: 16, textAlign: "center" },
  });
});
