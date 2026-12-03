import assert from "node:assert/strict";
import test from "node:test";
import type { Page } from "playwright";
import { OFFLINE_BANNER, TASKS_OFFLINE_BANNER, fixtureValue, requestsOf, startOfflinePageHarness } from "./helpers/offline-page-harness";

// Sprint 0131: The task list with its relationship follow-ups and
// suggestions, the task detail and a relationship's next step read the device
// copy (sync domains and page copies) and stay readable offline with 「截至」;
// every write needs the network.
const A = "account:one";
const task = (id: string, title: string, patch: Record<string, unknown> = {}) => ({ id, accountId: A, ownerUserId: A, title, status: "open", category: "relationship", priority: "normal", source: "manual", plannedDate: "2026-09-10", createdAt: "2026-09-20T00:00:00.000Z", updatedAt: "2026-09-27T00:00:00.000Z", notes: "带上储能资料", ...patch });
const relationshipPage = { actorId: A, mode: "open", items: [{ itemKey: "r1", taskId: "rt1", connectionId: "connection:1", contactId: "contact:1", contactNamePreview: "张伟", titlePreview: "约张伟聊试点", status: "open", dueAt: null }], total: 1, hasMore: false, nextCursor: null, asOf: "2026-09-28T01:00:00.000Z" };
const suggestionPage = { actorId: A, scope: "relationship", items: [{ id: "s1", titlePreview: "问候佐藤", reasonPreview: "两个月没联系", category: "relationship", updatedAt: "2026-09-27T00:00:00.000Z" }], total: 1, nextCursor: null, hasMore: false, asOf: "2026-09-28T01:00:00.000Z" };
const date = "2026-09-16T00:00:00.000Z";
const identity = { actorId: A, connectionId: "connection:1", contactId: "contact:1", version: 1, createdAt: date, updatedAt: date };
const lifecycle = { snapshot: { connection: { ...identity, stage: "needs_follow_up", activeGoal: null }, tasks: [{ ...identity, taskId: "rt1", title: "约张伟聊试点", dueAt: date, status: "open", purpose: "follow_up" }] } };
const copy = (data: unknown) => ({ data, syncedAt: "2026-09-28T01:10:00.000Z" });

let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
test.before(async () => {
  harness = await startOfflinePageHarness([
    { name: "tasks", importPath: "./src/screens/tasks/TasksScreen", exportName: "TasksScreen" },
    { name: "detail", importPath: "./src/ns/pages/task-detail/NsTaskDetailScreen", exportName: "NsTaskDetailScreen" },
    { name: "lifecycle", importPath: "./src/screens/tasks/RelationshipLifecycleScreen", exportName: "RelationshipLifecycleScreen" },
  ]);
});
test.after(async () => { await harness?.close(); });

test("the task list offline: 截至, local tasks and relationship follow-ups from their copy in the same date groups, no suggestion or reminder reads", async (t) => {
  // UX-7: follow-ups join the one list from the "relationship-tasks"/"open" copy; suggestions and the
  // reminder queue are no longer part of the task list (they live behind the To-do tab's suggestions row).
  const page = await harness.open(t, {
    screen: "tasks", online: false, syncStatus: "stale", params: { scope: "relationship" },
    records: { task: [task("t9", "回访佐藤")], inbox_notification: [] },
    copies: { "relationship-tasks|open": copy(relationshipPage), "task-suggestions|main": copy(suggestionPage) },
  });
  await page.getByText(OFFLINE_BANNER).first().waitFor();
  await page.getByText("回访佐藤").waitFor();
  await page.getByRole("checkbox", { name: "完成：约张伟聊试点", exact: true }).waitFor();
  await page.getByRole("button", { name: "约张伟聊试点，张伟", exact: true }).waitFor();
  assert.equal(await page.getByText("问候佐藤").count(), 0);
  const check = page.getByRole("checkbox", { name: /回访佐藤.*需要联网/ });
  assert.equal(await check.isDisabled(), true);
  assert.equal((await requestsOf(page)).some((entry) => entry.includes("/api/inbox/notifications")), false, "no reminder queue read from the task list");
  assert.equal((await requestsOf(page)).some((entry) => entry.includes("/api/task-suggestions")), false, "no suggestion read from the task list");
  assert.deepEqual((await requestsOf(page)).filter((entry) => !entry.startsWith("get:") && !entry.startsWith("resource:")), []);
});

test("Japanese task list names a device outbox read failure as a sync failure", async (t) => {
  const page = await harness.open(t, { screen: "tasks", language: "ja", platform: "ios", taskOutbox: true, outboxReadFails: true, syncStatus: "local-ready", records: { task: [task("t9", "回访佐藤")] } });
  await page.getByText(/タスクを開けません|タスクデータを利用できません/u).waitFor();
  assert.equal(await page.getByText("タスクを読み込めません。もう一度お試しください。", { exact: true }).count(), 0);
  await page.getByText("タスクデータを利用できません", { exact: true }).waitFor();
  await page.getByText("同期できませんでした。もう一度お試しください。", { exact: true }).waitFor();
});

test("task detail offline comes from the device copy, read-only with 截至", async (t) => {
  const page = await harness.open(t, { screen: "detail", online: false, syncStatus: "stale", params: { edit: "1", id: "t9" }, records: { task: [task("t9", "回访佐藤")] } });
  await page.getByText(OFFLINE_BANNER).waitFor();
  await page.getByText("带上储能资料").waitFor();
  const title = page.getByLabel("标题", { exact: false }).first();
  assert.equal(await title.isEditable(), false);
  assert.deepEqual((await requestsOf(page)).filter((entry) => !entry.startsWith("get:") && !entry.startsWith("resource:")), []);
});

test("a relationship's next step: online saved per relationship; offline the copy with 截至 and saving needs the network", async (t) => {
  const online = await harness.open(t, { screen: "lifecycle", params: { id: "connection:1" }, responses: { "/api/connections/connection%3A1/lifecycle": lifecycle } });
  await online.getByText("约张伟聊试点").first().waitFor();
  assert.deepEqual(await fixtureValue<string[]>(online, "saves"), ["relationship-lifecycle|connection:1"]);
  const page = await harness.open(t, { screen: "lifecycle", online: false, params: { id: "connection:1" }, copies: { "relationship-lifecycle|connection:1": copy(lifecycle) } });
  await page.getByText(OFFLINE_BANNER).waitFor();
  await page.getByText("约张伟聊试点").first().waitFor();
  const save = page.getByRole("button", { name: /标记为完成 · 需要联网/ });
  assert.equal(await save.isDisabled(), true);
  const never = await harness.open(t, { screen: "lifecycle", online: false, params: { id: "connection:2" } });
  await never.getByText("这项内容还没保存在这台设备上，联网打开一次后断网也能看。").waitFor();
});

test("task detail on the phone: a snapshot-cache answer while the server is unreachable still shows the device copy with 截至, read-only", async (t) => {
  // Found on the Simulator (0131 runtime pass): the native snapshot store answered the offline read as if it
  // were the server (success), so there was no 截至 notice and 标记完成 stayed enabled.
  const cached = { task: { ...task("t9", "回访佐藤"), title: "缓存里的旧标题" } };
  const page = await harness.open(t, { screen: "detail", startUnreachable: true, cacheAnswers: true, syncStatus: "stale", params: { edit: "1", id: "t9" }, records: { task: [task("t9", "回访佐藤")] }, responses: { "/api/tasks/t9": cached } });
  await page.getByText(OFFLINE_BANNER).waitFor();
  await page.getByText("带上储能资料").waitFor();
  assert.equal(await page.getByLabel("标题", { exact: false }).first().isEditable(), false);
  assert.equal(await page.getByText("缓存里的旧标题").count(), 0, "the lease-bound device copy, not the snapshot");
});

// UX T4: the detail no longer offers 取消待办 (one way out: 删除待办); complete is the round check.
test("task detail on the phone offline: the actor's own work task completes and deletes into the device outbox (0133)", async (t) => {
  const work = task("t7", "整理路演材料", { category: "work" });
  const open = () => harness.open(t, { screen: "detail", platform: "ios", taskOutbox: true, online: false, syncStatus: "stale", params: { edit: "1", id: "t7" }, records: { task: [work] } });
  const writes = async (page: Awaited<ReturnType<typeof open>>) => (await requestsOf(page)).filter((entry) => !entry.startsWith("get:") && !entry.startsWith("resource:"));
  const enqueued = (page: Awaited<ReturnType<typeof open>>) => fixtureValue<Array<{ operation: string; id: string; requestJson: string }>>(page, "enqueued");

  const page = await open();
  await page.getByText(TASKS_OFFLINE_BANNER).waitFor();
  assert.equal(await page.getByLabel("待办标题").isEditable(), true, "own work task is editable offline");
  const complete = page.getByRole("checkbox", { name: "完成：整理路演材料", exact: true });
  assert.equal(await complete.isDisabled(), false, "the round check works offline for an own task");
  await complete.dispatchEvent("click");
  await page.waitForFunction(() => ((window as any).fixture.enqueued ?? []).length === 1);
  assert.deepEqual((await enqueued(page)).map(({ operation, id }) => ({ operation, id })), [{ operation: "complete", id: "t7" }]);

  const [done] = await enqueued(page);
  assert.deepEqual(Object.keys(JSON.parse(done!.requestJson)).sort(), ["action", "idempotencyKey"], "status operations carry no version (D5)");

  const deletePage = await open();
  await deletePage.getByText(TASKS_OFFLINE_BANNER).waitFor();
  await deletePage.getByRole("button", { name: "删除待办", exact: true }).dispatchEvent("click");
  assert.deepEqual((await enqueued(deletePage)) ?? [], [], "delete waits for explicit confirmation even offline");
  await deletePage.getByRole("button", { name: "确认删除", exact: true }).click();
  await deletePage.waitForFunction(() => ((window as any).fixture.enqueued ?? []).length === 1);
  const [remove] = await enqueued(deletePage);
  assert.equal(remove?.operation, "delete");
  assert.equal(JSON.parse(remove!.requestJson).expectedUpdatedAt, "2026-09-27T00:00:00.000Z", "offline delete carries the mirrored version (D5)");
  for (const p of [page, deletePage]) assert.deepEqual(await writes(p), [], "nothing is sent while offline");
});

test("task detail offline shows its own queued change while other tasks also have queued changes (0133)", async (t) => {
  const work = task("t7", "整理路演材料", { category: "work" });
  const other = task("t8", "另一条待办", { category: "work" });
  const queuedOther = { domainId: "tasks", mutationId: "m-other", kind: "task", id: "t8", operation: "complete", patch: {}, requestJson: JSON.stringify({ action: "complete", idempotencyKey: "m-other" }),
    baseRevision: "1", createdAt: "2026-09-28T02:00:00.000Z", retryCount: 0, nextRetryAt: null, lastErrorCode: null, actorId: A, workspaceId: "workspace:one", state: "queued", attemptCount: 0, firstAttemptAt: null, serverSnapshot: null, dependsOn: null };
  const page = await harness.open(t, { screen: "detail", platform: "ios", taskOutbox: true, online: false, syncStatus: "stale", params: { edit: "1", id: "t7" }, records: { task: [work, other] }, queuedTasks: [queuedOther] });
  await page.getByText(TASKS_OFFLINE_BANNER).waitFor();
  await page.getByRole("checkbox", { name: "完成：整理路演材料", exact: true }).dispatchEvent("click");
  await page.waitForFunction(() => ((window as any).fixture.enqueued ?? []).length === 1);
  await page.getByText("尚未同步", { exact: true }).waitFor();
  await page.getByRole("checkbox", { name: "恢复：整理路演材料", exact: true }).waitFor();
});

test("the task list offline labels only follow-ups as needing the network; an unchanged own task is not called unsynced (0133)", async (t) => {
  const page = await harness.open(t, { screen: "tasks", platform: "ios", taskOutbox: true, online: false, syncStatus: "stale",
    records: { task: [task("t7", "整理路演材料", { category: "work" }), task("t9", "回访佐藤")], inbox_notification: [] } });
  await page.getByText(TASKS_OFFLINE_BANNER).first().waitFor();
  const own = page.getByRole("checkbox", { name: "完成：整理路演材料", exact: true });
  await own.waitFor();
  assert.equal(await own.isDisabled(), false);
  assert.equal(await page.getByRole("checkbox", { name: /回访佐藤.*需要联网/ }).isDisabled(), true);
});

// Sprint 0141: the page thinks it is online, but the save itself loses the connection (status 0). On the phone an
// own personal task goes to the device outbox under the same receipt key; a server error answer is never queued.
const dropped = (patch: Record<string, unknown>) => ({ platform: "ios", taskOutbox: true, writeFailure: 0, syncStatus: "fresh", ...patch });
type Queued = Array<{ operation: string; id: string; requestJson: string }> | undefined;

test("SC-0141-01 the task list: completing an own task whose request loses the connection is queued and shows 尚未同步", async (t) => {
  const work = task("t7", "整理路演材料", { category: "work" });
  const page = await harness.open(t, dropped({ screen: "tasks", records: { task: [work], inbox_notification: [] } }));
  await page.getByRole("checkbox", { name: "完成：整理路演材料", exact: true }).dispatchEvent("click");
  await page.waitForFunction(() => ((window as any).fixture.enqueued ?? []).length === 1, undefined, { timeout: 5000 });
  const [done] = (await fixtureValue<Queued>(page, "enqueued"))!;
  assert.deepEqual({ operation: done!.operation, id: done!.id }, { operation: "complete", id: "t7" });
  assert.match(JSON.parse(done!.requestJson).idempotencyKey, /^ios:complete:t7:/u, "the receipt key of the request that was tried");
  assert.deepEqual((await requestsOf(page)).filter((entry) => entry.startsWith("patch:")), ["patch:/api/tasks/t7"]);
  await page.getByRole("button", { name: /已完成/u }).first().dispatchEvent("click");
  await page.getByText("尚未同步", { exact: true }).waitFor();
  assert.equal(await page.getByText("操作未完成，请重试。", { exact: true }).count(), 0);
});

test("SC-0141-03 the task list: a server error answer or a follow-up task is not queued and says 操作未完成 as today", async (t) => {
  const work = task("t7", "整理路演材料", { category: "work" });
  const refused = await harness.open(t, dropped({ screen: "tasks", writeFailure: 500, records: { task: [work], inbox_notification: [] } }));
  await refused.getByRole("checkbox", { name: "完成：整理路演材料", exact: true }).dispatchEvent("click");
  await refused.getByText("操作未完成，请重试。", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal((await fixtureValue<Queued>(refused, "enqueued")) ?? null, null);
  const followUp = await harness.open(t, dropped({ screen: "tasks", records: { task: [task("t9", "回访佐藤")], inbox_notification: [] } }));
  await followUp.getByRole("checkbox", { name: "完成：回访佐藤", exact: true }).dispatchEvent("click");
  await followUp.getByText("操作未完成，请重试。", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal((await fixtureValue<Queued>(followUp, "enqueued")) ?? null, null, "relationship tasks keep needing the network");
});

async function editTitle(page: Awaited<ReturnType<typeof harness.open>>, value: string) {
  const title = page.getByLabel("待办标题");
  await title.waitFor();
  await title.focus();
  await title.evaluate((element, text) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    setter.call(element, text);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  await title.blur();
}

test("SC-0141-01 task detail: a title edit whose request loses the connection is queued with its version and shows 尚未同步", async (t) => {
  const work = task("t7", "整理路演材料", { category: "work" });
  const page = await harness.open(t, dropped({ screen: "detail", params: { edit: "1", id: "t7" }, records: { task: [work] }, responses: { "/api/tasks/t7": { task: work } } }));
  await page.getByText("带上储能资料").waitFor();
  await editTitle(page, "整理路演材料（第二版）");
  await page.waitForFunction(() => ((window as any).fixture.enqueued ?? []).length === 1);
  const [edit] = (await fixtureValue<Queued>(page, "enqueued"))!;
  assert.deepEqual({ operation: edit!.operation, id: edit!.id }, { operation: "update", id: "t7" });
  const body = JSON.parse(edit!.requestJson);
  assert.equal(body.expectedUpdatedAt, "2026-09-27T00:00:00.000Z");
  assert.equal(body.patch.title, "整理路演材料（第二版）");
  assert.match(body.idempotencyKey, /^ios:task:/u);
  await page.getByText("尚未同步", { exact: true }).waitFor();
  assert.equal(await page.getByText("操作未完成，请重试。", { exact: true }).count(), 0);
});

test("SC-0141-03 task detail: a server error answer is not queued and says 操作未完成 as today; a meeting task is not queued either", async (t) => {
  const work = task("t7", "整理路演材料", { category: "work" });
  const refused = await harness.open(t, dropped({ screen: "detail", writeFailure: 409, params: { edit: "1", id: "t7" }, records: { task: [work] }, responses: { "/api/tasks/t7": { task: work } } }));
  await refused.getByText("带上储能资料").waitFor();
  await editTitle(refused, "整理路演材料（第二版）");
  await refused.getByText("操作未完成，请重试。", { exact: true }).waitFor();
  assert.equal((await fixtureValue<Queued>(refused, "enqueued")) ?? null, null);
  const meeting = task("t6", "准备会面议程", { category: "meeting" });
  const blocked = await harness.open(t, dropped({ screen: "detail", params: { edit: "1", id: "t6" }, records: { task: [meeting] }, responses: { "/api/tasks/t6": { task: meeting } } }));
  await blocked.getByText("带上储能资料").waitFor();
  await editTitle(blocked, "准备会面议程（改）");
  await blocked.getByText("操作未完成，请重试。", { exact: true }).waitFor();
  assert.equal((await fixtureValue<Queued>(blocked, "enqueued")) ?? null, null);
});

test("SC-0145-03 task detail opened on a local: id follows the uploaded create to its formal id, never showing 待办暂时打不开", async (t) => {
  const localId = "local:c31d0000-0000-4000-8000-000000000003";
  const create = { domainId: "tasks", mutationId: "t-create", kind: "task", id: localId, operation: "create", patch: { title: "订机票", category: "personal" },
    requestJson: JSON.stringify({ title: "订机票", category: "personal", idempotencyKey: "t-create" }), baseRevision: null, createdAt: "2026-11-02T01:00:00.000Z", retryCount: 0,
    nextRetryAt: null, lastErrorCode: null, actorId: A, workspaceId: "workspace:one", state: "queued", attemptCount: 0, firstAttemptAt: null, serverSnapshot: null, dependsOn: null };
  const page = await harness.open(t, { screen: "detail", platform: "ios", taskOutbox: true, online: true, params: { edit: "1", id: localId }, records: { task: [] }, queuedTasks: [create] });
  await page.waitForFunction(() => [...document.querySelectorAll("input,textarea")].some((element) => (element as HTMLInputElement).value === "订机票"));
  await watchFor(page, "待办暂时打不开");
  // The upload acknowledges the create: the queue row goes, the formal row arrives and the alias table maps the temporary id.
  await page.evaluate(([id, formal]) => (window as any).fixture.bump({ queuedTasks: [], aliases: { [id]: formal.id }, records: { task: [formal] } }),
    [localId, task("task:formal", "订机票", { category: "personal" })] as const);
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("replace:/tasks/task%3Aformal"));
  await settle(page);
  assert.equal(await page.evaluate(() => (window as any).sawText), false, "no 找不到 between the upload and the redirect");
});

async function settle(page: Page) { await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))); }
async function watchFor(page: Page, text: string) {
  await page.evaluate((needle) => {
    const w = window as any; w.sawText = false;
    new MutationObserver(() => { if (document.body.innerText.includes(needle)) w.sawText = true; }).observe(document.body, { subtree: true, childList: true, characterData: true });
  }, text);
}

test("NS task detail reads the same device copy before entering the retained editor", async t => {
  const page = await harness.open(t, { screen: "detail", online: false, syncStatus: "stale", params: { id: "t9" }, records: { task: [task("t9", "回访佐藤")] } });
  await page.getByTestId("ns-task-detail").waitFor();
  await page.getByText(OFFLINE_BANNER).waitFor();
  await page.getByText("回访佐藤", { exact: true }).waitFor();
  await page.getByText("带上储能资料", { exact: true }).waitFor();
  assert.equal(await page.getByRole("textbox").count(), 0);
  assert.deepEqual((await requestsOf(page)).filter(entry => !entry.startsWith("get:") && !entry.startsWith("resource:")), []);
});
