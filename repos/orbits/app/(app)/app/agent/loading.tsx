// Keep the iOrbit loading boundary ahead of session/profile work. The slot is
// provided by layout, so this entry cannot duplicate kit CSS in loading.css.
import AppLoading from "../loading";
import { NsRouteLoadingFromSlot } from "../orbit-ns/ns-loading-slot";
import { nsEnabledPages } from "../orbit-ns/ns-routes";

export default async function AgentLoading() {
  const enabled = nsEnabledPages();
  if (!enabled.includes("agent")) return AppLoading();
  return <NsRouteLoadingFromSlot enabled={enabled} fallback={null} />;
}
