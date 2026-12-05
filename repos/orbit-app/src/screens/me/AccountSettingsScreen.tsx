import { useRouter, type Href } from "expo-router";
import { useOrbitAuthSession } from "../../api/AuthSessionProvider";
import { AppScreen } from "../../components/AppScreen";
import { UiText } from "../../components/ui";
import { setAppearanceChoice, useAppearanceChoice } from "../../design/appearance";
import { useOrbitTheme } from "../../design/theme";
import { useOrbitLocale } from "../../i18n/OrbitLocaleContext";
import { accountDestination } from "../../account/account-api";
import { AccountSettingsContent } from "./AccountSettingsContent";
import { useAccountPermissions } from "./useAccountPermissions";
import { useAccountProfile } from "../../account/useAccountProfile";
import { useAccountSignOut } from "../../account/useAccountSignOut";

export function AccountSettingsScreen() {
  const router = useRouter(); const auth = useOrbitAuthSession();
  const { colors } = useOrbitTheme();
  const locale = useOrbitLocale(); const appearance = useAppearanceChoice(); const profile = useAccountProfile(); const permission = useAccountPermissions();
  const { signOut, error } = useAccountSignOut();
  return <AppScreen inset="kit" title={locale.t("me.settings")}>
    {error ? <UiText accessibilityRole="alert" style={{ color: colors.coralText }}>{error}</UiText> : null}
    {permission.failed ? <UiText accessibilityRole="alert" style={{ color: colors.coralText }}>{locale.t("me.permissionsError")}</UiText> : null}
    <AccountSettingsContent t={locale.t} name={profile.data?.profile?.displayName ?? ""} email={profile.data?.profile?.handles?.email ?? ""} accountName={auth.user?.name ?? ""} accountEmail={auth.user?.email ?? ""} language={locale.language} appearance={appearance} development={typeof __DEV__ !== "undefined" && __DEV__} permissions={permission.rows}
      onOpen={path => router.push(accountDestination(path, profile.path) as Href)} onLanguage={language => void locale.setLanguage(language)} onAppearance={choice => void setAppearanceChoice(choice)} onSignOut={() => void signOut()} />
  </AppScreen>;
}
