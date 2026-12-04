// D4 candidate adapter. Connect to the existing discover Screen only after the secondary gate passes.
import type { MyEventsResponse } from '../../../api/contract/events-mine';
import { useApiResource } from '../../../hooks/useApiResource';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { eventsEmptyPreparation } from './ns-events-empty-model';
import type { NsEventsViewProps } from './NsEventsView';
export function useNsEventsEmptyPreparation({ enabled, going, upcoming, onEdit }: {
    enabled: boolean;
    going: NsEventsViewProps['going'];
    upcoming: MyEventsResponse | null;
    onEdit: (field: 'intro' | 'seeking') => void;
}) {
    const { language } = useOrbitLocale();
    const next = going ? upcoming?.items.find(item => item.eventId === going.card.id) : null;
    const needsProfile = Boolean(next && !next.privateEvent && !next.eventId.startsWith('assessment:'));
    const profile = useApiResource<unknown>('/api/profile', () => false, { enabled: enabled && needsProfile });
    return eventsEmptyPreparation(going, upcoming, profile.kind === 'success' ? profile.data : null, language, onEdit);
}
