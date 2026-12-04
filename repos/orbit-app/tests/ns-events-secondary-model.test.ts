import assert from 'node:assert/strict';
import test from 'node:test';
import { codeHref, codeValid, normalizeCode, goingRows } from '../src/ns/pages/events-going/ns-events-going-model';
test('participation codes preserve the existing 8-character registration route', () => {
    assert.equal(normalizeCode(' k7q2-9mab '), 'K7Q29MAB');
    assert.equal(codeHref('k7q2 9mab'), '/register/K7Q29MAB');
    assert.equal(codeValid('K7Q2 9M'), false);
    assert.equal(codeValid('k7q2-9mab'), true);
    assert.equal(codeValid('Ｋ７Ｑ２９ＭＡＢ'), false);
});
test('going rows retain actual destinations without inventing unavailable attendee counts', () => {
    const source = { eventId: 'e1', title: 'Event', status: 'registered', startsAt: '2026-12-06T18:30:00+09:00', href: '/events/e1', privateEvent: false };
    const rows = goingRows([source as never], [], 'en');
    assert.equal(rows[0]?.href, '/events/e1');
    assert.equal(rows[0]?.action?.href, '/events/e1/prep');
    assert.equal(rows[0]?.month, '12');
    assert.equal(rows[0]?.line, 'Seats out 1 hour before');
    const past = goingRows([], [{ ...source, status: 'attended' } as never], 'en')[0]!;
    assert.equal(past.line, null);
    assert.equal(past.action?.href, '/events/e1/after');
    const external = goingRows([{ ...source, eventId: 'assessment:a', href: '/events/assessments/a' } as never], [], 'en')[0]!;
    assert.equal(external.action, null);
});
import { assessmentFill, assessmentFillInput, assessmentPanel } from '../src/ns/pages/events-assess/ns-events-assess-model';
test('poster correction preserves guesses and submits explicit unknowns without fabricated facts', () => {
    const item = { id: 'poster', status: 'needs_input', sourceKind: 'poster', facts: { title: 'Partial', startsAt: '2026-12-13T10:00:00Z' }, factBasis: { startsAt: 'guessed' }, posterAssetIds: ['image'], missingFields: ['venue', 'price'], createdAt: '2026-12-01T00:00:00Z' };
    const fill = assessmentFill(item as never, 'en');
    assert.equal(fill.when, '2026-12-13T19:00');
    assert.equal(fill.basis.startsAt, 'guessed');
    assert.equal(fill.basis.venue, 'missing');
    assert.equal(fill.fee, 'unknown');
    const input = assessmentFillInput({ ...fill, venue: 'Tokyo' });
    assert.deepEqual(input.unknownFields, ['price']);
    assert.equal(input.facts.startsAt, '2026-12-13T19:00:00+09:00');
    assert.equal(input.facts.venue, 'Tokyo');
    assert.equal(input.facts.price, undefined);
});
test('assessment results show available facts, omit unavailable fields, and never expose legacy scores', () => {
    const item = { id: 'a', status: 'ready', sourceKind: 'url', facts: { title: 'Read title', url: 'https://example.test/event' }, score: 99, verdict: 'go', missingFields: ['venue'], createdAt: '2026-12-01T00:00:00Z' };
    const panel = assessmentPanel(item as never, 'en', key => key);
    assert.equal(panel?.kind, 'result');
    if (panel?.kind !== 'result')
        return;
    assert.deepEqual(panel.kv, []);
    assert.deepEqual(panel.relations, []);
    assert.equal('score' in panel, false);
    assert.equal('verdict' in panel, false);
});
test('the new going list keeps pending and waitlisted membership states', () => {
    const base = { eventId: 'e', title: 'Event', startsAt: '2026-12-06T18:30:00+09:00', href: '/events/e' };
    assert.equal(goingRows([{ ...base, status: 'pending_review' } as never], [], 'en')[0]?.tag, 'In review');
    assert.ok(goingRows([{ ...base, status: 'waitlisted' } as never], [], 'en')[0]?.tag);
});
import { eventsEmptyPreparation } from '../src/ns/pages/events/ns-events-empty-model';
test('preparation never invents profile completion when the profile cannot be read', () => {
    const going = { count: 1, card: { id: 'e', title: 'Event', month: '12', day: '6', when: 'Date' } } as never;
    const upcoming = { items: [{ eventId: 'e', status: 'registered' }] } as never;
    assert.deepEqual(eventsEmptyPreparation(going, upcoming, null, 'en', () => undefined)?.checks, []);
    const complete = eventsEmptyPreparation(going, upcoming, { completeness: { card: { items: [{ key: 'intro', done: true }] } } }, 'en', () => undefined)!;
    assert.equal(complete.checks[0]?.done, true);
    assert.equal(complete.checks[1]?.done, true);
    assert.equal(complete.checks[2]?.done, false);
    assert.ok(complete.checks[2]?.edit);
});

test('known incomplete profile fields retain their own existing editor destination', () => {
    const going = { count: 1, card: { id: 'e', title: 'Event', month: '12', day: '6', when: 'Date' } } as never;
    const upcoming = { items: [{ eventId: 'e', status: 'registered' }] } as never;
    const edits: string[] = [];
    const result = eventsEmptyPreparation(going, upcoming, { completeness: { card: { items: [] } } }, 'en', field => edits.push(field))!;
    result.checks[1]?.edit?.onPress();
    result.checks[2]?.edit?.onPress();
    assert.deepEqual(edits, ['intro', 'seeking']);
});
