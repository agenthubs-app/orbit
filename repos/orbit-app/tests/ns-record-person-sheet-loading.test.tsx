import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { journeyVenue } from '../../orbits/shared/mock/demo-world/events-journey';
import { requestsOf, startOfflinePageHarness } from './helpers/offline-page-harness';

test('no tags means no 28px tag row; a known tag retains its row', async t => {
  for (const tags of [false, true]) {
    const page = await harness.open(t, { screen: 'sheet', params: { tags: String(tags), count: '3' } });
    const sheet = page.getByTestId('ns-record-person-sheet');
    await sheet.waitFor();
    assert.equal(await sheet.locator('div[style*="height: 28px"][style*="flex-direction: row"][style*="gap: 8px"]').count(), Number(tags));
  }
});
test('answer skeletons use the question count already known by the VM, including zero', async t => {
  for (const count of [0, 2, 6]) {
    const page = await harness.open(t, { screen: 'sheet', params: { count: String(count) } });
    const sheet = page.getByTestId('ns-record-person-sheet');
    await sheet.waitFor();
    assert.equal(await sheet.locator('div').evaluateAll(els => els.filter(el => getComputedStyle(el).height === '52px' && getComputedStyle(el).gap === '10px').length), count);
  }
});

let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
before(async () => { harness = await startOfflinePageHarness([
  { name: 'record', importPath: './src/ns/pages/events-venue-record/NsEventsVenueRecordScreen', exportName: 'NsEventsVenueRecordScreen' },
  { name: 'sheet', importPath: './tests/helpers/ns-record-person-sheet-fixture', exportName: 'RecordSheetFixture' },
]); });
after(async () => { await harness?.close(); });
const raw = journeyVenue('ended', 'app'), id = raw.eventId;
const person = { ...raw.attendees[0]!, memo: undefined, wanted: false, relation: 'other' as const, contactId: null };
const data = { ...raw, attendees: [person], recommendations: [], nextOrder: [], rounds: [], roundTables: [] };
const root = `/api/events/${encodeURIComponent(id)}`;
const detailPath = `${root}/attendees/record?attendeeId=`;
const memoPath = `${root}/attendees/profile?attendeeId=`;
const profile = { attendeeId: person.attendeeId, name: person.name, answers: [], contactId: null, contactDetails: [], addedAtEventId: null };
const responses = {
  [`${root}/attendees/record?context=1`]: data,
  [detailPath]: profile,
  [memoPath]: { ...person, answers: [], together: { sharedRounds: [], recommended: false }, canRequestExchange: false, memo: '保存済みメモ' },
};
const label = { name: '自分だけのメモ', exact: true };

test('memo exists while its read is pending, then fills in without moving the field or footer', async t => {
  const page = await harness.open(t, { screen: 'record', language: 'ja', params: { id, person: person.attendeeId }, responses, slowPrefix: memoPath, slowMs: 1200 });
  const sheet = page.getByTestId('ns-record-person-sheet');
  await sheet.waitFor();
  const input = sheet.getByRole('textbox', label);
  assert.equal(await input.count(), 1, 'the memo must be present on the pending frame');
  assert.equal(await input.isEditable(), false);
  const before = await input.boundingBox();
  const footer = await sheet.getByRole('button', { name: '人脈に追加', exact: true }).boundingBox();
  await page.waitForFunction(() => document.querySelector('textarea')?.value === '保存済みメモ');
  assert.equal(await input.isEditable(), true);
  assert.deepEqual(await input.boundingBox(), before);
  assert.deepEqual(await sheet.getByRole('button', { name: '人脈に追加', exact: true }).boundingBox(), footer);
});
test('the list memo is reused immediately, with no extra attendee request', async t => {
  const page = await harness.open(t, { screen: 'record', language: 'ja', params: { id, person: person.attendeeId }, responses: { ...responses,
    [`${root}/attendees/record?context=1`]: { ...data, attendees: [{ ...person, memo: '名单快照' }] },
  } });
  const input = page.getByRole('textbox', label);
  await input.waitFor();
  assert.equal(await input.inputValue(), '名单快照');
  assert.ok(!(await requestsOf(page)).some(r => r.includes('/attendees/profile?')));
});
test('offline without a memo snapshot still shows a read-only memo', async t => {
  const page = await harness.open(t, { screen: 'record', language: 'ja', online: false, params: { id, person: person.attendeeId }, copies: {
    [`event-venue|${id}`]: { data, syncedAt: '2026-12-07T01:00:00Z' },
  } });
  await page.getByTestId('ns-record-person-sheet').waitFor();
  const input = page.getByRole('textbox', label);
  assert.equal(await input.count(), 1);
  assert.equal(await input.isEditable(), false);
});
test('answers and public contacts stay inside their original slot', async t => {
  const page = await harness.open(t, { screen: 'record', language: 'ja', params: { id, person: person.attendeeId }, responses: { ...responses,
    [detailPath]: { ...profile, answers: Array.from({ length: 9 }, (_, i) => ({ q: `題目 ${i}`, a: '長い回答'.repeat(30) })), contactDetails: [{ kind: 'email', value: 'person@example.test' }] },
  }, slowPrefix: detailPath, slowMs: 900 });
  const sheet = page.getByTestId('ns-record-person-sheet');
  await sheet.waitFor();
  const input = sheet.getByRole('textbox', label);
  await input.waitFor();
  const before = await input.boundingBox();
  const footer = await sheet.getByRole('button', { name: '人脈に追加', exact: true }).boundingBox();
  await sheet.getByText('person@example.test', { exact: true }).waitFor({ state: 'attached' });
  assert.deepEqual(await input.boundingBox(), before);
  assert.deepEqual(await sheet.getByRole('button', { name: '人脈に追加', exact: true }).boundingBox(), footer);
});
test('profile failure and retry keep the memo and footer in place', async t => {
  const page = await harness.open(t, { screen: 'record', language: 'ja', params: { id, person: person.attendeeId }, responses: {
    ...responses, [detailPath]: { __status: 503 },
  }, slowPrefix: detailPath, slowMs: 700 });
  const sheet = page.getByTestId('ns-record-person-sheet');
  await sheet.waitFor();
  const input = sheet.getByRole('textbox', label);
  const before = await input.boundingBox();
  const footer = await sheet.getByRole('button', { name: '人脈に追加', exact: true }).boundingBox();
  const retry = sheet.getByRole('button', { name: '再読み込み', exact: true });
  await retry.waitFor();
  assert.deepEqual(await input.boundingBox(), before);
  assert.deepEqual(await sheet.getByRole('button', { name: '人脈に追加', exact: true }).boundingBox(), footer);
  await page.evaluate(({ path, profile }) => { (window as any).fixture.responses[path] = profile; }, { path: detailPath, profile });
  await retry.click();
  assert.deepEqual(await input.boundingBox(), before);
  await sheet.getByRole('button', { name: '人脈に追加', exact: true, disabled: false }).waitFor();
  assert.deepEqual(await input.boundingBox(), before);
});
test('offline keeps a memo from the page snapshot visible and read-only', async t => {
  const page = await harness.open(t, { screen: 'record', language: 'ja', online: false, params: { id, person: person.attendeeId }, copies: {
    [`event-venue|${id}`]: { data: { ...data, attendees: [{ ...person, memo: '离线快照' }] }, syncedAt: '2026-12-07T01:00:00Z' },
  } });
  const input = page.getByRole('textbox', label);
  await input.waitFor();
  assert.equal(await input.inputValue(), '离线快照');
  assert.equal(await input.isEditable(), false);
});
test('a known empty memo does not issue an extra attendee read', async t => {
  const page = await harness.open(t, { screen: 'record', language: 'ja', params: { id, person: person.attendeeId }, responses: {
    ...responses, [`${root}/attendees/record?context=1`]: { ...data, attendees: [{ ...person, memo: null }] },
  } });
  const input = page.getByRole('textbox', label);
  await input.waitFor();
  assert.equal(await input.inputValue(), '');
  assert.equal(await input.isEditable(), true);
  assert.ok(!(await requestsOf(page)).some(r => r.includes('/attendees/profile?')));
});
test('saving a list memo updates the in-memory snapshot used when reopening the sheet', async t => {
  const page = await harness.open(t, { screen: 'record', language: 'ja', params: { id, person: person.attendeeId, tab: 'recs' }, responses: {
    ...responses, [`${root}/attendees/record?context=1`]: { ...data, attendees: [{ ...person, memo: '旧内容' }], recommendations: [{ ...person, memo: '旧内容' }] },
    [`${root}/venue/memo`]: { attendeeId: person.attendeeId, memo: '新内容' },
  } });
  const sheet = page.getByTestId('ns-record-person-sheet');
  const input = sheet.getByRole('textbox', label);
  await input.fill('新内容');
  await input.blur();
  await page.waitForFunction(() => (window as any).fixture.postBodies?.length === 1);
  await sheet.getByRole('button', { name: '閉じる', exact: true }).last().click();
  await sheet.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: person.name, exact: true }).first().click();
  await sheet.waitFor();
  assert.equal(await sheet.getByRole('textbox', label).inputValue(), '新内容');
});
