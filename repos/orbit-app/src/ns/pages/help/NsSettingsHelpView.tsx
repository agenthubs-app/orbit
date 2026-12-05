import { Pressable, TextInput, View } from "react-native";

import type { OrbitLanguage } from "../../../api/contract/language";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import Svg, { Path, Rect } from "../../../components/ui/svg";
import type { OrbitTranslator } from "../../../i18n/messages";
import { SettingsButton, SettingsCard, SettingsFrame, SettingsText } from "../../settings-components";
import { createNsStyles } from "../../theme";
import { nsFont } from "../../tokens";
import { helpCopy } from "./help-copy";
import { searchHelpFaq } from "./ns-help-model";

export function NsSettingsHelpView({ t, language, query, onQuery, onBack, contactMessage, onEmail, onTerms, onPrivacy }: {
  t: OrbitTranslator;
  language: OrbitLanguage;
  query: string;
  onQuery: (query: string) => void;
  onBack: () => void;
  contactMessage: string;
  onEmail?: () => void;
  onTerms: () => void;
  onPrivacy: () => void;
}) {
  const { s, c } = useStyles();
  const results = searchHelpFaq(t, query);
  const placeholder = t("publicInfo.searchPlaceholder");

  return (
    <SettingsFrame testID="ns-settings-help" title={t("publicInfo.helpTitle")} sub={t("publicInfo.helpIntro")}
      backLabel={t("settings.title")} onBack={onBack}>
      <View style={s.search}>
        <Icon name="search" size={14 as IconSize} color={c.ink2} />
        <View style={s.grow}>
          {!query ? (
            <View pointerEvents="none" style={s.placeholder}>
              <SettingsText tone="ink2" numberOfLines={1}>{placeholder}</SettingsText>
            </View>
          ) : null}
          <TextInput accessibilityLabel={placeholder} value={query} onChangeText={onQuery}
            returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false} autoCapitalize="none"
            maxFontSizeMultiplier={1} style={s.input} />
        </View>
      </View>
      <SettingsCard title={t("publicInfo.faqTitle")} right={
        <SettingsText small line={20}>{helpCopy(language, "count").replace("{n}", String(results.length))}</SettingsText>
      }>
        <View style={s.faq}>
          {results.map((entry) => (
            <View key={entry.id} style={s.faqRow}>
              <View style={s.badge} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <SettingsText small strong line={20} style={s.badgeText}>{helpCopy(language, "questionBadge")}</SettingsText>
              </View>
              <View style={s.grow}>
                <SettingsText strong>{entry.question}</SettingsText>
                <SettingsText small tone="ink2">{entry.answer}</SettingsText>
              </View>
            </View>
          ))}
          {!results.length ? <SettingsText small tone="ink2">{t("publicInfo.noResults")}</SettingsText> : null}
        </View>
      </SettingsCard>
      <SettingsCard title={t("publicInfo.contactTitle")} right={onEmail ? (
        <SettingsButton label={t("publicInfo.openMail")} icon="mail" onPress={onEmail} />
      ) : undefined}>
        <SettingsText small tone="ink2">{contactMessage}</SettingsText>
      </SettingsCard>
      <SettingsCard>
        <LegalRow icon="book" label={t("publicInfo.termsTitle")} onPress={onTerms} />
        <LegalRow icon="lock" label={t("publicInfo.privacyTitle")} onPress={onPrivacy} />
      </SettingsCard>
    </SettingsFrame>
  );
}

function LegalRow({ icon, label, onPress }: { icon: "book" | "lock"; label: string; onPress: () => void }) {
  const { s, c } = useStyles();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={s.legalRow}>
      <View style={s.legalIcon}>
        {icon === "book" ? <Icon name="book" size={15 as IconSize} color={c.ink2} /> : (
          <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={c.ink2} strokeWidth={1.7}
            strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Rect x={5} y={10.5} width={14} height={10} rx={2.5} />
            <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
          </Svg>
        )}
      </View>
      <SettingsText style={s.grow}>{label}</SettingsText>
      <Icon name="right" size={14 as IconSize} color={c.ink3} />
    </Pressable>
  );
}

const useStyles = createNsStyles((c, dark) => ({
  search: {
    flexDirection: "row" as const, alignItems: "center" as const, height: 32, gap: 6, paddingHorizontal: 12,
    borderRadius: 999, backgroundColor: c.ctlBg, boxShadow: c.liftSm,
  },
  grow: { flex: 1, minWidth: 0 },
  placeholder: { position: "absolute" as const, top: 6, left: 0, right: 0 },
  input: {
    height: 32, padding: 0, color: c.ink, fontSize: 14, fontFamily: nsFont.regular,
    transform: [{ translateY: -4 / 3 }],
  },
  faq: { gap: 8 },
  faqRow: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 10 },
  badge: {
    width: 24, height: 24, borderRadius: 12, alignItems: "center" as const, justifyContent: "center" as const,
    boxShadow: `inset 0 0 0 1.5px ${c.acc}`,
  },
  // The browser centers a normal-height Inter line in the badge.
  badgeText: { color: dark ? c.acc : c.accInk, transform: [{ translateY: 1 }] },
  legalRow: { minHeight: 48, flexDirection: "row" as const, alignItems: "center" as const, gap: 12 },
  legalIcon: {
    width: 32, height: 32, borderRadius: 10, alignItems: "center" as const, justifyContent: "center" as const,
    backgroundColor: c.well,
  },
}));
