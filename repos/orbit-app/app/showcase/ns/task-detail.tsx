import { Redirect, useLocalSearchParams } from "expo-router";
import { nsTaskDetailFixture } from "../../../fixtures/ns-task-detail-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsTaskDetailView } from "../../../src/ns/pages/task-detail/NsTaskDetailView";

export default function NsTaskDetailShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const noop = () => undefined;
  return <NsTaskDetailView data={nsTaskDetailFixture} onBack={noop} onEdit={noop} onComplete={noop} onDelete={noop} onContact={noop} onSource={noop}
    confirmDelete={Number(board) === 15} onShowDelete={noop} onCloseDelete={noop} initialOffset={Number(y) || 0} />;
}
