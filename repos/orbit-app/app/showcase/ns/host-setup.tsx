import { Redirect, useLocalSearchParams } from "expo-router";

import { questionLibrarySample, setupFixture, setupQuestions, setupWhen } from "../../../fixtures/ns-host-setup-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsButton, NsButtonRow } from "../../../src/ns/controls";
import { NsHostSettingsFrame } from "../../../src/ns/pages/host-setup/NsHostSettingsFrame";
import { NsHostSetupView } from "../../../src/ns/pages/host-setup/NsHostSetupView";
import { NsHostQuestionLibrary } from "../../../src/ns/pages/host-setup/NsHostQuestionLibrary";
import { e4Copy } from "../../../src/ns/pages/host-setup/settings-copy";
import { setupDraftOf } from "../../../src/ns/pages/host-setup/setup-model";

const noop = () => undefined;
const t = e4Copy("ja");
export default function NsHostSetupShowcase() {
  const { board, y, dock } = useLocalSearchParams<{ board?: string; y?: string; dock?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const offset = Number(y ?? 0);
  if (board === "70") return <NsHostQuestionLibrary t={t} language="ja" category="all" setCategory={noop}
    questions={setupQuestions} query="" setQuery={noop} selected={["industry", "stage"]} setSelected={noop}
    onClose={noop} onAdd={noop} sample={questionLibrarySample} offset={offset} dock={dock === "1"} />;
  const empty = board !== "69";
  const { data, sample } = setupFixture(empty);
  const nav = { backLabel: data.event.title, onBack: noop, actions: [
    { key: "cohosts", icon: "users" as const, label: t("hostNs.cohosts.title"), onPress: noop },
    { key: "more", icon: "more" as const, label: t("hostNs.console.more"), onPress: noop },
  ] };
  return <NsHostSettingsFrame nav={nav} title={t("hostNs.setup.title")} subtitle={setupWhen} testID="ns-host-setup"
    offset={offset} dock={dock === "1" ? <NsButtonRow>
      {empty ? <NsButton label={t("hostNs.setup.save")} onPress={noop} /> : null}
      <NsButton label={t(empty ? "hostNs.setup.publish" : "hostNs.setup.publishChanges")} primary onPress={noop} />
    </NsButtonRow> : null}>
    <NsHostSetupView t={t} data={data} draft={setupDraftOf(data)} when={setupWhen ?? ""}
      deadline={t("hostNs.setup.untilEnd")} sample={sample} />
  </NsHostSettingsFrame>;
}
