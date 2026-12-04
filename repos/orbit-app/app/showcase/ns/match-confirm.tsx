import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { nsMatchConfirmFixture } from "../../../fixtures/ns-match-confirm-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import type { MessageKey } from "../../../src/i18n/messages";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { mcCopy, mcVm } from "../../../src/ns/pages/match-confirm/match-confirm-model";
import { MC_NOOP, NsMatchConfirmView } from "../../../src/ns/pages/match-confirm/NsMatchConfirmView";
import { useNsTheme } from "../../../src/ns/theme";

// マッチング情報の確認 · 新风格 showcase：?board=82–85（门禁 scripts/visual/ns-views/match-confirm.json 只比面板区域；背后的首页不在本批）。
export default function NsMatchConfirmShowcaseRoute() {
  const { board } = useLocalSearchParams<{ board?: string }>();
  const { language, t } = useOrbitLocale();
  const { c } = useNsTheme();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const f = nsMatchConfirmFixture(Number(board ?? 82));
  const vm = mcVm(f.draft, { language, t: (key) => t(key as MessageKey), open: f.open, query: f.query, attempted: f.attempted, failed: f.failed });
  return (
    <View key={board ?? "82"} style={{ flex: 1, backgroundColor: c.pg }}>
      <NsMatchConfirmView fixture vm={vm} person={f.person} acts={MC_NOOP} focus={f.focus} removeLabel={(label) => `${mcCopy(language, "remove")}: ${label}`} />
    </View>
  );
}
