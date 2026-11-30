// はじめの 2 ステップ（NSW4-auth · 稿 D）的视图数据与规则。纯函数：真实数据（features/guide 的快照，规则不改）与示例数据共用。
// 11-30 用户定：3 步 → 2 步（人脈 / プラン），两步不分先后、不上锁；目標 注册时已必填，只读显示。完成 = 两步都完成（或引导记录已有 completedAt）。
import { deriveStartGuideFlags, type GuideStartStep, type StartGuideSnapshot } from "../../../../../features/guide/start-steps";
import type { PlanGoalKind } from "../../../../../shared/contract/plan-v2";

export type NsStartTab = "contacts" | "plan";
export type NsStartView = NsStartTab | "done";
/** 示例数据的画板：contacts / plan / done / error。 */
export type NsStartFixtureVariant = "contacts" | "plan" | "done" | "error";
/** 邮箱未验证提醒条（设计稿状态）：unverified = 未确认 + 確認メールを送る；limit = 今天到上限；null = 不画。 */
export type NsStartBanner = "unverified" | "limit" | null;

export interface NsStartPerson {
  /** 头像字。 */
  a: string;
  name: string;
  /** 会社 · 役職 */
  sub: string;
}

export interface NsStartVM {
  contactsDone: boolean;
  planDone: boolean;
  /** 已确认联系人数（步骤卡「n / 3 人」）。 */
  confirmed: number;
  /** 已确认联系人示例（最多 3；人脈 格子与 プラン 头像叠）。 */
  people: NsStartPerson[];
  /** 登録時の目標（只读显示的那句）。 */
  goal: string;
  /** 资料里的目标原文（计划从哪个目标开始按它算）。 */
  goalRaw: string;
  /** 进页面时显示哪一页。 */
  view: NsStartView;
  /** 名刺识别可用（不可用时 人脈を取り込む 升为主按钮，名刺をスキャン 不画）。 */
  cardScan: boolean;
}

export const nsStartInitial = (s: string): string => [...s.trim()][0] ?? "·";

/** 快照 → 视图数据。规则全部来自 features/guide/start-steps（contactsStepDone / hasActivePlan），这里只挑两步显示。 */
export function nsStartVM(input: {
  snapshot: StartGuideSnapshot;
  relationshipGoal: string;
  goalText: string;
  cardScanAvailable: boolean;
  requestedStep: GuideStartStep | null;
}): NsStartVM {
  const { snapshot } = input;
  const flags = deriveStartGuideFlags({
    confirmedContacts: snapshot.confirmedContacts,
    grandfathered: snapshot.grandfathered,
    hasActivePlan: snapshot.hasActivePlan,
    relationshipGoal: input.relationshipGoal,
    step1Skipped: snapshot.step1Skipped,
  });
  const people = snapshot.contactSamples.slice(0, 3).map((p) => ({
    a: nsStartInitial(p.displayName),
    name: p.displayName,
    sub: [p.organization, p.role].filter(Boolean).join(" · "),
  }));
  return {
    contactsDone: flags.contacts,
    planDone: flags.plan,
    confirmed: Math.max(0, Math.floor(snapshot.confirmedContacts)),
    people,
    goal: input.goalText,
    goalRaw: input.relationshipGoal,
    view: nsStartEntryView({ contactsDone: flags.contacts, planDone: flags.plan, completedAt: snapshot.completedAt, requested: input.requestedStep, recorded: snapshot.currentStep }),
    cardScan: input.cardScanAvailable,
  };
}

/**
 * 进页面显示哪一页：`?step=1` → 人脈，`?step=2|3` → プラン（旧 3 步的 目標 / プラン 都落到 プラン）；
 * 没有请求时：两步都完成或引导记录已有 completedAt → 完了；否则第一个没完成的（人脈 → プラン），
 * 引导记录 currentStep 只在指向没完成的那一步时沿用（两步不分先后）。
 */
export function nsStartEntryView(input: { contactsDone: boolean; planDone: boolean; completedAt: string | null; requested: GuideStartStep | null; recorded: GuideStartStep | null }): NsStartView {
  const tabOf = (step: GuideStartStep): NsStartTab => (step === 1 ? "contacts" : "plan");
  if (input.requested !== null) return tabOf(input.requested);
  if (input.completedAt || (input.contactsDone && input.planDone)) return "done";
  if (input.recorded !== null) {
    const tab = tabOf(input.recorded);
    if (!(tab === "contacts" ? input.contactsDone : input.planDone)) return tab;
  }
  return input.contactsDone ? "plan" : "contacts";
}

/** プランの種類 的格子：设计稿 4 种；按目标自动选中的若是产品另外两种（launch / career），追加在末尾。 */
export const NS_START_KINDS: readonly PlanGoalKind[] = ["fundraising", "sales", "hiring", "partnership"];
export function nsStartKinds(selected: PlanGoalKind | null): PlanGoalKind[] {
  return selected && !NS_START_KINDS.includes(selected) ? [...NS_START_KINDS, selected] : [...NS_START_KINDS];
}
