// iOrbit 全屏临时界面（12-05 晚定稿，inbox-iorbit-mobile.html 画板 19–26）：没有底栏和壳层行（logo / 検索 / 受信箱 / 头像）。
// 顶栏 52 = 会話の履歴 · 会话名（左右各留 104，一行省略号）· 额度圈 · ×；新会话 = 问候 + 建议叠放（顶栏下 180）；输入条贴底。
// 历史 = 左抽屉 320（遮罩点了关）。数值照画板 getComputedStyle（scripts/visual/ns-dump.mjs）转写。
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Keyboard, LayoutAnimation, PanResponder, Platform, ScrollView, StyleSheet, UIManager, View, useWindowDimensions, type KeyboardEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsSkeletonRow } from "./components";
import { NsSearchBox } from "./inbox-components";
import { NsText } from "./NsText";
import { createNsStyles } from "./theme";
import { nsSize } from "./tokens";

const px = (n: number) => n as IconSize;
/** 顶栏高（.iof-hd）；状态栏下直接开始（.mw-v.iof padding-top 0）。 */
export const NS_IOF_HEADER = 52;
/** 内容块顶端 = 顶栏下 .mw-v gap 10 + margin-top 180。 */
export const NS_IOF_BLOCK_TOP = NS_IOF_HEADER + 10 + 180;
/**
 * 输入条底边离屏底。12-05 用户：对标 Claude / ChatGPT App——全屏层没有 Tab 栏，不再跟 Tab 栏挂钩：
 * 静止 = 安全区底 + 8（16e 42pt；画板 bottom 24，已批准偏离，门禁 iorbit.json 的 dock 区按新位置比）；键盘弹出 = 键盘顶 + 8。
 */
export const nsIofDockBottom = (safeBottom: number, keyboard = 0) => (keyboard > 0 ? keyboard : safeBottom) + 8;

/**
 * 停靠键盘盖住屏底的高度（iOS；没有键盘 = 0）。变化时按系统键盘同一条曲线和时长做布局动画（与 KeyboardAvoidingView 同法），
 * 所以输入条 / 列表底部留白跟着键盘一起上移、下移。Android 由系统 adjustResize 缩窗口，这里恒为 0。
 */
export function useNsIofKeyboard(): number {
  const { height: winH } = useWindowDimensions();
  const [kb, setKb] = useState(() => {
    const m = Platform.OS === "ios" && Keyboard.isVisible() ? Keyboard.metrics() : undefined;
    return m ? Math.max(0, winH - m.screenY) : 0;
  });
  const last = useRef(kb);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const sub = Keyboard.addListener("keyboardWillChangeFrame", (e: KeyboardEvent) => {
      const next = Math.max(0, Math.round(winH - e.endCoordinates.screenY));
      if (next === last.current) return;
      last.current = next;
      if (e.duration) LayoutAnimation.configureNext({ duration: e.duration, update: { duration: e.duration, type: (e.easing && LayoutAnimation.Types[e.easing]) || LayoutAnimation.Types.keyboard } });
      setKb(next);
    });
    return () => sub.remove();
  }, [winH]);
  return kb;
}
const WARN = { light: "#87591F", dark: "#E6C595" } as const;
const EASE = Easing.bezier(0.2, 0, 0, 1);

if (Platform.OS === "android") UIManager.setLayoutAnimationEnabledExperimental?.(true);

/** 系统「减少动态效果」：开着时叠放 / 抽屉不做动画。 */
export function useNsReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (live) setReduce(v); }).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => { live = false; sub.remove(); };
  }, []);
  return reduce;
}

/** .iof-ring：数字 = 本月剩余次数；弧 = 剩余比例；剩 ≤ 10 = 警示色。点开 = 现有用量面板。 */
export function NsQuotaRing({ left, total, label, onPress }: { left: number; total: number; label: string; onPress?: (() => void) | undefined }) {
  const { s, c, dark } = useStyles();
  const r = 12.5, len = 2 * Math.PI * r, p = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <UiPressable testID="ns-iof-ring" accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [s.ib, pressed && s.ibPressed]}>
      <Svg width={28} height={28} viewBox="0 0 28 28" style={s.ring}>
        <Circle cx={14} cy={14} r={r} fill="none" stroke={c.line2} strokeWidth={2.5} />
        {p > 0 ? <Circle cx={14} cy={14} r={r} fill="none" stroke={left <= 10 ? WARN[dark ? "dark" : "light"] : c.acc} strokeWidth={2.5} strokeLinecap="round"
          strokeDasharray={`${(len * p).toFixed(1)} ${len.toFixed(1)}`} /> : null}
      </Svg>
      <NsText maxFontSizeMultiplier={1} style={[s.ringNum, ringNumSize(left)]}>{left}</NsText>
    </UiPressable>
  );
}

/** 圈内数字按位数缩字号（12-05 晚 用户：100 顶到圈边）：1–2 位 = 12；3 位起按「两位数宽」等比缩，
 *  数字离圈内沿的间距不小于两位数时（Inter 600 数字约 0.633em：12px 两位 15.2 → 3 位 8px、4 位 6px）。行高不变，圈不变。 */
export function ringNumSize(n: number): { fontSize: number } | null {
  const digits = String(Math.max(0, Math.trunc(n))).length;
  return digits <= 2 ? null : { fontSize: Math.floor((12 * 2) / digits) };
}

function HeadButton({ icon, label, onPress, testID, size = 18 }: { icon: IconName; label: string; onPress: () => void; testID: string; size?: 16 | 18 }) {
  const { s, c } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [s.ib, pressed && s.ibPressed]}>
      <Icon name={icon} size={px(size)} color={c.ink2} />
    </UiPressable>
  );
}

/** .iof-hd：顶栏。下滑顶栏 = 关闭（同 ×）。 */
export function NsIOrbitFsHeader({ title, historyLabel, onHistory, closeLabel, onClose, ring }: {
  title: string; historyLabel: string; onHistory: () => void; closeLabel: string; onClose: () => void;
  ring: { left: number; total: number; label: string; onPress?: (() => void) | undefined } | null;
}) {
  const { s } = useStyles();
  const close = useRef(onClose);
  close.current = onClose;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
    onPanResponderRelease: (_e, g) => { if (g.dy > 60 || (g.dy > 24 && g.vy > 0.6)) close.current(); },
  })).current;
  return (
    <View testID="ns-iof-header" style={s.hd} {...pan.panHandlers}>
      <HeadButton testID="ns-iof-history" icon="list" label={historyLabel} onPress={onHistory} />
      <View pointerEvents="none" style={s.ttlBox}><NsText accessibilityRole="header" maxFontSizeMultiplier={1} numberOfLines={1} style={s.ttl}>{title}</NsText></View>
      <View style={s.grow} />
      {ring ? <NsQuotaRing {...ring} /> : null}
      <HeadButton testID="ns-iof-close" icon="x" label={closeLabel} onPress={onClose} />
    </View>
  );
}

export interface NsSuggestCard { key: string; icon: IconName; title: string; note: string | null; onPress: () => void }

/** .iost.pg：建议叠放（手机：页面底上的白卡）。≥2 收起（露 1 张 + 2 条边 + 「+N ⌄」）→ 点开 = 列表 +「たたむ」；1 张直接可点；0 张不画。
 *  动效简单版：高度 200ms + 第 2 张起淡入，收起反向；减少动态效果时不动画。 */
export function NsSuggestStack({ items, foldLabel, initialOpen = false }: { items: readonly NsSuggestCard[]; foldLabel: string; initialOpen?: boolean }) {
  const { s, c, dark } = useStyles();
  const reduce = useNsReduceMotion();
  const [open, setOpen] = useState(initialOpen);
  const n = items.length;
  if (!n) return null;
  const toggle = (next: boolean) => {
    if (!reduce) LayoutAnimation.configureNext({ duration: 200, create: { type: "easeOut", property: "opacity" }, update: { type: "easeOut" }, delete: { type: "easeOut", property: "opacity" } });
    setOpen(next);
  };
  const collapsed = n > 1 && !open;
  const right = (k: number) => k === 0 && collapsed
    ? <View style={s.more}><NsText maxFontSizeMultiplier={1} style={[s.moreText, { color: dark ? c.acc : c.accInk }]}>{`+${n - 1}`}</NsText><Icon name="down" size={px(14)} color={dark ? c.acc : c.accInk} /></View>
    : <Icon name="right" size={px(14)} color={c.ink3} />;
  const card = (it: NsSuggestCard, k: number) => (
    <View style={[s.scIn, !it.note && s.scS0]}>
      <View style={s.ic}><Icon name={it.icon} size={px(14)} color={dark ? "#000000" : "#FFFFFF"} /></View>
      <View style={s.tx}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.scTitle}>{it.title}</NsText>
        {it.note ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.scNote}>{it.note}</NsText> : null}
      </View>
      {right(k)}
    </View>
  );
  if (collapsed) {
    const first = items[0]!;
    return (
      <UiPressable testID="ns-iost" accessibilityRole="button" accessibilityLabel={`${first.title} +${n - 1}`} accessibilityState={{ expanded: false }} onPress={() => toggle(true)}
        style={[s.col, { paddingBottom: n === 2 ? 6 : 12 }]}>
        {n >= 3 ? <View pointerEvents="none" style={[s.sc, s.k2]} /> : null}
        <View pointerEvents="none" style={[s.sc, s.k1, n === 2 && s.k1n2]} />
        <View style={s.sc}>{card(first, 0)}</View>
      </UiPressable>
    );
  }
  return (
    <View testID="ns-iost" style={s.exp}>
      {n > 1 ? <View style={s.hdRow}><FoldButton label={foldLabel} onPress={() => toggle(false)} /></View> : null}
      {items.map((it, k) => (
        <UiPressable key={it.key} testID={`ns-iost-${it.key}`} accessibilityRole="button" accessibilityLabel={it.note ? `${it.title} ${it.note}` : it.title} onPress={it.onPress} style={({ pressed }) => [s.sc, pressed && s.scPressed]}>
          {card(it, k)}
        </UiPressable>
      ))}
    </View>
  );
}

function FoldButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { s, c } = useStyles();
  return (
    <UiPressable testID="ns-iost-fold" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: true }} onPress={onPress} hitSlop={8} style={({ pressed }) => [s.fold, pressed && s.ibPressed]}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.foldText}>{label}</NsText>
      <View style={s.flip}><Icon name="down" size={px(12)} color={c.ink} /></View>
    </UiPressable>
  );
}

/** 新会话首屏（画板 19–22 / 25 / 26）：问候（居中）+ 叠放，块顶端固定在顶栏下 180，展开只往下长。 */
export function NsIOrbitFsGreeting({ hello, children, notice }: { hello: string; children?: ReactNode; notice?: ReactNode }) {
  const { s } = useStyles();
  return (
    <View style={s.block}>
      <NsText testID="ns-iof-hello" maxFontSizeMultiplier={1} style={s.hello}>{hello}</NsText>
      {children}
      {notice}
    </View>
  );
}

/** 全屏层骨架：状态栏下顶栏，内容，贴底的输入条（dock），以及盖在最上面的层（抽屉 / 面板）。键盘弹出时只有输入条上移（内容块顶端不动，卡片可以被键盘挡住）；点空白处收键盘。 */
export function NsIOrbitFsFrame({ testID, header, children, dock, overlay }: { testID: string; header: ReactNode; children: ReactNode; dock: ReactNode; overlay?: ReactNode }) {
  const { s } = useStyles();
  const insets = useSafeAreaInsets();
  const kb = useNsIofKeyboard();
  return (
    <View testID={testID} style={s.root}>
      <View style={{ paddingTop: insets.top }}>{header}</View>
      <ScrollView style={s.fill} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" scrollEnabled={false}>{children}</ScrollView>
      <View pointerEvents="box-none" style={[s.dock, { bottom: nsIofDockBottom(insets.bottom, kb) }]}>{dock}</View>
      {overlay}
    </View>
  );
}

export interface NsDrawerRow { id: string; title: string; when: string; current?: boolean }
export interface NsDrawerGroup { key: string; label: string; items: readonly NsDrawerRow[] }

/** .iof-dr：会話の履歴（左抽屉 320，220ms cubic-bezier(.2,0,0,1)，遮罩同步淡入淡出）。标题行 = 顶栏同一行（安全区顶 + 高 52，中线对齐顶栏）+ × · 搜索 · ＋ 新しい会話 · 分组行；滑到底读下一批。 */
export function NsIOrbitHistoryDrawer({ visible, onClose, title, closeLabel, query, onQuery, searchLabel, newLabel, onNew, groups, onOpen, onActions, more = false, onEndReached, empty, notice }: {
  visible: boolean; onClose: () => void; title: string; closeLabel: string; query: string; onQuery: (q: string) => void; searchLabel: string;
  newLabel: string; onNew: () => void; groups: readonly NsDrawerGroup[]; onOpen: (id: string) => void; onActions?: ((id: string) => void) | undefined;
  more?: boolean; onEndReached?: (() => void) | undefined; empty?: string | null; notice?: ReactNode;
}) {
  const { s, c, dark } = useStyles();
  const insets = useSafeAreaInsets();
  const reduce = useNsReduceMotion();
  const t = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const [mounted, setMounted] = useState(visible);
  const box = useRef({ view: 0, content: 0 });
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // 左滑关闭（画板 24：点 × / 点遮罩 / 左滑）。
  const swipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dx < -8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_e, g) => { if (g.dx < -60 || (g.dx < -24 && g.vx < -0.6)) closeRef.current(); },
  })).current;
  // 一页不满一屏时滚不动：量到内容比可视区（+300）矮就直接读下一批。
  const fillCheck = () => { const { view, content } = box.current; if (onEndReached && view > 0 && content > 0 && content <= view + 300) onEndReached(); };
  useEffect(() => {
    if (visible) setMounted(true);
    if (reduce) { t.setValue(visible ? 1 : 0); if (!visible) setMounted(false); return; }
    Animated.timing(t, { toValue: visible ? 1 : 0, duration: 220, easing: EASE, useNativeDriver: true }).start(({ finished }) => { if (finished && !visible) setMounted(false); });
  }, [visible, reduce, t]);
  if (!mounted) return null;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    if (onEndReached && contentOffset.y + layoutMeasurement.height >= contentSize.height - 300) onEndReached();
  };
  return (
    <View testID="ns-iof-drawer" style={StyleSheet.absoluteFill} pointerEvents={visible ? "auto" : "none"}>
      <Animated.View style={[StyleSheet.absoluteFill, s.ovl, { opacity: t }]}>
        <UiPressable testID="ns-iof-drawer-scrim" accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View {...swipe.panHandlers} accessibilityViewIsModal style={[s.dr, { paddingTop: insets.top, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-336, 0] }) }] }]}>
        <View style={s.dh}>
          <NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.dhTitle}>{title}</NsText>
          <View style={s.grow} />
          <UiPressable testID="ns-iof-drawer-close" accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={4} style={({ pressed }) => [s.dhX, pressed && s.ibPressed]}>
            <Icon name="x" size={px(16)} color={c.ink2} />
          </UiPressable>
        </View>
        <NsSearchBox testID="ns-iof-search" value={query} onChangeText={onQuery} placeholder={searchLabel} />
        <UiPressable testID="ns-iof-new" accessibilityRole="button" accessibilityLabel={newLabel} onPress={onNew} style={({ pressed }) => [s.nw, pressed && s.scPressed]}>
          <View style={s.nwIc}><Icon name="plus" size={px(14)} color={dark ? c.acc : c.accInk} /></View>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.nwText}>{newLabel}</NsText>
        </UiPressable>
        {notice}
        <ScrollView style={s.fill} onScroll={onScroll} scrollEventThrottle={32}
          onLayout={(e) => { box.current.view = e.nativeEvent.layout.height; fillCheck(); }}
          onContentSizeChange={(_w, h) => { box.current.content = h; fillCheck(); }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: insets.bottom }}>
          {groups.map((g) => (
            <View key={g.key}>
              <NsText maxFontSizeMultiplier={1} style={s.gt}>{g.label}</NsText>
              {g.items.map((it) => (
                <UiPressable key={it.id} testID={`ns-conv-${it.id}`} accessibilityRole="button" accessibilityLabel={it.title} accessibilityState={{ selected: Boolean(it.current) }}
                  onPress={() => onOpen(it.id)} onLongPress={onActions ? () => onActions(it.id) : undefined} style={({ pressed }) => [s.rw, it.current && s.rwCur, pressed && !it.current && s.rwPressed]}>
                  <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.rwTitle, it.current && s.rwTitleCur]}>{it.title}</NsText>
                  <NsText maxFontSizeMultiplier={1} style={s.rwWhen}>{it.when}</NsText>
                </UiPressable>
              ))}
            </View>
          ))}
          {empty ? <NsText maxFontSizeMultiplier={1} style={s.gt}>{empty}</NsText> : null}
          {more ? <NsSkeletonRow /> : null}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  fill: { flex: 1 },
  grow: { flex: 1 },
  body: { paddingHorizontal: nsSize.gutter, paddingTop: 10 + 180, paddingBottom: 96 },
  hd: { height: NS_IOF_HEADER, marginHorizontal: nsSize.gutter, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 8 },
  ib: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  ibPressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
  ttlBox: { position: "absolute", left: 104, right: 104, top: 16, height: 20, alignItems: "center" },
  ttl: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textAlign: "center" },
  ring: { position: "absolute", left: 4, top: 4, transform: [{ rotate: "-90deg" }] },
  ringNum: { color: c.ink, fontSize: 12, lineHeight: 12, fontWeight: "600" },
  block: { gap: 16 },
  hello: { paddingHorizontal: 14, color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600", textAlign: "center" },
  dock: { position: "absolute", left: nsSize.gutter, right: nsSize.gutter },
  // .iost.pg .sc：白卡 + --lift（深色 = 卡片色，无阴影）。
  sc: { borderRadius: 12, backgroundColor: c.card, ...(dark ? {} : { boxShadow: c.lift }) },
  scPressed: dark ? { backgroundColor: c.pressBg ?? c.card } : { boxShadow: c.press },
  scIn: { minHeight: 56, paddingVertical: 10, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  scS0: { minHeight: 44, paddingVertical: 8 },
  ic: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.acc },
  tx: { flex: 1, minWidth: 0 },
  scTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  scNote: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  more: { flexDirection: "row", alignItems: "center", gap: 2 },
  moreText: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
  col: { position: "relative" },
  // 收起：第 2、3 张退到第 1 张后面，只露 6 的边（.iost.col .sc.k1 / .k2）。
  k1: { position: "absolute", left: 8, right: 8, top: 6, bottom: 6, backgroundColor: dark ? "#3A3A3E" : "#F2F2F3" },
  k1n2: { bottom: 0 },
  k2: { position: "absolute", left: 16, right: 16, top: 12, bottom: 0, backgroundColor: dark ? "#2B2C2F" : "#E6E6E7", ...(dark ? { opacity: 0.7 } : {}) },
  exp: { gap: 8 },
  hdRow: { height: 24, flexDirection: "row", justifyContent: "flex-end" },
  fold: { height: 24, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, borderRadius: 6, backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  foldText: { color: c.ink, fontSize: 12, lineHeight: 20, fontWeight: "600" },
  flip: { transform: [{ rotate: "180deg" }] },
  // 抽屉
  ovl: { backgroundColor: "rgba(21, 16, 29, 0.38)" },
  dr: { position: "absolute", left: 0, top: 0, bottom: 0, width: 320, gap: 12, paddingHorizontal: 16, backgroundColor: c.pg,
    boxShadow: `0 0 0 1px ${c.line}, 12px 0 30px -18px rgba(29, 20, 49, 0.35)` },
  dh: { height: NS_IOF_HEADER, flexDirection: "row", alignItems: "center", gap: 8 },
  dhTitle: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  dhX: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: dark ? c.ctlBg : c.card, ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line}` }) },
  nw: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.card, ...(dark ? {} : { boxShadow: c.lift }) },
  nwIc: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.accSoft },
  nwText: { flex: 1, color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  gt: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 4, color: c.ink3, fontSize: 12, lineHeight: 16 },
  rw: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: 10 },
  rwCur: { backgroundColor: c.card, ...(dark ? {} : { boxShadow: c.lift }) },
  rwPressed: { backgroundColor: dark ? c.pressBg ?? c.card : "rgba(24, 24, 28, 0.06)" },
  rwTitle: { flex: 1, minWidth: 0, color: c.ink, fontSize: 14, lineHeight: 20 },
  rwTitleCur: { fontWeight: "600" },
  rwWhen: { color: c.ink3, fontSize: 12, lineHeight: 20 },
}));
