import { withOrbitPrivateRoute } from "../../../../src/components/OrbitRouteAccessBoundary";
import { NsAnalysisDrillScreen } from "../../../../src/ns/pages/network-analysis/NsAnalysisDrillScreen";

// 人脈分析の名簿 (dimension = industry | seniority | region | met | opportunity)：新风格 A2 画板 5。
export default withOrbitPrivateRoute(NsAnalysisDrillScreen);
