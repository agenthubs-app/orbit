import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "esbuild";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const boundaries: Plugin = {
  name: "plan-navigation-test",
  setup(build) {
    build.onResolve({ filter: /^react-native-safe-area-context$/ }, () => ({
      path: process.cwd() + "/tests/helpers/stubs/react-native-safe-area-context.js",
    }));
    build.onResolve({ filter: /ui\/showcase$/ }, () => ({ path: "showcase", namespace: "plan-navigation" }));
    build.onResolve({ filter: /^expo-router$/ }, () => ({ path: "router", namespace: "plan-navigation" }));
    build.onLoad({ filter: /^showcase$/, namespace: "plan-navigation" }, () => ({
      contents: "export const showcaseEnabled = () => true;",
      loader: "js",
    }));
    build.onLoad({ filter: /^router$/, namespace: "plan-navigation" }, () => ({
      contents: `
        export const useRouter = () => ({ push() {}, back() {}, canGoBack: () => false });
        export const useFocusEffect = () => {};
        export const Redirect = () => null;
        export const useLocalSearchParams = () => window.uiFixture.params;
      `,
      loader: "js",
    }));
  },
};

test("Plan back buttons use the compact board path while the stack default stays the same", async (t) => {
  const script = await bundleScenarios(`
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
    import { createTranslator } from "./src/i18n/messages";
    import { NsStackScreen } from "./src/ns/NsStackScreen";
    import Showcase from "./app/showcase/ns/task-plan";
    createRoot(document.getElementById("root")).render(
      <OrbitLocaleContext.Provider value={{ language: "ja", t: createTranslator("ja") }}>
        {window.uiFixture.params.board === "default"
          ? <NsStackScreen nav={{ backLabel: "Back", onBack() {} }}><></></NsStackScreen>
          : <Showcase />}
      </OrbitLocaleContext.Provider>
    );
  `, [boundaries]);
  const browser = await launch();
  t.after(() => browser.close());
  for (const [board,path] of [
    ["default", "m14.5 5.5-6.5 6.5 6.5 6.5"],
    ["22", "m15 6-6 6 6 6"],
    ["25", "m15 6-6 6 6 6"],
    ["34", "m15 6-6 6 6 6"],
  ]) {
    const page = await openScenario(browser, script, { params: { board } });
    try {
      const back = page.getByTestId("ns-nav-back");
      await back.waitFor();
      assert.equal(await back.locator("path").getAttribute("d"), path, `board ${board}`);
    } finally { await page.close(); }
  }
});
