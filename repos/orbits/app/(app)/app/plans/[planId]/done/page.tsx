import { redirect } from "next/navigation";

import { auth } from "../../../../../../auth";
import { PlanDoneScreen } from "../../../orbit-2026/plan/PlanDoneScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";
import { NS_PLAN_TYPE_DESIGN_ID } from "../../../orbit-ns/ns-fixture-keys";
import { NsPlanDoneScreen } from "../../../orbit-ns/tasks/plan/NsPlanDoneScreen";

export const dynamic = "force-dynamic";

// R25: 目標達成 → 完了 → 次の目標 inside the shell. Same path segments as the App
// (`app/plans/[planId]/done.tsx`, DESIGN §7).
export default async function PlanDonePage({ params }: { params: Promise<{ planId: string }> }) {
  const { planId } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?${new URLSearchParams({ next: `/app/plans/${encodeURIComponent(planId)}/done` })}`);
  // NSW4-E part 2：ORBIT_NS 含 planDone 时走新风格页；门禁 planId = ns-design 且 ORBIT_REDESIGN_MOCK 含 ns-planDone（非生产）用设计稿示例。
  if (nsEnabledPages().includes("planDone")) {
    if (!(nsDesignFixtureOn("planDone") && planId === NS_PLAN_TYPE_DESIGN_ID)) return <NsPlanDoneScreen planId={planId} />;
    const { nsPlanDoneDesignFixture } = await import("../../../../../../shared/mock/ns-design/tasks-plan");
    return <NsPlanDoneScreen planId={planId} fixture={nsPlanDoneDesignFixture()} />;
  }
  return <PlanDoneScreen planId={planId} />;
}
