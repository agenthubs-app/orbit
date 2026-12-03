import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { consoleChangeTimes, consoleFixture, consoleNoticePeople, consoleNoticeSample } from "../../../fixtures/ns-host-console-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsStackScreen } from "../../../src/ns/NsStackScreen";
import { NsHostOverviewView } from "../../../src/ns/pages/host-console/NsHostOverviewView";
import { OverviewCancel, OverviewChangePreview, OverviewMenu, OverviewNotice } from "../../../src/ns/pages/host-console/OverviewDialogs";
import { operationsCopy } from "../../../src/ns/pages/host-console/operations-copy";
import { useHostT } from "../../../src/screens/host/useHostT";

const noop = () => undefined;
const copy = operationsCopy("ja");

export default function NsHostConsoleShowcase() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useHostT();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const id = Number(board ?? 47);
  const sample = consoleFixture(id);
  const props = { copy, event: sample.data.event, when: sample.sample.when, close: noop };
  return <View style={{ flex: 1 }}>
    <NsStackScreen initialOffset={Number(y ?? 0)} scrollEnabled={id < 49} nav={{ backLabel: copy("hostNs.console.host"), onBack: noop, actions: [
      { key: "cohosts", icon: "users", label: copy("hostNs.console.cohosts"), onPress: noop },
      { key: "more", icon: "more", label: copy("hostNs.console.more"), onPress: noop },
    ] }}>
      <NsHostOverviewView {...sample} copy={copy} t={t} language="ja" onAction={noop} onSegment={noop} onEdit={noop}
        onPublish={noop} onOpen={noop} onCopy={noop} onQr={noop} />
    </NsStackScreen>
    {id === 49 ? <OverviewMenu {...props} status={t("sDraft")} options={["edit", "reissue", "open", "archive", "cancel"]} choose={noop} /> : null}
    {id === 50 ? <OverviewCancel {...props} busy={false} confirm={noop} noteError={t("cfNoteInvalid")} /> : null}
    {id === 51 ? <OverviewChangePreview {...props} when={sample.sample.changeWhen ?? props.when} {...consoleChangeTimes} /> : null}
    {id === 52 ? <OverviewNotice {...props} busy={false} preview={consoleNoticeSample} sample={consoleNoticePeople} confirm={noop} /> : null}
  </View>;
}
