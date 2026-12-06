import { Stack, useLocalSearchParams } from "expo-router";

import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsPlanFlowScreen } from "../../../src/ns/pages/task-plan-flow/NsPlanFlowScreen";

// R23: the plan generation flow (Web /app/plans/flow/[intakeId]). Full screen, pushed
// from below, no tab bar; online-only (docs/offline/page-inventory.md). 新风格页（画板 37–44、49–57、60）；
// 不认识的数据由 NsPlanFlowScreen 显示新风格的错误态，不再退回旧 PlanFlowScreen。
function PlanFlowRoute() {
  const params = useLocalSearchParams<{ intakeId?: string | string[] }>();
  const intakeId = (Array.isArray(params.intakeId) ? params.intakeId[0] : params.intakeId) ?? "";
  return (
    <>
      <Stack.Screen options={{ animation: "slide_from_bottom", gestureDirection: "vertical" }} />
      <NsPlanFlowScreen key={intakeId} intakeId={intakeId} />
    </>
  );
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(PlanFlowRoute));
