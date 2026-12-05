import { useGlobalSearchParams, useIsFocused } from "expo-router";

import { useOrbitApiBaseUrl } from "../src/api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../src/api/AuthSessionProvider";
import { withOrbitPrivateRoute } from "../src/components/OrbitRouteAccessBoundary";
import { NsTaskCalendarScreen } from "../src/ns/pages/task-calendar/NsTaskCalendarScreen";
import { NsTaskPlanScreen } from "../src/ns/pages/task-plan/NsTaskPlanScreen";
import { NsMemoListScreen } from "../src/ns/pages/task-memo/NsMemoListScreen";
import { NsTaskScreen } from "../src/ns/pages/task/NsTaskScreen";
import { NsPlanGoalScreen } from "../src/ns/pages/task-plan-flow/NsPlanGoalScreen";
import { designState } from "../src/screens/add/design-state";
import { TaskScreen } from "../src/screens/task/TaskScreen";

export { NsRouteErrorBoundary as ErrorBoundary } from "../src/ns/pages/global-states/NsRouteErrorBoundary";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Schedule segments keep their existing consumers. Suggestion and decision links
// open To-do, and an entry still opens its draft in that page session.
function TaskRoute() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const params = useGlobalSearchParams<{ seg?: string | string[]; view?: string | string[]; entry?: string | string[]; section?: string | string[]; new?: string | string[]; design?: string | string[] }>();
  const seg = first(params.seg);
  // C5 画板 37：目标输入（プランを作る）走新风格页；Tab 栏由 ShellTabBar 按 new=1 收起。旧的前提预览仍用原页面。
  if (seg === "plan" && first(params.new) === "1") return <NsPlanGoalScreen />;
  if (seg === "plan" && designState(params.design) === "premise") return <TaskScreen />;
  const scopeKey = JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl]);
  const ready = focused && auth.ready && auth.signedIn && server.ready && auth.actorId;
  if (seg === "plan") return ready ? <NsTaskPlanScreen key={scopeKey} /> : null;
  if (seg === "memo") return ready ? <NsMemoListScreen key={scopeKey} actorId={ready} scopeKey={scopeKey} /> : null;
  if (seg === "calendar") return ready ? <NsTaskCalendarScreen key={scopeKey} /> : null;
  const entry = first(params.entry);
  // 不在前台时卸下（不在后台读私人数据，同人脈 / イベント）。
  if (!ready) return null;
  return <NsTaskScreen key={scopeKey} scopeKey={scopeKey} {...(entry ? { entry } : {})} />;
}

export default withOrbitPrivateRoute(TaskRoute);
