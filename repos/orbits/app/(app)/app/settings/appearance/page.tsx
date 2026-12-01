import { NsAppearanceScreen } from "../../orbit-ns/settings/prefs/NsAppearanceScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import LegacyAppearanceSettingsPage from "./LegacyAppearanceSettingsPage";
export default async function AppearanceSettingsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const params=await searchParams;
 if(nsEnabledPages().includes("settingsAppearance")) {
  if(nsDesignFixtureOn("settingsAppearance")) {
   const { nsSettingsPrefsMe } = await import("../../../../../shared/mock/ns-design/settings-prefs");
   return <NsAppearanceScreen me={nsSettingsPrefsMe}/>;
  }
  return <NsAppearanceScreen/>;
 }
 return <LegacyAppearanceSettingsPage/>;
}
