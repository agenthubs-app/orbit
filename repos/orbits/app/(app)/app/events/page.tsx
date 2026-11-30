/**
 * イベント一级页（events DESIGN §2.1 / §2.2 / §7）。
 * - 已登录：評価 / 参加予定 / 探す 三个页签（R26 EventsScreen，探す = R27 DiscoverTab）。
 * - 未登录（R26-08）：公开活动列表（b1 公开顶栏，「すべて」一组、没有分数），评估与参加予定要登录。
 * 「今」由服务端给（designFixtureNow 只在本机示例时生效），首帧与客户端一致（SC-R26-12，无水合警告）。
 *
 * 2026-11-30 新风格 P3（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 events 时「探す」走新页面；
 * 参加イベント（?tab=going）/ 評価（?tab=assess）/ 私人活动（?privateEvent=）仍是旧页面（二级页 NSW4，ns-routes nsKeepsOld）。
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-events，非生产），`?nsfx=fresh|sheet` 选画板。
 * NSW4-D：ORBIT_NS 含 eventGoing / eventAssess 时 参加イベント（?tab=going）/ 評価（?tab=assess）走新页面
 * （示例数据 ORBIT_REDESIGN_MOCK=ns-eventGoing / ns-eventAssess，`?nsfx=fresh|code` / `reading|failed|fill`）。
 */
import { auth } from "../../../../auth";
import { designFixtureNow } from "../../../../features/events/dev-clock";
import { getOrbitServerLanguage } from "../orbit-language-server";
import { EventsScreen } from "../orbit-2026/events/EventsScreen";
import { PublicEventList } from "../orbit-2026/events/PublicEvents";
import { NsEventsScreen } from "../orbit-ns/events/NsEventsScreen";
import type { NsEventsFixtureVariant } from "../orbit-ns/events/events-vm";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../orbit-ns/ns-routes";
import { NsGoingScreen } from "../orbit-ns/events/going/NsGoingScreen";
import { NsAssessScreen } from "../orbit-ns/events/going/NsAssessScreen";
import type { NsAssessFixtureVariant, NsGoingFixtureVariant } from "../orbit-ns/events/going/going-vm";

export const dynamic = "force-dynamic";

const VARIANTS: readonly NsEventsFixtureVariant[] = ["default", "fresh", "sheet"];
const GOING_VARIANTS: readonly NsGoingFixtureVariant[] = ["default", "fresh", "code"];
const ASSESS_VARIANTS: readonly NsAssessFixtureVariant[] = ["default", "reading", "failed", "fill"];
const first = (raw: string | string[] | undefined) => (Array.isArray(raw) ? raw[0] : raw);

export default async function AppEventsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> } = {}) {
  const [session, language, search] = await Promise.all([auth(), getOrbitServerLanguage(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  const nowIso = designFixtureNow() ?? new Date().toISOString();
  if (!session?.user?.id) return <PublicEventList language={language} nowIso={nowIso} />;
  const enabled = nsEnabledPages();
  if (enabled.includes("eventGoing") && !nsKeepsOld("eventGoing", search)) {
    if (!nsDesignFixtureOn("eventGoing")) return <NsGoingScreen />;
    const { nsGoingDesignFixture } = await import("../../../../shared/mock/ns-design/events-going");
    return <NsGoingScreen fixture={nsGoingDesignFixture(GOING_VARIANTS.find((v) => v === first(search.nsfx)) ?? "default")} />;
  }
  if (enabled.includes("eventAssess") && !nsKeepsOld("eventAssess", search)) {
    if (!nsDesignFixtureOn("eventAssess")) return <NsAssessScreen />;
    const { nsAssessDesignFixture } = await import("../../../../shared/mock/ns-design/events-going");
    return <NsAssessScreen fixture={nsAssessDesignFixture(ASSESS_VARIANTS.find((v) => v === first(search.nsfx)) ?? "default")} />;
  }
  if (enabled.includes("events") && !nsKeepsOld("events", search)) {
    if (!nsDesignFixtureOn("events")) return <NsEventsScreen />;
    const raw = search.nsfx;
    const value = Array.isArray(raw) ? raw[0] : raw;
    const variant = VARIANTS.find((v) => v === value) ?? "default";
    const { nsEventsDesignFixture } = await import("../../../../shared/mock/ns-design/events");
    return <NsEventsScreen fixture={nsEventsDesignFixture(variant)} sheetOpen={variant === "sheet"} />;
  }
  return <EventsScreen language={language} nowIso={nowIso} />;
}
