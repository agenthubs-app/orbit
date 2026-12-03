import { z } from "zod";
import { answerFresh, FRESH, lastAnswer, rememberAnswer } from "../../orbit-last-answer";
import { getSharedReadAccount, sharedRead } from "../../orbit-shared-read";

const projectionSchema = z.object({
  hasPlan: z.boolean(),
  needs: z.array(z.object({ planId: z.string(), needId: z.string(), title: z.string(), targetCount: z.number().int().nonnegative(), linkedCount: z.number().int().nonnegative() })),
});
export type NsActivePlanNeeds = z.infer<typeof projectionSchema>;
const RESOURCE = "network:active-plan-needs";

/** Account-scoped last answer, invalidated by the existing write/change machinery. */
export async function readNetworkPlanNeeds(refresh = false): Promise<NsActivePlanNeeds> {
  const previous = lastAnswer<NsActivePlanNeeds>(RESOURCE);
  if (!refresh && previous && answerFresh(RESOURCE, FRESH.list)) return previous;
  const owner = getSharedReadAccount();
  const result = await sharedRead(RESOURCE, async (signal) => {
    const response = await fetch("/api/agent/plans/active-needs", { cache: "no-store", signal });
    const body = await response.json();
    if (!response.ok || body.success !== true) throw new Error("Plan needs unavailable");
    return projectionSchema.parse(body.data);
  });
  if (owner !== getSharedReadAccount()) throw new Error("Account changed");
  rememberAnswer(RESOURCE, result);
  return result;
}

export function networkPlanGapRows(projection: NsActivePlanNeeds | null): [string, number, number][] | null {
  if (!projection?.hasPlan) return null;
  const needs = projection.needs.filter((need) => need.targetCount > need.linkedCount)
    .sort((a, b) => (b.targetCount - b.linkedCount) - (a.targetCount - a.linkedCount) || (a.needId < b.needId ? -1 : a.needId > b.needId ? 1 : 0));
  return needs.length ? needs.slice(0, 3).map((need) => [need.title, need.linkedCount, need.targetCount]) : null;
}
