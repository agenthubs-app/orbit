import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "esbuild";
import type { Browser } from "playwright";

import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const calendarBoundary: Plugin = {
  name: "calendar-failure-boundary",
  setup(plugin) {
    plugin.onResolve({ filter: /^expo-router$|\/(AuthSessionProvider|ApiBaseUrlProvider|OrbitTimeZoneProvider|schedule-calendar-source|useCalendarExternalEvents|useCalendarMeetings|Toast|useOrbitApiClient|usePageCopySession|personal-schedule-source|MeetingProposalSheet)$/ }, args => ({ path: args.path, namespace: "calendar-failure" }));
    plugin.onResolve({ filter: /^react-native-safe-area-context$/ }, () => ({ path: process.cwd() + "/tests/helpers/stubs/react-native-safe-area-context.js" }));
    plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: "native", namespace: "calendar-refresh" }));
    plugin.onLoad({ filter: /.*/, namespace: "calendar-refresh" }, () => ({ contents: `import React from 'react';import * as R from 'react-native-web';export * from 'react-native-web';export const findNodeHandle=()=>null;export const ScrollView=React.forwardRef(({refreshControl,...p},ref)=>{if(refreshControl)window.refreshControl=refreshControl.props;return <R.ScrollView {...p} ref={ref}/>;});`, loader: "tsx", resolveDir: process.cwd() }));
    plugin.onLoad({ filter: /.*/, namespace: "calendar-failure" }, args => {
      const name = args.path.split("/").at(-1);
      if (name === "Toast") return { contents: "export const useToast=()=>({error(){}});", loader: "js", resolveDir: process.cwd() };
      if (name === "useOrbitApiClient") return { contents: "import {useMemo} from 'react';export const useOrbitApiClient=()=>useMemo(()=>({get:async()=>({success:false,status:404,error:{code:'NOT_FOUND'}})}),[]);", loader: "js", resolveDir: process.cwd() };
      if (name === "usePageCopySession") return { contents: "import {useCallback} from 'react';export const usePageCopySession=()=>({whenReady:useCallback(async()=>null,[])});", loader: "js", resolveDir: process.cwd() };
      if (name === "personal-schedule-source") return { contents: "export const usePersonalScheduleItem=()=>({item:null});export const usePersonalScheduleWriteStatus=()=>({offline:false});", loader: "js", resolveDir: process.cwd() };
      if (name === "MeetingProposalSheet") return { contents: "export const MeetingProposalSheet=()=>null;", loader: "js", resolveDir: process.cwd() };

      if (name === "expo-router") return { contents: "export const useGlobalSearchParams = () => ({}); export const useRouter = () => ({ push() {},setParams(){},canGoBack:()=>false,replace(){},back(){} });", loader: "js", resolveDir: process.cwd() };
      if (name === "AuthSessionProvider") return { contents: "export const useOrbitAuthSession = () => ({ ready: true, signedIn: true, actorId: 'actor-1' });", loader: "js", resolveDir: process.cwd() };
      if (name === "ApiBaseUrlProvider") return { contents: "export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: 'https://orbit.example' });", loader: "js", resolveDir: process.cwd() };
      if (name === "OrbitTimeZoneProvider") return { contents: "export const useOrbitTimeZone = () => ({ timeZone: 'Asia/Tokyo' });", loader: "js", resolveDir: process.cwd() };
      if (name === "schedule-calendar-source") return { contents: `export const useScheduleCalendarSource = () => { const part = { kind: "failure", data: null, message: window.uiFixture.message }; return { tasks: part, events: part, scheduleItems: part, refreshing: false, offline: null, refresh() {} }; };`, loader: "js", resolveDir: process.cwd() };
      if (name === "useCalendarExternalEvents") return { contents: "export const useCalendarExternalEvents = () => ({ view: null, refreshing: false, refresh() {} });", loader: "js", resolveDir: process.cwd() };
      if (name === "useCalendarMeetings") return { contents: "export const useCalendarMeetings = () => ({ part: { kind: 'loading', data: null, message: '' }, copy: null, refreshing: false, refresh() {} });", loader: "js", resolveDir: process.cwd() };
      return { contents: "import React from 'react'; import { View } from 'react-native'; export const AppScreen = ({ children }) => <View>{children}</View>;", loader: "jsx", resolveDir: process.cwd() };
    });
  },
};

let browser: Browser;
let script: string;

test.before(async () => {
  script = await bundleScenarios(`
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { NsTaskCalendarScreen } from "./src/ns/pages/task-calendar/NsTaskCalendarScreen";
    import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
    import { createTranslator } from "./src/i18n/messages";
    const language = "ja";
    const locale = { choice: language, deviceLanguage: language, error: null, language, preference: { mode: "manual", language, updatedAt: null }, retryLanguageSave: async () => {}, setLanguage: async () => {}, source: "account", syncState: "idle", t: createTranslator(language) };
    createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}><NsTaskCalendarScreen /></OrbitLocaleContext.Provider>);
  `, [calendarBoundary]);
  browser = await launch();
});

test.after(async () => { await browser?.close(); });

test("Japanese calendar failure cards do not expose a Chinese server error", async t => {
  const page = await openScenario(browser, script, { message: "认证失败，请重试。" });
  t.after(() => page.close());
  page.setDefaultTimeout(2500);
  await page.getByText("予定を読み込めませんでした", { exact: true }).waitFor();
  const visible = await page.locator("body").innerText();
  assert.doesNotMatch(visible, /认证失败/u);
  assert.match(visible, /予定を読み込めませんでした/u);
});

test("Japanese calendar failure cards translate a mirror error code", async t => {
  const page = await openScenario(browser, script, { message: "sync.failure" });
  t.after(() => page.close());
  page.setDefaultTimeout(2500);
  await page.getByText("予定を読み込めませんでした", { exact: true }).waitFor();
  const visible = await page.locator("body").innerText();
  assert.doesNotMatch(visible, /sync\.failure/u);
  assert.match(visible, /予定を読み込めませんでした/u);
});
