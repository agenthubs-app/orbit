import { NsTasksScreen } from "../../orbit-ns/settings/tasks/NsTasksScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import LegacyScheduledTasksPage from "./LegacyScheduledTasksPage";
export default async function ScheduledTasksPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const params=await searchParams;
 if(nsEnabledPages().includes("settingsTaskList")) {
  if(nsDesignFixtureOn("settingsTasks")) {
   const { nsSettingsTasksFixture } = await import("../../../../../shared/mock/ns-design/settings-tasks");
   return <NsTasksScreen fixture={nsSettingsTasksFixture(typeof params.nsfx === "string" ? params.nsfx : undefined)}/>;
  }
  return <NsTasksScreen/>;
 }
 return <LegacyScheduledTasksPage/>;
}
