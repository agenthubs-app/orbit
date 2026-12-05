// NS（新风格）手机组件，App 版。每个组件对应 kit/ns-mobile.css 里的同名类（注释里写类名），
// 尺寸 / 颜色照 Web 手机稿逐项转写（数值来源见 ./tokens.ts）。页面只拼这些组件，不另写样式。
import type { ReactNode } from "react";
import { StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle } from "../components/ui/svg";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsText } from "./NsText";
import { createNsStyles } from "./theme";
import { NsHuman, nsAvatarPick, nsIsInitial, type NsAvatarChoice } from "./human";
import { nsSize, nsTagDark } from "./tokens";

const px = (n: number) => n as IconSize;

/** .card：一级面（白卡 16 圆角 + --sh-card；深色无投影）。 */
export function NsCard({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { s } = useStyles();
  return <View testID={testID} style={[s.card, style]}>{children}</View>;
}

/** .avM：头像（m = 32，xs = 30，.avs 叠放 = 26）。外壳 G：「首字」头像换成人像（./human.tsx，seed = 联系人 ID / "user:<用户 ID>"，
 *  没有 seed 时按设计稿规则挑，门禁 showcase 用）；不是首字的（+3 之类）照旧画字。self = 自己（浅色外圈细边 + 近影）；
 *  outline = .avs 叠放时 2px 卡面色外圈；well = 示例行 .mw-smp 里的浅灰底（人像盖住，只在画字时可见）。 */
export function NsAvatar({ text, size = 32, self = false, well = false, seed, choice, outline }: {
  text: string; size?: 26 | 30 | 32; self?: boolean; well?: boolean; seed?: string | null | undefined;
  /** 用户自选人像（publicProfile.avatar / ContactCardDTO.avatar，经 avatar-model 宽容读取）；没选过 = null / undefined，回退按 seed 稳定取值。 */
  choice?: NsAvatarChoice | null | undefined; outline?: string | undefined;
}) {
  const { s, c, dark } = useStyles();
  const outer = [outline ? `0 0 0 2px ${outline}` : null, self ? c.selfShadow : null].filter(Boolean).join(", ");
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (nsIsInitial(text)) {
    const [i, b] = nsAvatarPick(text, seed, self, choice);
    // .avM 的 1px 内描边仍在（Chrome 把 inset 阴影画在人像下面，只在圆边抗锯齿处透出一圈淡边）：画成人像下面的一层；
    // 浅色自己的头像没有内描边（外圈细边 + 近影代替）。
    const under = self && !dark ? null : outline && dark ? "rgba(255, 255, 255, 0.14)" : c.chipRing;
    return (
      <View style={[box, outer ? { boxShadow: outer } : null]}>
        {under ? <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, boxShadow: `inset 0 0 0 1px ${under}` }]} /> : null}
        <NsHuman i={i} b={b} size={size} />
      </View>
    );
  }
  const ring = `inset 0 0 0 1px ${c.chipRing}`;
  return (
    <View style={[s.avatar, box, { boxShadow: outer ? `${outer}, ${ring}` : ring }, well && { backgroundColor: c.well }]}>
      <NsText maxFontSizeMultiplier={1} style={s.avatarText}>{text}</NsText>
    </View>
  );
}

export type NsTagTone = "plain" | "goal" | "todo";
/** .ptag：标签 = 白底细边 + 7px 圆点，20 高 / 12 / 6 圆角（SPEC v17）。 */
export function NsTag({ label, tone = "plain" }: { label: string; tone?: NsTagTone }) {
  const { s, c } = useStyles();
  const dot = tone === "goal" ? c.acc : tone === "todo" ? c.ink : s.tagDotPlain.backgroundColor;
  return (
    <View style={s.tag}>
      <View style={[s.tagDot, { backgroundColor: dot }]} />
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.tagText}>{label}</NsText>
    </View>
  );
}

/** .pill.up.sm：增量胶囊（↑ 主色 + 数字）。外壳 G：主色浅底胶囊、无描边、数字主色深一档 600。 */
export function NsDeltaPill({ value }: { value: number }) {
  const { s } = useStyles();
  return (
    <View style={s.pill}>
      <NsText maxFontSizeMultiplier={1} style={s.pillArrow}>↑</NsText>
      <NsText maxFontSizeMultiplier={1} style={s.pillText}>{value}</NsText>
    </View>
  );
}

/** .mw-bars：12 根迷你柱（最后一根主色），高 56，柱宽均分、间距 3。values = 0–100。 */
export function NsBars({ values }: { values: number[] }) {
  const { s } = useStyles();
  return (
    <View style={s.bars}>
      {values.map((v, i) => <View key={i} style={[s.bar, i === values.length - 1 && s.barOn, { height: `${Math.max(v, 4)}%` }]} />)}
    </View>
  );
}

/** .mw-axis：迷你柱下的坐标轴（左 · 中 · 右）。 */
export function NsAxis({ items }: { items: [string, string, string] }) {
  const { s } = useStyles();
  return <View style={s.axis}>{items.map((t, i) => <NsText key={i} maxFontSizeMultiplier={1} style={s.axisText}>{t}</NsText>)}</View>;
}

/** .mw-stk + .mw-leg：分段条 + 图例四格。 */
export function NsStackLegend({ parts }: { parts: { color: string; label: string; value: number }[] }) {
  const { s } = useStyles();
  const sum = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <View>
      <View style={s.stk}>{parts.map((p, i) => <View key={i} style={{ flex: p.value / sum, minWidth: p.value > 0 ? 1 : 0, backgroundColor: p.color }} />)}</View>
      <View style={s.leg}>
        {parts.map((p, i) => (
          <View key={i} style={s.legItem}>
            <View style={s.legLabel}><View style={[s.legDot, { backgroundColor: p.color }]} /><NsText maxFontSizeMultiplier={1} style={s.legText}>{p.label}</NsText></View>
            <NsText maxFontSizeMultiplier={1} style={s.legNum}>{p.value}</NsText>
          </View>
        ))}
      </View>
    </View>
  );
}

/** .mw-ring：完成度环（48，环宽 4，--p%）+ 中间数字 12/600。 */
export function NsRing({ percent, label }: { percent: number; label: string }) {
  const { s, c } = useStyles();
  const r = 22; const len = 2 * Math.PI * r;
  return (
    <View style={s.ring}>
      <Svg width={48} height={48} style={StyleSheet.absoluteFill}>
        <Circle cx={24} cy={24} r={r} stroke={c.well} strokeWidth={4} fill="none" />
        <Circle cx={24} cy={24} r={r} stroke={c.acc} strokeWidth={4} fill="none" strokeDasharray={`${(len * percent) / 100} ${len}`} transform="rotate(-90 24 24)" />
      </Svg>
      <NsText maxFontSizeMultiplier={1} style={s.ringText}>{label}</NsText>
    </View>
  );
}

export type NsIllKind = "meishi" | "memo" | "qr" | "stack";
/** .ill.s：实物小插图（40 画布按 0.8 缩到 32；在格子里占 32 × 25.6，下留 1.6）。size="m" = .ill（40 原大，首页加人小卡）。 */
export function NsIll({ kind, size = "s" }: { kind: NsIllKind; size?: "s" | "m" }) {
  const { s, c } = useStyles();
  const ink = "#3A3640"; const mid = "#9A96A0"; const light = "#B4B0BA";
  const bar = (w: number, h: number, x: number, y: number, color: string) => <View style={{ position: "absolute", left: x, top: y, width: w, height: h, backgroundColor: color }} />;
  let body: ReactNode = null;
  if (kind === "meishi") body = <View style={[s.paper, { backgroundColor: c.paper, width: 32, height: 20, transform: [{ rotate: "-7deg" }] }]}>{bar(12, 2.5, 4, 5, ink)}{bar(9, 1.5, 4, 9, mid)}{bar(16, 1.5, 4, 14, light)}{bar(5, 5, 23, 4, c.acc)}</View>;
  if (kind === "memo") body = <View style={[s.paper, { backgroundColor: c.paper, width: 24, height: 28, overflow: "hidden", transform: [{ rotate: "4deg" }] }]}>{bar(24, 4, 0, 0, c.acc)}{bar(14, 1.5, 4, 9, mid)}{bar(16, 1.5, 4, 14, light)}{bar(11, 1.5, 4, 19, light)}</View>;
  if (kind === "qr") body = (
    <View style={[s.paper, { backgroundColor: c.paper, width: 26, height: 26, borderRadius: 3, transform: [{ rotate: "-4deg" }] }]}>
      {bar(8, 8, 3, 3, ink)}{bar(4, 4, 5, 5, "#FBFBFA")}{bar(8, 8, 15, 3, ink)}{bar(4, 4, 17, 5, "#FBFBFA")}{bar(8, 8, 3, 15, c.acc)}{bar(4, 4, 5, 17, "#FBFBFA")}
      {bar(3, 3, 15, 15, ink)}{bar(3, 3, 20, 18, ink)}{bar(3, 3, 15, 20, ink)}{bar(3, 3, 19, 14, c.acc)}
    </View>
  );
  if (kind === "stack") body = (
    <View style={[s.paper, { backgroundColor: c.paper, width: 30, height: 19, transform: [{ rotate: "-9deg" }, { translateX: -3 }, { translateY: 3 }] }]}>
      {bar(11, 2.5, 4, 5, ink)}{bar(15, 1.5, 4, 12, light)}{bar(5, 5, 21, 4, c.acc)}
      {/* ::before（z-index -1 在有 transform 的 i 里画在它的底色之上）：后面那张名片 */}
      <View style={[s.paperBack, { transform: [{ rotate: "14deg" }, { translateX: 6 }, { translateY: -8 }] }]} />
    </View>
  );
  if (size === "m") return <View style={s.illFull}>{body}</View>;
  return <View style={s.illBox}><View style={s.illCanvas}>{body}</View></View>;
}

/** .mw-add.raised.c.q4：一行四个入口块（插图 + 名字）。 */
export function NsAddTiles({ items, alignScanIllustration = false }: {
  items: { kind: NsIllKind; label: string; onPress: () => void; testID?: string }[];
  alignScanIllustration?: boolean;
}) {
  const { s } = useStyles();
  return (
    <View style={s.tiles}>
      {items.map((it) => (
        <UiPressable key={it.label} testID={it.testID} accessibilityRole="button" accessibilityLabel={it.label} onPress={it.onPress} style={({ pressed }) => [s.tile, pressed && s.tilePressed]}>
          {alignScanIllustration && it.kind === "meishi" ? <View style={s.scanIllustration}><NsIll kind={it.kind} /></View> : <NsIll kind={it.kind} />}
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.tileText}>{it.label}</NsText>
        </UiPressable>
      ))}
    </View>
  );
}

/** .ib3：图标按钮（顶栏 36 无底；工具条 40 = 浮起控件）。外壳 G：工具条按钮 = 白底 + --lift-sm（深色 #202024 + 1px .12），
 *  圆角浅 12 / 深 10；面板开着（.anc）与「按钮开着」（.on）不再换底色——.anc 外观同常态，.on 只把图标换成主色（Task 画板 3）。
 *  anchored 保留给调用方表达状态（无障碍 expanded），外观不变。 */
export function NsIconButton({ icon, label, onPress, size = 36, filled = false, anchored = false, active = false, dot = false, count, testID }: {
  icon: IconName; label: string; onPress: () => void; size?: 36 | 40; filled?: boolean; anchored?: boolean; active?: boolean; dot?: boolean; count?: number; testID?: string;
}) {
  const { s, c, dark } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={anchored ? { expanded: true } : {}} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [s.iconBtn, { width: size, height: size }, filled && s.iconBtnFilled, filled && pressed && s.ctlPressed]}>
      <Icon name={icon} size={px(16)} color={active ? (dark ? c.acc : c.accInk) : c.ink2} />
      {dot ? <View style={s.dot} /> : null}
      {count ? <View style={s.count}><NsText maxFontSizeMultiplier={1} style={s.countText}>{count}</NsText></View> : null}
    </UiPressable>
  );
}

/** .mw-tool：全宽搜索框（32 胶囊，浮起 --lift-sm，在本页名单里搜）+ 「絞り込み」图标按钮（有条件时右上角带数字）。 */
export function NsSearchToolbar({ placeholder, value, onChangeText, filterLabel, onFilter, filterCount, filterOpen = false, filterActive = false }: {
  placeholder: string; value: string; onChangeText: (text: string) => void; filterLabel: string; onFilter: () => void; filterCount?: number;
  /** 絞り込み 面板开着（按钮 .anc）。 */
  filterOpen?: boolean;
  /** 絞り込み 面板开着、画板写成 .on（Task 画板 3）。 */
  filterActive?: boolean;
}) {
  const { s, c } = useStyles();
  return (
    <View style={s.tool}>
      <View style={s.search}>
        <Icon name="search" size={px(14)} color={c.ink2} />
        {/* 输入框只能指定一个字体：占位与输入多为日文，用 Noto（拉丁字母在 Noto 里也有）。 */}
        <TextInput testID="ns-search" value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={c.ink2}
          accessibilityLabel={placeholder} returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false}
          maxFontSizeMultiplier={1} style={s.searchInput} />
      </View>
      <NsIconButton testID="ns-filter" icon="sliders" label={filterLabel} onPress={onFilter} size={40} filled anchored={filterOpen} active={filterActive} {...(filterCount ? { count: filterCount } : {})} />
    </View>
  );
}

/** .mw-row：名单一行 = 头像 · 名字 + 会社（灰）/ 标签 + 一句 · 右：日期（粗）+ 方式。 */
export function NsPersonRow({ initial, seed, choice, name, org, tag, memo, when, how, onPress, testID }: {
  initial: string; /** 人像头像的 seed（联系人 ID；门禁示例数据不给）。 */ seed?: string | undefined;
  /** 对方自己选的プロフィール画像（已连上的 Orbit 用户）；没有 = 按 seed 挑。 */ choice?: NsAvatarChoice | null | undefined; name: string; org?: string | undefined; tag?: { label: string; tone: NsTagTone } | undefined; memo?: string | undefined;
  when?: string | undefined; how?: string | undefined; onPress: () => void; testID?: string;
}) {
  const { s } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={s.row}>
      <NsAvatar text={initial} seed={seed} choice={choice} />
      <View style={s.rowMain}>
        {/* 设计：<b>名字 <span>会社</span></b>——空格属于 14px 粗体的名字，不属于 12px 的会社。 */}
        <NsText numberOfLines={1} maxFontSizeMultiplier={1} style={s.rowName}>{org ? `${name} ` : name}{org ? <NsText style={s.rowOrg}>{org}</NsText> : null}</NsText>
        <View style={s.rowSub}>
          {tag ? <NsTag label={tag.label} tone={tag.tone} /> : null}
          {memo ? <NsText numberOfLines={1} maxFontSizeMultiplier={1} style={s.rowMemo}>{memo}</NsText> : null}
        </View>
      </View>
      {when || how ? (
        <View style={s.rowEnd}>
          {when ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowWhen}>{when}</NsText> : null}
          {how ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowHow}>{how}</NsText> : null}
        </View>
      ) : null}
    </UiPressable>
  );
}

/** .mw-sk：滑到底加载下一批时的骨架行（52 高）。 */
export function NsSkeletonRow() {
  const { s } = useStyles();
  return (
    <View style={s.sk}>
      <View style={[s.bone, s.boneCircle]} />
      <View style={s.skLines}><View style={s.bone} /><View style={[s.bone, { width: "60%" }]} /></View>
      <View style={[s.bone, { width: 48 }]} />
    </View>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  card: { backgroundColor: c.card, borderRadius: nsSize.cardRadius, boxShadow: c.lift },
  avatar: { backgroundColor: c.chipBg, alignItems: "center", justifyContent: "center" },
  avatarText: { color: c.chipInk, fontSize: 12, lineHeight: 14, fontWeight: "600", textAlign: "center" },
  tag: { flexDirection: "row", alignItems: "center", gap: 5, height: 20, paddingHorizontal: 7, borderRadius: 6, flexShrink: 0,
    backgroundColor: dark ? nsTagDark.bg : c.chipBg, boxShadow: `inset 0 0 0 1px ${dark ? nsTagDark.ring : c.chipRing}` },
  tagDot: { width: 7, height: 7, borderRadius: 3.5 },
  tagDotPlain: { backgroundColor: c.ink3 === c.ink2 ? c.ink2 : c.ink3 },
  tagText: { color: dark ? nsTagDark.ink : c.ink, fontSize: 12, lineHeight: 20 },
  pill: { flexDirection: "row", alignItems: "center", gap: 3, height: 20, paddingHorizontal: 8, borderRadius: 10, backgroundColor: c.pillBg },
  // .m3.f1 .pill：Inter + font-feature-settings "tnum"（等宽数字）。
  // 胶囊是行内 inline-flex：Chrome 里箭头 / 数字的墨迹比 RN 的居中低 2/3 / 1pt（人脈、ホーム 两页 3x 实测，2026-11-30），按实测下移。
  pillArrow: { color: c.acc, fontSize: 12, lineHeight: 15, fontWeight: "600", fontVariant: ["tabular-nums"], transform: [{ translateY: 2 / 3 }] },
  pillText: { color: c.pillInk, fontSize: 12, lineHeight: 20, fontWeight: "600", fontVariant: ["tabular-nums"], transform: [{ translateY: 1 }] },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 3, height: 56 },
  bar: { flex: 1, borderRadius: 3, backgroundColor: c.bar },
  barOn: { backgroundColor: c.acc },
  axis: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  // .mw-axis 是 line-height: normal：回退字体 Noto 也参与行高（ascent 14 / descent 3 → 高 17、基线 14）。
  // 固定行高的基线规则（orbit-text-leading）在 17 上会落到 13，所以用 15 行高 + 上补 2 得到同一基线与高度。
  axisText: { color: c.ink3, fontSize: 12, lineHeight: 15, paddingTop: 2 },
  stk: { flexDirection: "row", gap: 2, height: 10, borderRadius: 5, overflow: "hidden" },
  leg: { flexDirection: "row", gap: 6, marginTop: 10 },
  legItem: { flex: 1 },
  legLabel: { flexDirection: "row", alignItems: "center", gap: 4, height: 20 },
  legDot: { width: 7, height: 7, borderRadius: 3.5 },
  legText: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  legNum: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  ring: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  ringText: { color: c.ink, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  // 设计 32 × 25.6（40 画布 zoom .8）使入口块高 71.2；RN 把布局取整到 3x 像素（71.33），下面所有内容低 1 个设备像素，
  // 而 Chrome 把下方文字落在整点上。格高取 25.4 → 入口块 71.0，下方内容与设计稿逐像素重合（门禁实测 2026-11-30）。
  illBox: { width: 32, height: 25.4, marginBottom: 1.6, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  illCanvas: { width: 40, height: 40, alignItems: "center", justifyContent: "center", transform: [{ scale: 0.8 }] },
  illFull: { width: 40, height: 40, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  paper: { borderRadius: 2, boxShadow: "0 2px 5px -1px rgba(30, 20, 50, 0.28), 0 0 0 0.5px rgba(30, 20, 50, 0.08)" },
  paperBack: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: 2, backgroundColor: "#F3F1F5", boxShadow: "0 2px 4px -1px rgba(30, 20, 50, 0.25)" },
  tiles: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, alignItems: "center", gap: 6, paddingTop: 12, paddingHorizontal: 4, paddingBottom: 10, borderRadius: nsSize.tileRadius, backgroundColor: c.card, boxShadow: c.lift },
  tilePressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
  tileText: { color: c.ink, fontSize: 12, lineHeight: 16, fontWeight: "600", textAlign: "center" },
  scanIllustration: { transform: [{ translateX: -2 / 3 }, { translateY: 1 / 3 }] },
  iconBtn: { borderRadius: 10, alignItems: "center", justifyContent: "center" },
  iconBtnFilled: { backgroundColor: c.ctlBg, borderRadius: c.ctlRadius, boxShadow: c.liftSm },
  ctlPressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
  dot: { position: "absolute", left: 22, top: 7, width: 7, height: 7, borderRadius: 3.5, backgroundColor: c.acc, boxShadow: `0 0 0 2px ${c.pg}` },
  // .ib3 .n：18 高胶囊（左右 5、圆角 9），字 12/18 白（深色画板也是白字）。人脈 / イベント 画板实测。
  count: { position: "absolute", right: -4, top: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" },
  countText: { color: "#FFFFFF", fontSize: 12, lineHeight: 18, fontWeight: "600" },
  tool: { flexDirection: "row", alignItems: "center", gap: 8, height: 40 },
  search: { flex: 1, height: 32, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: 999,
    backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  // 原生输入框按 Noto 的 ascent / descent 垂直居中（基线在框顶下 22.1），设计稿 14/20 的文字基线在框顶下 21（Inter 支柱）：上移 4/3pt。
  searchInput: { flex: 1, height: 32, padding: 0, color: c.ink, fontSize: 14, fontFamily: "NotoSansJP-Regular", transform: [{ translateY: -4 / 3 }] },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9 },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  // CSS：名字 14/20 后跟 12px 的会社，行盒撑到 21，基线仍按 20 的行（顶下 15）→ RN 用 20 行高 + 下补 1。
  rowName: { color: c.ink, fontSize: 14, lineHeight: 20, marginBottom: 1, fontWeight: "600" },
  rowOrg: { color: c.ink2, fontSize: 12, fontWeight: "400" },
  rowSub: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
  rowMemo: { color: c.ink2, fontSize: 12, lineHeight: 20, flexShrink: 1 },
  rowEnd: { alignItems: "flex-end", gap: 1, flexShrink: 0 },
  rowWhen: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  rowHow: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  sk: { flexDirection: "row", alignItems: "center", gap: 10, height: 52 },
  skLines: { flex: 1, gap: 6 },
  bone: { height: 12, borderRadius: 6, backgroundColor: c.well },
  boneCircle: { width: 32, height: 32, borderRadius: 16 },
}));
