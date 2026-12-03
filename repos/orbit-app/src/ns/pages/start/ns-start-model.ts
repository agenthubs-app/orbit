import { nextAppGuideStep, type AppGuideProgress } from "../../../api/guide-progress";
import { firstProfileGoalForPlan } from "../../../api/compute/profile-onboarding-goal";

export type StartStep = "contacts" | "plan";
export type StartGuide = ReturnType<typeof buildStartGuide>;

export function buildStartGuide(guide: AppGuideProgress) {
  const { snapshot, flags } = guide;
  const complete = Boolean(snapshot.completedAt);
  const contactsDone = complete || flags.contacts;
  const planDone = complete || flags.plan;
  const next = nextAppGuideStep({ ...flags, contacts: contactsDone, plan: planDone });
  const view: StartStep | "done" = contactsDone && planDone ? "done" : next === "contacts" ? "contacts" : "plan";
  return {
    view, contactsDone, planDone, completed: Number(contactsDone) + Number(planDone),
    confirmed: Math.min(3, snapshot.confirmedContacts),
    people: snapshot.contactSamples.slice(0, Math.min(3, snapshot.confirmedContacts)),
    goal: guide.relationshipGoal,
    planGoal: firstProfileGoalForPlan(guide.relationshipGoal),
  };
}
