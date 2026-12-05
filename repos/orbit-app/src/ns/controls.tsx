// NS 底部面板与控件：.mw-sheet（布局模板 D）、.mw-choice > .mw-chip、.btnS / .btnP（面板脚 40 高等宽撑满）、.mw-note。
// App 差异（app-diff-mobile.html 底部面板一行）：原生可拖拽——拖抓手下拉超过 1/4 或快速下滑关闭；返回键 / VoiceOver 退出手势关闭；
// 页面失焦或进后台自动关闭（沿用 ui/BottomSheet 的 sheet-logic）。外观照画板：贴底全宽、上圆角 20、内边距 8 24 28、间距 12。
import { Children, cloneElement, Fragment, isValidElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import { AppState, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { durations, useReducedMotion } from "../components/ui/motion";
import { UiPortal, UiRouteContext } from "../components/ui/Portal";
import { UiPressable } from "../components/ui/Pressable";
import { sheetDragOffset, sheetShouldAutoClose, shouldDismissSheet } from "../components/ui/sheet-logic";
import { useBackHandler } from "../components/ui/useBackHandler";
import { NsText, useNsFontsReady } from "./NsText";
import { createNsStyles } from "./theme";

export function NsSheet({ visible, onClose, title, subtitle, closeLabel, children, footer, testID }: {
  visible: boolean; onClose: () => void; title: string; subtitle?: string | undefined; closeLabel: string; children: ReactNode; footer?: ReactNode; testID?: string;
}) {
  const { s, c } = useStyles();
  return (
    <NsSheetFrame visible={visible} onClose={onClose} title={title} closeLabel={closeLabel} {...(testID ? { testID } : {})}>
      {/* 有副标题 = .sh > .t（标题 18/24 + 12/18，44 高）；只有标题 = .sh 24 高、标题 18/20（イベント 画板 2）。 */}
      <View style={[s.head, !subtitle && s.headSolo]}>
        <View style={s.headText}>
          <NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={[s.title, !subtitle && s.titleSolo]}>{title}</NsText>
          {subtitle ? <NsText maxFontSizeMultiplier={1} style={s.subtitle}>{subtitle}</NsText> : null}
        </View>
        <UiPressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={8} style={s.close}>
          <Icon name="x" size={13 as IconSize} color={c.ink2} />
        </UiPressable>
      </View>
      {/* 滚动视口横向铺满面板（抵消面板左右 24 的内边距，内容再用同样的 24 缩回去）：内容位置不变，
          但贴着内容右缘的外描边 / 外投影（如 B3 画板 45 深色「コピー」按钮的 1px 外环）不再被 ScrollView 视口裁掉。 */}
      <ScrollView bounces={false} style={s.bodyScroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {footer ? <NsButtonRow>{footer}</NsButtonRow> : null}
    </NsSheetFrame>
  );
}

/**
 * 底部面板的外框（遮罩 + 贴底面板 + 抓手 + 拖拽 / 返回键 / 失焦关闭）。NsSheet 在里面画 .mw-sheet 的标题 / 正文 / 面板脚；
 * 外观不同的面板（プロフィール画像：shell-polish avatar-picker.html 的 .sheet，圆角 24、内边距 10 18 22、抓手 #D8D8D3）
 * 传 sheetStyle / grabStyle / grabGap / overlayColor 换外观，行为照旧。bottomInset = 面板底部再加安全区（默认不加，同 .mw-sheet 画板）。
 */
export function NsSheetFrame({ visible, onClose, title, closeLabel, children, testID, sheetStyle, grabStyle, grabGap, overlayColor, bottomInset = false }: {
  visible: boolean; onClose: () => void; /** 抓手的读屏名（面板标题）。 */ title: string; closeLabel: string; children: ReactNode; testID?: string;
  sheetStyle?: StyleProp<ViewStyle>; grabStyle?: StyleProp<ViewStyle>; /** 抓手下到内容的距离（默认 16）。 */ grabGap?: number; overlayColor?: string; bottomInset?: boolean;
}) {
  const { s } = useStyles();
  const reduced = useReducedMotion();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [sheetHeight, setSheetHeight] = useState(height);
  const offset = useSharedValue(reduced ? 0 : height);
  const opacity = useSharedValue(reduced ? 0 : 1);
  const fontsReady = useNsFontsReady();
  const close = useCallback(() => onClose(), [onClose]);
  useBackHandler(visible, close);
  useAutoClose(visible, close);
  useEffect(() => {
    if (!visible) { offset.value = reduced ? 0 : height; opacity.value = reduced ? 0 : 1; return; }
    offset.value = reduced ? 0 : withTiming(0, { duration: durations.sheet });
    opacity.value = withTiming(1, { duration: durations.sheet });
  }, [height, offset, opacity, reduced, visible]);
  const drag = useMemo(() => Gesture.Pan()
    .onUpdate((event) => { offset.value = sheetDragOffset(event.translationY); })
    .onEnd((event) => {
      if (shouldDismissSheet(event.translationY, event.velocityY, sheetHeight)) runOnJS(close)();
      else offset.value = reduced ? 0 : withTiming(0, { duration: durations.sheet });
    }), [close, offset, reduced, sheetHeight]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: offset.value }] }));
  if (!visible || !fontsReady) return null;
  // 画板 844 高的画框里面板距顶至少留出状态栏下的一截；内容更长时面板内滚动。
  const maxHeight = height - insets.top - 24;
  const bottom = bottomInset ? StyleSheet.flatten(sheetStyle)?.paddingBottom : undefined;
  return (
    <UiPortal>
      <View accessibilityViewIsModal onAccessibilityEscape={close} style={StyleSheet.absoluteFill} testID={testID}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={close} style={[StyleSheet.absoluteFill, s.overlay, overlayColor ? { backgroundColor: overlayColor } : null]} />
        <View pointerEvents="box-none" style={s.anchor}>
          <Animated.View onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
            style={[s.sheet, sheetStyle, bottomInset ? { paddingBottom: (typeof bottom === "number" ? bottom : 0) + insets.bottom } : null, { maxHeight }, animated]}>
            <GestureDetector gesture={drag}>
              <View accessibilityRole="adjustable" accessibilityLabel={title} style={[s.grabArea, grabGap !== undefined && { paddingBottom: grabGap }]}><View style={[s.grab, grabStyle]} /></View>
            </GestureDetector>
            {children}
          </Animated.View>
        </View>
      </View>
    </UiPortal>
  );
}

function useAutoClose(visible: boolean, close: () => void) {
  const route = useContext(UiRouteContext);
  const openedOn = useRef<string | null>(null);
  useEffect(() => { openedOn.current = visible ? route : null; }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps -- the route the sheet opened on
  useEffect(() => {
    if (visible && sheetShouldAutoClose({ openedOn: openedOn.current, route, keyboardUp: false })) close();
  }, [close, route, visible]);
  useEffect(() => {
    if (!visible) return;
    const subscription = AppState.addEventListener("change", (appState) => {
      if (sheetShouldAutoClose({ openedOn: null, route: null, appState, keyboardUp: false })) close();
    });
    return () => subscription.remove();
  }, [close, visible]);
}

/** .fld：栏目标签（12 灰，20 高）+ 一行可换行的选项 chip。 */
export function NsChoiceGroup({ label, children }: { label: string; children: ReactNode }) {
  const { s } = useStyles();
  return (
    <View style={s.fld}>
      <View style={s.fldLabel}><NsText maxFontSizeMultiplier={1} style={s.fldLabelText}>{label}</NsText></View>
      <View style={s.choice}>{children}</View>
    </View>
  );
}

/** .mw-chip：可点选项（32 高 / 12 字 / 8 圆角；选中 = 主色浅底 + 主色细边 + 600），可带计数；icon = 前置 14 图标（Task 追加面板「日付を選ぶ」）。 */
export function NsChip({ label, count, selected, onPress, testID, icon, fractionalWidth = false }: { label: string; count?: number | undefined; selected: boolean; onPress: () => void; testID?: string; icon?: IconName | undefined; fractionalWidth?: boolean }) {
  const { s, c, dark } = useStyles();
  const [measured, setMeasured] = useState<{ label: string; selected: boolean; width: number } | null>(null);
  const measure = fractionalWidth && Platform.OS === "ios" && count === undefined && icon === undefined;
  const labelWidth = measure && measured?.label === label && measured.selected === selected ? measured.width : undefined;
  return (
    <UiPressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={count === undefined ? label : `${label} ${count}`} onPress={onPress}
      style={[s.chip, selected && s.chipOn, labelWidth !== undefined && { width: labelWidth + 20 }]}>
      {icon ? <Icon name={icon} size={14 as IconSize} color={selected ? (dark ? c.acc : c.accInk) : c.ink2} /> : null}
      <NsText maxFontSizeMultiplier={1} style={[s.chipText, selected && s.chipTextOn]}
        onTextLayout={measure && labelWidth === undefined ? (event) => {
          // Yoga rounds Text frames up to device pixels. CSS lays out the next
          // chip at the unrounded text advance plus the two 10px paddings.
          const [line, ...rest] = event.nativeEvent.lines;
          if (line && !rest.length && line.text.length === label.length) setMeasured({ label, selected, width: line.width });
        } : undefined}>
        {label}
      </NsText>
      {count !== undefined ? <NsText maxFontSizeMultiplier={1} style={s.chipCount}>{count}</NsText> : null}
    </UiPressable>
  );
}

/** .btnS / .btnP（40 高，推荐在右）。在 NsButtonRow 里时由行算好宽度（width）。 */
export function NsButton({ label, primary = false, onPress, disabled = false, testID, width, labelOffsetX }: { label: string; primary?: boolean; onPress: () => void; disabled?: boolean; testID?: string; width?: number; labelOffsetX?: number }) {
  const { s } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={[s.btn, primary ? s.btnP : s.btnS, disabled && s.btnDisabled, width !== undefined && { width }]}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1}
        style={[s.btnText, primary && s.btnTextP, labelOffsetX !== undefined && Platform.OS === "ios" && { transform: [{ translateX: labelOffsetX }] }]}>
        {label}
      </NsText>
    </UiPressable>
  );
}

/** .mw-btns.w：一行按钮撑满（面板脚）。CSS = flex: 1 1 0 + border-box：先给每个按钮留出左右内边距（.btnS 12 / .btnP 14），
 *  剩下的平分，且不小于「字宽 + 内边距」。Yoga 对 flexBasis 0 + padding 的分配和 Chrome 不同（模拟器实测按内容宽分），
 *  所以这里量出行宽和字宽，按 CSS 的算法直接算出每个按钮的宽度。 */
export function NsButtonRow({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  const [rowWidth, setRowWidth] = useState(0);
  const [textWidths, setTextWidths] = useState<Record<number, number>>({});
  // 面板脚常写成 <>…</>：先把 Fragment 拆开。
  const flat = (nodes: ReactNode): ReactNode[] => Children.toArray(nodes).flatMap((node) => (isValidElement(node) && node.type === Fragment ? flat((node.props as { children?: ReactNode }).children) : [node]));
  const buttons = flat(children).filter(isValidElement) as ReactElement<{ label: string; primary?: boolean; width?: number }>[];
  const pads = buttons.map((b) => (b.props.primary ? 14 : 12) * 2);
  const gap = 8;
  const widths = (() => {
    if (!rowWidth) return null;
    const mins = buttons.map((_, i) => (textWidths[i] ?? 0) + pads[i]!);
    const n = buttons.length;
    const share = (rowWidth - gap * (n - 1) - pads.reduce((a, b) => a + b, 0)) / n;
    let w = pads.map((p) => p + share);
    // 有按钮低于自己的最小宽度：它取最小宽度，其余按同样算法分剩下的（CSS 冻结后再分配）。
    const frozen = w.map((x, i) => x < mins[i]!);
    if (frozen.some(Boolean)) {
      const fixed = mins.reduce((a, m, i) => a + (frozen[i] ? m : 0), 0);
      const rest = buttons.length - frozen.filter(Boolean).length;
      const share2 = (rowWidth - gap * (n - 1) - fixed - pads.reduce((a, p, i) => a + (frozen[i] ? 0 : p), 0)) / Math.max(1, rest);
      w = w.map((_, i) => (frozen[i] ? mins[i]! : pads[i]! + share2));
    }
    return w;
  })();
  return (
    <View style={s.foot} onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}>
      {buttons.map((button, i) => cloneElement(button, { key: button.key ?? i, ...(widths ? { width: widths[i] } : {}) }))}
      {buttons.map((button, i) => (
        <NsText key={`m${i}`} aria-hidden accessible={false} maxFontSizeMultiplier={1} style={[s.btnText, s.measure]}
          onLayout={(event) => { const w = event.nativeEvent.layout.width; setTextWidths((m) => (m[i] === w ? m : { ...m, [i]: w })); }}>{button.props.label}</NsText>
      ))}
    </View>
  );
}

/** .mw-note：面板里的一行灰字（缩进 12，与上方块对齐）。children 里可放 <NsNoteStrong>。 */
export function NsNote({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.note}><NsText maxFontSizeMultiplier={1} style={s.noteText}>{children}</NsText></View>;
}
export function NsNoteStrong({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <NsText style={s.noteStrong}>{children}</NsText>;
}

/** .mw-sheet 左右内边距。 */
const SHEET_PAD_X = 24;
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  overlay: { backgroundColor: "rgba(20, 16, 28, 0.38)" },
  anchor: { flex: 1, justifyContent: "flex-end" },
  sheet: { backgroundColor: c.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8, paddingHorizontal: SHEET_PAD_X, paddingBottom: 28, overflow: "hidden" },
  grabArea: { alignItems: "center", paddingBottom: 16 },
  grab: { width: 36, height: 5, borderRadius: 3, backgroundColor: c.ink4 },
  head: { flexDirection: "row", alignItems: "center", gap: 8, height: 44 },
  headSolo: { height: 24 },
  headText: { flex: 1, gap: 2 },
  title: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  titleSolo: { lineHeight: 20 },
  subtitle: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  close: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: dark ? c.well : c.card, ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line}` }) },
  bodyScroll: { marginHorizontal: -SHEET_PAD_X },
  body: { gap: 12, paddingTop: 12, paddingHorizontal: SHEET_PAD_X },
  foot: { flexDirection: "row", gap: 8, marginTop: 16 },
  fld: { gap: 6 },
  fldLabel: { height: 20, flexDirection: "row", alignItems: "center" },
  fldLabelText: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  choice: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { height: 32, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, borderRadius: 8,
    backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.14)" : c.line2}` },
  chipOn: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` },
  chipText: { color: c.ink, fontSize: 12, lineHeight: 20 },
  chipTextOn: { color: dark ? c.acc : c.accInk, fontWeight: "600" },
  chipCount: { color: c.ink2, fontSize: 12, lineHeight: 15, marginLeft: 2 },
  btn: { height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  btnS: { paddingHorizontal: 12, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}` },
  btnP: { paddingHorizontal: 14, backgroundColor: c.acc },
  btnDisabled: { opacity: 0.4 },
  measure: { position: "absolute", left: 0, top: 0, opacity: 0 },
  btnText: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  // 深色主色三分法：填色上一律白字。
  btnTextP: { color: "#FFFFFF" },
  note: { paddingHorizontal: 12 },
  noteText: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  // .num：Inter + tnum + 字距 −0.02em。
  noteStrong: { color: c.ink, fontWeight: "600", letterSpacing: -0.24, fontVariant: ["tabular-nums"] },
}));
