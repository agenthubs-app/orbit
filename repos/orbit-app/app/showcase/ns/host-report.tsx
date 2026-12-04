import { Redirect, useLocalSearchParams } from "expo-router";

import {
  afterReport, afterReportSample, AfterWhen, beforeReport, beforeReportSample, BeforeWhen,
  mineReport, mineReportSample, noPlanReportSample, reportTitle, reportPastTitle,
} from "../../../fixtures/ns-host-report-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsHostOverallReport, NsHostPersonalReport, ReportTabs } from "../../../src/ns/pages/host-report/NsHostReportView";
import { NsHostSettingsFrame } from "../../../src/ns/pages/host-setup/NsHostSettingsFrame";
import { e4Copy } from "../../../src/ns/pages/host-setup/settings-copy";

const noop = () => undefined;
const t = e4Copy("ja");
export default function NsHostReportShowcase() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const personal = board === "73" || board === "74";
  const before = board !== "72" && !personal;
  const nav = { backLabel: before ? reportTitle : reportPastTitle, onBack: noop, actions: [
    { key: "cohosts", icon: "users" as const, label: t("hostNs.cohosts.title"), onPress: noop },
    { key: "more", icon: "more" as const, label: t("hostNs.console.more"), onPress: noop },
  ] };
  return <NsHostSettingsFrame nav={nav} title={t("hostNs.report.title")} subtitle={before ? BeforeWhen : AfterWhen}
    testID="ns-host-report" offset={Number(y ?? 0)}>
    <ReportTabs t={t} mine={personal} change={noop} />
    {personal ? <NsHostPersonalReport t={t} mine={board === "73" ? mineReport : { ...mineReport, contributionLabel: null }}
      sample={board === "73" ? mineReportSample : noPlanReportSample} /> :
      <NsHostOverallReport t={t} all={before ? beforeReport : afterReport} approved={41} sample={before ? beforeReportSample : afterReportSample} />}
  </NsHostSettingsFrame>;
}
