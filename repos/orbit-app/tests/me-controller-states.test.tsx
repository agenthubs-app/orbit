import assert from "node:assert/strict";
import test from "node:test";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

async function accountControllerScript(screen: "Iorbit" | "Suggestions" | "LegacySuggestions" | "Integrations" | "MyPage" = "Iorbit") {
  const [component, path] = {
    Iorbit: ["AccountIorbitScreen", "./src/account/AccountIorbitScreen"],
    Suggestions: ["NsSuggestionsScreen", "./src/ns/pages/network-add/NsSuggestionsScreen"],
    LegacySuggestions: ["AccountSuggestionsScreen", "./tests/fixtures/legacy-me/AccountSuggestionsScreen"],
    Integrations: ["NsIntegrationsScreen", "./src/ns/pages/settings/NsSettingsScreens"],
    MyPage: ["MyPageScreen", "./tests/fixtures/legacy-me/MyPageScreen"],
  }[screen];
  return bundleScenarios(`
    import React from "react"; import {createRoot} from "react-dom/client"; import {Platform} from "react-native";
    import {${component}} from "${path}";
    if(window.uiFixture.native)Platform.OS="ios";
    const active=()=>true;
    createRoot(document.getElementById("root")).render(<${component} scopeKey="test" isScopeCurrent={active}/>);
  `, [{ name: "r18a-controller-boundaries", setup(plugin) {
    // AG14: the memory part opens a bottom sheet, which reads the safe-area insets (the shared test stand-in).
    plugin.onResolve({ filter: /^zod$/ }, () => ({ path: require.resolve("zod") }));
    plugin.onResolve({ filter: /^react-native-safe-area-context$/ }, () => ({ path: `${process.cwd()}/tests/helpers/stubs/react-native-safe-area-context.js` }));
    plugin.onResolve({ filter: /\/AuthSessionProvider$|\/useAccountEditor$|\/useAccountSettingsApi$|\/useMyPageSummaries$|\/useAccountDesign$|\/useAccountProfile$|\/useOrbitApiClient$|\/ApiBaseUrlProvider$|\/(suggestions|account)-api$|\/AppScreen$|^expo-router$|^expo-(crypto|document-picker|image-picker|file-system|web-browser)$|^@react-native-async-storage\/async-storage$/ }, () => ({ path: "fixture", namespace: "r18a-state" }));
    plugin.onLoad({ filter: /.*/, namespace: "r18a-state" }, () => ({ loader: "jsx", resolveDir: process.cwd(), contents: `
      import React from "react";
      import {UiFeedbackHost} from "./src/components/ui/feedback-host";
      import {demoAccountProfiles} from "../orbits/shared/mock/demo-world/account";
      import {accountDesignFixtures} from "./fixtures/account-design";
      const memoryEntry=m=>({appliesTo:[],category:"preference",revision:1,status:"active",structured:null,sourceMessageRef:null,updatedAt:m.createdAt,validFrom:null,validUntil:null,...m});
      const memoryList=ms=>ms?{memories:ms.filter(m=>!(window.memoryDeleteCalls??[]).includes(m.memoryId)).map(memoryEntry),settings:{allowConversationLearning:true,enabled:true,updatedAt:""}}:null;
      const api={memories:async()=>{window.memoryReads=(window.memoryReads??0)+1;if(window.uiFixture.memoryDelete)return memoryList(accountDesignFixtures.memories);if(window.uiFixture.actorSwitch)return memoryList([{memoryId:"old",content:"前のアカウントのメモ",source:"manual",createdAt:"2026-10-01"}]);return window.memoryReads===1?null:memoryList([{memoryId:"m1",content:"再取得したメモ",source:"manual",createdAt:"2026-10-01"}]);},goal:async()=>undefined,semanticAvailable:async()=>false};
      api.list=async()=>window.uiFixture.listFailure?null:[{id:"old-suggestion",status:"pending",sourceKind:"chat",sourceLabel:"会話",createdAt:"2026-10-01",targetProfileField:"role",currentValue:"担当",suggestedValue:"前のアカウントの提案"}];
      api.integrations=async()=>[{provider:"gmail",status:window.gmailRevoked?"revoked":"active",healthStatus:"healthy"},{provider:"google_calendar",status:window.uiFixture.providerConnected?"active":"pending",healthStatus:"not_checked"}];
      api.disconnect=async provider=>{(window.disconnectCalls??=[]).push(provider);window.gmailRevoked=true;return true;};
      api.removeMemory=async id=>{(window.memoryDeleteCalls??=[]).push(id);return true;};
      api.acceptCandidate=async(profile,value)=>{const next=structuredClone(demoAccountProfiles.regular);next.profile.seeking=[value];next.profile.updatedAt="2026-10-08T00:00:00.000Z";next.completeness.card.score=75;next.completeness.card.items.find(item=>item.key==="seeking").done=true;return next;};
      let actor = "a"; const authListeners = new Set();
      window.switchActor = () => { actor = "b"; for(const listener of authListeners) listener(); };
      const subscribeActor = listener => { authListeners.add(listener); return () => authListeners.delete(listener); };
      export function useOrbitAuthSession(){const id=React.useSyncExternalStore(subscribeActor,()=>actor);return {actorId:id,cookieHeader:id,offline:false};}
      const nextApi={...api,memories:()=>new Promise(resolve=>{window.resolveNextMemories=resolve;}),list:()=>new Promise(resolve=>{window.resolveNextSuggestions=resolve;})};
      const state={path:"/api/profile",baseProfile:{id:"p1",displayName:"佐藤",updatedAt:"2026-10-01"},session:{draft:{bio:"紹介"}},copy:null,resource:{kind:"success"},feedback:null,saving:false,offline:false,canSave:false,patch(){},refresh(){},save:async()=>false};
      const designState={...state,path:"/api/profile?design=50"};
      const profileState={path:"/api/profile?design=50",data:demoAccountProfiles.regular,scopeKey:"test",offline:false,copy:null,resource:{kind:"success",refresh(){}}};
      const design={variant:"few",fixtures:{...accountDesignFixtures,seekCandidates:["候補A","候補B"],eventSummary:{hosted:0,active:0,attending:0},unread:{new:0,regular:0}}};
      function useScopedApi(){const[value,setValue]=React.useState(api);window.switchAccountApi=()=>setValue(nextApi);return value;}
      export const useAccountEditor=()=>window.uiFixture.designIorbit?designState:state; export const useAccountSettingsApi=useScopedApi; export const useOrbitApiClient=useScopedApi; export const createAccountSuggestionsApi=client=>client; export const createAccountApi=client=>client; export const accountDestination=path=>path; export const useAccountDesign=()=>window.uiFixture.mypage||window.uiFixture.designIorbit?design:null; export const useAccountProfile=()=>profileState;
      export const useMyPageSummaries=()=>({unread:null,going:null,host:null}); export const useAccountPath=()=>"/api/profile"; export const useOrbitApiBaseUrl=()=>({baseUrl:"http://fixture",ready:true});
      export const AppScreen=({children})=><main>{children}<UiFeedbackHost/></main>; export const useRouter=()=>({push(){}}); export const useLocalSearchParams=()=>({});
      export const randomUUID=()=>"test-mutation"; export class File{}; export const openBrowserAsync=url=>{(window.openedBrowserUrls??=[]).push(url);return new Promise(resolve=>{window.resolveBrowser=resolve;});};
      export const getDocumentAsync=async()=>({canceled:true}); export const requestCameraPermissionsAsync=async()=>({granted:false}); export const requestMediaLibraryPermissionsAsync=requestCameraPermissionsAsync; export const launchCameraAsync=async()=>({canceled:true}); export const launchImageLibraryAsync=launchCameraAsync;
      export default {getItem:async()=>window.uiFixture.semanticOff?"off":null,setItem:async(key,value)=>{window.savedSemantic={key,value};}};
    ` }));
  } }]);
}

test("R18a iOrbit failed memory read offers retry without claiming an empty list", { timeout: 15000 }, async t => {
  const script = await accountControllerScript();
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, script, {}); t.after(() => page.close());
  assert.equal(await page.getByText("覚えていることはまだありません", { exact: true }).count(), 0);
  await page.getByRole("button", { name: "再試行", exact: true }).click({ timeout: 3000 });
  await page.getByText("再取得したメモ", { exact: true }).waitFor({ timeout: 3000 });
  assert.equal(await page.evaluate(() => (window as unknown as { memoryReads: number }).memoryReads), 2);
});

test("R18a iOrbit clears previous-account memories when its scoped API changes", { timeout: 15000 }, async t => {
  const script = await accountControllerScript();
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, script, { actorSwitch: true }); t.after(() => page.close());
  await page.getByText("前のアカウントのメモ", { exact: true }).waitFor({ timeout: 3000 });
  await page.evaluate(() => (window as unknown as { switchAccountApi: () => void }).switchAccountApi());
  await page.waitForFunction(() => Boolean((window as unknown as { resolveNextMemories?: unknown }).resolveNextMemories));
  assert.equal(await page.getByText("前のアカウントのメモ", { exact: true }).count(), 0);
});

test("R18a suggestions never restore previous-account cards after the next scoped read fails", { timeout: 15000 }, async t => {
  const script = await accountControllerScript("Suggestions");
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, script, {}); t.after(() => page.close());
  await page.getByText("前のアカウントの提案", { exact: true }).waitFor({ timeout: 3000 });
  await page.evaluate(() => (window as unknown as { switchAccountApi: () => void }).switchAccountApi());
  await page.waitForFunction(() => Boolean((window as unknown as { resolveNextSuggestions?: unknown }).resolveNextSuggestions));
  await page.evaluate(() => (window as unknown as { resolveNextSuggestions: (value: null) => void }).resolveNextSuggestions(null));
  await page.getByRole("button", { name: "再試行", exact: true }).waitFor({ timeout: 3000 });
  assert.equal(await page.getByText("前のアカウントの提案", { exact: true }).count(), 0);
});

test("R18a failed suggestion reads show retry, not a successful empty queue", { timeout: 15000 }, async t => {
  const script = await accountControllerScript("LegacySuggestions");
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, script, { listFailure: true }); t.after(() => page.close());
  await page.getByRole("button", { name: "再試行", exact: true }).waitFor({ timeout: 3000 });
  assert.equal(await page.getByText("登録内容のちがいを見つけたら、ここに届きます", { exact: true }).count(), 0);
});

test("NS integrations clear the previous account's pending OAuth state", { timeout: 15000 }, async t => {
  const script = await accountControllerScript("Integrations");
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, script, {}); t.after(() => page.close());
  const connect = page.getByRole("button", { name: "接続", exact: true });
  await connect.click({ timeout: 3000 });
  await page.waitForFunction(() => Boolean((window as unknown as { resolveBrowser?: unknown }).resolveBrowser));
  assert.equal(await connect.isDisabled(), true);
  await page.evaluate(() => (window as unknown as { switchActor: () => void }).switchActor());
  await connect.click({ trial: true, timeout: 3000 });
  assert.equal(await connect.isDisabled(), false);
});

test("R18a my-page candidate accept updates completeness without discarding remaining dismissible choices", { timeout: 15000 }, async t => {
  const script = await accountControllerScript("MyPage");
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, script, { mypage: true }); t.after(() => page.close());
  await page.getByRole("button", { name: "候補Aを採用", exact: true }).click({ timeout: 3000 });
  await page.getByText("75%", { exact: true }).waitFor({ timeout: 3000 });
  await page.getByRole("button", { name: "候補Bを見送る", exact: true }).click({ timeout: 3000 });
  assert.equal(await page.getByRole("button", { name: "候補Bを採用", exact: true }).count(), 0);
  await page.getByText("候補A", { exact: true }).waitFor({ timeout: 3000 });
});

test("R18a design iOrbit still restores the actual device semantic-search choice", { timeout: 15000 }, async t => {
  const script = await accountControllerScript();
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, script, { designIorbit: true, semanticOff: true }); t.after(() => page.close());
  const toggle = page.getByRole("switch", { name: "意味検索", exact: true });
  await toggle.click({ timeout: 3000 });
  await page.waitForFunction(() => Boolean((window as unknown as { savedSemantic?: unknown }).savedSemantic));
  assert.deepEqual(await page.evaluate(() => (window as unknown as { savedSemantic: unknown }).savedSemantic), { key: "orbit.search.semantic", value: "on" });
});

test("R18a native connection opens Web settings and rereads provider state on browser return", { timeout: 15000 }, async t => {
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, await accountControllerScript("Integrations"), { native: true }); t.after(() => page.close());
  page.setDefaultTimeout(3000);
  await page.getByText("接続済み", { exact: true }).waitFor();
  await page.getByText("準備中", { exact: true }).waitFor();
  for (const text of ["メールの件名・相手・日時", "メールの本文", "添付ファイル · 予定の本文", "Google 連絡先"]) {
    await page.getByText(text, { exact: true }).first().waitFor();
  }
  for (const text of ["同期の履歴", "最終同期", "下書きを Gmail"]) assert.equal(await page.getByText(text).count(), 0);
  await page.getByRole("button", { name: "接続", exact: true }).click();
  assert.deepEqual(await page.evaluate("window.openedBrowserUrls"), ["http://fixture/app/settings/integrations"]);
  await page.evaluate("window.uiFixture.providerConnected=true;window.resolveBrowser();undefined");
  await page.getByText("接続済み", { exact: true }).nth(1).waitFor();
  assert.equal(await page.getByText("接続済み", { exact: true }).count(), 2);
});

test("R18a actual integration controller requires confirmation before disconnect and refreshes the row", { timeout: 15000 }, async t => {
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, await accountControllerScript("Integrations"), {}); t.after(() => page.close());
  page.setDefaultTimeout(3000);
  const disconnect = page.getByRole("button", { name: "連携を解除", exact: true });
  await disconnect.click();
  const prompt = page.getByText("この連携を解除しますか？", { exact: true });
  await prompt.waitFor();
  assert.deepEqual(await page.evaluate("window.disconnectCalls??[]"), []);
  await page.getByRole("button", { name: "キャンセル", exact: true }).click();
  await prompt.waitFor({ state: "hidden" });
  assert.deepEqual(await page.evaluate("window.disconnectCalls??[]"), []);
  await disconnect.click();
  await prompt.waitFor();
  await disconnect.last().click();
  await page.getByRole("button", { name: "接続", exact: true }).nth(1).waitFor();
  assert.deepEqual(await page.evaluate("window.disconnectCalls"), ["gmail"]);
});

test("R18a actual memory controller confirms deletion and removes only the acknowledged row", { timeout: 15000 }, async t => {
  const browser = await launch(); t.after(() => browser.close());
  const page = await openScenario(browser, await accountControllerScript(), { memoryDelete: true }); t.after(() => page.close());
  page.setDefaultTimeout(3000);
  // AG14 (D9): no delete button on the rows; the row opens the sheet, and deleting is in it.
  assert.equal(await page.getByRole("button", { name: "削除", exact: true }).count(), 0);
  await page.getByTestId("memory-row-demo-memory-1").click();
  await page.getByTestId("memory-sheet-delete").click();
  await page.getByRole("alert").getByText("この記憶を削除しますか？", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate("window.memoryDeleteCalls??[]"), []);
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('[role="alert"]')!).opacity) === 1);
  await page.getByRole("alert").getByRole("button", { name: "削除", exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="memory-row-demo-memory-1"]'));
  assert.deepEqual(await page.evaluate("window.memoryDeleteCalls"), ["demo-memory-1"]);
  assert.equal(await page.getByText("中部の製造業に販路を広げたい", { exact: true }).count(), 0);
  await page.getByText("評価額より、リード投資家の業界理解を重視", { exact: true }).waitFor();
});
