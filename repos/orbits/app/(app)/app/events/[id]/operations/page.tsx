/**
 * R17 イベント運営（host DESIGN §2.3–§2.9）：`?tab=overview|matching|people|setup|report`，`&drawer=cohosts`。
 * 服务端只判登录；数据与权限（requireEventCapability）走 GET /api/host/events/[id]/overview，无权限时页面显示说明。
 */
import { redirect } from "next/navigation";

import { auth } from "../../../../../../auth";
import { getOrbitServerLanguage } from "../../../orbit-language-server";
import { renderHostH5 } from "../../../orbit-ns/host/report/h5-route";
import { renderHostH4Setup } from "../../../orbit-ns/host/setup/h4-route";
import { NsHostConsole } from "../../../orbit-ns/host/console/NsHostConsole";
import { renderHostH3 } from "../../../orbit-ns/host/matching/h3-route";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../../../orbit-ns/ns-routes";
import { HostConsole } from "../../../orbit-2026/host/HostConsole";

export const dynamic = "force-dynamic";

function routeEventId(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function AppEventOperationsAdminPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id: routeId }, session, language] = await Promise.all([params, auth(), getOrbitServerLanguage()]);
  const eventId = routeEventId(routeId);
  if (!session?.user?.id) {
    redirect(`/app/account/login?next=${encodeURIComponent(`/app/events/${eventId}/operations`)}`);
  }
  const search = await searchParams ?? {};
  const h5 = await renderHostH5(eventId, search);
  if (h5) return h5;
  const h4 = await renderHostH4Setup(eventId, search);
  if (h4) return h4;
  const h3 = await renderHostH3(eventId, search);
  if (h3) return h3;
  if (nsEnabledPages().includes("hostOps") && !nsKeepsOld("hostOps", search)) {
    if (nsDesignFixtureOn("hostOps")) {
      const { nsHostConsoleDesignFixture } = await import("../../../../../../shared/mock/ns-design/host-console");
      const name = typeof search.nsfx === "string" ? search.nsfx : "pre";
      return <NsHostConsole eventId={eventId} fixture={nsHostConsoleDesignFixture(name)} />;
    }
    return <NsHostConsole eventId={eventId} />;
  }
  return <HostConsole eventId={eventId} language={language} />;
}
