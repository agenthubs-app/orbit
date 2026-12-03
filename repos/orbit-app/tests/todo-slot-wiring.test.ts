import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

test("the Task tab is the NS To-do page; old suggestion addresses and plan/memo keep their old pages", () => {
  const route = readFileSync(join(import.meta.dirname, "../app/task.tsx"), "utf8");
  assert.match(route, /<NsTaskScreen key=\{scopeKey\} scopeKey=\{scopeKey\} \/>/u);
  assert.match(route, /first\(params\.view\) === "suggestions" \|\| entry \|\| first\(params\.section\) === "decisions"\) return <TodoSuggestionsPage entry=\{entry\} \/>/u);
  const task = readFileSync(join(import.meta.dirname, "../src/screens/task/TaskScreen.tsx"), "utf8");
  assert.doesNotMatch(task, /import [^\n]*(TaskQuickAdd|TodoTaskSlot|TaskPlanDemoNotice)|<(TaskQuickAdd|TodoTaskSlot|TaskPlanDemoNotice)\b/u);
});

test("the old suggestions page returns to the NS To-do page", () => {
  const source = readFileSync(join(import.meta.dirname, "../src/screens/todo/TodoScreen.tsx"), "utf8");
  assert.match(source, /export function TodoSuggestionsPage\(/u);
  assert.match(source, /onPress=\{\(\) => openMainTab\(router, "\/task"\)\}/u);
  assert.match(source, /<TodoScreen focusedEntryId=\{entry\} hideFollowups \/>/u);
  assert.doesNotMatch(source, /onShowTasks=\{/u);
});

test("Task calendar uses the NS route and the old container retains only plan/memo", () => {
  const source = readFileSync(join(import.meta.dirname, "../src/screens/task/TaskScreen.tsx"), "utf8");
  assert.doesNotMatch(source, /CalendarScreen|calendar: \(\)/u);
  assert.match(source, /LEGACY_SEGMENTS[^\n]*\["plan", "memo"\]/u);
  const route = readFileSync(join(import.meta.dirname, "../app/task.tsx"), "utf8");
  assert.match(route, /<NsTaskCalendarScreen key=\{scopeKey\}/u);
});

test("To-do reevaluates the local date while the page remains open", () => {
  const source = readFileSync(join(import.meta.dirname, "../src/screens/todo/TodoScreen.tsx"), "utf8");
  assert.match(source, /setInterval\(\(\) => setNow\(new Date\(\)\), 60_000\)/u);
  assert.match(source, /localParts\(now, timeZone\)\.date/u);
});

test("To-do page copy network response is scoped to account session and server origin", () => {
  const source = readFileSync(join(import.meta.dirname, "../src/screens/todo/useTodoPage.ts"), "utf8");
  assert.match(source, /auth\.notificationSessionRevision/u);
  assert.match(source, /server\.baseUrl/u);
  assert.match(source, /auth\.cookieHeader/u);
});

test("manual handoff scope is revoked when account or server readiness changes", () => {
  const source = readFileSync(join(import.meta.dirname, "../src/screens/todo/TodoScreen.tsx"), "utf8");
  assert.match(source, /auth\.ready, auth\.signedIn, server\.baseUrl, server\.ready/u);
  assert.match(source, /!auth\.ready \|\| !auth\.signedIn \|\| !server\.ready/u);
});

test("a not-implemented aggregate suppresses the page and its old offline copy", () => {
  const hook = readFileSync(join(import.meta.dirname, "../src/screens/todo/useTodoPage.ts"), "utf8");
  const screen = readFileSync(join(import.meta.dirname, "../src/screens/todo/TodoScreen.tsx"), "utf8");
  assert.match(hook, /dropCopyOnErrorCodes: \["NOT_IMPLEMENTED"\]/u);
  assert.match(screen, /if \(!page && todoAggregateHidden\(todo\.state\)\) return null/u);
});
