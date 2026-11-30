import { useGlobalSearchParams, useIsFocused } from "expo-router";
import { useOrbitAuthSession } from "../../src/api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../src/api/ApiBaseUrlProvider";
import { NsEventsScreen } from "../../src/ns/pages/events/NsEventsScreen";
import { EventsHome } from "../../src/screens/events/v2/EventsHome";

// イベント 一级页 = 探す（2026-11-30 NS 新风格，events-mobile.html）。参加イベント / 評価 的旧页面在 events-detail 新稿（NSA-2）
// 做成二级页前仍由 EventsHome 显示：/events?tab=going|assess、?privateEvent=（iOrbit 回答里的私人活动）进旧页（同 Web nsKeepsOld）。
export default function EventsRoute() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const params = useGlobalSearchParams<{ tab?: string; privateEvent?: string }>();
  const enabled = focused && auth.ready && server.ready;
  const scopeKey = JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl]);
  if (!enabled) return null;
  if (params.tab === "going" || params.tab === "assess" || (typeof params.privateEvent === "string" && params.privateEvent)) return <EventsHome key={scopeKey} scopeKey={scopeKey} />;
  return <NsEventsScreen key={scopeKey} scopeKey={scopeKey} />;
}
