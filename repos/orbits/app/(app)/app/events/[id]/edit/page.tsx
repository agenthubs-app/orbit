/**
 * R17 基本情報を編集（host DESIGN §2.2；b12 #398）：服务端只判登录；活动与权限（`event.edit`）走 GET /api/host/events/[id]，
 * 页面本身不读活动（不会把未公开活动的标题给任意登录用户）。
 */
import { redirect } from "next/navigation";

import { auth } from "../../../../../../auth";
import { getOrbitServerLanguage } from "../../../orbit-language-server";
import { HostEventForm } from "../../../orbit-2026/host/HostEventForm";

import { NsHostEventForm } from "../../../orbit-ns/host/form/NsHostEventForm";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

function routeEventId(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function HostEventEditPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id: routeId }, session, language] = await Promise.all([params, auth(), getOrbitServerLanguage()]);
  const eventId = routeEventId(routeId);
  if (!session?.user?.id) {
    redirect(`/app/account/login?next=${encodeURIComponent(`/app/events/${encodeURIComponent(eventId)}/edit`)}`);
  }
  if (nsEnabledPages().includes("hostEdit")) {
    if (!nsDesignFixtureOn("hostEdit")) return <NsHostEventForm mode="edit" eventId={eventId} />;
    const state = "publish";
    const { nsHostFormDesignFixture } = await import("../../../../../../shared/mock/ns-design/host-form");
    return <NsHostEventForm mode="edit" eventId={eventId} fixture={{ ...nsHostFormDesignFixture(state), read: null, savedTime: null, publishOpen: false }} />;
  }
  return <HostEventForm mode="edit" eventId={eventId} language={language} />;
}
