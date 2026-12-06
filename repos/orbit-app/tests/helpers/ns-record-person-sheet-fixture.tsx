import { useLocalSearchParams } from 'expo-router';
import { recordFixture } from '../../fixtures/ns-events-venue-record-mobile';
import { NsRecordPersonSheet } from '../../src/ns/pages/events-venue-record/NsRecordPersonSheet';

const noop = () => {};
export function RecordSheetFixture() {
  const params = useLocalSearchParams<{ count?: string; tags?: string }>();
  const vm = { ...recordFixture(), ...(params.count ? { questionCount: Number(params.count) } : {}) };
  return <NsRecordPersonSheet vm={vm}
    person={{ ...vm.people[0]!, wanted: params.tags === 'true', recommended: false, known: false }}
    profile={null} loading onRetry={noop} onClose={noop} onAdd={noop}
    onProfile={noop} onReach={noop} onCopy={noop} />;
}
