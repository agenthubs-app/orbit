import { Redirect, useLocalSearchParams } from "expo-router";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { memoDetailFixture, memoEditFixture, memoListFixture } from "../../../fixtures/ns-task-memo-mobile";
import { NsMemoEditView } from "../../../src/ns/pages/task-memo/NsMemoEditView";
import { NsMemoDetailView, NsMemoListView } from "../../../src/ns/pages/task-memo/NsMemoViews";

const noop = () => {};

export default function NsTaskMemoShowcase() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const initialOffset = Number(y) || 0;
  if (board === "46") return <NsMemoDetailView {...memoDetailFixture} initialOffset={initialOffset} onBack={noop} onEdit={noop}
    onOpenLink={noop} ownTab />;
  if (board === "48") return <NsMemoEditView {...memoEditFixture} initialOffset={initialOffset}
    onBack={noop} onSave={noop} onTitle={noop} onBody={noop} onKind={noop} onChoose={noop} onRemove={noop} onPlan={noop} />;
  const empty = board === "47";
  return <NsMemoListView initialOffset={initialOffset} query="" filter="all"
    groups={empty ? [] : [{ items: memoListFixture }]} empty={empty} loadingMore={!empty} ownTab
    onBack={noop} onQuery={noop} onFilter={noop} onAdd={noop} onOpen={noop} />;
}
