import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { showcaseEnabled } from '../../../src/components/ui/showcase';
import { eventsSecondaryMeInitial, discoverEmptyFixture, discoverPreparationFixture, goingFixture, assessRowsFixture, assessBandFixture, assessPanelFixture, assessFillFixture } from '../../../fixtures/ns-events-secondary-mobile';
import { nsEventsFixture } from '../../../fixtures/ns-events-mobile';
import { NsEventsExploreStateView } from '../../../src/ns/pages/events/NsEventsExploreStateView';
import { NsEventsEmptyState } from '../../../src/ns/pages/events/NsEventsEmptyState';
import { NsEventsThemeSheet } from '../../../src/ns/pages/events/NsEventsThemeSheet';
import type { NsEventsViewProps } from '../../../src/ns/pages/events/NsEventsView';
import { useOrbitLocale } from '../../../src/i18n/OrbitLocaleContext';
import { NsGoingView, NsGoingCodeSheet } from '../../../src/ns/pages/events-going/NsGoingView';
import { NsAssessView } from '../../../src/ns/pages/events-assess/NsAssessView';
import { NsAssessFillView } from '../../../src/ns/pages/events-assess/NsAssessFillView';
const noop = () => undefined;
export default function EventsSecondaryShowcase() {
    const { board, y } = useLocalSearchParams<{
        board?: string;
        y?: string;
    }>(), n = Number(board ?? 30), offset = Number(y ?? 0) || 0;
    const { t } = useOrbitLocale();
    const [draft, setDraft] = useState<import('../../../src/api/contract/event-discover').EventDiscoverQuery>({ themes: ['funding', 'manufacturing_dx'] });
    const [fill, setFill] = useState(assessFillFixture), [search, setSearch] = useState(''), [code, setCode] = useState('K7Q2 9M');
    if (!showcaseEnabled())
        return <Redirect href="/"/>;
    if (n <= 32)
        return <NsGoingView rows={n === 30 ? goingFixture : []} search={search} onSearch={setSearch} empty={n !== 30} ownTabBar initialOffset={offset} onBack={noop} onDiscover={noop} onCode={noop} onNavigate={noop} sheet={<NsGoingCodeSheet visible={n === 32} value={code} error onChange={setCode} onClose={noop} onSubmit={noop}/>}/>;
    if (n >= 37) {
        const f = nsEventsFixture(1);
        const p: NsEventsViewProps = { shell: { searchLabel: t('network.ns.shellSearch'), onSearch: noop, inboxLabel: t('network.ns.shellInbox'), inboxUnread: true, onInbox: noop, meLabel: t('network.ns.shellMe'), meInitial: eventsSecondaryMeInitial, onMe: noop }, going: f.going, search: '', onSearch: noop, filterCount: n === 38 ? 2 : n === 39 ? 1 : 0, filterOpen: n === 38, onFilter: noop, listTitle: t('events.ns.upcoming'), cards: f.cards, empty: null, assess: { url: '', onUrl: noop, onSubmit: noop, busy: false, note: null }, follows: f.follows, onFollow: noop, onFollowsAll: noop, onEvent: noop, onMyEvents: noop, ownTabBar: true, initialOffset: offset };
        if (n === 39)
            return <NsEventsEmptyState {...p} empty={discoverEmptyFixture} preparation={discoverPreparationFixture}/>;
        return <NsEventsExploreStateView {...p} {...(n === 37 ? { pressedId: 'ev-cfo' } : {})} sheet={<NsEventsThemeSheet visible={n === 38} onClose={noop} draft={draft} onChange={setDraft} count={12} onClear={() => setDraft({})} onApply={noop}/>}/>;
    }
    if (n === 36)
        return <NsAssessFillView fill={fill} onChange={setFill} onBack={noop} onSave={noop} initialOffset={offset}/>;
    return <NsAssessView url={n === 34 ? 'https://connpass.com/event/339812/' : n === 35 ? 'https://members.example-club.jp/events/1204' : ''} onUrl={noop} onSubmit={noop} busy={n === 34} aiRead search={search} onSearch={setSearch} rows={assessRowsFixture} panel={assessPanelFixture(n)} band={assessBandFixture} onSelect={noop} onBack={noop} onPoster={noop} onManual={noop} onPaste={noop} onOther={noop} onAdd={noop} onDismiss={noop} onSource={noop} onCandidate={noop} ownTabBar initialOffset={offset}/>;
}
