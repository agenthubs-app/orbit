import { redirect } from "next/navigation";

import { auth } from "../../../../../../../auth";
import { PlanManualEditScreen } from "../../../../orbit-2026/plan/PlanManualEditScreen";
import { NS_PLAN_REVIEW_DESIGN_ID } from "../../../../orbit-ns/ns-fixture-keys";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../../../../orbit-ns/ns-routes";
import { NsPlanEditScreen } from "../../../../orbit-ns/tasks/plan-flow/NsPlanEditScreen";

export const dynamic = "force-dynamic";

// R23: 手動編集 (once; saving confirms the plan) inside the shell. Same path
// segments as the App (`app/plans/drafts/[draftId]/edit.tsx`, DESIGN §7).
// PF-WEB2：ORBIT_NS 含 planEdit 时走新风格页面（&legacy=1 = 旧页面）；
// 门禁示例 ORBIT_REDESIGN_MOCK=ns-planEdit + draftId=ns-design，?nsfx=edit|used 选画板（非生产，不调接口）。
export default async function PlanDraftEditPage({ params, searchParams }: { params: Promise<{ draftId: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { draftId } = await params;
  const query = (await searchParams) ?? {};
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?${new URLSearchParams({ next: `/app/plans/drafts/${encodeURIComponent(draftId)}/edit` })}`);
  if (nsEnabledPages().includes("planEdit") && !nsKeepsOld("planEdit", query)) {
    if (nsDesignFixtureOn("planEdit") && draftId === NS_PLAN_REVIEW_DESIGN_ID) {
      const { NS_PLAN_EDIT_VARIANTS, nsPlanEditDesignFixture } = await import("../../../../../../../shared/mock/ns-design/tasks-plan-review");
      const raw = Array.isArray(query.nsfx) ? query.nsfx[0] : query.nsfx;
      const variant = NS_PLAN_EDIT_VARIANTS.find((v) => v === raw) ?? "edit";
      return <NsPlanEditScreen draftId={draftId} fixture={nsPlanEditDesignFixture(variant)} />;
    }
    return <NsPlanEditScreen draftId={draftId} />;
  }
  return <PlanManualEditScreen draftId={draftId} />;
}
