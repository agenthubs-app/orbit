import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import LegacySettingsHelpPage from "./LegacySettingsHelpPage";
async function newHelp() {
 const {NsHelpScreen}=await import("../../orbit-ns/settings/misc/NsHelpScreen");
 if(nsDesignFixtureOn("settingsHelp")) {
  const {NS_SETTINGS_DESIGN_ME}=await import("../../../../../shared/mock/ns-design/settings-misc");
  return <NsHelpScreen me={NS_SETTINGS_DESIGN_ME}/>;
 }
 return <NsHelpScreen/>;
}
export default function SettingsHelpPage() {
 return nsEnabledPages().includes("settingsHelp")?newHelp():<LegacySettingsHelpPage/>;
}
