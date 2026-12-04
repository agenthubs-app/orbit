import { useLocalSearchParams } from "expo-router";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsOnboardingScreen } from "../../src/ns/pages/onboarding/NsOnboardingScreen";

// New-style onboarding (overlays/onboarding boards 15–23). The old `?design=` pixel boards moved to /showcase/ns/onboarding;
// a leftover `design` param is ignored and the real page opens.
function ProfileOnboardingRoute() {
  const params = useLocalSearchParams<{ next?: string | string[]; design?: string | string[] }>();
  return <NsOnboardingScreen next={params.next} />;
}

export default withOrbitPrivateRoute(ProfileOnboardingRoute);
