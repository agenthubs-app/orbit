import { NsSettingsIndexScreen } from "../src/ns/pages/settings/NsSettingsProfileScreens";
import { withOrbitPrivateRoute } from "../src/components/OrbitRouteAccessBoundary";

// G2：設定 · 一覧（overlays-settings-mobile 画板 43）；各行进入 D3a / D3b 已切换的子页。
export default withOrbitPrivateRoute(NsSettingsIndexScreen);
