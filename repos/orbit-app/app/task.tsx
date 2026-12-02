import { useGlobalSearchParams, useIsFocused } from "expo-router";

import { useOrbitApiBaseUrl } from "../src/api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../src/api/AuthSessionProvider";
import { withOrbitPrivateRoute } from "../src/components/OrbitRouteAccessBoundary";
import { NsTaskCalendarScreen } from "../src/ns/pages/task-calendar/NsTaskCalendarScreen";
import { NsTaskScreen } from "../src/ns/pages/task/NsTaskScreen";
import { TaskScreen } from "../src/screens/task/TaskScreen";
import { TodoSuggestionsPage } from "../src/screens/todo/TodoScreen";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Calendar is a secondary NS page. Plan/memo and suggestion links retain their
// existing consumers and query parameters.
function TaskRoute() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const params = useGlobalSearchParams<{ seg?: string | string[]; view?: string | string[]; entry?: string | string[]; section?: string | string[] }>();
  const seg = first(params.seg);
  if (seg === "plan" || seg === "memo") return <TaskScreen />;
  const scopeKey = JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl]);
  const ready = focused && auth.ready && auth.signedIn && server.ready && auth.actorId;
  if (seg === "calendar") return ready ? <NsTaskCalendarScreen key={scopeKey} /> : null;
  const entry = first(params.entry);
  if (first(params.view) === "suggestions" || entry || first(params.section) === "decisions") return <TodoSuggestionsPage entry={entry} />;
  // 不在前台时卸下（不在后台读私人数据，同人脈 / イベント）。
  if (!ready) return null;
  return <NsTaskScreen key={scopeKey} scopeKey={scopeKey} />;
}

export default withOrbitPrivateRoute(TaskRoute);
