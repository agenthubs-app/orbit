// B1: RN values transcribed from events-detail-mobile.html computed styles (ns-dump).
import {
  useRef,
  useState,
  useMemo,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { useOrbitLocale } from "../i18n/OrbitLocaleContext";
import {
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsCard, NsAvatar, NsTag } from "./components";
import { NsAddEllipsisText } from "./network-add-components";
import { NsButtonRow, NsSheetFrame } from "./controls";
import { NsText } from "./NsText";
import { createNsStyles } from "./theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import {
  NsNavBar,
  type NsNavAction,
  NS_STACK_HEADER_HEIGHT,
} from "./NsStackScreen";
import { useNsFontsReady } from "./NsText";
import Svg, { Path, Rect, Circle } from "../components/ui/svg";
import type { EventPersonRow } from "./pages/event-detail/ns-event-detail-model";
export type EvIconName = IconName | "hand" | "msg" | "wallet";
/** Two kit paths absent from the generated App icon vocabulary; kept local to B1. */
export function EvIcon({
  name,
  size = 14,
  color,
}: {
  name: EvIconName;
  size?: number;
  color: string;
}) {
  if (name !== "hand" && name !== "msg" && name !== "wallet")
    return <Icon name={name} size={size as IconSize} color={color} />;
  if (name === "wallet")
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
        <Path d="M4 7.5a2 2 0 0 1 2-2h11v3" />
        <Rect x={4} y={8.5} width={16.5} height={11} rx={2.5} />
        <Circle cx={16} cy={14} r={1.2} fill={color} />
      </Svg>
    );
  const d =
    name === "msg"
      ? "M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5v-3.5h0a1.5 1.5 0 0 1-1.5-1.5Z"
      : "M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7.5a6.5 6.5 0 0 1-6.5 6.5h-.3a6 6 0 0 1-4.9-2.6L3.7 14a1.5 1.5 0 0 1 2.4-1.8L8 14.5";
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
      <Path d={d} />
    </Svg>
  );
}
export const useEventDetailStyles = createNsStyles((c, dark) =>
  StyleSheet.create({
    grow: { flex: 1, minWidth: 0 },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    stack: { gap: 10 },
    card: { paddingHorizontal: 14, paddingVertical: 12 },
    ch: {
      height: 31,
      marginBottom: 2,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    title: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
    text: { color: c.ink, fontSize: 14, lineHeight: 20 },
    small: { color: c.ink2, fontSize: 12, lineHeight: 18 },
    small20: { color: c.ink2, fontSize: 12, lineHeight: 20 },
    top: { paddingHorizontal: 14, minHeight: 44, justifyContent: "center" },
    topTitle: { color: c.ink, fontSize: 22, lineHeight: 28, fontWeight: "600" },
    sub: {
      paddingHorizontal: 14,
      marginTop: -8,
      color: c.ink2,
      fontSize: 12,
      lineHeight: 20,
    },
    kv: {
      minHeight: 36,
      paddingVertical: 4,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    kvLabel: { color: c.ink2, fontSize: 12, lineHeight: 18, width: 84 },
    field: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      columnGap: 10,
      paddingVertical: 10,
    },
    fieldIcon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: c.accSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    fieldLabel: {
      flex: 1,
      color: c.ink,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "600",
    },
    fieldValue: {
      marginLeft: 38,
      width: "88.6%",
      color: c.ink2,
      fontSize: 12,
      lineHeight: 18,
    },
    fit: {
      paddingHorizontal: 14,
      paddingVertical: 12,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    fitMain: { flex: 1, gap: 2 },
    listRow: {
      paddingVertical: 9,
      minHeight: 60,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    personMain: { flex: 1, minWidth: 0, gap: 2 },
    personName: {
      color: c.ink,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "600",
    },
    personSub: {
      color: c.ink2,
      fontSize: 12,
      lineHeight: 15,
      fontWeight: "400",
    },
    personMeta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 20,
    },
    input: {
      height: 44,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: c.well,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    inputText: {
      flex: 1,
      padding: 0,
      fontFamily: "NotoSansJP-Regular",
      fontSize: 14,
      color: c.ink,
      transform: [{ translateY: -4 / 3 }],
    },
    placeholder: { position: "absolute", left: 36, right: 14, top: 12 },
    note: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
    ul: { gap: 8 },
    ulRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    ulIcon: { width: 16, paddingTop: 3 },
    ulMain: { flex: 1, gap: 2 },
    bar: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 14,
      paddingTop: 10,
      paddingBottom: 26,
      gap: 8,
      backgroundColor: c.card,
      boxShadow: `0 -1px 0 0 ${c.line}`,
    },
    object: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: c.well,
    },
    objectMain: { flex: 1, gap: 1 },
    thumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: c.well },
    bones: { gap: 10 },
    bone: { height: 12, borderRadius: 6, backgroundColor: c.well },
  }),
);
export function EvCard({
  title,
  right,
  children,
  style,
  testID,
}: {
  title?: string | undefined;
  right?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { s, dark } = useEventDetailStyles();
  return (
    <NsCard style={[s.card, style]} {...(testID ? { testID } : {})}>
      {title !== undefined ? (
        <View style={s.ch}>
          <NsText
            maxFontSizeMultiplier={1}
            style={[
              s.title,
              { transform: [{ translateY: 1 / 3 }] },
              dark && { color: "#FFFFFF" },
            ]}
          >
            {title}
          </NsText>
          <View style={s.grow} />
          {right}
        </View>
      ) : null}
      {children}
    </NsCard>
  );
}
export function EvTitle({ title, sub }: { title: string; sub?: string }) {
  const { s } = useEventDetailStyles();
  return (
    <>
      <View style={s.top}>
        <NsText maxFontSizeMultiplier={1} style={s.topTitle}>
          {title}
        </NsText>
      </View>
      {sub ? (
        <NsText maxFontSizeMultiplier={1} style={s.sub}>
          {sub}
        </NsText>
      ) : null}
    </>
  );
}
export function EvKv({
  label,
  value,
  right,
  bold = false,
}: {
  label: string;
  value: string;
  right?: ReactNode;
  bold?: boolean;
}) {
  const { s } = useEventDetailStyles();
  return (
    <View style={s.kv}>
      <NsText maxFontSizeMultiplier={1} style={s.kvLabel}>
        {label}
      </NsText>
      <NsText
        maxFontSizeMultiplier={1}
        style={[s.text, s.grow, bold && { fontWeight: "600" }]}
      >
        {value}
      </NsText>
      <View>{right}</View>
    </View>
  );
}
export function EvField({
  icon,
  label,
  value,
}: {
  icon: EvIconName;
  label: string;
  value: string;
}) {
  const { s, c } = useEventDetailStyles();
  return (
    <View style={{ paddingVertical: 7, minHeight: 54 }}>
      <View
        style={[
          s.fieldIcon,
          { position: "absolute", left: 0, top: 8, backgroundColor: c.well },
        ]}
      >
        <EvIcon name={icon} size={14} color={c.ink2} />
      </View>
      <View style={{ marginLeft: 38, gap: 2 }}>
        <NsText maxFontSizeMultiplier={1} style={s.fieldLabel}>
          {label}
        </NsText>
        <NsText maxFontSizeMultiplier={1} style={[s.small, { color: c.ink }]}>
          {value}
        </NsText>
      </View>
    </View>
  );
}
export function EvRel({
  icon,
  main,
  basis,
}: {
  icon: EvIconName;
  main: ReactNode;
  basis?: string;
}) {
  const { s, c } = useEventDetailStyles();
  return (
    <View style={s.ulRow}>
      <View style={s.ulIcon}>
        <EvIcon name={icon} size={14} color={c.acc} />
      </View>
      <View style={s.ulMain}>
        <NsText
          maxFontSizeMultiplier={1}
          lineBreakStrategyIOS="none"
          style={s.text}
        >
          {main}
        </NsText>
        {basis ? (
          <NsText maxFontSizeMultiplier={1} style={s.small}>
            {basis}
          </NsText>
        ) : null}
      </View>
    </View>
  );
}
/** CSS truncates the composite <b> at its own 14px face; iOS otherwise takes the final 12px fallback face. */
function EvPersonHeading({ name, sub }: { name: string; sub: string }) {
  const { s } = useEventDetailStyles();
  const { language } = useOrbitLocale();
  const [width, setWidth] = useState(0);
  const units = useMemo(() => {
    const Segmenter = (
      Intl as typeof Intl & {
        Segmenter?: new (
          locale: string,
          options: { granularity: "grapheme" },
        ) => { segment: (text: string) => Iterable<{ segment: string }> };
      }
    ).Segmenter;
    const segmenter = Segmenter
      ? new Segmenter(language, { granularity: "grapheme" })
      : null;
    const split = (value: string) =>
      segmenter
        ? Array.from(segmenter.segment(value), (part) => part.segment)
        : Array.from(value);
    return { main: split(sub ? `${name} ` : name), sub: split(sub) };
  }, [name, sub, language]);
  const total = units.main.length + units.sub.length;
  const key = JSON.stringify([name, sub, width, language]);
  type Search = {
    key: string;
    phase: "full" | "prefix" | "done";
    low: number;
    high: number;
    probe: number;
    result: number;
  };
  const initial = (): Search => ({
    key,
    phase: "full",
    low: 0,
    high: Math.max(0, total - 1),
    probe: 0,
    result: 0,
  });
  const [state, setState] = useState<Search>(initial);
  const search = state.key === key ? state : initial();
  const probeKey = `${key}:${search.phase}:${search.probe}`;
  const activeProbe = useRef(probeKey);
  activeProbe.current = probeKey;
  useLayoutEffect(() => {
    setState(initial());
  }, [key]);
  const measuredCount = search.phase === "full" ? total : search.probe;
  const onMeasure: NonNullable<
    import("react-native").TextProps["onTextLayout"]
  > = (event) => {
    if (activeProbe.current !== probeKey) return;
    const measured = event.nativeEvent.lines[0]?.width;
    if (measured === undefined || !Number.isFinite(measured)) return;
    if (search.phase === "full") {
      setState(
        measured <= width + 0.01
          ? { ...search, phase: "done", result: total }
          : { ...search, phase: "prefix", probe: Math.floor(search.high / 2) },
      );
      return;
    }
    const fits = measured <= width + 0.01;
    const low = fits ? search.probe + 1 : search.low;
    const high = fits ? search.high : search.probe - 1;
    setState({
      ...search,
      low,
      high,
      result: fits ? measuredCount : search.result,
      phase: low > high ? "done" : "prefix",
      probe: Math.floor((low + high) / 2),
    });
  };
  const inline = (count: number, ellipsis: boolean, measure = false) => {
    const main = units.main.slice(0, count).join("");
    const detail =
      count > units.main.length
        ? units.sub.slice(0, count - units.main.length).join("")
        : "";
    return (
      <NsText
        key={measure ? probeKey : "visible"}
        accessibilityLabel={
          measure ? undefined : [name, sub].filter(Boolean).join(" ")
        }
        accessible={measure ? false : undefined}
        maxFontSizeMultiplier={1}
        lineBreakStrategyIOS="none"
        numberOfLines={1}
        ellipsizeMode="clip"
        style={[
          s.personName,
          measure && { width: 10000, minWidth: 0, flex: 0 },
        ]}
        onTextLayout={measure ? onMeasure : undefined}
      >
        {main}
        {detail ? (
          <NsText maxFontSizeMultiplier={1} style={s.personSub}>
            {detail}
          </NsText>
        ) : null}
        {ellipsis ? "…" : null}
      </NsText>
    );
  };
  const shownCount = search.phase === "full" ? total : search.result;
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        minWidth: 0,
        alignSelf: "stretch",
        height: sub ? 21 : 20,
        overflow: "hidden",
      }}
    >
      {inline(shownCount, shownCount < total)}
      {width > 0 && search.phase !== "done" ? (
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
          {inline(measuredCount, search.phase !== "full", true)}
        </View>
      ) : null}
    </View>
  );
}

export function EvPerson({
  person,
  onPress,
  right,
  compact = false,
}: {
  person: EventPersonRow;
  onPress?: () => void;
  right?: ReactNode;
  compact?: boolean;
}) {
  const { s, c } = useEventDetailStyles();
  const body = (
    <>
      <NsAvatar text={person.initial} seed={person.seed} />
      <View style={s.personMain}>
        <EvPersonHeading name={person.name} sub={person.sub} />
        <View style={s.personMeta}>
          {person.tag ? (
            <NsTag label={person.tag} tone={person.goal ? "goal" : "plain"} />
          ) : null}
          <View style={s.grow}>
            <NsAddEllipsisText style={s.small20}>
              {person.note}
            </NsAddEllipsisText>
          </View>
        </View>
      </View>
      {right ?? <Icon name="right" size={14 as IconSize} color={c.ink2} />}
    </>
  );
  return onPress ? (
    <UiPressable
      accessibilityRole="button"
      accessibilityLabel={person.name}
      onPress={onPress}
      style={[s.listRow, compact && { minHeight: 58, paddingVertical: 8 }]}
    >
      {body}
    </UiPressable>
  ) : (
    <View style={[s.listRow, compact && { minHeight: 58, paddingVertical: 8 }]}>
      {body}
    </View>
  );
}
export function EvSearch({
  value,
  onChangeText,
  label,
}: {
  value: string;
  onChangeText: (v: string) => void;
  label: string;
}) {
  const { s, c } = useEventDetailStyles();
  return (
    <View style={s.input}>
      <Icon name="search" size={14 as IconSize} color={c.ink2} />
      {!value ? (
        <View pointerEvents="none" style={s.placeholder}>
          <NsText maxFontSizeMultiplier={1} style={[s.text, { color: c.ink2 }]}>
            {label}
          </NsText>
        </View>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        style={s.inputText}
      />
    </View>
  );
}
export function EvBar({
  children,
  note,
}: {
  children: ReactNode;
  note?: string;
}) {
  const { s } = useEventDetailStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { paddingBottom: Math.max(26, insets.bottom + 8) }]}>
      {note ? (
        <NsText maxFontSizeMultiplier={1} style={s.small20}>
          {note}
        </NsText>
      ) : null}
      <View style={{ marginTop: -16 }}>
        <NsButtonRow>{children}</NsButtonRow>
      </View>
    </View>
  );
}
export function EvObject({
  cover,
  title,
  sub,
}: {
  cover: string | null;
  title: string;
  sub: string;
}) {
  const { s } = useEventDetailStyles();
  return (
    <View style={s.object}>
      <View style={s.thumb}>
        {cover ? (
          <Image
            source={{ uri: cover.replace(/([?&])w=800(?=&|$)/u, "$1w=200") }}
            style={[StyleSheet.absoluteFill, { borderRadius: 10 }]}
            resizeMode="cover"
          />
        ) : null}
      </View>
      <View style={s.objectMain}>
        <NsText maxFontSizeMultiplier={1} style={s.title}>
          {title}
        </NsText>
        <NsText maxFontSizeMultiplier={1} style={[s.small, { lineHeight: 16 }]}>
          {sub}
        </NsText>
      </View>
      <View />
    </View>
  );
}
/** Stack layout with B1's text action on the right and legacy section deep links. */
export function EvFrame({
  backLabel,
  onBack,
  children,
  actions = [],
  right,
  bar,
  initialOffset = 0,
  jumpTo = null,
}: {
  backLabel: string;
  onBack: () => void;
  children:
    | ReactNode
    | ((anchor: (key: "people" | "agenda", y: number) => void) => ReactNode);
  actions?: NsNavAction[];
  right?: ReactNode;
  bar?: ReactNode;
  initialOffset?: number;
  jumpTo?: "people" | "agenda" | null;
}) {
  const { s, c, dark } = useEventDetailStyles(),
    insets = useSafeAreaInsets(),
    ready = useNsFontsReady();
  const [scrolled, setScrolled] = useState(initialOffset > 0);
  const ref = useRef<ScrollView>(null),
    positions = useRef<Partial<Record<"people" | "agenda", number>>>({}),
    jumped = useRef<string | null>(null);
  const { height: windowHeight } = useWindowDimensions();
  const header = insets.top + NS_STACK_HEADER_HEIGHT;
  const jump = () => {
    const y = jumpTo ? positions.current[jumpTo] : undefined;
    if (y !== undefined && jumped.current !== jumpTo) {
      ref.current?.scrollTo({
        y: Math.max(0, y - header - 8),
        animated: false,
      });
      jumped.current = jumpTo;
    }
  };
  const anchor = (key: "people" | "agenda", y: number) => {
    positions.current[key] = y;
    jump();
  };
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.pg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: c.pg }}>
      <ScrollView
        ref={ref}
        onContentSizeChange={jump}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 0)}
        scrollEventThrottle={16}
        {...(initialOffset
          ? { contentOffset: { x: 0, y: initialOffset } }
          : {})}
        contentContainerStyle={{
          paddingTop: header + 8,
          paddingHorizontal: 14,
          paddingBottom: 150,
          gap: 10,
          ...(initialOffset > 0
            ? { minHeight: initialOffset + windowHeight }
            : {}),
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {typeof children === "function" ? children(anchor) : children}
      </ScrollView>
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: header,
          paddingTop: insets.top + 8,
          paddingLeft: 10,
          paddingRight: 8,
        }}
      >
        {scrolled ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <BlurView
              intensity={30}
              tint={dark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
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
        <NsNavBar backLabel={backLabel} onBack={onBack} actions={actions} />
        {right ? (
          <View
            style={{ position: "absolute", right: 22, top: insets.top + 18 }}
          >
            {right}
          </View>
        ) : null}
      </View>
      {bar}
    </View>
  );
}

/** Event sheet spacing follows the event boards; dismissal stays in the shared frame. */
export function EvSheet({
  visible,
  onClose,
  title,
  subtitle,
  closeLabel,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string | undefined;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { s, c, dark } = useEventDetailStyles();
  return (
    <NsSheetFrame
      visible={visible}
      onClose={onClose}
      title={title}
      closeLabel={closeLabel}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          height: subtitle ? 44 : 24,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <NsText
            maxFontSizeMultiplier={1}
            accessibilityRole="header"
            style={{
              color: c.ink,
              fontSize: 18,
              lineHeight: subtitle ? 24 : 20,
              fontWeight: "600",
            }}
          >
            {title}
          </NsText>
          {subtitle ? (
            <NsText maxFontSizeMultiplier={1} style={s.small}>
              {subtitle}
            </NsText>
          ) : null}
        </View>
        <UiPressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          hitSlop={8}
          style={{
            width: 24,
            height: 24,
            borderRadius: 6,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: dark ? c.well : c.card,
            ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line}` }),
          }}
        >
          <Icon name="x" size={13 as IconSize} color={c.ink2} />
        </UiPressable>
      </View>
      <ScrollView
        bounces={false}
        contentContainerStyle={{ gap: 12, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? (
        <View style={{ marginTop: 8 }}>
          <NsButtonRow>{footer}</NsButtonRow>
        </View>
      ) : null}
    </NsSheetFrame>
  );
}

/** Event sheet's secondary action with a kit glyph; width is supplied by NsButtonRow. */
export function EvButton({
  label,
  icon,
  onPress,
  width,
}: {
  label: string;
  icon: EvIconName;
  onPress: () => void;
  width?: number;
}) {
  const { s, c, dark } = useEventDetailStyles();
  return (
    <UiPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width,
        height: 40,
        borderRadius: 10,
        paddingHorizontal: 12,
        backgroundColor: dark ? "transparent" : c.card,
        boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.18)" : c.line}`,
        flexDirection: "row",
        gap: 6,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <EvIcon name={icon} size={15} color={c.ink} />
      <NsText maxFontSizeMultiplier={1} style={s.title}>
        {label}
      </NsText>
    </UiPressable>
  );
}
