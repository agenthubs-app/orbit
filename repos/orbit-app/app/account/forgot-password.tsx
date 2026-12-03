import { NsAuthScreen } from "../../src/ns/pages/auth/NsAuthScreen";
import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";

function AccountForgotPasswordRoute() {
  return <NsAuthScreen mode="forgot" />;
}

// Sprint 0131: online-only page (docs/offline/page-inventory.md); offline it shows 「需要联网」, not an error page.
export default withOnlineOnlyRoute(AccountForgotPasswordRoute, { probeOnOpen: true });
