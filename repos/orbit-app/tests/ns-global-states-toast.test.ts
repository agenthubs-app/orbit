import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

test("NS toast keeps the newest three and closes success after five seconds", async () => {
  const scenario = readFileSync("tests/helpers/ui-scenarios.tsx", "utf8")
    .replace(/\.\.\/\.\.\//g, "./")
    .replace("<ToastProvider hasTabBar=", '<ToastProvider presentation="ns" hasTabBar=');
  const script = await bundleScenarios(scenario);
  const browser = await launch();
  try {
    const page = await openScenario(browser, script, { scenario: "toast" });
    await page.clock.install();
    await page.evaluate(() => {
      const { success, successPlain, error, retry } = (window as any).ui;
      success();
      successPlain();
      error();
      retry();
    });
    assert.equal(await page.getByText("完了にしました").count(), 0);
    assert.equal(await page.getByRole("button", { name: "閉じる" }).count(), 2);
    assert.equal(await page.getByText("コピーしました").count(), 1);
    await page.clock.runFor(5200);
    assert.equal(await page.getByText("コピーしました").count(), 0);
    assert.equal(await page.getByRole("button", { name: "閉じる" }).count(), 2);
    await page.getByRole("button", { name: "閉じる" }).first().click();
    assert.equal(await page.getByRole("button", { name: "閉じる" }).count(), 1);
    await page.getByRole("button", { name: "再試行" }).click();
    assert.deepEqual(await page.evaluate(() => (window as any).events), ["retry"]);
    await page.evaluate(() => (window as any).ui.success());
    await page.clock.runFor(9000);
    await page.getByRole("button", { name: "元に戻す" }).click();
    assert.deepEqual(await page.evaluate(() => (window as any).events), ["retry", "undo"]);
  } finally {
    await browser.close();
  }
});
