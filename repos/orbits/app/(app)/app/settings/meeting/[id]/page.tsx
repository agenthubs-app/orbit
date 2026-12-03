import { redirect } from "next/navigation";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";
import { NsMeetingScreen } from "../../../orbit-ns/settings/meeting/NsMeetingScreen";
import { NsMeetingLive } from "../../../orbit-ns/settings/meeting/NsMeetingLive";
export default async function SettingsMeetingPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const [{id},p]=await Promise.all([params,searchParams]);
 if(nsEnabledPages().includes("settingsMeeting")) {
  if(nsDesignFixtureOn("settingsMeeting")) {
   const {nsSettingsMeetingFixture}=await import("../../../../../../shared/mock/ns-design/settings-meeting");
   return <NsMeetingScreen fixture={nsSettingsMeetingFixture} initialState={p.nsfx==="move"||p.nsfx==="cancel"?p.nsfx:"detail"}/>;
  }
  return <NsMeetingLive key={id} appointmentId={id}/>;
 }
 if(typeof p.contactId==="string")redirect(`/app/contacts/${encodeURIComponent(p.contactId)}?${new URLSearchParams({appointmentId:id})}`);
 redirect("/app/tasks?tab=calendar");
}
