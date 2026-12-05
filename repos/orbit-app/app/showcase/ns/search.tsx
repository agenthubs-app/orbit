import { Redirect, useLocalSearchParams } from "expo-router";
import { nsSearchBoards } from "../../../fixtures/ns-search-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsSearchView } from "../../../src/ns/pages/search/NsSearchView";

const noop = () => undefined;

export default function NsSearchShowcase() {
  const { board } = useLocalSearchParams<{ board?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const fixture = nsSearchBoards[Number(board)] ?? nsSearchBoards[1]!;
  return <NsSearchView {...fixture} preview={{ askPressed: Number(board) === 7 }}
    onQuery={noop} onClear={noop} onOpen={noop} onAsk={noop} onRetry={noop} onClose={noop} />;
}
