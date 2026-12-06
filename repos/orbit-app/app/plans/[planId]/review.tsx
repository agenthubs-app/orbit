import { Stack, useLocalSearchParams } from "expo-router";

import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsPlanReviewScreen } from "../../../src/ns/pages/task-plan-flow/NsPlanReviewScreen";

// R25 / PF-APP2 / PF-APP3: 見直し (Web /app/plans/[planId]/review) — new style 58/59/61, 70–74, 76/77; no open review → start page (73/74).
// Full screen, pushed from below, no tab bar; back returns to Task › プラン (parentForPath). Online-only (docs/offline/page-inventory.md).
function PlanReviewRoute() {
  const params = useLocalSearchParams<{ planId?: string | string[] }>();
  const planId = (Array.isArray(params.planId) ? params.planId[0] : params.planId) ?? "";
  return (
    <>
      <Stack.Screen options={{ animation: "slide_from_bottom", gestureDirection: "vertical" }} />
      <NsPlanReviewScreen key={planId} planId={planId} />
    </>
  );
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(PlanReviewRoute));
