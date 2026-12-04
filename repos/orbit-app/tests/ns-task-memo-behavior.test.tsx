import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "esbuild";
import type { Browser } from "playwright";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const boundary: Plugin = {
  name: "memo-device-and-network",
  setup(plugin) {
    plugin.onResolve({ filter: /^react-native-safe-area-context$/ }, () => ({ path: process.cwd() + "/tests/helpers/stubs/react-native-safe-area-context.js" }));
    plugin.onResolve({ filter: /^(expo-router|expo-crypto)$|notes-source$|\/(useApiResource|useOrbitApiClient|useLocalContacts|useLocalEventDay|useNoteContactSummaries|note-draft-storage)$/ }, () =>
      ({ path: "fixture", namespace: "memo-behavior" }));
    plugin.onLoad({ filter: /^fixture$/, namespace: "memo-behavior" }, () => ({
      loader: "js",
      contents: `
        const data = window.uiFixture;
        let id = 0; export const randomUUID = () => "memo-test-" + ++id;

        window.memoEvidence = { writes: [], nav: [], filters: [] };
        const evidence = window.memoEvidence;
        const router = { push(href) { evidence.nav.push(href); }, replace(href) { evidence.nav.push(href); }, back() { evidence.nav.push("back"); }, canGoBack: () => true };
        export const useRouter = () => router;
        export const useLocalSearchParams = () => data.params ?? {};
        export const usePathname = () => data.view === "list" ? "/task" : "/notes/new";
        export const useFocusEffect = () => {};
        export const useLocalContacts = () => ({ rows: [] });
        export const useLocalEventDay = () => ({ records: { events: [] } });
        export const useNoteContactSummaries = () => new Map(data.params?.contactId ? [[data.params.contactId, {name: "三浦 葵"}]] : []);
        export const useApiResource = () => ({ kind: "success", data: { events: [] } });
        export const noteDraftStorage = { load: async () => null, save: async () => {}, clear: async () => {} };
        const client = { async post(path, options) {
          if (path === "/api/contacts/search") return {success: true, status: 200, data: {contacts: [{id:"p1",displayName:"三浦 葵",organization:"Orbit"}]}};
          const body = options.body;
          evidence.writes.push(body);
          return { success: true, status: 201, data: { note: {
            id: "note:created", accountId: "actor", ownerUserId: "actor", ...body, version: 1,
            contactIds: [...new Set([...body.manualContactIds, ...body.mentions.map(m=>m.contactId)])],
            createdAt: "2026-11-29T00:00:00.000Z", updatedAt: "2026-11-29T00:00:00.000Z"
          } } };
        } };
        export const useOrbitApiClient = () => client;
        export const useNoteDetailSource = () => ({ note: null });

        export const useNotesWriteStatus = () => ({ offline: false, confirmSaved: async () => true });
        export const useNotesListSource = input => {
          evidence.filters.push({ q: input.q, kind: input.noteKind });
          return { notes: [], total: 0, loading: false, hasMore: false, refresh() {} };
        };
      `,
    }));
  },
};

let browser: Browser;
let script: string;
test.before(async () => {
  script = await bundleScenarios(`
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
    import { createTranslator } from "./src/i18n/messages";
    import { NsNewMemoScreen } from "./src/ns/pages/task-memo/NsMemoEditScreen";
    import { NsMemoListScreen } from "./src/ns/pages/task-memo/NsMemoListScreen";
    const locale = { language: "ja", t: createTranslator("ja") };
    createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}>{
      window.uiFixture.view === "list" ? <NsMemoListScreen actorId="actor" scopeKey="test" />
        : <NsNewMemoScreen actorId="actor" scopeKey="test" />
    }</OrbitLocaleContext.Provider>);
  `, [boundary]);
  browser = await launch();
});
test.after(async () => browser?.close());

test("a typed person can be linked, used for the plan, and saved with the real validated payload", async t => {
  const page = await openScenario(browser, script, { view: "new" });
  t.after(() => page.close());
  await page.getByRole("textbox", { name: "本文", exact: true }).fill("打ち合わせ @三浦");
  await page.getByRole("button", { name: "三浦 葵", exact: true }).click();
  await page.getByRole("switch", { name: "プランの話せたに使う" }).click();
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.waitForFunction(() => (window as any).memoEvidence.nav.length > 0);
  const { writes, nav } = await page.evaluate(() => (window as any).memoEvidence);
  assert.deepEqual(nav, ["/notes/note%3Acreated"]);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].noteKind, "meeting");
  assert.equal(writes[0].usedForPlan, true);
  assert.equal(writes[0].mentions[0].contactId, "p1");
  assert.equal(writes[0].mentions[0].displayText, "@三浦 葵");
});

test("removing the prefilled person disables plan use without discarding the memo", async t => {
  const page = await openScenario(browser, script, { view: "new", params: { contactId: "p1", contactName: "三浦 葵" } });
  t.after(() => page.close());
  await page.getByRole("textbox", { name: "本文", exact: true }).fill("打ち合わせ");
  await page.getByRole("switch", { name: "プランの話せたに使う" }).click();
  await page.getByRole("button", { name: "関連する人「三浦 葵」を削除" }).click();
  assert.equal(await page.getByRole("switch", { name: "プランの話せたに使う" }).getAttribute("aria-disabled"), "true");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.waitForFunction(() => (window as any).memoEvidence.writes.length === 1);
  const [write] = await page.evaluate(() => (window as any).memoEvidence.writes);
  assert.equal(write.usedForPlan, false);
  assert.deepEqual(write.manualContactIds, []);
  assert.equal(write.body, "打ち合わせ");
});

test("the memo filter forwards query and type to the notes source", async t => {
  const page = await openScenario(browser, script, { view: "list" });
  t.after(() => page.close());
  await page.getByRole("textbox", { name: "メモを検索" }).fill("相談");
  await page.getByRole("button", { name: "絞り込み" }).click();
  await page.getByRole("checkbox", { name: "面談", exact: true }).click();
  await page.waitForFunction(() => (window as any).memoEvidence.filters.some((value: any) => value.q === "相談" && value.kind === "meeting"));
});
