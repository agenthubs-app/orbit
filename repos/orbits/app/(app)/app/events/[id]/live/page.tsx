/**
 * R27 会場モード（events DESIGN §2.6）：要登录（app-auth-routing）；数据在客户端读 GET /api/events/[id]/venue（只读组合，
 * 服务端时钟算好的状态，页面不取 new Date()）。
 *
 * 2026-11-30 新风格 NSW4-D（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 eventLive 时走新页面（同一接口）；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-eventLive，非生产），`?nsfx=before|r1|recs|all|r2|late|map|person|agenda` 选画板（后三个 = 12-04 補画 #46 / #47 / #49）。
 */
import { getOrbitServerLanguage } from "../../../orbit-language-server";
import { VenuePage } from "../../../orbit-2026/events/VenuePage";
import { NsVenueScreen } from "../../../orbit-ns/events/venue/NsVenueScreen";
import type { NsVenueFixtureVariant } from "../../../orbit-ns/events/venue/venue-vm";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const VARIANTS: readonly NsVenueFixtureVariant[] = ["before", "r1", "recs", "all", "r2", "late", "map", "person", "agenda"];

export default async function AppEventLivePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, language, search] = await Promise.all([params, getOrbitServerLanguage(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  const eventId = decodeURIComponent(id);
  if (nsEnabledPages().includes("eventLive")) {
    if (!nsDesignFixtureOn("eventLive")) return <NsVenueScreen eventId={eventId} />;
    const raw = search.nsfx;
    const value = Array.isArray(raw) ? raw[0] : raw;
    const variant = VARIANTS.find((v) => v === value) ?? "before";
    const { nsVenueDesignFixture } = await import("../../../../../../shared/mock/ns-design/events-venue");
    return <NsVenueScreen eventId={eventId} fixture={nsVenueDesignFixture(variant)} />;
  }
  return <VenuePage eventId={eventId} language={language} />;
}
