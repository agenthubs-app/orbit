import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import type { OrbitLanguage } from "../../../api/contract/language";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import Svg, { Circle, Path, Rect } from "../../../components/ui/svg";
import type { OrbitTranslator } from "../../../i18n/messages";
import { AuthBrand } from "../../auth-components";
import { PageButton, PageCard, PageEmpty, PageFrame, PageText, SectionLabel } from "../../global-page-components";
import { createNsStyles } from "../../theme";
import { nsFont } from "../../tokens";
import { helpCopy } from "./help-copy";
import { searchHelpFaq } from "./ns-help-model";

const FAQ_ICONS = { send: "mail", gmail: "inbox", card: "id-card" } as const satisfies Record<string, IconName>;

export function NsHelpView({ t, language, query, onQuery, onLogin, onTerms, onPrivacy, onEmail, fixtureFocus }: {
  t: OrbitTranslator; language: OrbitLanguage; query: string; onQuery: (text: string) => void;
  onLogin?: () => void; onTerms: () => void; onPrivacy: () => void; onEmail?: () => void; fixtureFocus?: boolean;
}) {
  const { s, c, dark } = useStyles();
  const [open, setOpen] = useState<string | null>("send");
  const [focused, setFocused] = useState(false);
  const results = searchHelpFaq(t, query);
  const placeholder = t("publicInfo.searchPlaceholder");

  return <PageFrame testID="ns-help">
    <AuthBrand label="Orbit">{onLogin ? <PageButton height={24} lifted label={t("auth.loginPrimary")} onPress={onLogin} /> : null}</AuthBrand>
    <View style={s.heading}><PageText accessibilityRole="header" strong size={22} line={28}>{t("publicInfo.helpTitle")}</PageText></View>
    <PageText size={12} tone="ink2" style={s.intro}>{t("publicInfo.helpIntro")}</PageText>
    <View style={[s.search, (focused || fixtureFocus) && s.focus]}>
      <Icon name="search" size={14 as IconSize} color={c.ink2} />
      <View style={s.grow}>
        {!focused ? <View pointerEvents="none" style={s.placeholder}><PageText numberOfLines={1} tone={query ? "ink" : "ink2"}>{query || placeholder}</PageText></View> : null}
        <TextInput accessibilityLabel={placeholder} autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing"
          returnKeyType="search" value={query} onChangeText={onQuery} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[s.input, !focused && { color: "transparent" }]} />
      </View>
    </View>
    <SectionLabel spread title={t("publicInfo.faqTitle")} {...(results.length ? { end: language === "ja" ? `${results.length}件` : language === "zh" ? `${results.length} 条` : String(results.length) } : {})} />
    <PageCard>
      {results.length ? results.map((entry) => <View key={entry.id}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === entry.id }} onPress={() => setOpen(open === entry.id ? null : entry.id)} style={s.row}>
          <View style={s.icon}><FaqIcon name={FAQ_ICONS[entry.id]} color={dark ? c.acc : c.accInk} /></View>
          <PageText strong style={s.grow}>{entry.question}</PageText>
          <Icon name={open === entry.id ? "down" : "right"} color={c.ink3} size={14 as IconSize} />
        </Pressable>
        {entry.id === open ? <PageText tone="ink2" line={21} style={s.answer}>{entry.answer}</PageText> : null}
      </View>) : <PageEmpty icon="search" title={helpCopy(language, "noResults").replace("{q}", query.trim())} detail={t("publicInfo.tryAnother")} />}
    </PageCard>
    <SectionLabel title={t("publicInfo.contactTitle")} />
    <PageCard style={s.contact}>
      <PageText size={12} line={18} tone="ink2">{onEmail ? helpCopy(language, "contact") : t("publicInfo.contactUnavailable")}</PageText>
      {onEmail ? <View style={s.mail}><PageButton height={24} icon="mail" label={t("publicInfo.openMail")} onPress={onEmail} /></View> : null}
    </PageCard>
    <View style={s.legal}>
      <Pressable accessibilityRole="link" onPress={onTerms}><PageText size={12} line={18} tone="ink2">{t("publicInfo.termsTitle")}</PageText></Pressable>
      <PageText size={12} line={18} tone="ink2">·</PageText>
      <Pressable accessibilityRole="link" onPress={onPrivacy}><PageText size={12} line={18} tone="ink2">{t("publicInfo.privacyTitle")}</PageText></Pressable>
    </View>
  </PageFrame>;
}

function FaqIcon({ name, color }: { name: IconName; color: string }) {
  if (name !== "id-card") return <Icon name={name} size={14 as IconSize} color={color} />;
  return <Svg width={14} height={14} viewBox="0 0 24 24" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none">
    <Rect x={3} y={5.5} width={18} height={13} rx={2.5} />
    <Circle cx={8.5} cy={11} r={2} />
    <Path d="M5.8 15.5c.5-1.4 1.5-2 2.7-2s2.2.6 2.7 2M14 10h4.5M14 13.5h3" />
  </Svg>;
}

const useStyles = createNsStyles((c, dark) => ({
  heading: { minHeight: 44, paddingHorizontal: 14, justifyContent: "center" as const },
  intro: { marginTop: -8, paddingHorizontal: 14 },
  search: { height: 36, borderRadius: 8, flexDirection: "row" as const, alignItems: "center" as const, gap: 8, paddingHorizontal: 12, backgroundColor: dark ? c.well : c.card, boxShadow: `inset 0 0 0 1px ${c.line2}` },
  focus: { boxShadow: dark ? "inset 0 0 0 1px #ffffff1a" : `inset 0 0 0 1px ${c.acc}, 0 0 0 3px #4e59d32e` },
  input: { minHeight: 36, paddingVertical: 0, color: c.ink, fontSize: 14, fontFamily: nsFont.regular, transform: [{ translateY: -1 }] },
  placeholder: { position: "absolute" as const, top: 8, left: 0, right: 0 },
  grow: { flex: 1 },
  row: { flexDirection: "row" as const, alignItems: "center" as const, minHeight: 48, gap: 10 },
  icon: { width: 28, height: 28, borderRadius: 8, alignItems: "center" as const, justifyContent: "center" as const, backgroundColor: c.accSoft },
  answer: { marginTop: -4, marginBottom: 8, marginLeft: 38 },
  contact: { gap: 12 },
  mail: { alignSelf: "flex-end" as const },
  legal: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 12, paddingTop: 8, paddingBottom: 4 },
}));
