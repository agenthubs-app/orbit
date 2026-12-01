"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { NsShell } from "./orbit-ns/NsShell";
import { useNsPages } from "./orbit-ns/ns-pages-context";
import { nsPageFor } from "./orbit-ns/ns-routes";
import { NsGlobalFailureCard } from "./orbit-ns/global/NsGlobalStates";

/** Only migrated pages replace the rendering; legacy failures continue to the parent boundary. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const pathname = usePathname() ?? "";
  const search = useSearchParams();
  const pages = useNsPages();
  if (!nsPageFor(pathname, pages, search ? new URLSearchParams(search.toString()) : null)) throw error;
  const active = pathname.startsWith("/app/tasks") ? "task" : pathname.startsWith("/app/contacts") ? "users" : pathname.startsWith("/app/agent") ? "sparkle" : pathname.startsWith("/app/events/center") ? "host" : pathname.startsWith("/app/events") ? "calendar" : pathname.startsWith("/app/inbox") ? "inbox" : pathname.startsWith("/app/home") ? "home" : "settings";
  return <NsShell active={active} rootClass="ns-x-global ns-x-mwg"
    main={<NsGlobalFailureCard kind="error" mobile={false} onRetry={reset} />}
    mobile={<NsGlobalFailureCard kind="error" mobile onRetry={reset} />} />;
}
