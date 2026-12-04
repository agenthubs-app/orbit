import { Redirect, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";

import { matchingFixture, matchingMoveSample, newcomers, seatOptions } from "../../../fixtures/ns-host-matching-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsStackScreen } from "../../../src/ns/NsStackScreen";
import { useNsFontsReady } from "../../../src/ns/NsText";
import { OpsText } from "../../../src/ns/pages/host-console/OperationsParts";
import { operationsCopy } from "../../../src/ns/pages/host-console/operations-copy";
import { MatchingMoveDialog, MatchingPublishDialog } from "../../../src/ns/pages/host-matching/MatchingDialogs";
import { MatchingSeatPreview, SeatPreviewDock, SeatPreviewSheet } from "../../../src/ns/pages/host-matching/MatchingSeatPreview";
import { MatchingActionsDock, NsHostMatchingView, type MatchingActions } from "../../../src/ns/pages/host-matching/NsHostMatchingView";
import { HostIcon } from "../../../src/ns/host-components";
import { useNsTheme } from "../../../src/ns/theme";
import { useHostT } from "../../../src/screens/host/useHostT";

const noop = () => undefined;
const actions: MatchingActions = { round: noop, conditions: noop, change: noop, save: noop, generate: noop, publish: noop, remind: noop, fill: noop, move: noop };
const copy = operationsCopy("ja");

export default function NsHostMatchingShowcase() {
  const { board, y, toast } = useLocalSearchParams<{ board?: string; y?: string; toast?: string }>();
  const { t } = useHostT();
  const { dark } = useNsTheme();
  const ready = useNsFontsReady();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const id = Number(board ?? 53);
  const { data, when, sample } = matchingFixture(id);
  const picked = newcomers.filter((row) => !row.checked);
  const first = picked[0]!;
  return <View style={{ flex: 1 }}>
    <NsStackScreen initialOffset={Number(y ?? 0)} scrollEnabled={id !== 56 && id !== 57 && id !== 59} nav={{
      backLabel: id === 59 ? copy("hostNs.matching.matching") : data.event.title, onBack: noop, actions: id === 59 ? [] : [
        { key: "cohosts", icon: "users", label: copy("hostNs.console.cohosts"), onPress: noop },
        { key: "more", icon: "more", label: copy("hostNs.console.more"), onPress: noop },
      ],
    }}>
      {id === 59 ? <MatchingSeatPreview rows={picked} copy={copy} />
        : <NsHostMatchingView data={data} conditions={data.conditions} copy={copy} t={t} when={when} actions={actions} busy={false} sample={sample} />}
    </NsStackScreen>
    {ready ? (id === 59 ? <SeatPreviewDock copy={copy} /> : <MatchingActionsDock data={data} copy={copy} actions={actions} busy={false} />) : null}
    {id === 56 && sample.previewMove ? <MatchingMoveDialog copy={copy} moving={sample.previewMove} tables={data.tables}
      round={data.round} busy={false} close={noop} choose={noop} sample={matchingMoveSample} /> : null}
    {id === 57 ? <MatchingPublishDialog copy={copy} data={data} t={t} close={noop} busy={false} send={noop} sample /> : null}
    {id === 59 ? <SeatPreviewSheet row={first} options={seatOptions} copy={copy} /> : null}
    {ready && toast === "1" && sample.toast ? <View style={s.toast}>
      <HostIcon name="check" size={15} color={dark ? "#b8c4f4" : "#a9b7f0"} /><OpsText style={{ color: "#ffffff" }}>{sample.toast}</OpsText>
    </View> : null}
  </View>;
}

const s = StyleSheet.create({
  toast: { position: "absolute", bottom: 21, left: 14, right: 14, borderRadius: 10, backgroundColor: "#1f1f22", boxShadow: "0 12px 30px -10px rgba(0,0,0,0.4)", minHeight: 44, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 12 },
});
