/**
 * R27 会後のふりかえり（events DESIGN §2.7）：要登录；数据在客户端读 GET /api/events/[id]/after；✓ 的行才 POST /after/confirm。
 *
 * 2026-11-30 新风格 NSW4-D（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 eventAfter 时走新页面（同一接口）；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-eventAfter，非生产），`?nsfx=empty|many|draft`（默认 = 少量）；12-06 会った人を人脈に追加 `?nsfx=add|pick|industry|norec|done`。
 */
import { getOrbitServerLanguage } from "../../../orbit-language-server";
import { AfterPage } from "../../../orbit-2026/events/AfterPage";
import { NsAfterScreen } from "../../../orbit-ns/events/after/NsAfterScreen";
import type { NsAfterFixtureVariant } from "../../../orbit-ns/events/after/after-vm";
import type { NsPageKey } from "../../../orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const KEY: NsPageKey = "eventAfter";
const VARIANTS: readonly NsAfterFixtureVariant[] = ["few", "empty", "many", "draft", "add", "pick", "industry", "norec", "done"];

export default async function AppEventAfterPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, language, search] = await Promise.all([params, getOrbitServerLanguage(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  const eventId = decodeURIComponent(id);
  if (nsEnabledPages().includes(KEY)) {
    if (!nsDesignFixtureOn(KEY)) return <NsAfterScreen eventId={eventId} />;
    const raw = search.nsfx;
    const value = Array.isArray(raw) ? raw[0] : raw;
    const { nsAfterDesignFixture } = await import("../../../../../../shared/mock/ns-design/events-after");
    return <NsAfterScreen eventId={eventId} fixture={nsAfterDesignFixture(VARIANTS.find((v) => v === value) ?? "few")} />;
  }
  return <AfterPage eventId={eventId} language={language} />;
}
