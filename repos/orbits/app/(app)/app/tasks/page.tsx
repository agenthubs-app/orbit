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
  if (nsEnabledPages().includes("tasks") && !nsKeepsOld("tasks", params as Record<string, string | string[] | undefined> | undefined)) {
    if (!nsDesignFixtureOn("tasks")) return <NsTasksScreen initialAdd={params?.new === "1"} />;
    const raw = (params as { nsfx?: string | string[] } | undefined)?.nsfx;
    const value = Array.isArray(raw) ? raw[0] : raw;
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
