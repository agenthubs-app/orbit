import { NsScheduleScreen } from "../../orbit-ns/settings/prefs/NsScheduleScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import LegacyScheduleSettingsPage from "./LegacyScheduleSettingsPage";
export default async function ScheduleSettingsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const params=await searchParams;
 if(nsEnabledPages().includes("settingsSchedule")) {
  if(nsDesignFixtureOn("settingsSchedule")) {
   const { nsSettingsScheduleFixture } = await import("../../../../../shared/mock/ns-design/settings-prefs");
   return <NsScheduleScreen fixture={nsSettingsScheduleFixture}/>;
  }
  return <NsScheduleScreen/>;
 }
 return <LegacyScheduleSettingsPage/>;
}
