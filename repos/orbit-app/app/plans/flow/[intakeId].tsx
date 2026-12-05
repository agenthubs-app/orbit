import { Stack, useLocalSearchParams } from "expo-router";

import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsPlanFlowScreen } from "../../../src/ns/pages/task-plan-flow/NsPlanFlowScreen";

// R23: the plan generation flow (Web /app/plans/flow/[intakeId]). Full screen, pushed
// from below, no tab bar; online-only (docs/offline/page-inventory.md). C5 画板 38–44 起是新风格页；
// 没画稿的状态由 NsPlanFlowScreen 内部退回旧 PlanFlowScreen。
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
