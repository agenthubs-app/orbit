import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "esbuild";
import type { Browser, Page } from "playwright";

import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const boundaries: Plugin = {
  name: "settings-help-boundaries",
  setup(plugin) {
    plugin.onResolve({ filter: /^expo-router$|\/(AuthSessionProvider|support)$/ }, ({ path }) => ({
      path, namespace: "settings-help",
    }));
    plugin.onLoad({ filter: /.*/, namespace: "settings-help" }, () => ({
      loader: "js",
      contents: `
        const record = href => window.actions.push(href);
        export const Redirect = ({ href }) => { record(href); return null; };
        export const useRouter = () => ({ push: record, replace: record, back: () => record("back"), canGoBack: () => true });
        export const useOrbitAuthSession = () => ({ ready: true, signedIn: window.uiFixture.signedIn });
        export const supportEmail = window.uiFixture.supportEmail ?? null;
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
    import { Linking } from "react-native";
    import { SafeAreaProvider } from "react-native-safe-area-context";
    import SettingsHelpRoute from "./app/settings/help";
    window.actions = [];
    Linking.openURL = async href => { window.actions.push(href); };
    createRoot(document.getElementById("root")).render(
      <SafeAreaProvider initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}><SettingsHelpRoute /></SafeAreaProvider>
    );
  `, [boundaries]);
  browser = await launch();
});
test.after(async () => browser?.close());

function actions(page: Page) {
  return page.evaluate(() => (window as unknown as { actions: string[] }).actions);
}

test("signed-out settings help still redirects to public help", async t => {
  const page = await openScenario(browser, script, { signedIn: false });
  t.after(() => page.close());
  assert.deepEqual(await actions(page), ["/help"]);
  assert.equal(await page.getByTestId("ns-settings-help").count(), 0);
});

test("signed-in settings help filters expanded FAQ and opens settings legal pages", async t => {
  const page = await openScenario(browser, script, { signedIn: true });
  t.after(() => page.close());
  const help = page.getByTestId("ns-settings-help");
  await help.getByText("3件", { exact: true }).waitFor({ timeout: 1500 });
  assert.equal(await help.getByText("件名・相手・日時のみです。本文は読みません。").count(), 1);
  const search = help.getByLabel("質問を入力（例：名刺）");
  await search.fill("metadata");
  await help.getByText("1件", { exact: true }).waitFor();
  assert.equal(await help.getByText("メールは自動で送信されますか？").count(), 0);
  assert.equal(await help.getByText("件名・相手・日時のみです。本文は読みません。").count(), 1);
  await search.fill("請求書");
  await help.getByText("一致する質問はありません", { exact: true }).waitFor();
  await help.getByText("準備中 · 今はこの画面から送信できません。").waitFor();
  assert.equal(await help.getByRole("button", { name: "メールアプリを開く" }).count(), 0);
  await help.getByRole("link", { name: "利用規約" }).click();
  await help.getByRole("link", { name: "プライバシー" }).click();
  await help.getByTestId("ns-nav-back").click();
  assert.deepEqual(await actions(page), ["/settings/terms", "/settings/privacy", "back"]);
});

test("settings help uses the configured support address for the mail action", async t => {
  const page = await openScenario(browser, script, { signedIn: true, supportEmail: "help@example.test" });
  t.after(() => page.close());
  await page.getByRole("button", { name: "メールアプリを開く" }).click({ timeout: 1500 });
  assert.equal(await page.getByText("準備中 · 今はこの画面から送信できません。").count(), 0);
  assert.deepEqual(await actions(page), ["mailto:help@example.test"]);
});
