import { redirect } from "next/navigation";
import { auth } from "../../../../auth";
import { resolveAuthenticatedApiActorFromSession } from "../../../api/_shared/authenticated-actor";
import { loadPlanSlot, planStartHref } from "./plan-slot";
import { calendarDate } from "../../../../features/tasks/local-date-time";
import { TaskContainer } from "../orbit-2026/task/TaskContainer";
import { taskTabFrom } from "../orbit-2026/task/task-tabs";
import { TodoTaskSlot } from "../orbit-2026/todo/TodoTaskSlot";
import { CalendarTaskSlot } from "../orbit-2026/calendar/CalendarTaskSlot";
import { MemoTaskSlot } from "../orbit-2026/memo/MemoWorkspace";
import { readTaskDemoDecisionForActor } from "./task-demo-decision";
import type { LifecyclePageSearchParams } from "./lifecycle-pages-route-service";
import { NsTasksScreen } from "../orbit-ns/tasks/NsTasksScreen";
import type { NsTasksFixtureVariant } from "../orbit-ns/tasks/tasks-vm";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../orbit-ns/ns-routes";
import { NsCalendarScreen } from "../orbit-ns/tasks/calendar/NsCalendarScreen";
import type { NsCalendarFixtureVariant } from "../orbit-ns/tasks/calendar/calendar-vm";
import { NsMemoScreen } from "../orbit-ns/tasks/memo/NsMemoScreen";
import { NsTaskDetailLayer } from "../orbit-ns/tasks/detail/NsTaskDetail";
import { NsPlanScreen } from "../orbit-ns/tasks/plan/NsPlanScreen";
import { NsPlanGoalScreen } from "../orbit-ns/tasks/plan-flow/NsPlanGoalScreen";
import type { NsPlanOverlay } from "../orbit-ns/tasks/plan/plan-vm";

export const dynamic = "force-dynamic";

// R07: /app/tasks is the Task container — カレンダー / To-do / プラン / メモ (`?tab=`).
// R20a: To-do reads the new source aggregate; the legacy completed view opens
// the new task list with its completed group expanded.
// Calendar reads the selected native window and a read-only external source. プラン is the
// plan v2 overview / goal input / 以前のプラン (`plan-slot.tsx`), read only when that
// tab is asked for: switching tabs on the client re-requests the page with ?tab=.
// 2026-11-30 新风格 P4（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 tasks 时 To-do 一级页走新页面；
// カレンダー / プラン / メモ（?tab=…）、旧タスク一覧（?view=）、选中某条（?task=）仍是旧页面（ns-routes nsKeepsOld）。
// 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-tasks，非生产），`?nsfx=fresh|filter|add|done` 选画板。
const NS_VARIANTS: readonly NsTasksFixtureVariant[] = ["default", "fresh", "filter", "add", "done"];
// NSW4-E（task-detail 稿）：ORBIT_NS 含 taskCalendar / taskMemo / taskDetail 时，对应页签 / 任务详情走新页面（ns-routes nsKeepsOld 分开）；
// 本机门禁 ORBIT_REDESIGN_MOCK=ns-<键>（非生产），`?nsfx=` 选画板。
const NS_CAL_VARIANTS: readonly NsCalendarFixtureVariant[] = ["many", "few", "empty", "partial", "week", "day"];
const nsfxOf = (params: unknown) => { const raw = (params as { nsfx?: string | string[] } | undefined)?.nsfx; return Array.isArray(raw) ? raw[0] : raw; };
export default async function AppTasksPage({ searchParams }: { searchParams?: Promise<LifecyclePageSearchParams & { tab?: string; plan?: string; new?: string; date?: string; task?: string | string[]; memo?: string; contactId?: string }> } = {}) {
  const params = await searchParams;
  const tab = taskTabFrom(params?.tab);
  const date = typeof params?.date === "string" && calendarDate(params.date) ? params.date : undefined;
  const taskId = typeof params?.task === "string" && params.task ? params.task : undefined;
  const session = await auth();
  if (!session?.user?.id) {
    const continuation = new URLSearchParams();
    if (params?.tab) continuation.set("tab", tab);
    if (typeof params?.plan === "string") continuation.set("plan", params.plan);
    if (params?.new === "1") continuation.set("new", "1");
    if (typeof params?.contactId === "string" && tab === "calendar") continuation.set("contactId", params.contactId);
    if (params?.view === "completed" || params?.view === "all") continuation.set("view", params.view);
    if (taskId && tab === "todo") continuation.set("task", taskId);
    if (typeof params?.memo === "string" && tab === "memo") continuation.set("memo", params.memo);
    if (date && tab === "calendar") continuation.set("date", date);
    const next = `/app/tasks${continuation.size ? `?${continuation}` : ""}`;
    redirect(`/app/account/login?${new URLSearchParams({ next })}`);
  }
  const nsPages = nsEnabledPages();
  const nsQuery = params as Record<string, string | string[] | undefined> | undefined;
  // PF-WEB（プランを作る ① 目標）：ORBIT_NS 含 planGoal 时 ?tab=plan&new=1 走新页面（&legacy=1 = 旧页面）；门禁示例 ORBIT_REDESIGN_MOCK=ns-planGoal。
  if (nsPages.includes("planGoal") && !nsKeepsOld("planGoal", nsQuery)) {
    if (!nsDesignFixtureOn("planGoal")) return <NsPlanGoalScreen />;
    const { nsPlanGoalDesignFixture } = await import("../../../../shared/mock/ns-design/tasks-plan-flow");
    return <NsPlanGoalScreen fixture={nsPlanGoalDesignFixture()} />;
  }
  // NSW4-E part 2（プラン）：ORBIT_NS 含 taskPlan 时 ?tab=plan 走新页面（?new=1 目標入力仍旧页面）；门禁 ?nsfx=none|fresh|progress|long（long = 长目标名防回归），&nsov= 选浮层。
  if (nsPages.includes("taskPlan") && !nsKeepsOld("taskPlan", nsQuery)) {
    if (!nsDesignFixtureOn("taskPlan")) return <NsPlanScreen planId={typeof params?.plan === "string" && params.plan ? params.plan : null} />;
    const fx = nsfxOf(params);
    const variant = fx === "none" ? "none" : fx === "fresh" ? "fresh" : fx === "long" ? "long" : "progress";
    const rawOv = (params as { nsov?: string | string[] } | undefined)?.nsov;
    const ov = (Array.isArray(rawOv) ? rawOv[0] : rawOv) ?? null;
    const overlay = (["prep", "switch", "edit", "review", "used", "achieve"] as const).find((o) => o === ov) ?? null;
    const { NS_PLAN_DESIGN_EDIT, nsPlanDesignFixture } = await import("../../../../shared/mock/ns-design/tasks-plan");
    return <NsPlanScreen fixture={nsPlanDesignFixture(variant, overlay)} overlay={overlay as NsPlanOverlay} fixtureEdit={overlay === "edit" ? NS_PLAN_DESIGN_EDIT : undefined} />;
  }
  // NSW4-E part 3：カレンダー / メモ 的浮层（予定の詳細 / 予定を追加 / メモを追加・編集）；门禁 &nsov=detail|add（カレンダー）/ add（メモ）。
  const nsovOf = (raw: unknown) => { const v = (raw as { nsov?: string | string[] } | undefined)?.nsov; return Array.isArray(v) ? v[0] : v; };
  const nsUser = session.user;
  const nsActorId = async () => (await resolveAuthenticatedApiActorFromSession({ email: nsUser.email, name: nsUser.name, userId: nsUser.id }))?.id ?? null;
  if (nsPages.includes("taskCalendarAdd") && !nsKeepsOld("taskCalendarAdd", nsQuery)) return <NsCalendarScreen initialDate={date} actorId={await nsActorId()} initialAdd />;
  if (nsPages.includes("taskCalendar") && !nsKeepsOld("taskCalendar", nsQuery)) {
    if (!nsDesignFixtureOn("taskCalendar")) return <NsCalendarScreen initialDate={date} actorId={await nsActorId()} />;
    const variant = NS_CAL_VARIANTS.find((v) => v === nsfxOf(params)) ?? "many";
    const { nsCalendarDesignFixture } = await import("../../../../shared/mock/ns-design/tasks-calendar");
    const ov = nsovOf(params);
    const overlay = ov === "detail" || ov === "add" ? (await import("../../../../shared/mock/ns-design/tasks-overlays")).nsCalendarOverlayDesignFixture(ov) : undefined;
    return <NsCalendarScreen fixture={nsCalendarDesignFixture(variant)} overlay={overlay} />;
  }
  if (nsPages.includes("taskMemoEdit") && !nsKeepsOld("taskMemoEdit", nsQuery)) {
    const memo = typeof params?.memo === "string" && params.memo ? params.memo : undefined;
    return <NsMemoScreen initialSelectedId={memo} initialAdd={params?.new === "1"} initialEditId={params?.new === "1" ? undefined : memo} />;
  }
  if (nsPages.includes("taskMemo") && !nsKeepsOld("taskMemo", nsQuery)) {
    if (!nsDesignFixtureOn("taskMemo")) return <NsMemoScreen initialSelectedId={typeof params?.memo === "string" && params.memo ? params.memo : undefined} />;
    const variant = nsfxOf(params) === "empty" ? "empty" : nsfxOf(params) === "detail" ? "detail" : "many";
    const { nsMemoDesignFixture } = await import("../../../../shared/mock/ns-design/tasks-memo");
    const addFixture = nsovOf(params) === "add" ? (await import("../../../../shared/mock/ns-design/tasks-overlays")).nsMemoAddDesignFixture() : undefined;
    return <NsMemoScreen fixture={nsMemoDesignFixture(variant)} mobileDetail={variant === "detail"} addFixture={addFixture} />;
  }
  if (nsPages.includes("taskDetail") && taskId && !nsKeepsOld("taskDetail", nsQuery)) {
    if (!nsDesignFixtureOn("taskDetail")) return <NsTaskDetailLayer id={taskId}><NsTasksScreen /></NsTaskDetailLayer>;
    const { nsTaskDetailDesignFixture } = await import("../../../../shared/mock/ns-design/tasks-detail");
    const { nsTasksDesignFixture } = await import("../../../../shared/mock/ns-design/tasks");
    return <NsTaskDetailLayer id={taskId} fixture={nsTaskDetailDesignFixture()} confirm={nsfxOf(params) === "delete"}><NsTasksScreen fixture={nsTasksDesignFixture("default")} /></NsTaskDetailLayer>;
  }
  if (nsPages.includes("tasks") && !nsKeepsOld("tasks", params as Record<string, string | string[] | undefined> | undefined)) {
    if (!nsDesignFixtureOn("tasks")) return <NsTasksScreen initialAdd={params?.new === "1"} />;
    const raw = (params as { nsfx?: string | string[] } | undefined)?.nsfx;
    const value = Array.isArray(raw) ? raw[0] : raw;
    // NSW4-E part 3：To-do 空 / 読み込み失敗（?nsfx=empty|failed）与浮层（&nsov=draft|draftai|sent|note|toast|move|followup|propose1|propose3）。
    const todoOv = nsovOf(params);
    if (value === "empty" || value === "failed" || todoOv) {
      const { nsTodoOverlayDesignFixture } = await import("../../../../shared/mock/ns-design/tasks-overlays");
      const fx = nsTodoOverlayDesignFixture(value === "empty" || value === "failed" ? value : todoOv ?? "");
      if (fx) return <NsTasksScreen fixture={fx.vm} overlay={fx.overlay} />;
    }
    const variant = NS_VARIANTS.find((v) => v === value) ?? "default";
    const { NS_TASKS_DESIGN_ADD_DRAFT, NS_TASKS_DESIGN_DONE_ID, nsTasksDesignFixture } = await import("../../../../shared/mock/ns-design/tasks");
    return <NsTasksScreen fixture={nsTasksDesignFixture(variant)} sheet={variant === "filter" || variant === "add" ? variant : undefined}
      addDraft={variant === "add" ? NS_TASKS_DESIGN_ADD_DRAFT : undefined} doneId={variant === "done" ? NS_TASKS_DESIGN_DONE_ID : undefined} />;
  }
  const actor = await resolveAuthenticatedApiActorFromSession({
    email: session.user.email,
    name: session.user.name,
    userId: session.user.id,
  });
  // R25: `plan` picks the goal (after the switcher's `open`), `new=1` opens the goal input.
  const plan = tab === "plan" && actor ? await loadPlanSlot(actor, { newGoal: params?.new === "1", planId: typeof params?.plan === "string" ? params.plan : null }) : undefined;
  const demo = tab === "plan" && actor ? await readTaskDemoDecisionForActor({ actorId: actor.id, userId: session.user.id }) : null;

  return <TaskContainer
    initialTab={tab}
    calendar={actor ? <CalendarTaskSlot actorId={actor.id} initialDate={date} initialAdd={tab === "calendar" && params?.new === "1"} initialContactId={tab === "calendar" && params?.new === "1" && typeof params?.contactId === "string" && params.contactId.trim() && params.contactId.length <= 200 ? params.contactId : undefined} /> : null}
    todo={actor ? <TodoTaskSlot actorId={actor.id} initialAdd={tab === "todo" && params?.new === "1"} initialList={params?.view === "all" || params?.view === "completed" || Boolean(taskId)} initialCompleted={params?.view === "completed"} initialSelectedId={taskId} /> : null}
    memo={actor ? <MemoTaskSlot initialAdd={tab === "memo" && params?.new === "1"} initialSelectedId={typeof params?.memo === "string" ? params.memo : undefined} /> : null}
    plan={plan}
    demo={demo}
    planStartHref={planStartHref()}
  />;
}
