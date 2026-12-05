import { StyleSheet, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { nsGlobalOverlay } from "../../../design/tokens";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useStandardCopy } from "../../../i18n/standard-copy";
import { NsSheetFrame } from "../../controls";
import { NsHuman, nsAvatarPick, type NsAvatarChoice } from "../../human";
import { PageText } from "../../global-page-components";
import { createNsStyles } from "../../theme";
import { useGlobalStatesCopy } from "./copy";

export type AvatarMenuPerson = {
  name: string;
  email?: string | undefined;
  initial: string;
  seed?: string | null | undefined;
  choice?: NsAvatarChoice | null | undefined;
};

export function NsAvatarMenu({ visible, person, onClose, onProfile, onHomeEdit, onSettings, onSignOut, busy = false }: {
  visible: boolean; person: AvatarMenuPerson; onClose: () => void; onProfile: () => void; onHomeEdit: () => void;
  onSettings: () => void; onSignOut: () => void; busy?: boolean;
}) {
  const { s, c } = useStyles();
  const copy = useGlobalStatesCopy();
  const { t } = useOrbitLocale();
  const standard = useStandardCopy();
  const [avatar, background] = nsAvatarPick(person.initial, person.seed, true, person.choice);
  const go = (action: () => void) => {
    onClose();
    action();
  };
  const row = (icon: IconName, label: string, action: () => void, disabled = false) => (
    <UiPressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => go(action)} style={s.row}>
      <View style={s.icon}><Icon name={icon} size={18 as IconSize} color={c.ink2} /></View>
      <PageText>{label}</PageText>
    </UiPressable>
  );
  return (
    <NsSheetFrame visible={visible} testID="ns-avatar-menu" title={t("network.ns.shellMe")} closeLabel={standard.action.close}
      onClose={onClose} grabGap={4} overlayColor={nsGlobalOverlay.menuScrim} sheetStyle={s.sheet}>
      <UiPressable testID="ns-avatar-profile" accessibilityRole="button" accessibilityLabel={person.name || t("network.ns.shellMe")} onPress={() => go(onProfile)} style={s.person}>
        <NsHuman i={avatar} b={background} size={36} />
        <View style={s.identity}>
          {person.name ? <PageText strong numberOfLines={1}>{person.name}</PageText> : null}
          {person.email ? <PageText size={12} line={16} tone="ink2" numberOfLines={1}>{person.email}</PageText> : null}
        </View>
      </UiPressable>
      <View style={s.group}>
        {row("grid", copy["globalStatesNs.editHome"], onHomeEdit)}
        {row("settings", t("settings.title"), onSettings)}
      </View>
      <View style={s.separator} />
      <View style={s.group}>{row("out", t("me.logout"), onSignOut, busy)}</View>
    </NsSheetFrame>
  );
}

const useStyles = createNsStyles(c => StyleSheet.create({
  sheet: { gap: 12, paddingBottom: 28 },
  person: { flexDirection: "row", alignItems: "center", minHeight: 57, borderRadius: 12, backgroundColor: c.well, paddingVertical: 10, paddingHorizontal: 12, gap: 10 },
  identity: { flex: 1, minWidth: 0, gap: 1 },
  group: { marginTop: -4 },
  row: { minHeight: 48, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { alignItems: "center", width: 36 },
  separator: { height: 1, backgroundColor: c.line, marginHorizontal: -16, marginVertical: 4 },
}));
