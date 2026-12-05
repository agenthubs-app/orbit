import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "esbuild";
import type { Browser, Page } from "playwright";

import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const boundaries: Plugin = {
  name: "global-states-boundaries",
  setup(plugin) {
    plugin.onResolve({
      filter: /^expo-router$|\/(AuthSessionProvider|useAccountSignOut|useRelationshipInboxBadgeCount|self-avatar)$/,
    }, ({ path }) => ({ path, namespace: "global-states" }));
    plugin.onLoad({ filter: /.*/, namespace: "global-states" }, () => ({
      loader: "js",
      contents: `
        const record = (action) => window.actions.push(action);
        const router = {
          push: record, navigate: record, replace: record,
          canGoBack: () => false, back: () => undefined,
        };
        export const useRouter = () => router;
        export const usePathname = () => window.uiFixture.path ?? "/task";
        export const useLocalSearchParams = () => ({});
        export const Redirect = ({ href }) => { record(href); return null; };
        export const Stack = () => null;
        export const useOrbitAuthSession = () => ({
          actorId: "a1", signedIn: true, user: { id: "a1", name: "佐藤 健", email: "k.sato@example.test" },
        });
        export const useAccountSignOut = () => ({ signOut: () => record("signOut"), busy: false, error: null });
        export const useRelationshipInboxBadgeCount = () => undefined;
        export const useNsSelfAvatar = () => null;
      `,
    }));
  },
};

const entry = `
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { View } from "react-native";
import { ErrorBoundary } from "./app/(app)/_layout";
import { NsFailureCard } from "./src/ns/pages/global-states/NsFailureCard";
import { NsOfflineStateBar } from "./src/ns/pages/global-states/NsStatusBar";
import { NsSlowLoading } from "./src/ns/pages/global-states/NsSlowLoading";
import { NsRouteFailureScreen } from "./src/ns/pages/global-states/NsRouteFailureScreen";
import { NsShellBar } from "./src/ns/NsTabScreen";
import LegacyDeepLinkRoute from "./app/[...legacy]";
import { UiPortalHost } from "./src/components/ui/Portal";
window.actions = [];
const noop = () => undefined;
const record = action => () => window.actions.push(action);
function App() {
  const [status, setStatus] = useState({ offline: false, pending: 0 });
  window.setStatus = setStatus;
  switch (window.uiFixture.screen) {
    case "offline": return <NsOfflineStateBar {...status} />;
    case "loading": return <NsSlowLoading onRetry={record("retryList")} />;
    case "retry": return <View>
      <NsFailureCard kind="retry" title="通知を読み込めませんでした" onRetry={record("notifications")} />
      <NsFailureCard kind="retry" title="イベントを読み込めませんでした" onRetry={record("events")} />
    </View>;
    case "error": return <ErrorBoundary error={new Error("broken screen")} retry={async () => record("retryRoute")()} />;
    case "onlineOnly": return <NsRouteFailureScreen kind="onlineOnly" onRetry={record("probe")} />;
    case "notFound": return <LegacyDeepLinkRoute />;
    default: return <NsShellBar searchLabel="検索" onSearch={noop} inboxLabel="受信箱" inboxUnread={false} onInbox={noop}
      meLabel="マイページ" meInitial="佐" meSeed="user:a1" onMe={noop} />;
  }
}
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};
createRoot(document.getElementById("root")).render(
  <SafeAreaProvider initialMetrics={metrics}><UiPortalHost><App /></UiPortalHost></SafeAreaProvider>
);
`;

let browser: Browser;
let script: string;
test.before(async () => {
  script = await bundleScenarios(entry, [boundaries]);
  browser = await launch();
});
test.after(async () => browser?.close());

async function actions(page: Page) {
  return page.evaluate(() => (window as unknown as { actions: string[] }).actions);
}

test("the offline bar shows the pending count and reports sync for two seconds after replay", async t => {
  const page = await openScenario(browser, script, { screen: "offline" });
  t.after(() => page.close());
  await page.clock.install();
  const setStatus = (status: { offline: boolean; pending: number; syncBlocked?: boolean }) =>
    page.evaluate(value => (window as unknown as { setStatus: (value: unknown) => void }).setStatus(value), status);
  const bar = page.getByTestId("ns-offline-state");
  assert.equal(await bar.count(), 0);
  await setStatus({ offline: true, pending: 2 });
  await bar.getByText("同期待ち 2").waitFor();
  await setStatus({ offline: false, pending: 1 });
  await page.clock.runFor(2200);
  assert.equal(await page.getByText("同期しました").count(), 0);
  await setStatus({ offline: false, pending: 0, syncBlocked: true });
  assert.equal(await page.getByText("同期しました").count(), 0);
  await setStatus({ offline: false, pending: 0 });
  await page.getByText("同期しました").waitFor();
  await page.clock.runFor(2100);
  assert.equal(await bar.count(), 0);
});

test("the list offers a retry after eight seconds and gives the new attempt the full interval", async t => {
  const page = await openScenario(browser, script, { screen: "loading" });
  t.after(() => page.close());
  await page.clock.install();
  const retry = page.getByRole("button", { name: "再試行" });
  await page.clock.runFor(7500);
  assert.equal(await retry.count(), 0);
  await page.clock.runFor(600);
  await page.getByText("読み込みに時間がかかっています").waitFor();
  await retry.click();
  assert.deepEqual(await actions(page), ["retryList"]);
  assert.equal(await retry.count(), 0);
  await page.clock.runFor(8100);
  assert.equal(await retry.count(), 1);
});

test("retry targets only the failed notification card", async t => {
  const page = await openScenario(browser, script, { screen: "retry" });
  t.after(() => page.close());
  await page.getByTestId("ns-failure-retry").filter({ hasText: "通知を読み込めませんでした" })
    .getByRole("button", { name: "再試行" }).click();
  assert.deepEqual(await actions(page), ["notifications"]);
});

test("an unknown legacy link shows 404 with unselected tabs and returns to home", async t => {
  const page = await openScenario(browser, script, { screen: "notFound", path: "/removed-route" });
  t.after(() => page.close());
  await page.getByText("このページは見つかりません").waitFor();
  assert.equal(await page.getByRole("tab", { selected: true }).count(), 0);
  await page.getByRole("button", { name: "ホームへ戻る" }).click();
  assert.deepEqual(await actions(page), ["/home"]);
});

test("the route error retries its segment and the online-only state invokes its connectivity probe", async t => {
  for (const [screen, title, action] of [
    ["error", "データは失われていません。もう一度お試しください。", "retryRoute"],
    ["onlineOnly", "この画面はインターネット接続が必要です", "probe"],
  ]) {
    const page = await openScenario(browser, script, { screen });
    t.after(() => page.close());
    await page.getByText(title!).waitFor();
    await page.getByRole("button", { name: "再試行" }).click();
    assert.deepEqual(await actions(page), [action]);
  }
});

test("the shell avatar opens the account sheet and each row dispatches its own action", async t => {
  const page = await openScenario(browser, script, {});
  t.after(() => page.close());
  for (const label of ["ホームを編集", "設定", "ログアウト"]) {
    await page.getByTestId("ns-shell-me").click();
    const menu = page.getByTestId("ns-avatar-menu");
    await menu.getByText("k.sato@example.test").waitFor();
    await menu.getByRole("button", { name: label }).click();
    await menu.waitFor({ state: "detached" });
  }
  assert.deepEqual(await actions(page), ["/home?edit=1", "/settings", "signOut"]);
});
