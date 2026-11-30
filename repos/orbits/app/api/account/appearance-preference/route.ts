import { createAccountAppearancePreferenceRouteHandlers } from "./handlers";

export const dynamic = "force-dynamic";

const handlers = createAccountAppearancePreferenceRouteHandlers();

export const GET = handlers.GET;
export const PUT = handlers.PUT;
