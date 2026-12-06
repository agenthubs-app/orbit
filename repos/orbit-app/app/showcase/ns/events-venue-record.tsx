import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { recordFixture, recordFixturePersonId, recordMemoFixture, recordMemoFixtureDetail, recordSelectFixture } from '../../../fixtures/ns-events-venue-record-mobile';
import { NsEventsVenueRecordView } from '../../../src/ns/pages/events-venue-record/NsEventsVenueRecordView';
import { NsRecordPersonSheet } from '../../../src/ns/pages/events-venue-record/NsRecordPersonSheet';
import { emptyRecordFilters } from '../../../src/ns/pages/events-venue-record/ns-events-venue-record-model';
import type { RecordTab } from '../../../src/ns/pages/events-venue-record/record-types';
import { NsVenueMemo } from '../../../src/ns/pages/events-venue/NsVenueMemo';
export default function Showcase() {
    const p = useLocalSearchParams<{
        board?: string;
        y?: string;
    }>(), n = Number(p.board ?? 40), vm = recordFixture(n === 43);
    const [closed, setClosed] = useState(false), [added, setAdded] = useState(new Set<string>()), [selected, setSelected] = useState<string | null>(null), [filters, setFilters] = useState(emptyRecordFilters), [tab, setTab] = useState<RecordTab | null>(null);
    const person = [...vm.people,...vm.recs,...vm.rounds.flatMap(r=>r.people),...vm.wanted,...vm.acquaintances].find(r => r.id === (selected ?? recordFixturePersonId(n === 48 ? 44 : n)));
    const add = (id: string) => setAdded(v => new Set(v).add(id));
    const patch = (r: typeof vm.people[number]) => added.has(r.id) ? { ...r, known: true, contactId: 'fx-' + r.id } : r;
    return <NsEventsVenueRecordView key={String(p.board) + String(p.y)} vm={{ ...vm, people: vm.people.map(patch), recs: vm.recs.map(patch), wanted: vm.wanted.map(patch), rounds: vm.rounds.map(r => ({ ...r, people: r.people.map(patch) })) }} tab={tab ?? (n === 41 ? 'recs' : n === 42 || n === 58 ? 'people' : 'groups')} onTab={setTab} onBack={() => undefined} onPerson={id => { setSelected(id); setClosed(false); }} onAdd={add} onReach={() => undefined} onRecap={() => undefined} filters={filters} onFilters={setFilters} loadingPeople={n === 42 || n === 58} banner={n === 56 ? { n: 5, onChoose: () => undefined } : null} onAddMany={async ids => { ids.forEach(add); return { ok: ids, failed: 0 }; }} {...(n === 58 ? { selectFixture: recordSelectFixture } : {})} initialOffset={Number(p.y ?? 0)}>{person && !closed ? <NsRecordPersonSheet vm={vm} person={n === 48 ? { ...patch(person), why: "" } : patch(person)} profile={null} fixtureDetail={n === 48 ? recordMemoFixtureDetail() : vm.fixture!.details[person.id]} memo={n === 48 ? <NsVenueMemo initial={recordMemoFixture} layout="group"/> : null} onRetry={() => undefined} onClose={() => { setClosed(true); setSelected(null); }} onAdd={() => add(person.id)} onProfile={() => undefined} onReach={() => undefined} onCopy={() => undefined}/> : null}</NsEventsVenueRecordView>;
}
