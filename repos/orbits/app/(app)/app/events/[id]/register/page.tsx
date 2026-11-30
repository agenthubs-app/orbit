/**
 * R27 参加登録（events DESIGN §2.4）：要登录；问题 / 资料 / 提交走 /api/events/[id]/join/*（现有 AI 访谈与报名的门面）。
 *
 * 2026-11-30 新风格 NSW4-D（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 eventRegister 时走新页面（同一组接口）；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-eventRegister，非生产），`?nsfx=confirm|done` 选画板。
 */
import { getOrbitServerLanguage } from "../../../orbit-language-server";
import { RegisterFlow } from "../../../orbit-2026/events/RegisterFlow";
import { NsRegisterScreen } from "../../../orbit-ns/events/register/NsRegisterScreen";
import type { NsRegFixtureVariant } from "../../../orbit-ns/events/register/register-vm";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const VARIANTS: readonly NsRegFixtureVariant[] = ["ask", "confirm", "done"];

export default async function AppEventRegisterPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, language, search] = await Promise.all([params, getOrbitServerLanguage(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  const eventId = decodeURIComponent(id);
  if (nsEnabledPages().includes("eventRegister")) {
    if (!nsDesignFixtureOn("eventRegister")) return <NsRegisterScreen eventId={eventId} />;
    const raw = search.nsfx;
    const value = Array.isArray(raw) ? raw[0] : raw;
    const { nsRegisterDesignFixture } = await import("../../../../../../shared/mock/ns-design/events-register");
    return <NsRegisterScreen eventId={eventId} fixture={nsRegisterDesignFixture(VARIANTS.find((v) => v === value) ?? "ask")} />;
  }
  return <RegisterFlow eventId={eventId} language={language} />;
}
