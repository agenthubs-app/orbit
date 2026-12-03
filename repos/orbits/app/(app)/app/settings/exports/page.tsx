import { ExportsPage } from "../../orbit-2026/account-rights/ExportsPage";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import { NsExportsScreen } from "../../orbit-ns/settings/misc/NsExportsScreen";
import { NsExportsLive } from "../../orbit-ns/settings/misc/NsExportsLive";
export const dynamic = "force-dynamic";
export default async function AccountExportsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const p=await searchParams;
 if(nsEnabledPages().includes("settingsExports")) {
  if(nsDesignFixtureOn("settingsExports")) {
   const {nsSettingsExportsFixture}=await import("../../../../../shared/mock/ns-design/settings-misc");
   const state=p.nsfx==="run"||p.nsfx==="ready"||p.nsfx==="err"?p.nsfx:"sel";
   return <NsExportsScreen fixture={nsSettingsExportsFixture} initialState={state}/>;
  }
  return <NsExportsLive/>;
 }
 return <ExportsPage/>;
}
