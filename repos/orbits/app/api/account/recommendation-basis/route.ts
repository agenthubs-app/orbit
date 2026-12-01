import { createAccountRecommendationBasisPreferenceRouteHandlers } from "./handlers";

export const dynamic = "force-dynamic";

const handlers = createAccountRecommendationBasisPreferenceRouteHandlers();

export const GET = handlers.GET;
export const PUT = handlers.PUT;
