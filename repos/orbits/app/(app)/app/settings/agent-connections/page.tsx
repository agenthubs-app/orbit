import { NsAgentScreen } from "../../orbit-ns/settings/integrations/NsAgentScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import LegacyAgentConnectionsSettingsPage from "./LegacyAgentConnectionsSettingsPage";
export default async function AgentConnectionsSettingsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const params=await searchParams;
 if(nsEnabledPages().includes("settingsAgent")) {
  if(nsDesignFixtureOn("settingsAgent")) {
   const { nsSettingsAgentFixture } = await import("../../../../../shared/mock/ns-design/settings-integrations");
   return <NsAgentScreen fixture={nsSettingsAgentFixture}/>;
  }
  return <NsAgentScreen/>;
 }
 return <LegacyAgentConnectionsSettingsPage/>;
}
