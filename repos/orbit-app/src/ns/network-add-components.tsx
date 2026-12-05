import { useOrbitLocale } from "../i18n/OrbitLocaleContext";
// A3 network-detail-mobile 23–37: computed styles in /tmp/orbit-A3/b*-{light,dark}.txt.
import Svg, { Path, Rect } from "../components/ui/svg";
import type { ReactNode } from "react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsText, useNsFontsReady } from "./NsText";
import { createNsStyles } from "./theme";
import { NsDetailIcon } from "./network-detail-components";
import { NsButtonRow } from "./controls";
import { useRouter, type Href } from "expo-router";
import { openMainTab } from "../components/shell-navigation";
import { useStandardCopy } from "../i18n/standard-copy";
import { useMobileViewport } from "../platform/use-mobile-viewport";
import { MAIN_TAB_PATHS } from "../view-models/app-navigation";
import { nsSize, nsTabBarBottom } from "./tokens";
export function NsAddFrame({
  title,
  sub,
  navTitle,
  navSub,
  back,
  onBack,
  children,
  bar,
  note,
  initialOffset = 0,
  tabs = false,
  barFit = false,
}: {
  title: string;
  sub?: string | undefined;
  navTitle?: string;
  navSub?: string;
  back: string;
  onBack: () => void;
  children: ReactNode;
  bar?: ReactNode;
  note?: ReactNode;
  initialOffset?: number;
  tabs?: boolean;
  barFit?: boolean;
}) {
  const { s, c, dark } = useAddNsStyles();
  const insets = useSafeAreaInsets();
  const footerInset = Math.max(26, insets.bottom + 8);
  const ready = useNsFontsReady();
  const [scrolled, setScrolled] = useState(initialOffset > 0);
  if (!ready) return <View style={s.root} />;
  return (
    <View style={s.root}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        scrollEventThrottle={16}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 0)}
        contentOffset={{ x: 0, y: initialOffset }}
        contentContainerStyle={[
          s.content,
          {
            paddingTop: insets.top + 60,
            // Keep the CSS 150pt reserve relative to the footer when its
            // 26pt reference inset grows on a native device.
            paddingBottom: 150 + (bar ? footerInset - 26 : 0),
          },
        ]}
      >
        {title ? (
          <View style={s.top}>
            <NsText maxFontSizeMultiplier={1} style={s.title}>
              {title}
            </NsText>
          </View>
        ) : null}
        {sub ? (
          <NsText maxFontSizeMultiplier={1} style={s.sub}>
            {sub}
          </NsText>
        ) : null}
        {children}
      </ScrollView>
      <View
        style={[
          s.header,
          { height: insets.top + 52, paddingTop: insets.top + 8 },
        ]}
      >
        {scrolled ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Platform.OS !== "web" ? (
              <BlurView
                intensity={30}
                tint={dark ? "dark" : "light"}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: c.topBarBg,
                  boxShadow: `0 1px 0 0 ${c.line}`,
                },
              ]}
            />
          </View>
        ) : null}
        <View style={s.nav}>
          <UiPressable
            accessibilityRole="button"
            accessibilityLabel={back}
            onPress={onBack}
            style={s.back}
          >
            <Icon name="left" size={18 as IconSize} color={c.ink2} />
            {navTitle ? null : (
              <NsText maxFontSizeMultiplier={1} style={s.backText}>
                {back}
              </NsText>
            )}
          </UiPressable>
          {navTitle ? (
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <NsText
                maxFontSizeMultiplier={1}
                style={{
                  fontSize: 18,
                  lineHeight: 24,
                  transform: [{ translateY: 2 }],
                  fontWeight: "600",
                  color: c.ink,
                }}
                numberOfLines={1}
              >
                {navTitle}
              </NsText>
              {navSub ? (
                <NsAddEllipsisText
                  style={{
                    fontSize: 12,
                    lineHeight: 18,
                    color: c.ink2,
                    transform: [{ translateY: -1 }],
                  }}
                >
                  {navSub}
                </NsAddEllipsisText>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
      {bar ? (
        <View
          style={[s.bar, { paddingBottom: footerInset }]}
        >
          {note ? <View style={{ marginBottom: 8 }}>{note}</View> : null}
          <View style={{ marginTop: barFit ? 0 : -16 }}>
            {barFit ? (
              <View style={{ flexDirection: "row", gap: 8 }}>{bar}</View>
            ) : (
              <NsButtonRow>{bar}</NsButtonRow>
            )}
          </View>
        </View>
      ) : null}
      {tabs ? <NsAddEmptyTabs /> : null}
    </View>
  );
}
/** A3 empty suggestions use the same navigation; local 3x phase follows board 35. */
function NsAddEmptyTabs() {
  const { s, c, dark } = useAddNsStyles(),
    insets = useSafeAreaInsets(),
    copy = useStandardCopy(),
    router = useRouter();
  const { keyboardVisible } = useMobileViewport();
  if (keyboardVisible) return null;
  const entries = [
    { id: "home", key: "home", icon: "home" },
    { id: "contacts", key: "network", icon: "users" },
    { id: "iorbit", key: "iorbit", icon: "sparkle" },
    { id: "events", key: "events", icon: "calendar" },
    { id: "task", key: "task", icon: "task" },
  ] as const;
  return (
    <View
      pointerEvents="box-none"
      style={[s.tabDock, { bottom: nsTabBarBottom(insets.bottom) }]}
    >
      <View
        accessibilityRole="tablist"
        accessibilityLabel={copy.nav.main}
        style={s.tabBar}
      >
        {c.tabBlur ? (
          <View pointerEvents="none" style={s.tabGlass}>
            {Platform.OS !== "web" ? (
              <BlurView
                intensity={40}
                tint={dark ? "dark" : "light"}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBg }]}
            />
          </View>
        ) : null}
        {entries.map((tab) => (
          <UiPressable
            key={tab.id}
            testID={`ns-tab-${tab.id}`}
            accessibilityRole="tab"
            accessibilityLabel={copy.nav[tab.key]}
            accessibilityState={{ selected: false }}
            aria-selected={false}
            onPress={() =>
              tab.id === "iorbit"
                ? router.push("/ai" as Href)
                : openMainTab(router, MAIN_TAB_PATHS[tab.id])
            }
            style={s.tabItem}
          >
            <View
              style={
                tab.id === "events"
                  ? { transform: [{ translateX: -2 / 3 }] }
                  : undefined
              }
            >
              <Icon name={tab.icon} size={20} color={c.ink2} />
            </View>
            <NsText
              maxFontSizeMultiplier={1}
              numberOfLines={1}
              style={s.tabLabel}
            >
              {copy.nav[tab.key]}
            </NsText>
          </UiPressable>
        ))}
      </View>
    </View>
  );
}
export function NsAddHeader({
  title,
  right,
  textOffset = 0,
  rightOffset = 0,
}: {
  title: string;
  right?: ReactNode;
  textOffset?: number;
  rightOffset?: number;
}) {
  const { s, c, dark } = useAddNsStyles();
  return (
    <View style={s.cardHeader}>
      <NsText
        maxFontSizeMultiplier={1}
        style={[
          s.bold,
          {
            color: dark ? "#FFFFFF" : c.ink,
            transform: [{ translateY: textOffset }],
          },
        ]}
      >
        {title}
      </NsText>
      <View style={s.grow} />
      {right ? (
        <View style={{ transform: [{ translateY: rightOffset }] }}>
          {right}
        </View>
      ) : null}
    </View>
  );
}
export function NsAddNote({
  icon,
  children,
}: {
  icon?: IconName;
  children: ReactNode;
}) {
  const { s, c } = useAddNsStyles();
  return (
    <View style={s.note}>
      {icon ? (
        <View style={{ marginTop: 2 }}>
          <Icon name={icon} size={13 as IconSize} color={c.ink2} />
        </View>
      ) : null}
      <NsText
        maxFontSizeMultiplier={1}
        lineBreakStrategyIOS="none"
        style={[s.caption, s.grow]}
      >
        {typeof children === "string"
          ? children.replace(/」「/gu, "」｢")
          : children}
      </NsText>
    </View>
  );
}
export const useAddNsStyles = createNsStyles((c, dark) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.pg },
    tabDock: {
      position: "absolute",
      left: nsSize.tabInset,
      right: nsSize.tabInset,
    },
    tabBar: {
      height: nsSize.tabHeight,
      padding: 6,
      gap: 2,
      borderRadius: 31,
      flexDirection: "row",
      backgroundColor: c.tabBlur ? "transparent" : c.tabBg,
      boxShadow: c.tabShadow,
    },
    tabGlass: {
      position: "absolute",
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      borderRadius: 31,
      overflow: "hidden",
    },
    tabItem: {
      flex: 1,
      borderRadius: 25,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    tabLabel: {
      color: c.ink2,
      fontSize: 12,
      lineHeight: 20,
      textAlign: "center",
      transform: [{ translateX: 1 / 3 }],
    },
    content: { paddingHorizontal: 14, paddingBottom: 150, gap: 10 },
    top: { height: 44, paddingHorizontal: 14, justifyContent: "center" },
    title: { color: c.ink, fontSize: 22, lineHeight: 28, fontWeight: "600" },
    sub: {
      color: c.ink2,
      fontSize: 12,
      lineHeight: 20,
      paddingHorizontal: 14,
      marginTop: -8,
    },
    header: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      paddingHorizontal: 14,
    },
    nav: {
      height: 44,
      marginLeft: -4,
      marginRight: -6,
      paddingLeft: 18,
      paddingRight: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    back: {
      height: 36,
      paddingLeft: 2,
      paddingRight: 8,
      gap: 2,
      flexDirection: "row",
      alignItems: "center",
    },
    backText: { color: c.ink2, fontSize: 14, lineHeight: 20 },
    bar: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      paddingTop: 10,
      paddingHorizontal: 14,
      backgroundColor: c.card,
      boxShadow: `0 -1px 0 0 ${c.line}`,
    },
    card: { paddingVertical: 12, paddingHorizontal: 14 },
    cardHeader: {
      height: 31,
      marginBottom: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    bold: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
    text: { color: c.ink, fontSize: 14, lineHeight: 20 },
    caption: { color: c.ink2, fontSize: 12, lineHeight: 18 },
    small: { color: c.ink2, fontSize: 12, lineHeight: 20 },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    grow: { flex: 1, minWidth: 0 },
    stack: { gap: 10 },
    note: {
      flexDirection: "row",
      gap: 6,
      alignItems: "flex-start",
      marginTop: 4,
    },
    segment: {
      height: 24,
      borderRadius: 7,
      padding: 3,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: dark ? "#000000" : "#EDEDEA",
      boxShadow: dark
        ? "0 0 0 1px rgba(255,255,255,.08)"
        : "inset 0 1px 2px 0 rgba(24,24,28,.1)",
    },
    option: {
      height: 20,
      borderRadius: 5,
      paddingHorizontal: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    optionOn: {
      backgroundColor: dark ? "#2A2A2F" : c.ctlBg,
      boxShadow: c.liftSm,
    },
    optionTextOn: { color: dark ? "#F2F2F4" : c.ink },
    optionText: {
      color: dark ? "#9A9AA2" : c.ink2,
      fontSize: 12,
      fontWeight: "600",
      lineHeight: 20,
    },
  }),
);

/** .btnP / .btnS / .btn3.xs: small primary buttons keep the small gap and radius. */
export function NsAddButton({
  label,
  primary = false,
  onPress,
  disabled = false,
  width,
  icon,
  height = 40,
  testID,
  small = false,
  grow = false,
  raised = false,
  soft = false,
  textOffsetX = 0,
  textOffsetY = 0,
}: {
  label: string;
  primary?: boolean;
  onPress: () => void;
  disabled?: boolean;
  width?: number;
  icon?: IconName | "open" | "lineapp";
  height?: number;
  testID?: string;
  small?: boolean;
  grow?: boolean;
  raised?: boolean;
  soft?: boolean;
  textOffsetX?: number;
  textOffsetY?: number;
}) {
  const { c, dark } = useAddNsStyles();
  return (
    <UiPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={{
        height,
        flexDirection: "row",
        gap: small ? (height <= 24 ? 4 : 5) : 6,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: small && height <= 24 ? 6 : height <= 36 ? 8 : 10,
        paddingHorizontal: small ? (height <= 24 ? 8 : 12) : primary ? 14 : 12,
        ...(grow ? { flex: 1 } : {}),
        ...(width === undefined ? {} : { width }),
        backgroundColor: primary
          ? c.acc
          : soft
            ? dark
              ? c.ctlBg
              : c.accSoft
            : raised
              ? c.ctlBg
              : dark
                ? "transparent"
                : c.card,
        boxShadow: primary
          ? raised && !dark
            ? (c.primaryShadow ?? "none")
            : "none"
          : soft
            ? dark
              ? c.liftSm
              : "none"
            : raised
              ? c.liftSm
              : `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.18)" : c.line}`,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {icon ? (
        icon === "lineapp" || icon === "copy" ? (
          <Svg
            style={
              icon === "lineapp"
                ? { transform: [{ translateX: 1 / 3 }] }
                : undefined
            }
            width={small ? 12 : 15}
            height={small ? 12 : 15}
            viewBox="0 0 24 24"
            fill="none"
            stroke={primary ? "#FFFFFF" : c.ink}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {icon === "copy" ? (
              <>
                <Rect x={8.5} y={8.5} width={11} height={11} rx={2} />
                <Path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
              </>
            ) : (
              <>
                <Path d="M12 4C6.8 4 3 7.2 3 11.1c0 3.5 3 6.4 7.1 7l.3 2.4c.1.5.6.7 1 .4 2.4-1.7 6.4-4.6 7.6-6.3.9-1.1 1.4-2.3 1.4-3.5C21 7.2 17.2 4 12 4Z" />
                <Path
                  d="M7.5 9.3v3.6h1.8M10.8 9.3v3.6M12.8 12.9V9.3l2.3 3.6V9.3M16.8 9.3h-1.3v3.6h1.3M15.5 11.1h1.2"
                  strokeWidth={1.2}
                />
              </>
            )}
          </Svg>
        ) : (
          <NsDetailIcon
            name={icon}
            size={small ? 12 : 15}
            color={primary ? "#FFFFFF" : c.ink}
          />
        )
      ) : null}
      <NsText
        maxFontSizeMultiplier={1}
        style={{
          fontSize: small ? 12 : 14,
          lineHeight: 20,
          fontWeight: "600",
          transform: [{ translateX: textOffsetX }, { translateY: textOffsetY }],
          color: primary ? "#FFFFFF" : soft ? (dark ? c.acc : c.accInk) : c.ink,
        }}
      >
        {label}
      </NsText>
    </UiPressable>
  );
}

/** The kit's upload tray differs from the older cloud-upload icon in the shared registry. */
export function NsAddUploadIcon({
  size = 28,
  color,
}: {
  size?: number;
  color: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M12 15.5v-11M7.5 9 12 4.5 16.5 9" />
      <Path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" />
    </Svg>
  );
}

type Search = {
  key: string;
  phase: "full" | "prefix" | "done";
  low: number;
  high: number;
  probe: number;
  result: string;
};

/** iOS-generated truncation inherits the final fallback face; explicit ellipsis goes through NsText’s Inter selection.
 * Measure the retained prefix with its spaces: platform truncation can drop the space before the token. */
function useNsAddEllipsis(
  value: string,
  width: number,
  style: StyleProp<TextStyle>,
): { text: string; measure: ReactNode } {
  const { language } = useOrbitLocale();
  const flat = StyleSheet.flatten(style) ?? {};
  const units = useMemo(() => {
    // Keep combining marks and emoji sequences intact when the runtime supplies grapheme segmentation.
    const Segmenter = (
      Intl as typeof Intl & {
        Segmenter?: new (
          locale: string,
          options: { granularity: "grapheme" },
        ) => { segment: (text: string) => Iterable<{ segment: string }> };
      }
    ).Segmenter;
    return Segmenter
      ? Array.from(
          new Segmenter(language, { granularity: "grapheme" }).segment(value),
          (part) => part.segment,
        )
      : Array.from(value);
  }, [value, language]);
  const key = JSON.stringify([
    value,
    width,
    language,
    flat.fontSize,
    flat.fontWeight,
    flat.letterSpacing,
    flat.fontFamily,
  ]);
  const initial = (): Search => ({
    key,
    phase: "full",
    low: 0,
    high: Math.max(0, units.length - 1),
    probe: 0,
    result: "…",
  });
  const [state, setState] = useState<Search>(initial);
  const search = state.key === key ? state : initial();
  const candidate =
    search.phase === "full"
      ? value
      : units.slice(0, search.probe).join("") + "…";
  const probeKey = `${key}:${search.phase}:${search.probe}`;
  const activeProbe = useRef(probeKey);
  activeProbe.current = probeKey;
  useLayoutEffect(() => {
    setState(initial());
  }, [key]);
  return {
    text: search.phase === "full" ? value : search.result,
    measure:
      width > 0 && search.phase !== "done" ? (
        <View
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: "absolute",
            width: 0,
            height: 0,
            overflow: "hidden",
            opacity: 0,
          }}
        >
          <NsText
            key={probeKey}
            accessible={false}
            maxFontSizeMultiplier={1}
            lineBreakStrategyIOS="none"
            numberOfLines={1}
            ellipsizeMode="clip"
            style={[
              style,
              { width: 10000, minWidth: 0, flex: 0, transform: undefined },
            ]}
            onTextLayout={(event) => {
              if (activeProbe.current !== probeKey) return;
              const measured = event.nativeEvent.lines[0]?.width;
              if (measured === undefined || !Number.isFinite(measured)) return;
              if (search.phase === "full") {
                setState(
                  measured <= width + 0.01
                    ? { ...search, phase: "done", result: value }
                    : {
                        ...search,
                        phase: "prefix",
                        probe: Math.floor(search.high / 2),
                      },
                );
                return;
              }
              const fits = measured <= width + 0.01;
              const low = fits ? search.probe + 1 : search.low;
              const high = fits ? search.high : search.probe - 1;
              const result = fits ? candidate : search.result;
              setState({
                ...search,
                low,
                high,
                result,
                phase: low > high ? "done" : "prefix",
                probe: Math.floor((low + high) / 2),
              });
            }}
          >
            {candidate}
          </NsText>
        </View>
      ) : null,
  };
}

export function NsAddEllipsisText({
  children,
  style,
}: {
  children: string;
  style: StyleProp<TextStyle>;
}) {
  const [width, setWidth] = useState(0);
  const flat = StyleSheet.flatten(style) ?? {};
  const ellipsis = useNsAddEllipsis(children, width, style);
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        minWidth: 0,
        alignSelf: "stretch",
        height: flat.lineHeight ?? 20,
      }}
    >
      <NsText
        accessibilityLabel={children}
        maxFontSizeMultiplier={1}
        lineBreakStrategyIOS="none"
        numberOfLines={1}
        ellipsizeMode="clip"
        style={style}
      >
        {ellipsis.text}
      </NsText>
      {ellipsis.measure}
    </View>
  );
}
