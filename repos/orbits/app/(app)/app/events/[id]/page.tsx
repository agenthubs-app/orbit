/**
 * R27 イベント詳細（events DESIGN §2.3）。已登录 = 新详情（壳内、右栏会えそうな人）；未登录 = 公开详情（公开顶栏，R26-08）。
 * 数据都在客户端读 GET /api/events/[id]/overview（规则评估，不调 AI）。
 *
 * 2026-11-30 新风格 NSW4-D（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 eventDetail 时已登录走新页面（NsEventDetailLive）；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-eventDetail，非生产），`?nsfx=few|going|menu|cancel|today|ended|loading|missing|host|hostEnded` 选画板。
 */
import { auth } from "../../../../../auth";
import { getOrbitServerLanguage } from "../../orbit-language-server";
import { EventDetailScreen } from "../../orbit-2026/events/EventDetail";
import { PublicEventDetail } from "../../orbit-2026/events/PublicEvents";
import { NsEventDetailDesign, NsEventDetailLive } from "../../orbit-ns/events/detail/NsEventDetail";
import type { NsEvDetailFixtureVariant } from "../../orbit-ns/events/detail/detail-vm";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const VARIANTS: readonly NsEvDetailFixtureVariant[] = ["default", "few", "going", "menu", "cancel", "today", "ended", "loading", "missing", "host", "hostEnded"];

export default async function AppEventDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, session, language, search] = await Promise.all([params, auth(), getOrbitServerLanguage(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  const eventId = (() => { try { return decodeURIComponent(id); } catch { return id; } })();
  if (!session?.user?.id) return <PublicEventDetail eventId={eventId} language={language} />;
  if (nsEnabledPages().includes("eventDetail")) {
    if (!nsDesignFixtureOn("eventDetail")) return <NsEventDetailLive eventId={eventId} />;
    const raw = search.nsfx;
    const value = Array.isArray(raw) ? raw[0] : raw;
    const { nsEventDetailDesignFixture } = await import("../../../../../shared/mock/ns-design/events-detail");
    return <NsEventDetailDesign fixture={nsEventDetailDesignFixture(VARIANTS.find((v) => v === value) ?? "default", language)} />;
  }
  return <EventDetailScreen eventId={eventId} language={language} />;
}
