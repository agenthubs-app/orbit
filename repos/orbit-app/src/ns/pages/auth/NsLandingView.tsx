import { useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthBrand, AuthButton, AuthText } from "../../auth-components";
import { NsCard, NsIll, NsTag } from "../../components";
import { useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { nsAuthCopy, type NsAuthCopyKey, type NsAuthLanguage } from "./ns-auth-model";

export interface NsLandingEvent {
  image: string;
  month: Record<NsAuthLanguage, string>;
  day: string;
  title: string;
  detail: Record<NsAuthLanguage, string>;
}

interface Props {
  language: NsAuthLanguage;
  googleEnabled: boolean;
  full?: boolean;
  events?: readonly NsLandingEvent[];
  initialOffset?: number;
  pending?: boolean;
  error?: string | null;
  onGoogle: () => void;
  onLogin: () => void;
  onSignup: () => void;
  onHelp: () => void;
}

export function NsLandingView({
  language, googleEnabled, full = true, events, initialOffset = 0, pending, error,
  onGoogle, onLogin, onSignup, onHelp,
}: Props) {
  const { s } = useStyles();
  const ready = useNsFontsReady();
  const scroll = useRef<ScrollView>(null);
  const howY = useRef(0);
  const copy = (key: NsAuthCopyKey) => nsAuthCopy(language, key);
  const cta = () => googleEnabled
    ? <LandingActions key={language} googleLabel={copy("google")} signupLabel={copy("startFree")}
        pending={pending} onGoogle={onGoogle} onSignup={onSignup} />
    : <AuthButton primary label={copy("startFree")} onPress={onSignup} />;
  if (!ready) return <View style={s.screen} />;
  return <SafeAreaView edges={["top"]} style={s.screen}>
    <ScrollView ref={scroll} contentContainerStyle={s.content} contentOffset={{ x: 0, y: initialOffset }}
      onContentSizeChange={initialOffset > 0 ? () => requestAnimationFrame(() => {
        scroll.current?.scrollTo({ y: initialOffset, animated: false });
      }) : undefined}
      scrollEnabled={full} showsVerticalScrollIndicator={false} automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never">
      <AuthBrand label={copy("brand")}>
        <AuthButton size="small" label={copy("login")} onPress={onLogin} />
        <AuthButton primary size="small" label={copy("startFree")} onPress={onSignup} />
      </AuthBrand>
      <View style={s.hello}>
        <AuthText style={s.kicker}>{copy("eye")}</AuthText>
        <AuthText accessibilityRole="header" style={s.heroTitle}>{copy("h1")}</AuthText>
        <AuthText style={s.lede}>{copy("lede")}</AuthText>
      </View>
      {cta()}
      <AuthText style={[s.fine, s.note]}>{copy("heroFine")}</AuthText>
      {error ? <AuthText accessibilityRole="alert" style={[s.fine, s.note]}>{error}</AuthText> : null}
      <NsCard style={s.card}>
        <View style={s.shotHeader}>
          <AuthText style={[s.strong, s.shotHeaderTitle]}>{copy("today")}</AuthText>
          <AuthText style={s.count}>{3}</AuthText>
          <View style={s.spacer} />
          <View style={s.shotPlan}><NsTag label={copy("planStep3")} tone="goal" /></View>
        </View>
        {([
          ["tr1", "tr1s", "tgThanks", "plain", copy("dToday")],
          ["tr2", "planGoal", "tgPlan", "goal", "10/20"],
          ["tr3", "tr3s", "tgAgain", "plain", copy("dWeek")],
        ] as const).map(([title, meta, tag, tone, date]) =>
          <View key={title} style={s.shotRow}>
            <View style={s.check} />
            <View style={s.shotBody}>
              <AuthText numberOfLines={1}>{copy(title)}</AuthText>
              <View style={s.shotMeta}>
                <NsTag label={copy(tag)} tone={tone} />
                <AuthText numberOfLines={1} style={s.shotDetail}>{copy(meta)}</AuthText>
              </View>
            </View>
            <AuthText style={[s.small, s.shotDate]}>{date}</AuthText>
          </View>)}
      </NsCard>
      {full ? <>
        <View style={s.hello} onLayout={event => { howY.current = event.nativeEvent.layout.y; }}>
          <AuthText style={s.kicker}>{copy("howK")}</AuthText>
          <AuthText accessibilityRole="header" style={s.sectionTitle}>{copy("howH")}</AuthText>
        </View>
        <NsCard style={[s.card, s.steps]}>
          {([
            ["s1", "s1p", <View style={s.cardsFigure}><NsIll kind="stack" size="m" /><AuthText style={s.figureNumber}>{12}</AuthText><AuthText style={s.figureUnit}>{copy("cardsUnit")}</AuthText></View>],
            ["s2", "s2p", <View style={s.needs}>{([["needVc", 5, 5], ["needBuyer", 1, 3], ["needMfg", 1, 2]] as const).map(([key, have, total]) =>
              <View key={key} style={s.need}>
                <View style={s.needTop}>
                  <AuthText numberOfLines={1} style={s.needLabel}>{copy(key)}</AuthText>
                  <AuthText style={s.needRatio}>{have}/{total}</AuthText>
                </View>
                <View style={s.needBars}>{Array.from({ length: total }, (_, i) => <View key={i} style={[s.bar, i < have && s.barOn]} />)}</View>
              </View>)}</View>],
            ["s3", "s3pM", <View style={s.draftFigure}>
              <View style={s.draftLine}><View style={s.check} /><AuthText style={s.draftText}>{copy("actRow")}</AuthText></View>
              <AuthButton size="small" label={copy("openDraft")} primary />
            </View>],
          ] as const).map(([title, detail, figure], index) =>
            <View key={title} style={s.step}>
              <View style={s.stepText}>
                <View style={s.stepTitle}><AuthText style={s.stepIndex}>{index + 1}</AuthText><AuthText style={s.strong}>{copy(title)}</AuthText></View>
                <AuthText style={s.fine}>{copy(detail)}</AuthText>
              </View>
              <View style={s.figure}>{figure}</View>
            </View>)}
        </NsCard>
        <View style={s.hello}>
          <AuthText style={s.kicker}>{copy("evK")}</AuthText>
          <AuthText accessibilityRole="header" style={s.sectionTitle}>{copy("evH")}</AuthText>
          <AuthText style={s.lede}>{copy("evP")}</AuthText>
        </View>
        {events?.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.events} contentContainerStyle={s.eventContents}>
          {events.map(event => <NsCard key={event.title} style={s.event}>
            <View>
              <Image source={{ uri: event.image }} style={s.cover} />
              <View style={s.eventDate}>
                <AuthText style={s.month}>{event.month[language]}</AuthText>
                <AuthText style={s.eventDay}>{event.day}</AuthText>
              </View>
            </View>
            <View style={s.eventCopy}>
              <AuthText numberOfLines={1} style={s.strong}>{event.title}</AuthText>
              <AuthText numberOfLines={1} style={s.small}>{event.detail[language]}</AuthText>
            </View>
          </NsCard>)}
        </ScrollView> : null}
        <NsCard style={[s.card, s.lastCard]}>
          <View style={s.lastCopy}>
            <AuthText style={s.lastTitle}>{copy("endH")}</AuthText>
            <AuthText style={s.fine}>{copy("endS")}</AuthText>
          </View>
          {cta()}
        </NsCard>
        <View style={s.footer}>
          <Pressable accessibilityRole="link" onPress={() => scroll.current?.scrollTo({ y: howY.current })}><AuthText style={s.fine}>{copy("features")}</AuthText></Pressable>
          <AuthText style={s.fine}>·</AuthText>
          <Pressable accessibilityRole="link" onPress={onHelp}><AuthText style={s.fine}>{copy("help")}</AuthText></Pressable>
        </View>
      </> : null}
    </ScrollView>
  </SafeAreaView>;
}

function LandingActions({ googleLabel, signupLabel, pending, onGoogle, onSignup }: {
  googleLabel: string; signupLabel: string; pending?: boolean | undefined;
  onGoogle: () => void; onSignup: () => void;
}) {
  const { s } = useStyles();
  const [widths, setWidths] = useState({ row: 0, google: 0, signup: 0 });
  const measure = (key: keyof typeof widths, w: number) =>
    setWidths(current => current[key] === w ? current : { ...current, [key]: w });

  // CSS distributes the free space after padding, with an intrinsic minimum
  // for each button. The Google minimum also includes its 16 px mark and 6 px gap.
  const available = widths.row - 8;
  const googleMinimum = widths.google + 24 + 16 + 6;
  const signupMinimum = widths.signup + 28;
  const stacked = widths.row > 0 && googleMinimum + signupMinimum > available;
  const sized = widths.row > 0 && !stacked;
  const googleWidth = Math.min(Math.max((available - 4) / 2, googleMinimum), available - signupMinimum);

  return <View style={[s.buttonRow, stacked && s.buttonColumn]} onLayout={event => measure("row", event.nativeEvent.layout.width)}>
    <AuthButton google label={googleLabel} disabled={pending} onPress={onGoogle} {...(sized ? { width: googleWidth } : {})} />
    <AuthButton primary label={signupLabel} onPress={onSignup} {...(sized ? { width: available - googleWidth } : {})} />
    <View aria-hidden pointerEvents="none" style={s.buttonMeasure}>
      <AuthText style={s.strong} onLayout={event => measure("google", event.nativeEvent.layout.width)}>{googleLabel}</AuthText>
      <AuthText style={s.strong} onLayout={event => measure("signup", event.nativeEvent.layout.width)}>{signupLabel}</AuthText>
    </View>
  </View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.pg },
  content: { paddingTop: 8, paddingHorizontal: 14, paddingBottom: 112, gap: 10 },
  hello: { paddingTop: 12, paddingBottom: 4, paddingHorizontal: 14, gap: 4 },
  kicker: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  heroTitle: { fontSize: 22, lineHeight: 30, fontWeight: "600" },
  sectionTitle: { fontSize: 18, lineHeight: 26, fontWeight: "600" },
  lede: { color: c.ink2, lineHeight: 22 },
  fine: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  small: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  note: { paddingHorizontal: 14 },
  card: { paddingHorizontal: 14, paddingVertical: 12 },
  buttonRow: { flexDirection: "row", gap: 8 },
  buttonColumn: { flexDirection: "column" },
  buttonMeasure: { position: "absolute", top: 0, left: 0, alignItems: "flex-start", opacity: 0 },
  strong: { fontWeight: "600" },
  spacer: { flex: 1 },
  shotHeader: { flexDirection: "row", gap: 8, alignItems: "center", height: 31, marginBottom: 2 },
  count: { transform: [{ translateY: 2 / 3 }], height: 18, paddingHorizontal: 5, borderRadius: 5, overflow: "hidden", backgroundColor: c.acc, color: "#FFFFFF", fontSize: 12, lineHeight: 18, fontWeight: "600" },
  shotPlan: { transform: [{ translateY: 1 / 3 }] },
  shotRow: { minHeight: 60, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 10 },
  check: { width: 18, height: 18, borderRadius: 9, boxShadow: `inset 0 0 0 1.5px ${c.ink4}` },
  shotDate: { transform: [{ translateY: 2 }] },
  shotHeaderTitle: { transform: [{ translateY: 2 / 3 }] },
  shotBody: { flex: 1, gap: 2 },
  shotMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  shotDetail: { flexShrink: 1, color: c.ink2, fontSize: 12, lineHeight: 20 },
  steps: { gap: 18 },
  step: { flexDirection: "row", gap: 12, alignItems: "center" },
  stepText: { flex: 1, gap: 4 },
  stepTitle: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  stepIndex: { color: dark ? c.acc : c.accInk, fontSize: 18, lineHeight: 22, fontWeight: "600" },
  figure: { width: 112, minHeight: 76, backgroundColor: c.well, borderRadius: 12, padding: 8, justifyContent: "center" },
  cardsFigure: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  figureNumber: { marginLeft: 8, fontSize: 22, lineHeight: 28, letterSpacing: -0.44, fontWeight: "600" },
  figureUnit: { marginLeft: 4, color: c.ink2, fontSize: 12, transform: [{ translateY: 4 }] },
  needs: { gap: 5 },
  need: { gap: 2 },
  needTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  needLabel: { flex: 1, marginRight: 6, color: c.ink2, fontSize: 12, lineHeight: 14 },
  needRatio: { fontSize: 12, lineHeight: 14, fontWeight: "600", transform: [{ translateY: 3 }] },
  needBars: { flexDirection: "row", gap: 2 },
  bar: { width: 9, height: 5, borderRadius: 2, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line2}` },
  barOn: { backgroundColor: c.acc, boxShadow: "none" },
  draftFigure: { gap: 6, alignItems: "flex-end" },
  draftLine: { width: "100%", paddingRight: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  draftText: { flex: 1, fontSize: 12, lineHeight: 18 },
  events: { marginHorizontal: -14 },
  eventContents: { paddingHorizontal: 14, paddingBottom: 2, gap: 10 },
  event: { width: 214, borderRadius: 14 },
  cover: { height: 100, width: 214, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  eventDate: { position: "absolute", top: 10, left: 10, width: 38, backgroundColor: c.card, borderRadius: 8, alignItems: "center", paddingTop: 3, paddingBottom: 4 },
  month: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 14, fontWeight: "600" },
  eventDay: { fontSize: 18, lineHeight: 22, fontWeight: "600" },
  eventCopy: { paddingTop: 8, paddingHorizontal: 10, paddingBottom: 10, gap: 2 },
  lastCard: { gap: 12 },
  lastCopy: { gap: 4 },
  lastTitle: { lineHeight: 22, fontWeight: "600" },
  footer: { flexDirection: "row", justifyContent: "center", gap: 12, paddingTop: 8, paddingBottom: 4 },
}));
