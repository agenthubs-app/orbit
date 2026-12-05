import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsAnalysisScreen } from "../../src/ns/pages/network-analysis/NsAnalysisScreen";

// 人脈分析 (?tab=structure|opportunities|insight)：新风格 A2 画板 1–4、6–8。
export default withOrbitPrivateRoute(NsAnalysisScreen);
