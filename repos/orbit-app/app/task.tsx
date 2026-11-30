import { useGlobalSearchParams, useIsFocused } from "expo-router";

import { useOrbitApiBaseUrl } from "../src/api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../src/api/AuthSessionProvider";
import { withOrbitPrivateRoute } from "../src/components/OrbitRouteAccessBoundary";
import { NsTaskScreen } from "../src/ns/pages/task/NsTaskScreen";
import { TaskScreen } from "../src/screens/task/TaskScreen";
import { TodoSuggestionsPage } from "../src/screens/todo/TodoScreen";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Task 一级页 = To-do（2026-11-30 NS 新风格，task-mobile.html）。カレンダー / プラン / メモ 与 To-do 的提案页（草稿 / 送信确认 /
// 判断待ち 的详细处理）在 task-detail 新稿（NSA-2）做成二级页前仍由旧页面显示（同 Web nsKeepsOld）：
//   /task?seg=calendar|plan|memo → 旧 Task 容器（只剩这三段）；/task?view=suggestions、?entry=、?section=decisions（旧 /agent 等地址）→ 旧提案页。
function TaskRoute() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const params = useGlobalSearchParams<{ seg?: string | string[]; view?: string | string[]; entry?: string | string[]; section?: string | string[] }>();
  const seg = first(params.seg);
  if (seg === "calendar" || seg === "plan" || seg === "memo") return <TaskScreen />;
  const entry = first(params.entry);
  if (first(params.view) === "suggestions" || entry || first(params.section) === "decisions") return <TodoSuggestionsPage entry={entry} />;
  const scopeKey = JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl]);
  // 不在前台时卸下（不在后台读私人数据，同人脈 / イベント）。
  if (!(focused && auth.ready && auth.signedIn && server.ready && auth.actorId)) return null;
  return <NsTaskScreen key={scopeKey} scopeKey={scopeKey} />;
}

export default withOrbitPrivateRoute(TaskRoute);
