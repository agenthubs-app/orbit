/**
 * R27 会う準備（events DESIGN §2.5）：要登录；数据在客户端读 GET /api/events/[id]/prep（规则，不调 AI）。
 *
 * 2026-11-30 新风格 NSW4-D（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 eventPrep 时走新页面（同一接口）；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-eventPrep，非生产），`?nsfx=topic` = 手机「話題」底部面板。
 */
import { getOrbitServerLanguage } from "../../../orbit-language-server";
import { PrepPage } from "../../../orbit-2026/events/PrepPage";
import { NsPrepScreen } from "../../../orbit-ns/events/prep/NsPrepScreen";
import type { NsPageKey } from "../../../orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const KEY: NsPageKey = "eventPrep";

export default async function AppEventPrepPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, language, search] = await Promise.all([params, getOrbitServerLanguage(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  const eventId = decodeURIComponent(id);
  if (nsEnabledPages().includes(KEY)) {
    if (!nsDesignFixtureOn(KEY)) return <NsPrepScreen eventId={eventId} />;
    const raw = search.nsfx;
    const { nsPrepDesignFixture } = await import("../../../../../../shared/mock/ns-design/events-prep");
    return <NsPrepScreen eventId={eventId} fixture={nsPrepDesignFixture((Array.isArray(raw) ? raw[0] : raw) === "topic" ? "topic" : "default")} />;
  }
  return <PrepPage eventId={eventId} language={language} />;
}
