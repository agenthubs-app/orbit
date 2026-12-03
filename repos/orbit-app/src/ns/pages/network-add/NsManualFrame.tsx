import { useState, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsButtonRow } from "../../controls";
import { NsText, useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { addCopy } from "./ns-network-add-model";

/** A3's manual header follows NsDetailFrame; its scroll reserve follows the native footer inset. */
export function NsManualFrame({ title, sub = "", onBack, children, bar, note, initialOffset = 0 }: {
  title: string;
  sub?: string;
  onBack: () => void;
  children: ReactNode;
  bar?: ReactNode;
  note?: ReactNode;
  initialOffset?: number;
}) {
  const { s, c, dark } = useStyles();
  const { language } = useOrbitLocale();
  const insets = useSafeAreaInsets();
  const footerInset = Math.max(26, insets.bottom + 8);
  const fontsReady = useNsFontsReady();
  const [scrolled, setScrolled] = useState(initialOffset > 0);
  if (!fontsReady) return <View style={s.root} />;
  return (
    <View style={s.root}>
      <ScrollView
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 0)}
        scrollEventThrottle={16}
        {...(initialOffset ? { contentOffset: { x: 0, y: initialOffset } } : {})}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.content, { paddingTop: insets.top + 60, paddingBottom: 150 + (bar ? footerInset - 26 : 0) }]}
      >
        {children}
      </ScrollView>
      <View style={[s.header, { height: insets.top + 52, paddingTop: insets.top + 8 }]}>
        {scrolled ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Platform.OS !== "web" ? <BlurView intensity={30} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} /> : null}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.topBarBg, boxShadow: `0 1px 0 0 ${c.line}` }]} />
          </View>
        ) : null}
        <View style={s.nav}>
          <UiPressable testID="ns-nav-back" accessibilityRole="button" accessibilityLabel={addCopy(language, "backBtn")} onPress={onBack} hitSlop={8} style={s.back}>
            <Icon name="left" size={18 as IconSize} color={c.ink2} />
          </UiPressable>
          <View style={s.main}>
            <NsText maxFontSizeMultiplier={1} style={s.navTitle}>{title}</NsText>
            {sub ? <NsText maxFontSizeMultiplier={1} style={s.navSub}>{sub}</NsText> : null}
          </View>
        </View>
      </View>
      {bar ? (
        <View style={[s.bar, { paddingBottom: footerInset }]}>
          {note ? <View style={s.barNote}>{note}</View> : null}
          <View style={{ marginTop: -16 }}><NsButtonRow>{bar}</NsButtonRow></View>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createNsStyles((c) => ({
  root: { flex: 1, backgroundColor: c.pg },
  content: { paddingHorizontal: 14, paddingBottom: 150, gap: 10 },
  header: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  nav: { height: 44, marginLeft: -4, marginRight: -6, paddingLeft: 18, paddingRight: 14, gap: 4, flexDirection: "row", alignItems: "center" },
  back: { height: 36, paddingLeft: 2, paddingRight: 8, justifyContent: "center" },
  main: { flex: 1, minWidth: 0 },
  navTitle: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  navSub: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  bar: { position: "absolute", bottom: 0, left: 0, right: 0, paddingTop: 10, paddingHorizontal: 14, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${c.line}` },
  barNote: { marginBottom: 8 },
} as const));
