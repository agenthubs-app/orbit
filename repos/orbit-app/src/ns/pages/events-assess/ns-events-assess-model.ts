import type { EventAssessmentContract, EventAssessmentFacts, EventAssessmentPatchInput } from '../../../api/contract/event-assessment';
import type { OrbitLanguage } from '../../../api/contract/language';
import type { SecondaryIconName } from '../events-going/events-secondary-components';
import { EVENT_PRICE_FREE, EVENT_AREA_ONLINE } from '../../../api/compute/event-score-input';
import { appEventWhen } from '../../../screens/events/v2/events-model';
import { relevanceRows, type RelevanceT } from '../../../screens/events/v2/Relevance';
import { monthDay, secondaryCopy, secondaryText } from '../events-going/ns-events-going-model';
export interface AssessRow {
    id: string;
    month: string;
    day: string;
    title: string;
    tag: string | null;
    sub: string;
    source: string;
    accent?: boolean;
}
export type AssessPanel = {
    kind: 'result';
    id: string;
    month: string;
    day: string;
    title: string;
    organizer: string | null;
    url: string | null;
    source: string;
    kv: {
        label: string;
        value: string;
        note?: string | null;
    }[];
    relations: {
        icon: SecondaryIconName;
        main: string;
        basis: string | null;
    }[];
    decision: 'added' | 'dismissed' | null;
} | {
    kind: 'reading';
    host: string;
    step: number;
    seconds: string | null;
} | {
    kind: 'failed';
    host: string;
    reason: string;
    quotaText?: string | null;
    candidates: readonly {
        title: string;
        url?: string | null;
        line: string;
    }[];
} | null;
export interface AssessFill {
    id: string | null;
    poster: string | null;
    blurry: boolean;
    title: string;
    organizer: string;
    when: string;
    whenText: string;
    venue: string;
    fee: 'free' | 'paid' | 'unknown' | null;
    amount: string;
    basis: Partial<Record<'organizer' | 'startsAt' | 'venue', 'guessed' | 'missing'>>;
    whenHint: string | null;
    focusVenue?: boolean;
}
export interface AssessBand {
    total: number;
    clash: number;
    groups: {
        label: string;
        n: number;
    }[];
}
export const assessmentHost = (url: string | null | undefined) => {
    try {
        return new URL(url ?? '').host.replace(/^www\./u, '');
    }
    catch {
        return '';
    }
};
const md = (iso: string | null | undefined) => { const d = monthDay(iso, 'en'); return d.month ? `${d.month}/${d.day}` : ''; };
export const assessmentClash = (i: EventAssessmentContract) => i.cautions?.some(c => c.kind === 'calendar') ?? false;
const place = (f: EventAssessmentFacts, lang: OrbitLanguage) => f.venue ?? (f.area === EVENT_AREA_ONLINE ? secondaryCopy[lang].online : f.area) ?? '';
export function assessmentRow(item: EventAssessmentContract, lang: OrbitLanguage): AssessRow {
    const cp = secondaryCopy[lang], f = item.facts, r = item.relevance, clash = assessmentClash(item);
    const tag = item.status === 'reading' ? cp.reading : clash ? cp.plan : r?.people[0]?.label ?? (r?.topic?.labels.length ? cp.theme : null);
    const when = appEventWhen(f.startsAt, lang)?.replace(/\s\d{1,2}:\d{2}.*$/u, '');
    const source = item.sourceKind === 'poster' ? cp.fromPoster : item.sourceKind === 'manual' ? cp.typedIn : assessmentHost(f.url) || item.sourceLabel || cp.pastedText;
    return { id: item.id, ...monthDay(f.startsAt, lang), title: f.title ?? item.sourceLabel ?? '', tag, accent: !clash, sub: clash ? cp.clash : [when, place(f, lang), r?.topic?.labels.length ? cp.topicNear : null].filter(Boolean).join(' · '), source: `${source} · ${secondaryText(cp.checkedOn, { d: md(item.createdAt) })}` };
}
export function assessmentPanel(item: EventAssessmentContract, lang: OrbitLanguage, t: RelevanceT): AssessPanel {
    const cp = secondaryCopy[lang], f = item.facts;
    if (item.status === 'reading')
        return { kind: 'reading', host: assessmentHost(f.url) || item.sourceLabel || '', step: 0, seconds: null };
    if (item.status === 'failed')
        return { kind: 'failed', host: assessmentHost(f.url) || item.sourceLabel || '', reason: item.failureReason ?? 'unknown', candidates: (item.pageCandidates ?? []).map(c => ({ title: c.title, url: c.url ?? null, line: [c.venue, c.startsAt ? appEventWhen(c.startsAt, lang) : null].filter(Boolean).join(' · ') })) };
    const kv: NonNullable<Extract<AssessPanel, {
        kind: 'result';
    }>>['kv'] = [];
    if (f.startsAt)
        kv.push({ label: cp.kWhen, value: (appEventWhen(f.startsAt, lang) ?? '') + (f.endsAt && Number.isFinite(Date.parse(f.endsAt)) ? '–' + new Date(Date.parse(f.endsAt) + 9 * 3600000).toISOString().slice(11, 16) : ''), note: assessmentClash(item) ? cp.clash : null });
    if (place(f, lang))
        kv.push({ label: cp.kWhere, value: place(f, lang) });
    if (f.price)
        kv.push({ label: cp.kFee, value: f.price === EVENT_PRICE_FREE ? cp.free : f.price });
    const icons: Record<string, SecondaryIconName> = { people: 'users', known: 'hand', topic: 'target', budget: 'wallet', travel: 'pin', calendar: 'calendar' };
    return { kind: 'result', id: item.id, ...monthDay(f.startsAt, lang), title: f.title ?? item.sourceLabel ?? '', organizer: f.organizer ?? null, url: f.url ?? null,
        source: secondaryText(item.sourceKind === 'poster' ? cp.readPoster : item.sourceKind === 'manual' ? cp.readTyped : cp.readFrom, { v: assessmentHost(f.url) || item.sourceLabel || cp.pastedText, d: md(item.assessedAt ?? item.createdAt) }), kv, relations: relevanceRows(item.relevance, t).slice(0, 3).map(r => ({ icon: icons[r.kind] ?? 'target', main: r.main, basis: r.basis })), decision: item.userDecision ?? null };
}
export function assessmentFill(item: EventAssessmentContract | null, lang: OrbitLanguage): AssessFill {
    const f = item?.facts ?? {}, basis = item?.factBasis ?? {}, ms = Date.parse(f.startsAt ?? '');
    return { id: item?.id ?? null, poster: item?.posterAssetIds?.[0] ? `/api/events/assessments/posters/${encodeURIComponent(item.posterAssetIds[0])}` : null, blurry: item?.readIssue === 'blurry', title: f.title ?? '', organizer: f.organizer ?? '', when: Number.isFinite(ms) ? new Date(ms + 9 * 3600000).toISOString().slice(0, 16) : '', whenText: appEventWhen(f.startsAt, lang) ?? '', venue: f.venue ?? '', fee: f.price === EVENT_PRICE_FREE ? 'free' : f.price ? 'paid' : item ? 'unknown' : null, amount: f.price && f.price !== EVENT_PRICE_FREE ? f.price.replace(/[^\d]/gu, '') : '', basis: { ...(basis.organizer === 'guessed' ? { organizer: 'guessed' as const } : {}), ...(basis.startsAt === 'guessed' ? { startsAt: 'guessed' as const } : item && !f.startsAt ? { startsAt: 'missing' as const } : {}), ...(basis.venue === 'guessed' ? { venue: 'guessed' as const } : item && !f.venue ? { venue: 'missing' as const } : {}) }, whenHint: null };
}
export function assessmentFillInput(f: AssessFill): EventAssessmentPatchInput {
    const facts: EventAssessmentFacts = {}, unknownFields: ('startsAt' | 'venue' | 'price')[] = [];
    if (f.title.trim())
        facts.title = f.title.trim();
    if (f.organizer.trim())
        facts.organizer = f.organizer.trim();
    if (f.when)
        facts.startsAt = `${f.when.slice(0, 16)}:00+09:00`;
    else
        unknownFields.push('startsAt');
    if (f.venue.trim())
        facts.venue = f.venue.trim();
    else
        unknownFields.push('venue');
    if (f.fee === 'free')
        facts.price = EVENT_PRICE_FREE;
    else if (f.fee === 'paid' && f.amount)
        facts.price = `¥${Number(f.amount).toLocaleString('en-US')}`;
    else
        unknownFields.push('price');
    return { facts, unknownFields };
}
