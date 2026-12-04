import { Redirect, useLocalSearchParams } from "expo-router";

import { nsMeetingDetailFixture } from "../../../fixtures/ns-meeting-detail-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { MD_NOOP, NsMeetingDetailView } from "../../../src/ns/pages/meeting-detail/NsMeetingDetailView";

// 面談の詳細 · 新风格 showcase：?board=79（詳細）/ 80（動かす）/ 81（キャンセル）&y=<滚动>，门禁 scripts/visual/ns-views/meeting-detail.json 用。
// 真实路由 /schedule/meetings/[id] 不切换（MeetingDetailsContract 缺数据，见 meeting-detail-model MD_CONTRACT_GAPS）。
export default function NsMeetingDetailShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { language } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 79);
  return <NsMeetingDetailView key={board ?? "79"} vm={nsMeetingDetailFixture(language)} acts={MD_NOOP} y={Number(y ?? 0)} sheet={n === 80 ? "move" : n === 81 ? "cancel" : null} />;
}
