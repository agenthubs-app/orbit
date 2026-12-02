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


test('cover surfaces pair with their background, independently of date overlays', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<div class="ns-root"><div class="ns-m"><div class="cv" style="width:300px;height:140px"><span class="bone" style="display:block;width:100%;height:100%"></span><b><span class="bone" style="display:inline-block;width:16px;height:16px"></span></b></div></div></div>`);
    const before = await page.evaluate(loadingShapes);
    await page.locator('.cv > .bone').evaluate(el => el.remove());
    await page.locator('b').evaluate(el => { el.textContent = '12'; });
    const after = await page.evaluate(loadingShapes, before);
    assert.equal(before.slots[0].type, 'media');
    assert.notEqual(compareShapes(before, after)[1].status, 'UNPAIRED', 'removing the cover bone must not renumber its date overlay');
    assert.equal(compareShapes(before, after)[0].status, 'ok');
    await page.locator('.cv').evaluate(el => { el.style.height = '150px'; });
    assert.equal(compareShapes(before, await page.evaluate(loadingShapes, before))[0].status, 'SIZE');
  } finally { await browser.close(); }
});


test('a narrow single-digit bone is a numeric line, while its size remains checked', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<div class="ns-root"><div class="ns-m"><b style="font:14px Arial"><span class="bone" style="display:inline-block;width:8px;height:14px"></span></b></div></div>`);
    const before = await page.evaluate(loadingShapes);
    await page.locator('b').evaluate(el => { el.textContent = '0'; });
    const row = compareShapes(before, await page.evaluate(loadingShapes, before))[0];
    assert.equal(row.before.type, 'text');
    assert.equal(row.after.type, 'number');
    assert.notEqual(row.status, 'SHAPE');
    assert.equal(compareShapes({slots:[{...before.slots[0],width:80,height:80}]}, await page.evaluate(loadingShapes, before))[0].status, 'SIZE');
  } finally { await browser.close(); }
});


test('replacing an avatar bone keeps the following text slot paired', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<div class="ns-root"><div class="ns-m"><div class="row"><span class="bone" style="display:inline-block;width:32px;height:32px;border-radius:50%"></span><div><b><span class="bone" style="display:inline-block;width:80px;height:14px"></span></b></div></div></div></div>`);
    const before = await page.evaluate(loadingShapes);
    await page.locator('.row').evaluate(el => { el.firstElementChild.outerHTML = '<span class="avM" style="display:inline-block;width:32px;height:32px;border-radius:50%">A</span>'; el.querySelector('b').textContent = 'Person'; });
    const rows = compareShapes(before, await page.evaluate(loadingShapes, before));
    assert.equal(rows[0].status, 'ok');
    assert.equal(rows[1].after.text, 'Person');
    assert.notEqual(rows[1].status, 'UNPAIRED');
  } finally { await browser.close(); }
});


test('an optional badge does not steal the following memo slot', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<div class="ns-root"><div class="ns-m"><div class="s"><span><span class="bone" style="display:inline-block;width:80px;height:14px"></span></span></div></div></div>`);
    const before = await page.evaluate(loadingShapes);
    await page.locator('.s').evaluate(el => { el.innerHTML = '<span class="ptag">Tag</span><span>Actual memo</span>'; });
    const row = compareShapes(before, await page.evaluate(loadingShapes, before))[0];
    assert.equal(row.after.text, 'Actual memo');
    assert.notEqual(row.status, 'UNPAIRED');
  } finally { await browser.close(); }
});


test('explicit static forms are measured even when every first-frame field is real UI', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(`<div class="ns-root"><div class="ns-m"><div data-ns-loading-static="form" style="width:300px;height:100px">Form</div></div></div>`);
    const before = await page.evaluate(loadingShapes);
    assert.equal(before.slots.length, 1, 'only explicitly identified static surfaces count; an unmarked empty page never passes');
    assert.equal(compareShapes(before, await page.evaluate(loadingShapes, before))[0].status, 'ok');
    await page.locator('[data-ns-loading-static]').evaluate(el => { el.style.height = '105px'; });
    assert.equal(compareShapes(before, await page.evaluate(loadingShapes, before))[0].status, 'SIZE');
    await page.locator('[data-ns-loading-static]').evaluate(el => el.remove());
    assert.equal(compareShapes(before, await page.evaluate(loadingShapes, before))[0].status, 'UNPAIRED');
  } finally { await browser.close(); }
});

test('a changing button label is measured as its text slot in both frames', async () => {
 const browser=await chromium.launch();
 try {const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.setContent('<div class="ns-root"><div class="ns-m"><span role="button" style="font:14px Arial"><span class="bone" style="display:inline-block;width:30px;height:16px"></span></span></div></div>');
  const before=await page.evaluate(loadingShapes);
  await page.locator('[role="button"]').evaluate(el=>{el.textContent='Open';});
  const after=await page.evaluate(loadingShapes,before),rows=compareShapes(before,after);
  assert.equal(after.slots[0].type,'text','the same content slot does not become the whole button');
  assert.notEqual(rows[0].status,'SHAPE');
  await page.locator('[role="button"]').evaluate(el=>{el.textContent='A much longer label';});
  assert.equal(compareShapes(before,await page.evaluate(loadingShapes,before))[0].status,'SIZE','label width is still checked');
 } finally {await browser.close();}
});
