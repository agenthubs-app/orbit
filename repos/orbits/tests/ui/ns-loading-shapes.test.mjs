import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { loadingShapes, compareShapes } from '../../scripts/visual/ns-loading-shapes.mjs';

test('shape audit rejects a solid chart, oversized digits, moved slots and missing pairs', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<div class="ns-root"><div class="ns-m"><b><span class="bone" style="display:inline-block;width:80px;height:40px"></span></b><div class="mw-bars" style="display:flex;width:200px;height:56px"><span class="bone" style="width:100%;height:100%"></span></div></div></div>`);
    const before = await page.evaluate(loadingShapes);
    await page.locator('b').evaluate(el => { el.textContent = '66'; });
    await page.locator('.mw-bars').evaluate(el => { el.innerHTML = '<i></i>'.repeat(12); });
    const after = await page.evaluate(loadingShapes, before);
    const rows = compareShapes(before, after);
    assert.equal(rows[0].status, 'SIZE', 'oversized digits must fail even when their bone is classified as a text line');
    assert.equal(rows[1].status, 'SHAPE', 'one filled block is not twelve chart columns');
    const sample = { slots: [{ key: 'n', type: 'text', x: 0, y: 0, width: 40, height: 14 }] };
    const changed = patch => ({ slots: [{ ...sample.slots[0], ...patch }] });
    assert.equal(compareShapes(sample, changed({ width: 44, y: 2 }))[0].status, 'ok');
    assert.equal(compareShapes(sample, changed({ width: 44.01 }))[0].status, 'SIZE');
    assert.equal(compareShapes(sample, changed({ y: 2.01 }))[0].status, 'SHIFT');
    assert.equal(compareShapes(sample, { slots: [] })[0].status, 'UNPAIRED');
    assert.equal(compareShapes(sample, changed({ loading: true }))[0].status, 'STILL-LOADING');
  } finally { await browser.close(); }
});

test('explicit numeric slot survives nested skeleton removal; inactive tree is excluded', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<style>.ns-d{display:none}</style><div class="ns-root"><div class="ns-d"><span class="bone" style="width:999px;height:999px"></span></div><div class="ns-m"><b data-ns-loading-key="count" data-ns-loading-type="number"><span><span class="bone" style="display:inline-block;width:16px;height:16px"></span></span></b></div></div>`);
    const before = await page.evaluate(loadingShapes);
    assert.equal(before.slots.length, 1);
    await page.locator('b').evaluate(el => { el.textContent = '66'; });
    const after = await page.evaluate(loadingShapes, before);
    assert.equal(after.slots[0].type, 'number');
    assert.equal(after.slots[0].missing, undefined);
    assert.equal(compareShapes(before, after)[0].status, 'ok');
  } finally { await browser.close(); }
});
