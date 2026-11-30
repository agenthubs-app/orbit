import { redirect } from "next/navigation";

import { auth } from "../../../../../../../auth";
import { PlanTypeDetailScreen } from "../../../../orbit-2026/plan/PlanTypeDetailScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../../orbit-ns/ns-routes";
import { NS_PLAN_TYPE_DESIGN_ID } from "../../../../orbit-ns/ns-fixture-keys";
import { NsPlanTypeScreen } from "../../../../orbit-ns/tasks/plan/NsPlanTypeScreen";

export const dynamic = "force-dynamic";

// R24: 人物タイプ詳細 inside the shell (back → Task › プラン). Same path segments as the
// App (`app/plans/[planId]/types/[itemId].tsx`, DESIGN §7).
export default async function PlanTypeDetailPage({ params, searchParams }: { params: Promise<{ planId: string; itemId: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { planId, itemId } = await params;
  const query = (await searchParams) ?? {};
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?${new URLSearchParams({ next: `/app/plans/${encodeURIComponent(planId)}/types/${encodeURIComponent(itemId)}` })}`);
  // NSW4-E part 2：ORBIT_NS 含 planType 时走新风格页；门禁 itemId = ns-design 且 ORBIT_REDESIGN_MOCK 含 ns-planType（非生产）用设计稿示例（?nsfx=in|none，&nsov=record|propose|skip，&nssel=1 选中候补）。
  if (nsEnabledPages().includes("planType")) {
    if (!(nsDesignFixtureOn("planType") && itemId === NS_PLAN_TYPE_DESIGN_ID)) return <NsPlanTypeScreen planId={planId} itemId={itemId} />;
    const one = (k: string) => { const v = query[k]; return Array.isArray(v) ? v[0] : v; };
    const { NS_PLAN_TYPE_DESIGN_PROPOSE, NS_PLAN_TYPE_DESIGN_RECORD, nsPlanTypeDesignFixture } = await import("../../../../../../../shared/mock/ns-design/tasks-plan-type");
    const ov = (["record", "propose", "skip"] as const).find((o) => o === one("nsov")) ?? null;
    return <NsPlanTypeScreen planId={planId} itemId={itemId} fixture={nsPlanTypeDesignFixture(one("nsfx") === "none" ? "none" : "in")} overlay={ov}
      input={{ propose: ov === "propose" ? NS_PLAN_TYPE_DESIGN_PROPOSE : undefined, record: ov === "record" ? NS_PLAN_TYPE_DESIGN_RECORD : undefined, selected: one("nssel") ? ["c4"] : undefined }} />;
  }
  return <PlanTypeDetailScreen planId={planId} itemId={itemId} />;
}
