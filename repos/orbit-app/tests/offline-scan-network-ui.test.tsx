import assert from "node:assert/strict";
import test from "node:test";

import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

test("the network pending row reports the queue count and opens its detail sheet", async () => {
  const bundle = await bundleScenarios(`
    import React, { useState } from "react";
    import { createRoot } from "react-dom/client";
    import { NsOfflineScanRow } from "./src/ns/pages/app-diff/NsOfflineScanRow";
    import { NsOfflineScanSheet } from "./src/ns/pages/app-diff/NsOfflineScanSheet";
    import { UiPortalHost } from "./src/components/ui/Portal";
    import { SafeAreaInsetsContext } from "react-native-safe-area-context";
    function App() {
      const [open, setOpen] = useState(false);
      const entries = [
        { id: "card-1", title: "名刺 1", sub: "19:48 撮影", status: "待機中" },
        { id: "card-2", title: "名刺 2", sub: "19:51 撮影", status: "待機中" },
      ];
      return <SafeAreaInsetsContext.Provider value={{ top: 47, bottom: 34, left: 0, right: 0 }}><UiPortalHost>
        <NsOfflineScanRow title={\`名刺 \${entries.length} 枚 · 読み取り待ち\`} sub="オフライン" onPress={() => setOpen(true)} />
        <NsOfflineScanSheet language="ja" rows={entries} visible={open} onClose={() => setOpen(false)} />
      </UiPortalHost></SafeAreaInsetsContext.Provider>;
    }
    createRoot(document.getElementById("root")).render(<App />);
  `);
  const browser = await launch();
  try {
    const page = await openScenario(browser, bundle, {});
    await page.getByRole("button", { name: /名刺 2 枚 · 読み取り待ち/ }).click();
    const sheet = page.getByTestId("ns-offline-scan-sheet");
    await sheet.getByText("2 枚 · この端末に保存").waitFor();
    assert.deepEqual(await sheet.getByText(/^名刺 [12]$/).allTextContents(), ["名刺 1", "名刺 2"]);
    await sheet.getByText("閉じる", { exact: true }).click();
    await sheet.waitFor({ state: "detached" });
  } finally {
    await browser.close();
  }
});
