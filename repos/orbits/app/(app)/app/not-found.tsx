import { NotFoundRoute } from "./orbit-2026/auth-public/NotFoundRoute";

import { NsAppNotFound } from "./orbit-ns/global/NsAppNotFound";

export default function AppNotFound() {
  return <NsAppNotFound fallback={<NotFoundRoute insideApp />} />;
}
