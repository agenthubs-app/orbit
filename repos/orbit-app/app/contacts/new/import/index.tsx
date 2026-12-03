import { useLocalSearchParams } from "expo-router";

import { withOnlineOnlyRoute } from "../../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../../src/components/OrbitRouteAccessBoundary";
import { NsImportScreen } from "../../../../src/ns/pages/network-add/NsImportScreen";
import { appGuideReturnTo } from "../../../../src/view-models/guide-return-to";

// R16 人脈を追加 › その他 (DESIGN §2.7): `?kind=contacts` 連絡先 (b9 A2 ① ② ③), `?kind=linkedin` (b9 A3 ①).
// Online-only: the import batch lives on the server (docs/offline/page-inventory.md).
function ImportRoute() {
  const params = useLocalSearchParams<{
    kind?: string | string[];
    returnTo?: string | string[];
  }>();
  const kind = Array.isArray(params.kind) ? params.kind[0] : params.kind;
  const returnTo = appGuideReturnTo(params.returnTo);
  return (
    <NsImportScreen
      kind={kind === "linkedin" || kind === "csv" ? kind : "contacts"}
      returnTo={returnTo}
    />
  );
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(ImportRoute));
