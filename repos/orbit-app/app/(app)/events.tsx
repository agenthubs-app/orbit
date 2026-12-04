import { useGlobalSearchParams, useIsFocused } from "expo-router";
import { useOrbitAuthSession } from "../../src/api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../src/api/ApiBaseUrlProvider";
import { NsEventsScreen } from "../../src/ns/pages/events/NsEventsScreen";
import { NsGoingScreen } from "../../src/ns/pages/events-going/NsGoingScreen";
import { NsAssessScreen } from "../../src/ns/pages/events-assess/NsAssessScreen";
import { EventsHome } from "../../src/screens/events/v2/EventsHome";

// イベント 一级页 = 探す（2026-11-30 NS 新风格，events-mobile.html）。/events?tab=going → 参加イベント、?tab=assess → 評価
// （2026-12-05 P1 换为 D4 新风格，events-detail 画板 30–37）；?privateEvent=（iOrbit 回答里的私人活动）新稿未覆盖，仍进旧页 EventsHome。
export default function EventsRoute() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const params = useGlobalSearchParams<{ tab?: string; privateEvent?: string }>();
  const enabled = focused && auth.ready && server.ready;
  const scopeKey = JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl]);
  if (!enabled) return null;
  if (typeof params.privateEvent === "string" && params.privateEvent) return <EventsHome key={scopeKey} scopeKey={scopeKey} />;
  if (params.tab === "going") return <NsGoingScreen key={scopeKey} />;
  if (params.tab === "assess") return <NsAssessScreen key={scopeKey} ownTabBar={false} />;
  return <NsEventsScreen key={scopeKey} scopeKey={scopeKey} />;
}
