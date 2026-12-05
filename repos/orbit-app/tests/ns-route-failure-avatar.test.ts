import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "esbuild";
import type { Browser } from "playwright";

import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const boundaries: Plugin = {
  name: "failure-avatar-boundaries",
  setup(plugin) {
    plugin.onResolve({ filter: /^expo-router$|\/(AuthSessionProvider|useAccountSignOut)$/ }, ({ path }) => ({
      path, namespace: "failure-avatar",
    }));
    plugin.onLoad({ filter: /.*/, namespace: "failure-avatar" }, () => ({
      loader: "js",
      contents: `
        const record = href => window.actions.push(href);
        export const useRouter = () => ({ push: record, navigate: record, replace: record });
        export const useOrbitAuthSession = () => ({
          actorId: "a1", signedIn: true, user: { name: "佐藤 健", email: "k.sato@example.test" },
        });
        export const useAccountSignOut = () => ({ signOut: () => record("signOut"), busy: false, error: null });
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
    import { SafeAreaProvider } from "react-native-safe-area-context";
    import { UiPortalHost } from "./src/components/ui/Portal";
    import { NsRouteFailureScreen } from "./src/ns/pages/global-states/NsRouteFailureScreen";
    window.actions = [];
    createRoot(document.getElementById("root")).render(
      <SafeAreaProvider initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}><UiPortalHost><NsRouteFailureScreen kind={window.uiFixture.kind} onRetry={() => {}} /></UiPortalHost></SafeAreaProvider>
    );
  `, [boundaries]);
  browser = await launch();
});
test.after(async () => browser?.close());

for (const kind of ["error", "onlineOnly"]) {
  test(`the ${kind} screen avatar opens the account menu before navigating`, async t => {
    const page = await openScenario(browser, script, { kind });
    t.after(() => page.close());
    const actions = () => page.evaluate(() => (window as unknown as { actions: string[] }).actions);
    await page.getByTestId("ns-shell-me").click();
    assert.deepEqual(await actions(), []);
    const menu = page.getByTestId("ns-avatar-menu");
    await menu.getByText("k.sato@example.test").waitFor({ timeout: 1500 });
    await menu.getByRole("button", { name: "設定", exact: true }).click();
    await menu.waitFor({ state: "detached" });
    assert.deepEqual(await actions(), ["/settings"]);
  });
}
