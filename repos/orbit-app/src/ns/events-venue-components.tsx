import { useOrbitLocale } from "../i18n/OrbitLocaleContext";
// B2 page-local primitives. Optional props leave room for B3's record screen.
import {
  useRef,
  useState,
  useMemo,
  useLayoutEffect,
  type ReactNode,
} from "react";
import {
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsAvatar, NsCard, NsTag } from "./components";
import { NsText, useNsFontsReady } from "./NsText";
import { NsNavBar, NS_STACK_HEADER_HEIGHT } from "./NsStackScreen";
import { NsAddEllipsisText } from "./network-add-components";
import {
  useEventDetailStyles,
  EvIcon,
  type EvIconName,
} from "./event-detail-components";
import type {
  NsVenuePerson,
  NsVenueQr,
  NsVenueTable,
} from "./pages/events-venue/events-venue-types";
export function VenueText({
  children,
  small = false,
  bold = false,
  style,
  lines,
  lineBreakStrategyIOS,
}: {
  children: ReactNode;
  small?: boolean;
  bold?: boolean;
  lineBreakStrategyIOS?: "none" | "standard";
  style?: StyleProp<TextStyle>;
  lines?: number;
}) {
  const { s } = useEventDetailStyles();
  return (
    <NsText
      maxFontSizeMultiplier={1}
      {...(lineBreakStrategyIOS ? { lineBreakStrategyIOS } : {})}
      {...(lines ? { numberOfLines: lines } : {})}
      style={[small ? s.small20 : s.text, bold && { fontWeight: "600" }, style]}
    >
      {children}
    </NsText>
  );
}
export function VenueFrame(p: {
  back: string;
  onBack: () => void;
  children: ReactNode;
  right?: ReactNode;
  bar?: ReactNode;
  initialOffset?: number;
  onNearEnd?: () => void;
}) {
  const { c, dark } = useEventDetailStyles(),
    insets = useSafeAreaInsets(),
    ready = useNsFontsReady(),
    { height } = useWindowDimensions();
  const [scrolled, setScrolled] = useState(!!p.initialOffset);
  const header = insets.top + NS_STACK_HEADER_HEIGHT;
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.pg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: c.pg }}>
      <ScrollView
        contentOffset={{ x: 0, y: p.initialOffset ?? 0 }}
        onScroll={(e) => {
          const v = e.nativeEvent;
          setScrolled(v.contentOffset.y > 0);
          if (
            v.layoutMeasurement.height + v.contentOffset.y >=
            v.contentSize.height - 200
          )
            p.onNearEnd?.();
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingTop: header + 8,
          paddingHorizontal: 14,
          paddingBottom: 150,
          gap: 10,
          ...(p.initialOffset ? { minHeight: p.initialOffset + height } : {}),
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {p.children}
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
        <NsNavBar backLabel={p.back} onBack={p.onBack} />
        {p.right ? (
          <View
            style={{ position: "absolute", right: 22, top: insets.top + 18 }}
          >
            {p.right}
          </View>
        ) : null}
      </View>
      {p.bar}
    </View>
  );
}
export function VenueSmallButton(p: {
  label: string;
  onPress?: () => void;
  icon?: EvIconName;
  tinted?: boolean;
  disabled?: boolean;
  outline?: boolean;
  iconSize?: number;
  iconColor?: string;
  iconTrailing?: boolean;
  labelStyle?: StyleProp<TextStyle>;
}) {
  const { c, dark } = useEventDetailStyles();
  const color = p.tinted ? (dark ? c.acc : c.accInk) : c.ink;
  return (
    <UiPressable
      accessibilityRole="button"
      accessibilityLabel={p.label}
      onPress={p.onPress}
      disabled={p.disabled}
      accessibilityState={{ disabled: !!p.disabled }}
      hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
      style={{
        height: 24,
        paddingHorizontal: 8,
        borderRadius: 6,
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: p.outline
          ? c.card
          : dark
            ? c.well
            : p.tinted
              ? "#E4E9FB"
              : c.card,
        ...(p.outline
          ? {
              boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.18)" : c.line}`,
            }
          : dark || !p.tinted
            ? { boxShadow: c.liftSm }
            : {}),
        opacity: p.disabled ? 0.5 : 1,
      }}
    >
      {p.icon && !p.iconTrailing ? (
        <EvIcon
          name={p.icon}
          size={p.iconSize ?? 12}
          color={p.iconColor ?? color}
        />
      ) : null}
      <VenueText small bold style={[{ color }, p.labelStyle]}>
        {p.label}
      </VenueText>
      {p.icon && p.iconTrailing ? (
        <EvIcon
          name={p.icon}
          size={p.iconSize ?? 12}
          color={p.iconColor ?? color}
        />
      ) : null}
    </UiPressable>
  );
}
export function VenueStatus({
  label,
  accent = true,
}: {
  label: string;
  accent?: boolean;
}) {
  const { c, dark } = useEventDetailStyles();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      {accent ? (
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: c.acc,
          }}
        />
      ) : null}
      <VenueText
        small
        bold={accent}
        style={{ color: accent ? (dark ? c.acc : c.accInk) : c.ink2 }}
      >
        {label}
      </VenueText>
    </View>
  );
}
/** One row: title and inline company, second line tag + source text. */
export function VenuePersonHeading({
  name,
  sub,
}: {
  name: string;
  sub: string;
}) {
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

export function VenuePerson(p: {
  person: NsVenuePerson;
  onPress?: () => void;
  right?: ReactNode;
  simple?: boolean;
  note?: string | null | undefined;
  top?: boolean;
}) {
  const { c, s } = useEventDetailStyles();
  const r = p.person;
  const note =
    p.note !== undefined
      ? p.note
      : p.simple
        ? r.sub
        : (r.hook ?? r.table ?? r.why ?? "");
  const meta = !!r.tag || !!note;
  return (
    <View
      style={{
        minHeight: p.simple ? 60 : meta ? 61 : 50,
        paddingVertical: 9,
        flexDirection: "row",
        alignItems: p.top ? "flex-start" : "center",
        gap: 10,
      }}
    >
      <UiPressable
        accessibilityRole="button"
        accessibilityLabel={r.name}
        onPress={p.onPress}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          flex: 1,
          minWidth: 0,
        }}
      >
        <NsAvatar text={r.a} seed={r.seed} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          {p.simple ? (
            <NsText maxFontSizeMultiplier={1} style={s.personName}>
              {r.name}
            </NsText>
          ) : (
            <VenuePersonHeading name={r.name} sub={r.sub} />
          )}
          {meta ? (
            <View
              style={{
                height: 20,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
              }}
            >
              {r.tag ? (
                <NsTag
                  label={r.tag.l}
                  tone={r.tag.k === "goal" ? "goal" : "plain"}
                />
              ) : null}
              <View style={{ flex: 1, minWidth: 0 }}>
                <NsAddEllipsisText style={s.small20}>
                  {note ?? ""}
                </NsAddEllipsisText>
              </View>
            </View>
          ) : null}
        </View>
      </UiPressable>
      {p.right ?? <Icon name="right" size={14 as IconSize} color={c.ink2} />}
    </View>
  );
}
export function VenueQr({
  qr,
  small = false,
}: {
  qr: NsVenueQr;
  small?: boolean;
}) {
  const { c } = useEventDetailStyles();
  const dim = small ? 136 : 196,
    pad = small ? 8 : 10,
    cell = (dim - pad * 2) / qr.size;
  return (
    <View
      accessible
      accessibilityLabel={qr.number ?? undefined}
      style={{
        width: dim,
        height: dim,
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        boxShadow: `inset 0 0 0 1px ${c.line}`,
      }}
    >
      {qr.cells.map((on, i) =>
        on ? (
          <View
            key={i}
            style={{
              position: "absolute",
              left: pad + (i % qr.size) * cell,
              top: pad + Math.floor(i / qr.size) * cell,
              width: cell,
              height: cell,
              backgroundColor: "#1F202B",
            }}
          />
        ) : null,
      )}
    </View>
  );
}
export function VenueTable(p: {
  table: NsVenueTable;
  label: string;
  onPerson?: (id: string) => void;
}) {
  const { c, dark } = useEventDetailStyles(),
    r = p.table;
  const avatars = [...r.mates.map((m) => ({ a: m.a, seed: m.seed })), r.self];
  return (
    <View
      style={{
        width: 196,
        height: 196,
        alignSelf: "center",
        marginTop: p.table.banner ? 4 : 2,
        marginBottom: 10,
      }}
    >
      <View
        style={{
          position: "absolute",
          left: 32,
          top: 32,
          width: 132,
          height: 132,
          borderRadius: 66,
          backgroundColor: dark ? "rgba(106,123,223,.18)" : "#E4E9FB",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <VenueText small style={{ lineHeight: 14 }}>
          {p.label}
        </VenueText>
        <VenueText bold style={{ fontSize: 22, lineHeight: 28, color: c.acc }}>
          {r.table}
        </VenueText>
        {r.theme ? (
          <VenueText small style={{ lineHeight: 14 }}>
            {r.theme}
          </VenueText>
        ) : null}
      </View>
      {avatars.map((a, i) => {
        const xy = [
          [82, 0],
          [164, 82],
          [82, 164],
          [0, 82],
        ][i % 4]!;
        return (
          <UiPressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={r.mates[i]?.name ?? p.label}
            onPress={() => r.mates[i] && p.onPerson?.(r.mates[i]!.id)}
            style={{ position: "absolute", left: xy[0], top: xy[1] }}
          >
            <NsAvatar
              text={a.a}
              seed={a.seed}
              self={i === r.mates.length}
              outline={c.card}
            />
          </UiPressable>
        );
      })}
    </View>
  );
}
export function VenueSearch(p: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  compact?: boolean;
  controlSurface?: boolean;
  /** 占位一行放不下时截断（12-06 #58：工具条加了 キャンセル 后检索框变窄）。不传 = 原样。 */
  singleLine?: boolean;
}) {
  const { s, c } = useEventDetailStyles();
  return (
    <View
      style={{
        height: p.compact ? 32 : 44,
        borderRadius: p.compact ? 999 : 12,
        paddingHorizontal: p.compact ? 12 : 14,
        gap: p.compact ? 6 : 8,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: p.compact ? p.controlSurface ? c.ctlBg : c.card : c.well,
        ...(p.compact ? { boxShadow: c.liftSm } : {}),
      }}
    >
      <Icon name="search" size={14 as IconSize} color={c.ink2} />
      {!p.value ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: p.compact ? 32 : 36,
            right: 14,
            top: p.compact ? 6 : 12,
          }}
        >
          <VenueText style={{ color: c.ink2 }} {...(p.singleLine ? { lines: 1 } : {})}>{p.label}</VenueText>
        </View>
      ) : null}
      <TextInput
        accessibilityLabel={p.label}
        value={p.value}
        onChangeText={p.onChange}
        style={s.inputText}
      />
    </View>
  );
}
