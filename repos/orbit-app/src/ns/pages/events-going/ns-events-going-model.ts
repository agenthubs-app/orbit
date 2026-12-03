import type { MyEventItem } from '../../../api/contract/events-mine';
import type { OrbitLanguage } from '../../../api/contract/language';
import { eventsSecondaryNs as ja } from '../../../i18n/ja/eventsSecondaryNs';
import { eventsSecondaryNs as zh } from '../../../i18n/zh/eventsSecondaryNs';
import { eventsSecondaryNs as en } from '../../../i18n/en/eventsSecondaryNs';
type LocalCopy<T> = {
    [K in keyof T as K extends `eventsSecondaryNs.${infer Key}` ? Key : never]: string;
};
function localSecondaryCopy<T extends Record<string, string>>(copy: T): LocalCopy<T> { return Object.fromEntries(Object.entries(copy).map(([key, value]) => [key.replace(/^eventsSecondaryNs\./u, ''), value])) as LocalCopy<T>; }
export const secondaryCopy = { ja: localSecondaryCopy(ja), zh: localSecondaryCopy(zh), en: localSecondaryCopy(en) };
export type SecondaryCopy = LocalCopy<typeof ja>;
export const secondaryText = (text: string, params: Record<string, string | number>) => text.replace(/\{(\w+)\}/gu, (m, k: string) => String(params[k] ?? m));
export const normalizeCode = (raw: string) => raw.trim().toUpperCase().replace(/[\s-]/gu, '');
export const codeValid = (raw: string) => /^[A-Z0-9]{8}$/u.test(normalizeCode(raw));
export const codeHref = (raw: string) => `/register/${encodeURIComponent(normalizeCode(raw))}`;
export interface GoingRow {
    id: string;
    href: string;
    month: string;
    day: string;
    title: string;
    past?: boolean;
    tag: string | null;
    line: string | null;
    action: {
        label: string;
        href: string;
    } | null;
}
export function monthDay(iso: string | null | undefined, language: OrbitLanguage) {
    const ms = Date.parse(iso ?? '');
    if (!Number.isFinite(ms))
        return { month: '', day: '—' };
    const d = new Date(ms + 9 * 3600000);
    return { month: secondaryText(secondaryCopy[language].month, { n: d.getUTCMonth() + 1 }), day: String(d.getUTCDate()) };
}
export function goingRows(upcoming: readonly MyEventItem[], past: readonly MyEventItem[], language: OrbitLanguage): GoingRow[] {
    const cp = secondaryCopy[language];
    return [...upcoming.filter(i => i.status !== 'cancelled' && i.status !== 'rejected').map(i => ({ i, past: false })), ...past.map(i => ({ i, past: true }))].map(({ i, past }) => {
        const did = i.status === 'attended' || Boolean(i.selfAttendance), orbit = !i.privateEvent && !i.eventId.startsWith('assessment:');
        const href = i.privateEvent ? `/events?privateEvent=${encodeURIComponent(i.eventId)}` : i.href.replace(/^\/app(?=\/)/u, '');
        return { id: i.eventId, href, ...monthDay(i.startsAt, language), title: i.title, past,
            tag: past ? (did ? cp.attended : i.status === 'cancelled' ? cp.cancelled : i.status === 'registered' || i.status === 'pending_review' ? cp.notCheckedIn : null) : i.status === 'registered' || i.status === 'attended' ? cp.confirmed : i.status === 'pending_review' ? cp.pending : i.status === 'waitlisted' ? cp.waitlisted : i.status === 'planned' ? cp.planned : null,
            line: !past && i.meetCount ? secondaryText(cp.wantN, { n: i.meetCount }) : !past && orbit && (i.status === 'registered' || did) ? cp.seatsLater : null,
            action: orbit && (!past || did) ? { label: past ? cp.recap : cp.prep, href: `/events/${encodeURIComponent(i.eventId)}/${past ? 'after' : 'prep'}` } : null };
    });
}
