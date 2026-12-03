import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
// @ts-expect-error Standalone browser script is intentionally JavaScript.
import { loadingProbe, compareLoading } from "../../scripts/visual/ns-loading-probe.mjs";

test("390 probe sees visible mobile surface after hidden desktop, and reports late titles / geometry", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<style>.ns-d{display:none}.card{width:300px;height:100px}</style><div class="ns-root"><div class="ns-d">desktop</div><div class="ns-m"><h2>Task</h2><div class="seg3">To-do</div><div class="card"><div class="ch"><b>Today</b></div></div></div></div>`);
    await page.evaluate("window.__name = (fn) => fn");
    const before = await page.evaluate(loadingProbe);
    assert.equal(before.ns, true);
    assert.deepEqual(compareLoading(before, before), { late: [], shifts: [] });
    await page.locator(".card").evaluate(el => { (el as HTMLElement).style.height = "120px"; el.querySelector("b")!.textContent = "Arrived late"; });
    const checks = compareLoading(before, await page.evaluate(loadingProbe));
    assert.equal(checks.late.length, 1);
    assert.equal(checks.shifts.length, 1);
    assert.equal(checks.shifts[0].delta.height, 20);
    const noTitles = { ...before, titles: [] };
    assert.equal(compareLoading(noTitles, before).late.length, 3, "missing first-frame headings / tabs / card titles are all late");
    const moved = { ...before, cards: before.cards.map((card: object) => ({ ...card, x: 12 })) };
    assert.equal(compareLoading(before, moved).shifts.length, 1);
    await page.locator(".card").evaluate(el => el.remove());
    assert.equal(compareLoading(before, await page.evaluate(loadingProbe)).shifts.length, 0, "removed data-dependent cards have no matching pair");
    await page.setContent('<div data-orbit-2026-shell style="width:390px;height:844px"></div>');
    assert.equal((await page.evaluate(loadingProbe)).shell, true);
  } finally { await browser.close(); }
});


test("pairs the same card across insertions and excludes the hidden responsive surface", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<style>.ns-d{height:100px;visibility:hidden}.ns-d .card{position:absolute}.card{width:300px;height:100px}</style><div class="ns-root"><div class="ns-d"><div class="card"><div class="ch"><b>Hidden desktop</b></div></div></div><div class="ns-m"><div class="card"><div class="ch"><b>Existing</b></div></div></div></div>`);
    await page.evaluate("window.__name = (fn) => fn");
    const before = await page.evaluate(loadingProbe);
    assert.equal(before.cards.length, 1);
    assert.equal(before.titles.length, 1);
    await page.locator(".ns-m").evaluate(el => { el.insertAdjacentHTML("afterbegin", '<div class="card"><div class="ch"><b>Optional card</b></div></div>'); });
    const after = await page.evaluate(loadingProbe);
    assert.equal(after.cards[1].key, before.cards[0].key, "card insertion must not renumber the existing element");
    const checks = compareLoading(before, after);
    assert.equal(checks.late.length, 1, "only the original title's genuine movement is late");
    assert.equal(checks.late[0].after.text, "Existing");
    assert.equal(checks.shifts.length, 1);
    assert.equal(checks.shifts[0].delta.y, 100);
    await page.locator(".ns-d .card").evaluate(el => { (el as HTMLElement).style.height = "999px"; });
    assert.deepEqual(compareLoading(after, await page.evaluate(loadingProbe)), { late: [], shifts: [] });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator(".ns-d").evaluate(el => { (el as HTMLElement).style.visibility = "visible"; });
    assert.equal((await page.evaluate(loadingProbe)).ns, false, "both responsive frames visible means styles have not settled");
    await page.locator(".ns-m").evaluate(el => { (el as HTMLElement).style.display = "none"; });
    const desktop = await page.evaluate(loadingProbe);
    assert.equal(desktop.ns, true);
    assert.equal(desktop.cards.length, 1);
    assert.equal(desktop.titles[0].text, "Hidden desktop");
  } finally { await browser.close(); }
});
