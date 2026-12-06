// iOrbit 新会话首屏的建议叠放（纯函数部分，可单测）（12-05，同 Web iorbit-suggest-live.ts / iorbit-new-style-proposal.html 画板 5–12 上方字段表）：四种卡、顺序固定、不由 AI 生成。
//   1 連絡     = 人脈「要フォロー」人数      GET /api/contacts/summary 的 tabCounts.needsFollowUp
//   2 次の行動 = タスク 未完了数             GET /api/tasks/page?status=open&scope=all&limit=1 的 counts.open
//   3 イベント = 探す 今后开催的件数（すべて） GET /api/events/discover?period=upcoming&sort=date 的 total
//   4 プラン   = 还没有进行中的プラン时才出现  GET /api/agent/plans/v2/summary（current，或 goals 里 status=active 的一条）
// 计数为 0 → 那张不出现；计数读不到 → 卡照常、说明不画；プラン 读不到 → 不出现（条件无法确认）。全部读完之前返回 null（不画，避免跳动）。
export type NsIOrbitSuggestKey = "follow" | "tasks" | "events" | "plan";
export interface NsIOrbitSuggestion { key: NsIOrbitSuggestKey; n: number | null }

export const NS_SUGGEST_PATHS = {
  follow: "/api/contacts/summary",
  tasks: "/api/tasks/page?status=open&scope=all&limit=1",
  events: "/api/events/discover?period=upcoming&sort=date",
  plan: "/api/agent/plans/v2/summary",
} as const;

/** 只组装卡片（同 Web iorbitSuggestions），可单测。 */
export function nsIOrbitSuggestions(follow: number | null, tasks: number | null, events: number | null, hasPlan: boolean | null): NsIOrbitSuggestion[] {
  const out: NsIOrbitSuggestion[] = [];
  if (follow === null || follow > 0) out.push({ key: "follow", n: follow });
  if (tasks === null || tasks > 0) out.push({ key: "tasks", n: tasks });
  if (events === null || events > 0) out.push({ key: "events", n: events });
  if (hasPlan === false) out.push({ key: "plan", n: null });
  return out;
}

const count = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" ? (v as Record<string, unknown>) : null);

export const nsFollowCountOf = (data: unknown) => count(obj(obj(data)?.tabCounts)?.needsFollowUp);
export const nsOpenTasksOf = (data: unknown) => count(obj(obj(data)?.counts)?.open);
export const nsUpcomingOf = (data: unknown) => count(obj(data)?.total);
/** 有进行中的プラン（同 Web pickActiveV2Plan：summary.current，或 goals 里 status = active 的一条）。读不懂 = null。 */
export function nsHasActivePlan(data: unknown): boolean | null {
  const d = obj(data);
  if (!d) return null;
  if (d.current) return true;
  if (!Array.isArray(d.goals)) return d.current === null ? false : null;
  return d.goals.some((g) => obj(g)?.status === "active");
}

/** 四种卡的图标 / 标题 / 说明（字段表：follow = users、tasks = task、events = ticket、plan = flag）。 */
const ICON = { follow: "users", tasks: "task", events: "ticket", plan: "flag" } as const;
type SuggestCopy = { sugFollow: string; sugTasks: string; sugEvents: string; sugPlan: string; noteFollow: string; noteTasks: string; noteTask1: string; noteEvents: string };

export function nsSuggestCards(items: readonly NsIOrbitSuggestion[], copy: SuggestCopy, onPick: (key: NsIOrbitSuggestKey) => void): { key: string; icon: (typeof ICON)[NsIOrbitSuggestKey]; title: string; note: string | null; onPress: () => void }[] {
  const title = { follow: copy.sugFollow, tasks: copy.sugTasks, events: copy.sugEvents, plan: copy.sugPlan };
  const note = (s: NsIOrbitSuggestion) => s.n === null || s.key === "plan" ? null
    : (s.key === "follow" ? copy.noteFollow : s.key === "events" ? copy.noteEvents : s.n === 1 ? copy.noteTask1 : copy.noteTasks).replace("{n}", String(s.n));
  return items.map((s) => ({ key: s.key, icon: ICON[s.key], title: title[s.key], note: note(s), onPress: () => onPick(s.key) }));
}
