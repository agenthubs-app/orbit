import { redirect } from "next/navigation";

import { auth } from "../../../../../../auth";
import { PlanReviewScreen } from "../../../orbit-2026/plan/PlanReviewScreen";
import { NS_PLAN_REVIEW_DESIGN_ID } from "../../../orbit-ns/ns-fixture-keys";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../../../orbit-ns/ns-routes";
import { NsPlanReviewScreen } from "../../../orbit-ns/tasks/plan-flow/NsPlanReviewScreen";

export const dynamic = "force-dynamic";

// R25: 見直し (前提 → AI 修正 → 手動編集) inside the shell. `?draft=` names the review
// draft just opened; without it the page reads the plan's open review. Same path
// segments as the App (`app/plans/[planId]/review.tsx`, DESIGN §7).
// PF-WEB2：ORBIT_NS 含 planReview 时走新风格页面（&legacy=1 = 旧页面；没有开着的见直し时新页面也会跳回这里）；
// 门禁示例 ORBIT_REDESIGN_MOCK=ns-planReview + planId=ns-design，?nsfx=send|turn|done 选画板（非生产，不调接口）。
export default async function PlanReviewPage({ params, searchParams }: { params: Promise<{ planId: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { planId } = await params;
  const query = (await searchParams) ?? {};
  const draft = typeof query.draft === "string" && query.draft ? query.draft : null;
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?${new URLSearchParams({ next: `/app/plans/${encodeURIComponent(planId)}/review` })}`);
  if (nsEnabledPages().includes("planReview") && !nsKeepsOld("planReview", query)) {
    if (nsDesignFixtureOn("planReview") && planId === NS_PLAN_REVIEW_DESIGN_ID) {
      const { NS_PLAN_REVIEW_VARIANTS, nsPlanReviewDesignFixture } = await import("../../../../../../shared/mock/ns-design/tasks-plan-review");
      const raw = Array.isArray(query.nsfx) ? query.nsfx[0] : query.nsfx;
      const variant = NS_PLAN_REVIEW_VARIANTS.find((v) => v === raw) ?? "send";
      return <NsPlanReviewScreen planId={planId} draftId={draft} fixture={nsPlanReviewDesignFixture(variant)} />;
    }
    return <NsPlanReviewScreen planId={planId} draftId={draft} />;
  }
  return <PlanReviewScreen planId={planId} draftId={draft} />;
}
