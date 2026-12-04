import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import {
  hostPeopleFixtureCode, hostPeopleFixtureLink, peopleFewLegend, peopleShareExample, peopleFewHeadline, peopleManyHeadline, hostPeopleFixtureTitle, hostPeopleFixtureWhen,
  peopleCancelFixture, peopleFixture, peopleMenuFixture, peopleSettingsFixture, personFixture, personFixtureNote,
} from "../../../fixtures/ns-host-people-mobile";
import { UiPressable } from "../../../src/components/ui/Pressable";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { HostIcon } from "../../../src/ns/host-components";
import { NsStackScreen } from "../../../src/ns/NsStackScreen";
import { NsText, useNsFontsReady } from "../../../src/ns/NsText";
import { OpsButton, OpsIcon, OpsSection, OpsText } from "../../../src/ns/pages/host-console/OperationsParts";
import { OperationsSheetButton } from "../../../src/ns/pages/host-console/OperationsSheet";
import { operationsCopy } from "../../../src/ns/pages/host-console/operations-copy";
import { NsHostPeopleView, PeopleLink, PeopleSettings } from "../../../src/ns/pages/host-people/NsHostPeopleView";
import { NsHostPersonView, PersonDock } from "../../../src/ns/pages/host-people/NsHostPersonView";
import { peopleCopy } from "../../../src/ns/pages/host-people/people-copy";
import { operationPeopleLabels } from "../../../src/ns/pages/host-people/people-labels";
import { PeopleActionSheet, PeopleSheetRow } from "../../../src/ns/pages/host-people/PeopleActionSheet";
import { InlineStrong, PersonAvatar } from "../../../src/ns/pages/host-people/PeopleParts";
import { useNsTheme } from "../../../src/ns/theme";
import { useHostT } from "../../../src/screens/host/useHostT";

const noop = () => undefined;
const copy = peopleCopy("ja");
const ops = operationsCopy("ja");

export default function NsHostPeopleShowcase() {
  const { board, y, dock } = useLocalSearchParams<{ board?: string; y?: string; dock?: string }>();
  const { t } = useHostT();
  const { c } = useNsTheme();
  const ready = useNsFontsReady();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const id = Number(board ?? 60);
  const labels = operationPeopleLabels(copy, t);
  const { groups, title, detail, filled } = peopleFixture(id);
  const empty = id === 60;
  const actions = id === 63 ? [] : [
    { key: "cohosts", icon: "users", label: ops("hostNs.console.cohosts"), onPress: noop },
    { key: "more", icon: "more", label: ops("hostNs.console.more"), onPress: noop },
  ] as const;
  return <View style={{ flex: 1 }}>
    <NsStackScreen initialOffset={Number(y ?? 0)} nav={{ backLabel: id === 63 ? labels.title : hostPeopleFixtureTitle, onBack: noop, actions }}>
      {id === 63 ? <NsHostPersonView person={personFixture} labels={labels.person} matchingNote={personFixtureNote} /> :
        <NsHostPeopleView title={labels.title} when={hostPeopleFixtureWhen} band={{ title: id === 61 ? <>{peopleFewHeadline[0]} <InlineStrong>{peopleFewHeadline[1]}</InlineStrong>{peopleFewHeadline[2]}</> : empty ? title : <>{peopleManyHeadline[0]}<InlineStrong>{peopleManyHeadline[1]}</InlineStrong>{peopleManyHeadline[2]}</>, detail, total: 60, filled, ...(!empty && id !== 61 ? { titleShift: -1 / 3 } : {}), ...(id === 61 ? { legendEnd: <OpsText kind="meta">{peopleFewLegend[0]}<NsText style={{ fontSize: 14, fontWeight: "600", letterSpacing: -0.28, color: c.ink }}>{peopleFewLegend[1]}</NsText>{peopleFewLegend[2]}</OpsText> } : {}) }} labels={labels}
          sample={empty} groups={groups} actions={{ open: noop, menu: noop }}
          {...(!empty ? {
            search: { label: t("pSearchPh"), value: "", onChange: noop, tools: <UiPressable accessibilityRole="button" accessibilityLabel={t("pIncomplete")} onPress={noop}
              style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm }}>
              <HostIcon name="sliders" color={c.ink2} size={16} />
            </UiPressable> },
            segments: [
              { key: "planned", label: labels.planned, count: filled, active: true, onPress: noop },
              { key: "checked", label: copy("hostNs.people.checked"), count: 0, active: false, onPress: noop },
              { key: "cancelled", label: copy("hostNs.people.cancelled"), count: id === 61 ? 0 : 2, active: false, onPress: noop },
            ],
          } : {})}
          listFooter={id === 61 ? <View style={{ paddingVertical: 8, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <OpsIcon name="link" />
            <OpsText kind="small" style={{ flex: 1 }}>{peopleShareExample}</OpsText>
            <OpsButton label={copy("hostNs.people.copyLink")} action={noop} />
          </View> : null}
          tail={empty ? <>
            <PeopleLink title={copy("hostNs.people.application")} openLabel={copy("hostNs.people.openLink")} copyLabel={copy("hostNs.people.copy")}
              qrLabel={copy("hostNs.people.qr")} codeLabel={copy("hostNs.people.code")} showLabel={copy("hostNs.people.show")}
              link={hostPeopleFixtureLink} code={hostPeopleFixtureCode} onOpen={noop} onCopy={noop} onQr={noop} />
            <PeopleSettings title={labels.settings} label={copy("hostNs.people.review")} values={peopleSettingsFixture} open={noop} />
            <OpsSection title={copy("hostNs.people.csvTitle")} style={{ gap: 12 }}>
              <OpsText kind="small">{copy("hostNs.people.csvBody")}</OpsText>
              <View style={{ alignItems: "flex-end" }}><OpsButton label={copy("hostNs.people.csv")} action={noop} style={{ backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line}` }} /></View>
            </OpsSection>
          </> : <OpsSection title={copy("hostNs.people.cancelTitle")}><OpsText kind="small">{copy("hostNs.people.cancelBody")}</OpsText></OpsSection>} />}
    </NsStackScreen>
    {ready && id === 63 && dock === "1" ? <PersonDock note={copy("hostNs.people.private")} bottom={26}>
      <OpsButton size={40} label={copy("hostNs.people.cancel")} style={{ flex: 1, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line}` }} action={noop} />
    </PersonDock> : null}
    {ready && id === 62 ? <PeopleActionSheet {...peopleMenuFixture} close={noop} closeLabel={t("cancel")}>
      <View style={{ marginTop: -4 }}>
        <PeopleSheetRow icon="user" label={copy("hostNs.people.viewApplication")} onPress={noop} />
        <PeopleSheetRow icon="x" label={copy("hostNs.people.cancel")} onPress={noop} />
      </View>
    </PeopleActionSheet> : null}
    {ready && id === 64 ? <PeopleActionSheet title={copy("hostNs.people.confirmCancel")} subtitle={copy("hostNs.people.cancelNotice")}
      close={noop} closeLabel={t("cancel")}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 10, paddingHorizontal: 12, backgroundColor: c.well, borderRadius: 12 }}>
        <PersonAvatar initial={personFixture.initial} size={36} /><View style={{ gap: 1 }}><OpsText kind="strong">{peopleCancelFixture.title}</OpsText>
          <OpsText kind="small" style={{ lineHeight: 16 }}>{peopleCancelFixture.subtitle}</OpsText></View>
      </View>
      <View style={{ gap: 8 }}>{(["cancelTables", "cancelSeats"] as const).map((key, index) => <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <HostIcon name={index ? "users" : "layers"} color={c.acc} size={14} /><OpsText>{copy(`hostNs.people.${key}`)}</OpsText>
      </View>)}</View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <OperationsSheetButton label={t("pRejectKeep")} onPress={noop} width={165} />
        <OperationsSheetButton label={copy("hostNs.people.cancel")} onPress={noop} primary width={169} />
      </View>
    </PeopleActionSheet> : null}
  </View>;
}
