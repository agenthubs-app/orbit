/**
 * 2026-11-21 参加者全名单页（event-detail-ia-proposal A6 / P6）：数据在客户端读 GET /api/events/[id]/overview?attendees=all。未登录 → 登录后回到这里。
 *
 * 2026-11-30 新风格 NSW4-D（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 eventPeople 时走新页面（同一接口）；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-eventPeople，非生产），`?nsfx=person` = 手机「人のページ」。
 */
import { redirect } from "next/navigation";

import { auth } from "../../../../../../auth";
import { getOrbitServerLanguage } from "../../../orbit-language-server";
import { EventPeopleScreen } from "../../../orbit-2026/events/EventPeople";
import { NsPeopleScreen } from "../../../orbit-ns/events/people/NsPeopleScreen";
import type { NsPageKey } from "../../../orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const KEY: NsPageKey = "eventPeople";

export default async function AppEventPeoplePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, session, language, search] = await Promise.all([params, auth(), getOrbitServerLanguage(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  const eventId = (() => { try { return decodeURIComponent(id); } catch { return id; } })();
  if (!session?.user?.id) redirect(`/app/account/login?next=${encodeURIComponent(`/app/events/${encodeURIComponent(eventId)}/people`)}`);
  if (nsEnabledPages().includes(KEY)) {
    if (!nsDesignFixtureOn(KEY)) return <NsPeopleScreen eventId={eventId} />;
    const raw = search.nsfx;
    const { nsPeopleDesignFixture } = await import("../../../../../../shared/mock/ns-design/events-people");
    return <NsPeopleScreen eventId={eventId} fixture={nsPeopleDesignFixture((Array.isArray(raw) ? raw[0] : raw) === "person" ? "person" : "default")} />;
  }
  return <EventPeopleScreen eventId={eventId} language={language} />;
}
