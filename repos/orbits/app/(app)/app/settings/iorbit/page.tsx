import { NsIorbitScreen } from "../../orbit-ns/settings/iorbit/NsIorbitScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import LegacyIorbitSettingsPage from "./LegacyIorbitSettingsPage";
export default async function IorbitSettingsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const params=await searchParams;
 if(nsEnabledPages().includes("settingsIorbit")) {
  if(nsDesignFixtureOn("settingsIorbit")) {
   const { nsSettingsIorbitFixture } = await import("../../../../../shared/mock/ns-design/settings-iorbit");
   return <NsIorbitScreen fixture={nsSettingsIorbitFixture(typeof params.nsfx === "string" ? params.nsfx : undefined)}/>;
  }
  return <NsIorbitScreen/>;
 }
 return <LegacyIorbitSettingsPage/>;
}
