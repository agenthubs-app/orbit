import type { MyEventsResponse } from '../../../api/contract/events-mine';
import type { OrbitLanguage } from '../../../api/contract/language';
import { secondaryCopy } from '../events-going/ns-events-going-model';
import type { EventsPreparation } from './NsEventsEmptyState';
import type { NsEventsViewProps } from './NsEventsView';
export function eventsEmptyPreparation(going: NsEventsViewProps['going'], upcoming: MyEventsResponse | null, profile: unknown, language: OrbitLanguage, onEdit: (field: 'intro' | 'seeking') => void): EventsPreparation | null {
    if (!going)
        return null;
    const cp = secondaryCopy[language];
    const record = profile as {
        completeness?: {
            card?: {
                items?: {
                    key?: unknown;
                    done?: unknown;
                }[];
            };
        };
    } | null;
    const rows = record?.completeness?.card?.items;
    const done = (key: string) => Array.isArray(rows) && rows.some(row => row?.key === key && row.done === true);
    const next = upcoming?.items.find(item => item.eventId === going.card.id);
    return { title: going.card.title, month: going.card.month, day: going.card.day, when: going.card.when, checks: next && !next.privateEvent && !next.eventId.startsWith('assessment:') && Array.isArray(rows) ? [
            { label: cp.signup, done: ['registered', 'pending_review', 'attended'].includes(next.status) },
            { label: cp.intro, done: done('intro'), ...(!done('intro') ? { edit: { label: cp.edit, onPress: () => onEdit('intro') } } : {}) },
            { label: cp.seeking, done: done('seeking'), ...(!done('seeking') ? { edit: { label: cp.edit, onPress: () => onEdit('seeking') } } : {}) },
            { label: cp.seats, done: false, waiting: true },
        ] : [] };
}
