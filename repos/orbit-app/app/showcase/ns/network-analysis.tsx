import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { nsAnalysisDesignFixture, nsAnalysisDrillDesignFixture } from "../../../fixtures/ns-network-analysis-mobile";
import { NsAnalysisView } from "../../../src/ns/pages/network-analysis/NsAnalysisView";
import { NsAnalysisDrillView } from "../../../src/ns/pages/network-analysis/NsAnalysisDrillView";
export default function NsNetworkAnalysisShowcase() {
  const params = useLocalSearchParams<{ board?: string; y?: string }>(); const board = Number(params.board ?? 1); const router = useRouter();
  const vm = useMemo(() => nsAnalysisDesignFixture(board === 1 ? "locked" : board === 2 ? "ref" : board === 4 ? "noplan" : board === 8 ? "error" : "default"), [board]);
  const drill = useMemo(() => nsAnalysisDrillDesignFixture(), []); const noop = () => {};
  return board === 5 ? <NsAnalysisDrillView vm={drill} onBack={() => router.back()} onOpenPerson={noop} onNavigate={noop} onMore={noop} loadingMore={false} hasMore={false} initialOffset={Number(params.y ?? 0)} fixture />
    : <NsAnalysisView vm={vm} tab={board === 6 ? "opportunities" : board === 7 ? "insight" : "structure"} onTab={noop} onBack={() => router.back()} onNavigate={noop} onOpenPerson={noop} onRecompute={noop} onAddTask={noop} onMoreInsight={noop} onMoreDormant={noop} initialOffset={Number(params.y ?? 0)} fixture />;
}
