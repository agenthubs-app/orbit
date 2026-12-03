import { NsAuthScreen } from "../../src/ns/pages/auth/NsAuthScreen";
import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";

function AccountSignupRoute() {
  return <NsAuthScreen mode="signup" />;
}

// Sprint 0131: online-only page (docs/offline/page-inventory.md); offline it shows 「需要联网」, not an error page.
export default withOnlineOnlyRoute(AccountSignupRoute, { probeOnOpen: true });
