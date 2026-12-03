import { ActivityIndicator, View } from "react-native";

import type { OrbitTranslator } from "../../../i18n/messages";
import { AuthBrand } from "../../auth-components";
import { NsShellBar, type NsShellProps } from "../../NsTabScreen";
import { NsTabBar } from "../../NsTabBar";
import { PageButton, PageButtonRow, PageFrame, PageText, StatusCard } from "../../global-page-components";
import { createNsStyles } from "../../theme";

export function NsNotFoundView({ t, shell, onHome, onHelp, onLogin }: {
  t: OrbitTranslator; shell?: NsShellProps; onHome: () => void; onHelp: () => void; onLogin: () => void;
}) {
  return <PageFrame testID="ns-not-found" {...(shell ? { floating: <NsTabBar active={null} /> } : {})}>
    {shell ? <View style={{ height: 40 }}><NsShellBar {...shell} /></View> :
      <AuthBrand label="Orbit"><PageButton lifted height={24} label={t("auth.loginPrimary")} onPress={onLogin} /></AuthBrand>}
    <StatusCard icon="link" title={t("publicInfo.notFoundTitle")} detail={t("publicInfo.notFoundBody")}
      actions={<PageButtonRow>
        <PageButton label={t("publicInfo.seeHelp")} onPress={onHelp} />
        <PageButton primary label={t("publicInfo.backHome")} onPress={onHome} />
      </PageButtonRow>} />
  </PageFrame>;
}

export function NsMaintenanceView({ t, untilText, pending, onRetry }: {
  t: OrbitTranslator; untilText: string | null; pending?: boolean; onRetry: () => void;
}) {
  const { s } = useStyles();
  return <PageFrame testID="ns-maintenance">
    <AuthBrand label="Orbit" />
    {pending ? <View accessibilityRole="progressbar" style={s.progress}>
      <ActivityIndicator /><PageText>{t("publicInfo.checkingStatus")}</PageText>
    </View> : <StatusCard icon="settings" title={t("publicInfo.maintenanceTitle")} detail={t("publicInfo.maintenanceBody")}
      actions={<PageButton primary icon="refresh" label={t("publicInfo.reload")} onPress={onRetry} />}>
      {untilText ? <View style={s.schedule}>
        <PageText size={12} line={18} tone="ink2">{t("publicInfo.maintenanceSchedule")}</PageText>
        <PageText size={12} line={18} strong>{untilText}</PageText>
      </View> : null}
    </StatusCard>}
  </PageFrame>;
}

const useStyles = createNsStyles((c) => ({
  progress: { alignItems: "center" as const, gap: 8 },
  schedule: { alignSelf: "stretch" as const, marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.well, paddingBottom: 12 },
}));
