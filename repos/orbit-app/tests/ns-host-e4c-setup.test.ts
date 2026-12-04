import assert from "node:assert/strict";
import test from "node:test";
import type { Browser, Page } from "playwright";
import { consoleFixture } from "../fixtures/ns-host-console-mobile";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const event = {
  ...consoleFixture(47).data.event, eventId: "host-setup-1", lifecycle: "published", status: "upcoming",
  capabilities: ["experience.configure", "experience.publish", "event.edit"], appliedCount: 0, version: 7, sample: undefined,
};
const setup = {
  event, formPublished: true, description: "Previous description", questions: [], capacity: 60,
  registrationClosesAt: "2025-12-06T08:00:00Z", admissionMode: "review", wechatAutoAdmit: true,
  applyPath: "/e/nicchu-vol5", unpublishedChanges: 0, savedAt: null, suggestion: null, notices: [],
  hostNote: null, revision: 9,
};

const stubs = `
import { View } from "react-native";
const f = window.uiFixture;
f.calls = []; f.changed = 0;
let current = f.setup;
const navigation = { dispatch(action) { f.dispatched = action; } };
export const useNavigation = () => navigation;
export const usePreventRemove = (blocked, onRemove) => { f.back = () => blocked ? onRemove({ data: { action: { type: "GO_BACK" } } }) : navigation.dispatch({ type: "GO_BACK" }); };
export const useOrbitAuthSession = () => ({ actorId: "setup-actor" });
export const useOrbitApiBaseUrl = () => ({ baseUrl: "https://orbit.example.test", ready: true });
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = View;
export const useRouter = () => ({ push() {}, canGoBack: () => false });
export const setStringAsync = async () => {};
const client = {};
for (const method of ["get", "post", "patch", "put"]) client[method] = async (path, options) => {
  f.calls.push({ method, path, body: options?.body });
  const base = "/api/host/events/" + current.event.eventId;
  if (path === base + "/setup" && method === "get") return { success: true, data: current };
  if (path === base && method === "get") return { success: true, data: current.event };
  if (path === base + "/publish" && method === "post") {
    if (options.body.expectedVersion !== current.event.version) throw new Error("Incorrect draft event version");
    current = { ...current, event: { ...current.event, lifecycle: "published", status: "upcoming", version: current.event.version + 1 } };
    return { success: true, data: { event: current.event, changePreview: null, notified: 0 } };
  }

  if (path === base + "/setup" && method === "put") {
    if (f.conflict) return { success: false, status: 409, error: { context: { reason: "VERSION_CONFLICT" } } };
    if (f.delayFirstSave && !f.firstSaveStarted) {
      f.firstSaveStarted = true;
      await new Promise(resolve => setTimeout(resolve, f.delayFirstSave));
    }

    current = { ...current, ...options.body, revision: current.revision + 1, unpublishedChanges: 1 };
    if (f.bumpContactOnDraftSave) {
      current = { ...current, event: { ...current.event, version: current.event.version + 1,
        contact: { wechatId: "other-host", lineId: null, note: null } } };
      f.receivedCompetingEdit = true;
    }
    return { success: true, data: current };
  }
  if (path === base + "/setup/publish" && method === "post") {
    current = { ...current, formPublished: true, revision: current.revision + 1, unpublishedChanges: 0 };
    return { success: true, data: current };
  }
  if (path === base + "/setup/host-note" && method === "put") {
    current = { ...current, hostNote: options.body.hostNote };
    return { success: true, data: current };
  }
  if (path === base && method === "patch") {
    if (options.body.expectedVersion !== current.event.version) return { success: false, status: 409, error: { context: { reason: "VERSION_CONFLICT" } } };
    current = { ...current, event: { ...current.event, contact: options.body.contact, version: current.event.version + 1 } };
    return { success: true, data: { event: current.event, changePreview: null, notified: 0 } };
  }
  throw new Error("Unexpected request " + method + " " + path);
};
export const useOrbitApiClient = () => client;
`;

let browser: Browser;
let script: string;
test.before(async () => {
  script = await bundleScenarios(`
import { createRoot } from "react-dom/client";
import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
import { createTranslator } from "./src/i18n/messages";
import { UiPortalHost } from "./src/components/ui/Portal";
import { UiFeedbackHost } from "./src/components/ui/feedback-host";

import { ToastProvider } from "./src/components/ui/Toast";
import { NsHostSetupScreen } from "./src/ns/pages/host-setup/NsHostSetupScreen";
const f = window.uiFixture;
const locale = { language: "ja", t: createTranslator("ja") };
createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}><UiPortalHost><ToastProvider>
  <NsHostSetupScreen id={f.setup.event.eventId} when="" nav={{ backLabel: f.setup.event.title, onBack: () => {} }}
    changed={() => { f.changed++; }} />
  <UiFeedbackHost />

</ToastProvider></UiPortalHost></OrbitLocaleContext.Provider>);
`, [{
    name: "e4c-setup-transport",
    setup(plugin) {
      plugin.onResolve({ filter: /^(expo-router(?:\/react-navigation)?|expo-clipboard|react-native-safe-area-context|.*\/(useOrbitApiClient|ApiBaseUrlProvider|AuthSessionProvider))$/ },
        () => ({ path: "state", namespace: "e4c-setup" }));
      plugin.onLoad({ filter: /.*/, namespace: "e4c-setup" }, () => ({ contents: stubs, loader: "jsx", resolveDir: process.cwd() }));
    },
  }]);
  browser = await launch();
});
test.after(async () => { await browser?.close(); });

const writes = (page: Page) => page.evaluate(() => {
  const state = Reflect.get(window, "uiFixture");
  return state.calls.filter((call: { method: string }) => call.method !== "get");
});

test("publishing registration settings saves with the loaded revision and publishes with the save receipt", async t => {
  const page = await openScenario(browser, script, { setup });
  t.after(() => page.close());
  await page.getByLabel("説明文", { exact: true }).fill("Changed description");
  await page.getByTestId("host-setup-publish").click();
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").changed === 1);
  const base = "/api/host/events/host-setup-1/setup";
  assert.deepEqual(await writes(page), [
    { method: "put", path: base, body: { expectedRevision: 9, description: "Changed description", questions: [],
      capacity: 60, registrationClosesAt: "2025-12-06T08:00:00Z", admissionMode: "review", wechatAutoAdmit: true } },
    { method: "post", path: base + "/publish", body: { expectedRevision: 10 } },
  ]);
});

test("a 409 keeps the typed description and prevents publication until a reload", async t => {
  const page = await openScenario(browser, script, { setup, conflict: true });
  t.after(() => page.close());
  await page.getByLabel("説明文", { exact: true }).fill("Unsaved draft");
  await page.getByTestId("host-setup-publish").click();
  await page.getByRole("button", { name: "再読み込み", exact: true }).waitFor();
  await page.getByText("Unsaved draft", { exact: true }).first().waitFor();
  assert.equal(await page.getByTestId("host-setup-publish").count(), 0);
  assert.deepEqual((await writes(page)).map((call: { method: string }) => call.method), ["put"]);
});

test("editing organizer contact details sends the E3b event PATCH with the loaded event version", async t => {
  const page = await openScenario(browser, script, { setup });
  t.after(() => page.close());
  await page.getByTestId("host-setup-edit-contact").click();
  await page.getByRole("textbox", { name: "WeChat ID", exact: true }).fill("event-host");
  await page.getByTestId("host-setup-details-save").click();
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").changed === 1);
  assert.deepEqual(await writes(page), [
    { method: "patch", path: "/api/host/events/host-setup-1",
      body: { expectedVersion: 7, contact: { wechatId: "event-host", lineId: null, note: null } } },
  ]);
});

test("editing the organizer note uses the separate notice endpoint and keeps the form draft", async t => {
  const page = await openScenario(browser, script, { setup });
  t.after(() => page.close());
  await page.getByTestId("host-setup-edit-note").click();
  await page.getByTestId("host-setup-note").fill("Doors open at 18:00");
  await page.getByTestId("host-setup-save-note").click();
  await page.getByText("Doors open at 18:00", { exact: true }).waitFor();
  await page.getByTestId("host-setup-description").fill("Changed form");
  await page.getByTestId("host-setup-publish").click();
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").changed === 1);
  const base = "/api/host/events/host-setup-1/setup";
  assert.deepEqual(await writes(page), [
    { method: "put", path: base + "/host-note", body: { hostNote: "Doors open at 18:00" } },
    { method: "put", path: base, body: { expectedRevision: 9, description: "Changed form", questions: [],
      capacity: 60, registrationClosesAt: "2025-12-06T08:00:00Z", admissionMode: "review", wechatAutoAdmit: true } },
    { method: "post", path: base + "/publish", body: { expectedRevision: 10 } },
  ]);
});

test("the first publication opens the event and the form even with no registration questions", async t => {
  const page = await openScenario(browser, script, { setup: {
    ...setup, formPublished: false, event: { ...setup.event, lifecycle: "draft", status: "draft" },
  } });
  t.after(() => page.close());
  await page.getByTestId("host-setup-description").fill("Draft event description");
  await page.getByTestId("host-setup-publish").click();
  await page.getByText("イベントを公開しますか？", { exact: true }).waitFor();
  await page.getByRole("button", { name: "公開する", exact: true }).last().click();
  await page.getByRole("button", { name: "変更を公開", exact: true }).waitFor({ timeout: 5000 });
  const base = "/api/host/events/host-setup-1";
  const calls = await writes(page);
  assert.deepEqual(calls.map((call: { path: string }) => call.path), [base + "/setup", base + "/publish", base + "/setup/publish"]);
  assert.deepEqual(calls[1].body, { expectedVersion: 7 });
  assert.deepEqual(calls[2].body, { expectedRevision: 10 });
});

test("an autosave in flight does not strand newer edits", async t => {
  const page = await openScenario(browser, script, { setup, delayFirstSave: 2250 });
  t.after(() => page.close());
  const description = page.getByTestId("host-setup-description");
  await description.fill("First edit");
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").firstSaveStarted);
  await description.fill("Second edit while saving");
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").calls.filter(
    (call: { method: string }) => call.method === "put").length === 2, undefined, { timeout: 6500 });
  const [first, second] = await writes(page);
  assert.equal(first.body.expectedRevision, 9);
  assert.equal(second.body.expectedRevision, 10);
  assert.equal(second.body.description, "Second edit while saving");
});

test("an existing registration form with applicants asks before publication", async t => {
  const page = await openScenario(browser, script, { setup: { ...setup, event: { ...setup.event, appliedCount: 2 } } });
  t.after(() => page.close());
  await page.getByTestId("host-setup-description").fill("Revised instructions");
  await page.getByTestId("host-setup-publish").click();
  await page.getByText("変更を公開しますか？", { exact: true }).waitFor();
  assert.deepEqual(await writes(page), []);
  await page.getByRole("button", { name: "変更を公開", exact: true }).last().click();
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").changed === 1);
});

test("native back saves the in-progress draft before dispatching the route removal", async t => {
  const page = await openScenario(browser, script, { setup });
  t.after(() => page.close());
  await page.getByTestId("host-setup-description").fill("Edited before the native gesture");
  await page.evaluate(() => Reflect.get(window, "uiFixture").back());
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").dispatched?.type === "GO_BACK");
  const [write] = await writes(page);
  assert.equal(write.body.expectedRevision, 9);
  assert.equal(write.body.description, "Edited before the native gesture");
});

test("a details editor uses the event version it opened with and preserves the conflicting input", async t => {
  const page = await openScenario(browser, script, { setup, delayFirstSave: 1800, bumpContactOnDraftSave: true });
  t.after(() => page.close());
  await page.getByTestId("host-setup-description").fill("Start the form autosave");
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").firstSaveStarted);
  await page.getByTestId("host-setup-edit-contact").click();
  const wechat = page.getByRole("textbox", { name: "WeChat ID", exact: true });
  await wechat.fill("my-contact-edit");
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").receivedCompetingEdit);
  await page.getByTestId("host-setup-details-save").click();
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").calls.some((call: { method: string }) => call.method === "patch"));
  const patch = (await writes(page)).find((call: { method: string }) => call.method === "patch");
  assert.equal(patch.body.expectedVersion, 7);
  assert.equal(await wechat.inputValue(), "my-contact-edit");
});
