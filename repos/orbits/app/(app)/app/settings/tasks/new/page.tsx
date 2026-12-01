import { NsTasksScreen } from "../../../orbit-ns/settings/tasks/NsTasksScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";
import LegacyNewScheduledTaskPage from "./LegacyNewScheduledTaskPage";
export default async function NewScheduledTaskPage(){
 if(nsEnabledPages().includes("settingsTaskCreate")){
  if(nsDesignFixtureOn("settingsTasks")){
   const {nsSettingsTasksFixture}=await import("../../../../../../shared/mock/ns-design/settings-tasks");
   return <NsTasksScreen fixture={nsSettingsTasksFixture("create")} create/>;
  }
  return <NsTasksScreen create/>;
 }
 return <LegacyNewScheduledTaskPage/>;
}
