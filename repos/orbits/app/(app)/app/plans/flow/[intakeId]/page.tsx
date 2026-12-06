import { redirect } from "next/navigation";

import { auth } from "../../../../../../auth";
import { PlanFlowScreen } from "../../../orbit-2026/plan/PlanFlowScreen";
import { NS_PLAN_FLOW_DESIGN_ID } from "../../../orbit-ns/ns-fixture-keys";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../../../orbit-ns/ns-routes";
import { NsPlanFlowScreen } from "../../../orbit-ns/tasks/plan-flow/NsPlanFlowScreen";

export const dynamic = "force-dynamic";

// R23: the plan generation flow (背景 → ≤5 問 → 前提 → 初版 → AI 修正) inside the shell.
// Same path segments as the App (`app/plans/flow/[intakeId].tsx`, DESIGN §7).
// PF-WEB：ORBIT_NS 含 planFlow 时走新风格页面（&legacy=1 = 旧页面，新稿没画的旧版 v2 草稿也会跳回这里）；
// 门禁示例 ORBIT_REDESIGN_MOCK=ns-planFlow + intakeId=ns-design，?nsfx=<画板变体> 选画板（非生产，不调接口）。
export default async function PlanFlowPage({ params, searchParams }: { params: Promise<{ intakeId: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { intakeId } = await params;
  const query = (await searchParams) ?? {};
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?${new URLSearchParams({ next: `/app/plans/flow/${encodeURIComponent(intakeId)}` })}`);
  if (nsEnabledPages().includes("planFlow") && !nsKeepsOld("planFlow", query)) {
    if (nsDesignFixtureOn("planFlow") && intakeId === NS_PLAN_FLOW_DESIGN_ID) {
      const { NS_PLAN_FLOW_VARIANTS, nsPlanFlowDesignFixture } = await import("../../../../../../shared/mock/ns-design/tasks-plan-flow");
      const raw = Array.isArray(query.nsfx) ? query.nsfx[0] : query.nsfx;
      const variant = NS_PLAN_FLOW_VARIANTS.find((v) => v === raw) ?? "draft";
      return <NsPlanFlowScreen intakeId={intakeId} fixture={nsPlanFlowDesignFixture(variant)} />;
    }
    return <NsPlanFlowScreen intakeId={intakeId} />;
  }
  return <PlanFlowScreen intakeId={intakeId} />;
}
