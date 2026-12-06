import { z } from 'zod';
import {readableItems} from '../../../api/schema/tolerant';
import type { OrbitApiClient } from '../../../api/client';
import { eventVenuePersonObject, eventVenueResponseObject } from '../../../api/schema/event-venue';
import type { EventsResult } from '../../../screens/events/v2/events-api';
import type { ApiResult } from '../../../api/types';
type Read = <T>(call: Promise<ApiResult<unknown>>, schema: z.ZodType<T>) => Promise<EventsResult<T>>;
import { hm, tokyo, weekday } from '../../../screens/events/v2/journey-model';
import { recordCopy } from './record-copy';
import type { RecordFilters, RecordPerson, RecordVM, RecordTab, RecordRow } from './record-types';
export type { RecordFilters, RecordPerson, RecordVM, RecordTab } from './record-types';
// Page-owned read projections, matching the shipped Web V1b endpoint. Never broaden src/api.
export const recordPersonSchema = eventVenuePersonObject.extend({ checkedIn: z.boolean(), tables: z.array(z.object({ round: z.number().int(), table: z.string() })), shared: z.boolean(), recommended: z.boolean(), addedHere: z.boolean(), industry: z.string().nullable().optional() });
export const recordRosterSchema = z.object({ people: z.array(recordPersonSchema), context: z.array(recordPersonSchema), total: z.number().int().nonnegative(), attendeeTotal: z.number().int().nonnegative(), nextCursor: z.string().nullable(), offset: z.number().int().nonnegative(), counts: z.object({ met: z.number(), known: z.number(), wanted: z.number(), wantedTotal: z.number() }), tableCounts: z.array(z.object({ round: z.number(), table: z.string(), count: z.number() })), industries: z.array(z.object({ label: z.string(), n: z.number() })).nullable().optional() });
export const recordResponseSchema = eventVenueResponseObject.extend({ attendees: z.array(eventVenuePersonObject.extend({ checkedIn: z.boolean().optional() })), recordRoster: recordRosterSchema.optional(), recordHeader: z.object({ venue: z.string().nullable(), coverUrl: z.string().nullable() }).optional() });
export const recordProfileSchema = z.object({ attendeeId: z.string(), name: z.string(), org: z.string().nullable().optional(), role: z.string().nullable().optional(), answers: readableItems(z.object({ q: z.string(), a: z.string() })), contactId: z.string().nullable(), contactDetails: readableItems(z.object({ kind: z.enum(['email', 'phone', 'wechat']), value: z.string() })), addedAtEventId: z.string().nullable() });
export type RecordResponse = z.infer<typeof recordResponseSchema>;
export type RecordProfile = z.infer<typeof recordProfileSchema>;
export type RecordRoster = z.infer<typeof recordRosterSchema>;
export const emptyRecordFilters: RecordFilters = { q: '', shared: false, wanted: false, outside: false };
export function recordTab(tab: string | undefined): RecordTab { return tab === 'people' ? 'people' : tab === 'recs' ? 'recs' : 'groups'; }
export function recordQuery(filters: RecordFilters, cursor = '0'): string { return new URLSearchParams({ cursor, limit: '20', q: (()=>{const q=filters.q.trim().slice(0,200),table=/^([a-z0-9-]+)\s*号桌$/iu.exec(q.normalize('NFKC'));return table?recordCopy('en','table',{t:table[1]!.toUpperCase()}):q})(), shared: filters.shared ? '1' : '0', wanted: filters.wanted ? '1' : '0', outside: filters.outside ? '1' : '0' }).toString(); }
export function createRecordApi(client: OrbitApiClient, read: Read) {
    const root = (eventId: string) => `/api/events/${encodeURIComponent(eventId)}/attendees/record`;
    return {
        summary: (eventId: string, language: string) => read(client.get<unknown>(`${root(eventId)}?context=1&language=${encodeURIComponent(language)}`), recordResponseSchema),
        page: (eventId: string, filters: RecordFilters, cursor = '0') => read(client.get<unknown>(`${root(eventId)}?${recordQuery(filters, cursor)}`), recordRosterSchema),
        person: (eventId: string, attendeeId: string) => read(client.get<unknown>(`${root(eventId)}?attendeeId=${encodeURIComponent(attendeeId)}`), recordProfileSchema),
        add: (eventId: string, attendeeId: string) => read(client.post<unknown>('/api/contact-drafts/event-attendees/import', { body: { eventId, attendeeId } }), z.object({ attendeeId: z.string().min(1), contactId: z.string().min(1) })),
    };
}
export function mergeRecordPage(previous: readonly RecordPerson[], next: readonly RecordPerson[]): RecordPerson[] {
    const map = new Map(previous.map(p => [p.id, p]));
    for (const p of next)
        map.set(p.id, p);
    return [...map.values()];
}
export function recordRosterPersonVM(p: z.infer<typeof recordPersonSchema>): RecordPerson { return { id: p.attendeeId, a: p.initial, seed: p.contactId ?? `event-attendee:${p.attendeeId}`, name: p.name, org: p.org ?? '', sub: [p.org, p.role].filter(Boolean).join(' · '), wanted: p.wanted, recommended: p.recommended, known: !!p.contactId, addedHere: p.addedHere, contactId: p.contactId ?? null, quote: p.why ?? '', why: '', checkedIn: p.checkedIn, tables: p.tables, ...(p.memo !== undefined ? { memo: p.memo } : {}) }; }
export function recordVM(data: RecordResponse, language: 'ja' | 'zh' | 'en'): RecordVM {
    const date = tokyo(data.startsAt), roster = data.recordRoster;
    const memos = new Map([...data.attendees, ...data.recommendations, ...data.nextOrder, ...(roster?.context ?? [])].flatMap(p => p.memo === undefined ? [] : [[p.attendeeId, p.memo] as const]));
    const tables = new Map<string, Map<number, string>>();
    const put = (id: string, round: number, table: string) => { const m = tables.get(id) ?? new Map(); m.set(round, table.split('-')[0]!); tables.set(id, m); };
    for (const r of data.roundTables ?? [])
        for (const t of r.tables)
            for (const p of t.members)
                put(p.attendeeId, r.round, t.table);
    for (const r of data.rounds ?? [])
        for (const p of r.tablemates)
            put(p.attendeeId, r.round, r.table);
    const recommended = new Map(data.recommendations.map(p => [p.attendeeId, p]));
    const source = new Map([...data.attendees, ...data.recommendations, ...data.nextOrder].map(p => [p.attendeeId, p]));
    for (const r of data.rounds ?? [])
        for (const m of r.tablemates)
            if (!source.has(m.attendeeId))
                source.set(m.attendeeId, { ...m, participantId: m.attendeeId, wanted: false, relation: 'other', exchange: 'none' });
    const people = [...source.values()].map(p => { const stored = roster?.context.find(s => s.attendeeId === p.attendeeId), memo = memos.get(p.attendeeId); return { id: p.attendeeId, a: p.initial, seed: p.contactId ?? `event-attendee:${p.attendeeId}`, name: p.name, org: p.org ?? '', sub: [p.org, p.role].filter(Boolean).join(' · '), wanted: stored?.wanted ?? p.wanted, recommended: stored?.recommended ?? recommended.has(p.attendeeId), known: !!p.contactId || p.relation === 'known' || p.relation === 'exchanged', addedHere: stored?.addedHere ?? false, contactId: p.contactId ?? null, ...(memo !== undefined ? { memo } : {}), quote: p.why ?? '', why: recommended.get(p.attendeeId)?.why ?? '', checkedIn: stored?.checkedIn ?? ('checkedIn' in p ? p.checkedIn : undefined), tables: stored?.tables ?? [...(tables.get(p.attendeeId) ?? [])].sort(([a], [b]) => a - b).map(([round, table]) => ({ round, table })) } as RecordPerson; });
    const byId = new Map(people.map(p => [p.id, p]));
    const rounds = (data.rounds ?? []).map(r => { const i = data.agenda.findIndex(a => a.title === r.title); return { round: r.round, table: r.table.split('-')[0]!, seat: r.table.split('-')[1] ?? '', range: i < 0 ? '' : [data.agenda[i]!.at, data.agenda[i + 1]?.at ?? hm(data.endsAt ?? '')].filter(Boolean).join('–'), theme: r.theme ?? '', why: r.why ?? '', people: r.tablemates.flatMap(p => byId.has(p.attendeeId) ? [byId.get(p.attendeeId)!] : []) }; });
    const shared = new Set(rounds.flatMap(r => r.people.map(p => p.id))), wanted = people.filter(p => p.wanted);
    const others = (data.roundTables ?? []).map(r => ({ round: r.round, tables: r.tables.map(t => ({ table: t.table, theme: t.theme ?? '', count: roster?.tableCounts.find(c => c.round === r.round && c.table === t.table)?.count ?? t.members.length, members: t.members.flatMap(p => byId.has(p.attendeeId) ? [byId.get(p.attendeeId)!] : []).sort((a, b) => Number(b.wanted) - Number(a.wanted) || Number(b.known) - Number(a.known)) })) }));
    return { eventId: data.eventId, title: data.title, short: data.title, date: date ? `${date.month}/${date.day}${language === 'en' ? ` (${weekday(language, date.weekday)})` : `（${weekday(language, date.weekday)}）`}` : '', range: [hm(data.startsAt), hm(data.endsAt ?? '')].filter(Boolean).join('–'), venue: data.recordHeader?.venue ?? '', cover: data.recordHeader?.coverUrl ?? null, total: data.attendeeTotal, checkedIn: data.checkedIn === true, people, recs: data.recommendations.flatMap(p => byId.has(p.attendeeId) ? [byId.get(p.attendeeId)!] : []), rounds, others, wanted, acquaintances: people.filter(p => p.known && p.checkedIn === true && !shared.has(p.id)), counts: roster?.counts ?? { met: shared.size, known: people.filter(p => p.known).length, wanted: data.stats.wantedMet, wantedTotal: data.stats.wantedTotal } };
}
export function recordPlace(vm: RecordVM, p: RecordPerson, language: 'ja' | 'zh' | 'en'): string { const shared = vm.rounds.filter(r => r.people.some(v => v.id === p.id)); return shared.length ? recordCopy(language, shared.length > 1 ? 'sharedRounds' : 'shared', { r: shared.map(r => r.round).join(recordCopy(language,'roundSeparator')) }) : p.tables[0] ? recordCopy(language, 'table', { t: p.tables[0].table }) : recordCopy(language, 'noSeat'); }
export function recordSheetRows(vm: RecordVM, p: RecordPerson, detail: RecordProfile | null, language: 'ja' | 'zh' | 'en'): {
    touchpoints: RecordRow[];
    answers: RecordRow[];
    contacts: RecordRow[];
} {
    const cp = (k: Parameters<typeof recordCopy>[1], v?: Record<string, string | number>) => recordCopy(language, k, v);
    const touchpoints: RecordRow[] = vm.rounds.filter(r => r.people.some(v => v.id === p.id)).map(r => ({ icon: 'pin', label: cp('sharedLabel'), value: cp('roundTable', { r: r.round, t: r.table }), small: [r.range, r.theme ? cp('theme', { v: r.theme }) : ''].filter(Boolean).join(' · ') }));
    if (!touchpoints.length && p.tables[0])
        touchpoints.push({ icon: 'pin', label: cp('seats'), value: cp('wasAt', { t: p.tables[0].table }) });
    if (p.recommended && p.why)
        touchpoints.push({ icon: 'target', label: cp('recommendation'), value: p.mobileWhy ?? p.why });
    return { touchpoints, answers: (detail?.answers ?? []).filter(r => r.a.trim()).map((r, i) => ({ icon: (['flag', 'users', 'hand', 'msg'] as const)[i % 4]!, label: r.q, value: r.a })), contacts: (detail?.contactDetails ?? []).filter(r => r.value.trim()).map(r => ({ icon: r.kind === 'email' ? 'mail' : r.kind === 'phone' ? 'phone' : 'wechat', label: cp(r.kind), value: r.value })) };
}

/** Keep six design dots; larger counts share the available mini-card width. */
export function recordPips(total:number,known:number,width:number){const count=Math.min(40,Math.max(0,Math.floor(total)));if(!count)return {count:0,filled:0,gap:3,size:14};const filled=Math.max(0,Math.min(count,Math.round(known/total*count)));if(count<=6&&width>=95)return {count,filled,gap:3,size:14};const gap=Math.min(3,Math.max(0,width)/(count*3)),size=Math.min(14,Math.max(0,width-gap*(count-1))/count);return {count,filled,gap,size};}
