import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import { nativeUiStubs } from "./helpers/native-ui-stubs";
import { buildOfflineTaskMutation } from "../src/data/sync/task-outbox-mutation";

let browser: Browser;
let server: Server;
let url: string;

// Only replace device/navigation and I/O boundaries. React, RN Web, the screen,
// its event handlers and the task decoder all execute normally in Chromium.
const fixture = `
import React, { useSyncExternalStore } from "react";
const listeners = new Set();
let revision = 0;
const emit = () => { revision++; listeners.forEach(listener => listener()); };
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const rerender = () => useSyncExternalStore(subscribe, () => revision);
const state = window.fixture = {
  task: { id: "task:edit", accountId: "test", ownerUserId: "test", title: "Original title", notes: "Original notes", status: "open", category: "work", priority: "normal", source: "ai_confirmed", sourceNoteId: "note:source", sourceNoteVersion: 3, createdAt: "2026-09-07T00:00:00.000Z", updatedAt: "2026-09-07T00:00:00.000Z" },
  queuedMutations: [], records: [], session: null, conflictResolutions: [],
  requests: [], refreshes: 0, failure: false, hold: false, thrown: false, notifications: 0, navigation: [], permissionCalls: 0, holdPermission: false, permission: "denied", reminders: [],
  update(patch) { state.task = { ...state.task, ...patch }; emit(); },
  switchClient() { client = { ...client }; emit(); }
};
export const useLocalSearchParams = () => { rerender(); return { id: state.task.id, edit: new URLSearchParams(location.search).has("detail") ? undefined : "1" }; };
export const useGlobalSearchParams = useLocalSearchParams;
export const usePathname = () => "/tasks/" + state.task.id;
export const Redirect = ({ href }) => <div role="status">{String(href)}</div>;
export const Stack = () => null;
export const useRouter = () => ({ replace(path) { state.navigation.push(path); }, push(path) { state.navigation.push(path); } });
// Navigation boundary for leaving the screen (header back, swipe, router.back): 0126.
// Mirrors react-navigation: while prevented, leaving calls the callback instead.
state.dispatched = []; state.preventRemove = { prevent: false, callback: null };
export const useNavigation = () => ({ addListener: () => () => {}, dispatch(action) { state.dispatched.push(action); } });
export const usePreventRemove = (prevent, callback) => { state.preventRemove = { prevent, callback }; };
state.leave = () => {
  const action = { type: "GO_BACK" };
  if (state.preventRemove.prevent) { state.preventRemove.callback({ data: { action } }); return true; }
  state.dispatched.push(action);
  return false;
};
export const useApiResource = (path) => {
  rerender();
  if (new URLSearchParams(location.search).has("readFailure") && path.startsWith("/api/tasks/") && !path.endsWith("/activities"))
    return { kind: "failure", error: { message: "连接暂时失败" }, refreshing: false, refresh() { state.refreshes++; emit(); } };
  return { kind: "success", data: path.endsWith("/activities") ? { activities: [] } : path.startsWith("/api/reminders") ? { reminders: state.reminders } : { task: state.task }, refreshing: false, refresh() { state.refreshes++; emit(); } };
};
async function request(method, path, options) {
    state.requests.push({ method, path, ...options });
    const updated = { ...state.task, ...options.body.patch, updatedAt: "2026-09-07T03:00:00.000Z" };
    if (state.hold) await new Promise(resolve => { state.release = resolve; });
    if (state.thrown) throw Error("unexpected transport failure");
    if (state.failure) return { success: false, error: { message: "连接暂时失败" } };
    return { success: true, data: { task: updated } };
}
let client = {
  patch: (path, options) => request("PATCH", path, options),
  post: (path, options) => request("POST", path, options),
  delete: (path, options) => request("DELETE", path, options)
};
export const useOrbitApiClient = () => client;
export const useOrbitAuthSession = () => ({ ready: true, signedIn: true, accountId: "test", actorId: "test", user: { id: "raw-login-test" }, cookieHeader: "" });
// Sprint 0131: the screen reads the device mirror / page copies; this harness tests the network path (no mirror).
export const useSyncedCollection = () => ({ status: "unsynced", error: null, lastSyncedAt: null, workspaceId: null, records: state.records, refresh: async () => null, invalidate: async () => null, currentSession: () => state.session });
export const useOfflineTaskOutbox = () => { rerender(); return { queuedMutations: state.queuedMutations, queueFailure: null, refreshQueued: async () => {}, enqueueOfflineMutation: async () => {} }; };
export const useSyncCoordinatorSession = () => null;
export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: "https://orbit.example" });
export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });
export const AppScreen = ({ children }) => <main>{children}</main>;
export const ErrorState = ({ message }) => <div role="alert">{message}</div>;
export const LoadingState = () => <div>Loading</div>;
export const Ionicons = () => <span aria-hidden="true">◇</span>;
export const createThemedStyles = () => () => ({ colors: {}, styles: {} });
export const useOrbitTheme = () => ({ colors: {}, scheme: "light" });
export const notifyReminderPlansChanged = () => { state.notifications++; };
export const requestNotificationPermission = async () => {
  state.permissionCalls++;
  if (state.holdPermission) await new Promise(resolve => { state.releasePermission = resolve; });
  return state.permission;
};
export const randomUUID = () => window.crypto.randomUUID();
`;

test.before(async () => {
  const result = await build({
    stdin: {
      contents: `import React from "react"; import { createRoot } from "react-dom/client"; import TaskDetailScreen from "./app/tasks/[id]"; import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext"; import { createTranslator } from "./src/i18n/messages"; const root = createRoot(document.getElementById("root")); window.unmountScreen = () => root.unmount(); root.render(new URLSearchParams(location.search).get("lang") === "ja" ? <OrbitLocaleContext.Provider value={{ language: "ja", t: createTranslator("ja") }}><TaskDetailScreen /></OrbitLocaleContext.Provider> : <TaskDetailScreen />);`,
      resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"zh"', "process.env": "{}", "process.env.NODE_ENV": '"test"', __DEV__: "false" },
    plugins: [nativeUiStubs, {
      name: "task-screen-boundaries",
      setup(plugin) {
        plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: "native-props", namespace: "task-test" }));
        plugin.onLoad({ filter: /^native-props$/, namespace: "task-test" }, () => ({
          contents: `import React from "react"; import { Pressable as NativePressable } from "react-native-web"; export * from "react-native-web";
            export const findNodeHandle = instance => instance ?? null;
            export const Pressable = React.forwardRef((props, ref) => {
              if (props.testID === "task-settings-scrim") window.fixture.scrimAccessibility = {
                accessible: props.accessible,
                accessibilityElementsHidden: props.accessibilityElementsHidden,
                importantForAccessibility: props.importantForAccessibility
              };
              return <NativePressable {...props} ref={ref} />;
            });`,
          loader: "jsx", resolveDir: process.cwd(),
        }));
        plugin.onResolve({ filter: /^(expo-router|expo-router\/react-navigation|expo-crypto|@expo\/vector-icons|react-native-safe-area-context)$|\/(useApiResource|useOrbitApiClient|AuthSessionProvider|ApiBaseUrlProvider|native-notifications|AppScreen|ErrorState|LoadingState|useSyncedCollection|useOfflineTaskOutbox)$|\/design\/theme$/ }, () => ({ path: "fixture", namespace: "task-test" }));
        plugin.onLoad({ filter: /.*/, namespace: "task-test" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
      },
    }],
  });
  const bundle = result.outputFiles[0]!.text;
  server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html");
    response.end(`<div id="root"></div><script>${bundle}</script>`);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  url = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
  if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

async function openScreen(t: { after: (fn: () => Promise<void>) => void }, language: "ja" | "zh" = "zh"): Promise<Page> {
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  t.after(() => page.close());
  await page.route("**/*", route => route.request().url().startsWith(url) ? route.continue() : route.abort());
  await page.goto(language === "ja" ? `${url}?lang=ja` : url);
  await page.waitForFunction((label) => document.querySelector<HTMLTextAreaElement>(`[aria-label="${label}"]`)?.value === "Original title", language === "ja" ? "タスク名" : "待办标题");
  return page;
}

test("Japanese task detail does not expose server-language read errors", async (t) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  t.after(() => page.close());
  await page.route("**/*", route => route.request().url().startsWith(url) ? route.continue() : route.abort());
  await page.goto(`${url}?lang=ja&readFailure=1`);
  await page.getByRole("alert").waitFor();
  assert.equal(await page.getByText("连接暂时失败", { exact: true }).count(), 0);
  await page.getByText("タスクを読み込めません。もう一度お試しください。", { exact: true }).waitFor();
});

async function seedDeleteConflict(page: Page): Promise<void> {
  const mutation = buildOfflineTaskMutation({
    mutationId: "delete-original", entityId: "task:edit", operation: "delete",
    baseRevision: "tasks:e1:4",
    requestBody: { expectedUpdatedAt: "2026-09-07T00:00:00.000Z", idempotencyKey: "delete-original" },
    createdAt: "2026-09-07T00:01:00.000Z",
  });
  const serverSnapshot = {
    id: "task:edit", accountId: "test", ownerUserId: "test", title: "Server version title", notes: "Server version notes",
    status: "open", category: "personal", priority: "normal", source: "manual", createdAt: "2026-09-07T00:00:00.000Z", updatedAt: "2026-09-07T05:00:00.000Z",
  };
  // Seed the durable outbox state produced after an uploader 409; transport and persistence are outside this UI test.
  await page.evaluate(({ mutation, serverSnapshot }) => {
    const state = (window as any).fixture;
    state.session = {
      async resolveTaskConflict(input: unknown) { state.conflictResolutions.push(input); },
    };
    state.records = [{ id: "task:edit", revision: "tasks:e1:5" }];
    state.queuedMutations = [{ ...mutation, actorId: "test", workspaceId: "workspace:test", state: "conflict", lastErrorCode: "CONFLICT", requestAttemptedAt: "2026-09-07T00:02:00.000Z", serverSnapshot }];
    state.update({ ...state.task, ...serverSnapshot });
  }, { mutation, serverSnapshot });
  await page.getByText("删除前这条待办已有更新。请查看服务器版本后再次确认。", { exact: true }).waitFor();
}

test("a task delete conflict shows the server version and lets the user keep it", async (t) => {
  const page = await openScreen(t);
  await seedDeleteConflict(page);
  await page.getByText("服务器版本：Server version title", { exact: true }).waitFor();
  await page.getByRole("button", { name: "使用服务器版本", exact: true }).click();
  await page.waitForFunction(() => (window as any).fixture.conflictResolutions.length === 1);
  const resolution = await page.evaluate(() => (window as any).fixture.conflictResolutions[0]);
  assert.equal(resolution.resolution, "server");
  assert.equal(resolution.mutationId, "delete-original");
  assert.equal("replacement" in resolution, false);
});

test("a task delete conflict requires a second confirmation for the server version", async (t) => {
  const page = await openScreen(t);
  await seedDeleteConflict(page);
  await page.getByText("服务器版本：Server version title", { exact: true }).waitFor();
  await page.getByRole("button", { name: "保留我的版本", exact: true }).click();
  assert.equal(await page.evaluate(() => (window as any).fixture.conflictResolutions.length), 0);
  const confirm = page.getByRole("button", { name: "删除更新后的待办", exact: true });
  await confirm.waitFor();
  await confirm.click();
  await page.waitForFunction(() => (window as any).fixture.conflictResolutions.length === 1);
  const resolution = await page.evaluate(() => (window as any).fixture.conflictResolutions[0]);
  assert.equal(resolution.resolution, "replace");
  assert.equal(resolution.mutationId, "delete-original");
  assert.equal(resolution.replacement.operation, "delete");
  assert.equal(JSON.parse(resolution.replacement.requestJson).expectedUpdatedAt, "2026-09-07T05:00:00.000Z");
  assert.notEqual(JSON.parse(resolution.replacement.requestJson).idempotencyKey, "delete-original");
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("/task?seg=todo&view=all"));
});

async function seedRefusedEdit(page: Page): Promise<void> {
  const mutation = buildOfflineTaskMutation({
    mutationId: "refused-edit", entityId: "task:edit", operation: "update", baseRevision: "tasks:e1:4",
    requestBody: { action: "update", expectedUpdatedAt: "2026-09-07T00:00:00.000Z", idempotencyKey: "refused-edit", patch: { title: "Phone title" } },
    createdAt: "2026-09-07T00:01:00.000Z",
  });
  await page.evaluate(({ mutation }) => {
    const state = (window as any).fixture;
    state.settled = [];
    state.session = {
      async retryOfflineWrite(kind: string, mutationId: string) { state.settled.push(["retry", kind, mutationId]); },
      async discardOfflineWrite(kind: string, mutationId: string) { state.settled.push(["discard", kind, mutationId]); return 1; },
    };
    state.records = [{ id: "task:edit", revision: "tasks:e1:4" }];
    state.queuedMutations = [{ ...mutation, actorId: "test", workspaceId: "workspace:test", state: "failed", lastErrorCode: "INVALID_REQUEST", serverSnapshot: null }];
    state.update({ ...state.task, category: "personal" });
  }, { mutation });
  await page.getByText("未能保存", { exact: true }).waitFor();
}

test("a refused task edit shows 未能保存 with 重试 and 放弃 (design step 7); each acts on that queued write only", async (t) => {
  const page = await openScreen(t);
  await seedRefusedEdit(page);
  await page.getByRole("button", { name: /^重试保存：/u }).click();
  await page.waitForFunction(() => (window as any).fixture.settled.length === 1);
  await page.getByRole("button", { name: /^放弃这次修改：/u }).click();
  await page.waitForFunction(() => (window as any).fixture.settled.length === 2);
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.settled), [["retry", "task", "refused-edit"], ["discard", "task", "refused-edit"]]);
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.navigation), [], "discarding an edit of a server task stays on the task");
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.requests), [], "no direct network write");
});

test("a note-backed task returns to its exact source note without writing", async (t) => {
  const page = await openScreen(t);
  await page.getByRole("button", { name: "查看来源笔记", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.navigation), ["/notes/note%3Asource"]);
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.requests), []);
});

// UX T4: the old settings sheet is gone; only 提醒 still opens a sheet, closed with 完成 or the scrim.
test("the reminder sheet keeps an accessible close and decorative pointer dismissal without writes", async (t) => {
  const page = await openScreen(t);
  const open = page.getByRole("button", { name: "提醒", exact: true });
  const close = page.getByRole("button", { name: "完成", exact: true });
  await open.click();
  await close.waitFor();
  // RN Web drops these native-only props. Observe the real screen's boundary
  // contract without inventing browser accessibility or native traversal evidence.
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.scrimAccessibility), {
    accessible: false,
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants",
  });
  const dialog = page.getByRole("dialog");
  assert.match(await dialog.ariaSnapshot(), /button "完成"/u);
  assert.match(await dialog.ariaSnapshot(), /1 小时后/u);
  await close.focus();
  assert.equal(await close.evaluate(element => element === document.activeElement), true);
  await page.keyboard.press("Enter");
  await close.waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0);

  await open.click();
  await close.waitFor();
  // The existing harness stubs theme styles: dispatch tests the pointer handler,
  // not the scrim's native hit area or stacking geometry.
  await page.getByTestId("task-settings-scrim").dispatchEvent("click");
  await close.waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0);
  assert.equal(await page.evaluate(() => (window as any).fixture.permissionCalls), 0);
});

test("task refresh preserves a dirty draft and prevents stale writes", async (t) => {
  const page = await openScreen(t);
  const title = page.getByRole("textbox", { name: "待办标题", exact: true });
  await title.fill("Unsaved draft");
  await page.evaluate(() => (window as any).fixture.update({ title: "Remote title", updatedAt: "2026-09-07T02:00:00.000Z" }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  assert.equal(await title.inputValue(), "Unsaved draft");
  await page.getByText("草稿已保留", { exact: false }).waitFor({ timeout: 2000 });
  await title.blur();
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0);
});

test("clearing existing task notes is visibly rejected without a misleading save", async (t) => {
  const page = await openScreen(t);
  const notes = page.getByRole("textbox", { name: "备注", exact: true });
  await notes.fill("");
  await notes.blur();
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0);
  await page.getByText("暂不支持清空已有备注", { exact: false }).waitFor({ timeout: 2000 });
  assert.equal(await notes.inputValue(), "");
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0);
});

test("clean refresh adopts the latest task and uses its version for the next save", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => (window as any).fixture.update({ title: "Remote title", updatedAt: "2026-09-07T02:00:00.000Z" }));
  await page.waitForFunction(() => document.querySelector<HTMLTextAreaElement>('[aria-label="待办标题"]')?.value === "Remote title");
  const title = page.getByRole("textbox", { name: "待办标题", exact: true });
  await title.fill("Edited latest");
  await title.blur();
  await page.waitForFunction(() => (window as any).fixture.requests.length === 1);
  const request = await page.evaluate(() => (window as any).fixture.requests[0]);
  assert.equal(request.body.expectedUpdatedAt, "2026-09-07T02:00:00.000Z");
  assert.equal(request.body.patch.title, "Edited latest");
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  assert.equal(await title.inputValue(), "Edited latest", "the old GET snapshot must not overwrite the acknowledged save");
  assert.equal(await page.getByText("草稿已保留", { exact: false }).count(), 0);
});

test("explicitly discarding a stale draft loads the latest content without writing", async (t) => {
  const page = await openScreen(t);
  await page.getByRole("textbox", { name: "待办标题", exact: true }).fill("Unsaved draft");
  await page.evaluate(() => (window as any).fixture.update({ title: "Remote title", notes: "Remote notes", updatedAt: "2026-09-07T02:00:00.000Z" }));
  await page.getByRole("button", { name: "放弃草稿并载入最新内容", exact: true }).click();
  assert.equal(await page.getByRole("textbox", { name: "待办标题", exact: true }).inputValue(), "Remote title");
  assert.equal(await page.getByRole("textbox", { name: "备注", exact: true }).inputValue(), "Remote notes");
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0);
});

test("pending saves lock the editor and a failed save restores the editable draft", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.hold = true; (window as any).fixture.failure = true; });
  const title = page.getByRole("textbox", { name: "待办标题", exact: true });
  await title.fill("Retry this draft");
  await title.blur();
  await page.waitForFunction(() => (window as any).fixture.requests.length === 1);
  assert.equal(await title.isEditable(), false);
  await page.evaluate(() => (window as any).fixture.release());
  await page.getByText("操作未完成，请重试。", { exact: true }).waitFor();
  assert.equal(await title.isEditable(), true);
  assert.equal(await title.inputValue(), "Retry this draft");
});

test("Japanese task detail keeps server error text out of a failed save", async (t) => {
  const page = await openScreen(t, "ja");
  await page.evaluate(() => { (window as any).fixture.failure = true; });
  const title = page.getByRole("textbox", { name: "タスク名", exact: true });
  await title.fill("Retry this draft");
  await title.blur();
  await page.waitForFunction(() => (window as any).fixture.requests.length === 1);
  await page.getByRole("alert").first().waitFor();
  assert.equal(await page.getByText("连接暂时失败", { exact: true }).count(), 0);
  await page.getByRole("alert").filter({ hasText: "操作を完了できませんでした。もう一度お試しください。" }).first().waitFor();
  assert.equal(await title.inputValue(), "Retry this draft");
});

test("a delayed save acknowledgement does not hide a newer revision already received", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.hold = true; });
  const title = page.getByRole("textbox", { name: "待办标题", exact: true });
  await title.fill("Our saved title");
  await title.blur();
  await page.waitForFunction(() => (window as any).fixture.requests.length === 1);
  await page.evaluate(() => (window as any).fixture.update({ title: "Newer remote title", updatedAt: "2026-09-07T04:00:00.000Z" }));
  await page.getByText("草稿已保留", { exact: false }).waitFor();
  await page.evaluate(() => (window as any).fixture.release());
  await page.waitForFunction(() => !document.querySelector<HTMLTextAreaElement>('[aria-label="待办标题"]')?.readOnly);
  assert.equal(await page.getByText("草稿已保留", { exact: false }).count(), 1);
  await page.getByRole("button", { name: "放弃草稿并载入最新内容", exact: true }).click();
  assert.equal(await title.inputValue(), "Newer remote title");
});

test("a delayed save does not fill the editor of a different task", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.hold = true; });
  const title = page.getByRole("textbox", { name: "待办标题", exact: true });
  await title.fill("Old task edit");
  await title.blur();
  await page.waitForFunction(() => (window as any).fixture.requests.length === 1);
  await page.evaluate(() => (window as any).fixture.update({ id: "task:next", title: "Next task", updatedAt: "2026-09-07T04:00:00.000Z" }));
  await page.waitForFunction(() => document.querySelector<HTMLTextAreaElement>('[aria-label="待办标题"]')?.value === "Next task");
  await page.evaluate(() => (window as any).fixture.release());
  await page.waitForFunction(() => !document.querySelector<HTMLTextAreaElement>('[aria-label="待办标题"]')?.readOnly);
  assert.equal(await title.inputValue(), "Next task");
});

test("failed edits reuse their request key, but a changed draft gets a new key", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.failure = true; });
  const title = page.getByRole("textbox", { name: "待办标题", exact: true });
  for (const value of ["Retry draft", "Retry draft", "Changed draft"]) {
    await title.fill(value);
    await title.blur();
    await page.getByText("操作未完成，请重试。", { exact: true }).waitFor();
  }
  const requests = await page.evaluate(() => (window as any).fixture.requests);
  assert.equal(requests.length, 3);
  assert.equal(requests[0].body.idempotencyKey, requests[1].body.idempotencyKey);
  assert.notEqual(requests[1].body.idempotencyKey, requests[2].body.idempotencyKey);
});

test("an unexpected mutation rejection unlocks the editor and offers a visible retry", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.thrown = true; });
  // This harness stubs theme styles, so the round check has no box: dispatch the press.
  await page.getByRole("checkbox", { name: "完成：Original title", exact: true }).dispatchEvent("click");
  await page.waitForFunction(() => !document.querySelector<HTMLTextAreaElement>('[aria-label="待办标题"]')?.readOnly, { }, { timeout: 2000 });
  await page.getByText("请重试", { exact: false }).waitFor({ timeout: 2000 });
  await page.evaluate(() => { (window as any).fixture.thrown = false; });
  await page.getByRole("checkbox", { name: "完成：Original title", exact: true }).dispatchEvent("click");
  const requests = await page.evaluate(() => (window as any).fixture.requests);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].body.idempotencyKey, requests[1].body.idempotencyKey);
});

for (const boundary of ["task", "client", "unmount"]) {
  test(`a delayed delete cannot navigate or refresh after changing ${boundary}`, async (t) => {
    const page = await openScreen(t);
    await page.evaluate(() => { (window as any).fixture.hold = true; });
    await page.getByRole("button", { name: "删除待办", exact: true }).click();
    assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0, "delete waits for confirmation");
    await page.getByRole("button", { name: "确认删除", exact: true }).click();
    await page.waitForFunction(() => (window as any).fixture.requests.length === 1);
    await page.evaluate(boundary => {
      const fixture = (window as any).fixture;
      if (boundary === "task") fixture.update({ id: "task:next", title: "Next task" });
      else if (boundary === "client") fixture.switchClient();
      else (window as any).unmountScreen();
    }, boundary);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    await page.evaluate(() => (window as any).fixture.release());
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    assert.deepEqual(await page.evaluate(() => (window as any).fixture.navigation), []);
    assert.equal(await page.evaluate(() => (window as any).fixture.notifications), 0);
    assert.equal(await page.evaluate(() => (window as any).fixture.refreshes), 0);
  });
}

test("reminder permission blocks duplicate taps", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.holdPermission = true; });
  await page.getByRole("button", { name: "提醒", exact: true }).click();
  const option = page.getByText("1 小时后", { exact: true });
  await option.click();
  await option.dispatchEvent("click");
  assert.equal(await page.evaluate(() => (window as any).fixture.permissionCalls), 1);
});

test("reminder permission completion does not post after leaving the task", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.holdPermission = true; });
  await page.getByRole("button", { name: "提醒", exact: true }).click();
  await page.getByText("1 小时后", { exact: true }).click();
  await page.evaluate(() => (window as any).fixture.update({ id: "task:next", title: "Next task" }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  await page.evaluate(() => (window as any).fixture.releasePermission());
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0);
});

for (const operation of ["complete", "reopen", "delete", "reminder", "cancel"]) {
  test(`${operation} retries preserve identity and successful completion keeps its side effects`, async (t) => {
    const page = await openScreen(t);
    await page.evaluate(operation => {
      const fixture = (window as any).fixture;
      fixture.failure = true;
      if (operation === "reopen") fixture.update({ status: "completed" });
      if (operation === "cancel") {
        fixture.reminders = [{ id: "reminder:test", accountId: "test", ownerUserId: "test", targetId: "task:edit", targetType: "task", title: "待办提醒", body: "Original title", fireAt: "2026-09-08T00:00:00.000Z", timeZone: "Asia/Tokyo", channels: ["in_app"], status: "scheduled", createdBy: "user", createdAt: "2026-09-07T00:00:00.000Z", updatedAt: "2026-09-07T00:00:00.000Z" }];
        fixture.update({});
      }
    }, operation);
    if (["reminder", "cancel"].includes(operation)) await page.getByRole("button", { name: "提醒", exact: true }).click();
    const action = operation === "complete" ? page.getByRole("checkbox", { name: "完成：Original title", exact: true })
      : operation === "reopen" ? page.getByRole("checkbox", { name: "恢复：Original title", exact: true })
      : operation === "delete" ? page.getByRole("button", { name: "删除待办", exact: true })
      : page.getByText(operation === "reminder" ? "1 小时后" : "取消", { exact: true });
    await action.dispatchEvent("click");
    if (operation === "delete") await page.getByRole("button", { name: "确认删除", exact: true }).click();
    await page.getByRole("alert").filter({ hasText: "操作未完成，请重试。" }).first().waitFor();
    await page.evaluate(() => { (window as any).fixture.failure = false; });
    await action.dispatchEvent("click");
    if (operation === "delete") await page.getByRole("button", { name: "确认删除", exact: true }).click();
    await page.waitForFunction(() => (window as any).fixture.notifications === 1);
    const snapshot = await page.evaluate(() => {
      const { requests, refreshes, navigation } = (window as any).fixture;
      return { requests, refreshes, navigation };
    });
    assert.equal(snapshot.requests.length, 2);
    assert.equal(snapshot.requests[0].body.idempotencyKey, snapshot.requests[1].body.idempotencyKey);
    const request = snapshot.requests[1];
    assert.equal(request.method, operation === "delete" ? "DELETE" : operation === "reminder" ? "POST" : "PATCH");
    assert.equal(request.path, operation === "reminder" ? "/api/reminders" : operation === "cancel" ? "/api/reminders/reminder%3Atest" : "/api/tasks/task%3Aedit");
    if (["complete", "reopen", "cancel"].includes(operation)) assert.equal(request.body.action, operation);
    if (operation === "reminder") {
      assert.deepEqual(request.body.channels, ["in_app"]);
      assert.equal(request.body.targetId, "task:edit");
      assert.equal(request.body.deepLink, "/tasks/task%3Aedit");
      assert.equal(request.body.body, "Original title");
    }
    assert.deepEqual(snapshot.navigation, operation === "delete" ? ["/task?seg=todo&view=all"] : []);
    assert.equal(snapshot.refreshes, operation === "delete" ? 0 : ["reminder", "cancel"].includes(operation) ? 1 : 2);
  });
}

// 0126 Simulator regression: typing a note and tapping Back unmounted the screen
// before the blur save ran, so the note was silently lost.
test("leaving with an unsaved note saves it first, then leaves", async (t) => {
  const page = await openScreen(t);
  await page.getByRole("textbox", { name: "备注", exact: true }).fill("Typed right before leaving");
  assert.equal(await page.evaluate(() => (window as any).fixture.leave()), true, "leaving waits for the save");
  await page.waitForFunction(() => (window as any).fixture.dispatched.length === 1);
  const requests = await page.evaluate(() => (window as any).fixture.requests);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "PATCH");
  assert.equal(requests[0].body.patch.notes, "Typed right before leaving");
  assert.equal(requests[0].body.expectedUpdatedAt, "2026-09-07T00:00:00.000Z");
});

test("a failed save on leaving keeps the user on the task with the draft and a visible error", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.failure = true; });
  const notes = page.getByRole("textbox", { name: "备注", exact: true });
  await notes.fill("Keep this draft");
  await page.evaluate(() => (window as any).fixture.leave());
  await page.getByText("操作未完成，请重试。", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.dispatched), []);
  assert.equal(await notes.inputValue(), "Keep this draft");
  await page.evaluate(() => { (window as any).fixture.failure = false; (window as any).fixture.leave(); });
  await page.waitForFunction(() => (window as any).fixture.dispatched.length === 1);
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.at(-1).body.patch.notes), "Keep this draft");
});

test("after a failed save on leaving, leaving again with the same draft is not blocked", async (t) => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.failure = true; });
  await page.getByRole("textbox", { name: "备注", exact: true }).fill("Offline draft");
  await page.evaluate(() => (window as any).fixture.leave());
  await page.getByText("操作未完成，请重试。", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => (window as any).fixture.leave()), false, "the user already saw the failure and can leave");
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 1);
  assert.equal(await page.evaluate(() => (window as any).fixture.dispatched.length), 1);
});

test("leaving a clean task does not write or wait", async (t) => {
  const page = await openScreen(t);
  assert.equal(await page.evaluate(() => (window as any).fixture.leave()), false);
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 0);
  assert.equal(await page.evaluate(() => (window as any).fixture.dispatched.length), 1);
});

test("NS detail is read-only until Edit, and completion keeps the existing task mutation", async t => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  await page.goto(`${url}?detail=1&lang=ja`);
  await page.getByTestId("ns-task-detail").waitFor();
  await page.getByText("Original title", { exact: true }).waitFor();
  assert.equal(await page.getByRole("textbox", { name: "タスク名" }).count(), 0);
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.requests), []);
  await page.getByTestId("ns-task-detail-edit").click();
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.navigation.at(-1)), { pathname: "/tasks/[id]", params: { id: "task:edit", edit: "1" } });
  await page.getByTestId("ns-task-detail-complete").click();
  await page.waitForFunction(() => (window as any).fixture.requests.length === 1);
  const request = await page.evaluate(() => (window as any).fixture.requests[0]);
  assert.equal(request.method, "PATCH");
  assert.equal(request.body.action, "complete");
});

test("NS delete sheet never writes until the explicit confirm and preserves the version guard", async t => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  await page.goto(`${url}?detail=1&lang=ja`);
  await page.getByTestId("ns-task-detail-delete").click();
  await page.getByTestId("ns-task-detail-delete-sheet").waitFor();
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.requests), []);
  await page.getByTestId("ns-task-detail-confirm-delete").click();
  await page.waitForFunction(() => (window as any).fixture.requests.length === 1);
  const request = await page.evaluate(() => (window as any).fixture.requests[0]);
  assert.equal(request.method, "DELETE");
  assert.equal(request.body.expectedUpdatedAt, "2026-09-07T00:00:00.000Z");
});
