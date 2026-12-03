import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";
import { NsPublicScreen } from "../../src/ns/pages/public/NsPublicScreen";

// R17 公開主催者ページ（b7 #36–#38）。Online-only public page: it is not account data.
export default withOnlineOnlyRoute(NsPublicScreen);
