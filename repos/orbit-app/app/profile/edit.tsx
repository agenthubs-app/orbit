import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsProfileEditScreen } from "../../src/ns/pages/settings/NsSettingsProfileScreens";
import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";

// Sprint 0131: online-only page (docs/offline/page-inventory.md); offline it shows 「需要联网」, not an error page.
// G2：プロフィールを編集（画板 46–48）；?focus=<栏> = 从完成度 / 資料行进来聚焦该栏。
export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsProfileEditScreen));
