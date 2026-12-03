import type { ReactNode } from "react";
import { View } from "react-native";
import { NsCard, NsSkeletonRow, NsSearchToolbar } from "../../components";
import { NsAnalysisFrame, AnalysisStack } from "./NsAnalysisView";
import { AnalysisButton, AnalysisButtons, AnalysisCard, AnalysisObservations, AnalysisPerson, AnalysisText, useAnalysisStyles, useAnalysisText } from "../../network-analysis-components";
import type { NsAnalysisDrillVM } from "./ns-network-analysis-types";
import { AX } from "./ns-network-analysis-model";
export interface NsAnalysisDrillViewProps { vm: NsAnalysisDrillVM; onBack: () => void; onOpenPerson: (id: string) => void; onNavigate: (href: string) => void; onMore: () => void; loadingMore: boolean; hasMore: boolean; initialOffset?: number; notice?: ReactNode; fixture?: boolean; sortControl?: ReactNode }
export function NsAnalysisDrillView(p: NsAnalysisDrillViewProps) {
  const t = useAnalysisText(); const { s, c } = useAnalysisStyles(); const vm = p.vm;
  return <NsAnalysisFrame title={t(vm.title)} sub={t(vm.sub)} back={t(AX.backAnalysis)} onBack={p.onBack} initialOffset={p.initialOffset ?? 0} testID="ns-network-analysis-list" onEndReached={p.hasMore && !p.loadingMore ? p.onMore : undefined}>
    {p.notice}<AnalysisCard title={t(vm.about.title)} footer={vm.about.listHref || vm.about.review ? <AnalysisButtons>{vm.about.listHref ? <AnalysisButton flat icon="users" label={t(AX.openInList)} onPress={() => p.onNavigate(vm.about.listHref!)} /> : null}{vm.about.review ? <AnalysisButton primary icon="check" label={t(vm.about.review)} /> : null}</AnalysisButtons> : null}>
      <View style={s.stack}>{vm.about.stack.length ? <View><AnalysisStack values={vm.about.stack.map(r => r.pct)} /><View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>{vm.about.stack.map((r, k) => <View key={k} style={{ flex: 1 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 20 }}><View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: [c.acc, c.accMid, c.acc2, c.ink4][k] }} /><AnalysisText small muted style={{ flexShrink: 0 }}>{t(r.label)}</AnalysisText></View><AnalysisText bold style={{ fontSize: 18, lineHeight: 24 }}>{r.n}</AnalysisText></View>)}</View></View> : null}{vm.about.obs ? <AnalysisObservations rows={[vm.about.obs]} /> : null}</View>
    </AnalysisCard>
    {vm.search ? <NsSearchToolbar value="" onChangeText={() => {}} placeholder={t(vm.search)} filterLabel={t(AX.sortTitle)} onFilter={() => {}} filterCount={0} /> : null}
    {p.sortControl}
    <NsCard style={{ paddingTop: 6, paddingBottom: 10, paddingHorizontal: 14 }}>{vm.mobilePeople.map((person, k) => <AnalysisPerson person={person} key={person.id ?? k} onOpen={p.onOpenPerson} />)}{p.fixture || p.loadingMore ? <><NsSkeletonRow /><NsSkeletonRow /></> : null}{!vm.mobilePeople.length && !p.loadingMore ? <AnalysisText small muted>{t(AX.listEmpty)}</AnalysisText> : null}</NsCard>
  </NsAnalysisFrame>;
}
