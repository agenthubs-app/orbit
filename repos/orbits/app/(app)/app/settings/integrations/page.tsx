import { NsIntegrationsScreen } from "../../orbit-ns/settings/integrations/NsIntegrationsScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import LegacyIntegrationsSettingsPage from "./LegacyIntegrationsSettingsPage";
export default async function IntegrationsSettingsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const params=await searchParams;
 if(nsEnabledPages().includes("settingsIntegrations")) {
  if(nsDesignFixtureOn("settingsIntegrations")) {
   const { nsSettingsIntegrationsFixture } = await import("../../../../../shared/mock/ns-design/settings-integrations");
   return <NsIntegrationsScreen fixture={nsSettingsIntegrationsFixture(typeof params.nsfx === "string" ? params.nsfx : undefined)}/>;
  }
  return <NsIntegrationsScreen/>;
 }
 return <LegacyIntegrationsSettingsPage/>;
}
