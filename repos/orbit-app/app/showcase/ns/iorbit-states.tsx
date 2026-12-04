import { Redirect, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { nsIOrbitChat, nsIOrbitChatCopy, nsIOrbitMe } from "../../../fixtures/ns-iorbit-mobile";
import {
  stateAnswerParts, stateAnswerQuestion, stateAnswerTitle, stateEmptyReferences, stateEvidenceRows,
  stateGeneration, stateInitialReference, stateListGroups, stateListItem,
  stateReferences, stateSearchPrompt, stateTimeline, stateLayoutCopy as C,
} from "../../../fixtures/ns-iorbit-states-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsSmallButton } from "../../../src/ns/home-components";
import { NsAttachment, NsAttBody, NsAttItem, NsConclusion, NsQuestionBubble, NsRefs, NsTinyIcon } from "../../../src/ns/iorbit-components";
import { NsText } from "../../../src/ns/NsText";
import { NsIOrbitEvidence, NsIOrbitGeneration } from "../../../src/ns/pages/iorbit/NsIOrbitAnswerStates";
import { NsIOrbitConversationActions } from "../../../src/ns/pages/iorbit/NsIOrbitConversationActions";
import { NsIOrbitReferencePanel } from "../../../src/ns/pages/iorbit/NsIOrbitReferencePanel";
import {
  NsIOrbitActionList, NsIOrbitPrefillContext, NsIOrbitPrefillIntroduction, NsIOrbitStateFrame, NsIOrbitStateInput,
} from "../../../src/ns/pages/iorbit/NsIOrbitStateFrame";
import { iorbitStatesCopy } from "../../../src/ns/pages/iorbit/iorbit-states-copy";
import { useNsTheme } from "../../../src/ns/theme";

const noop = () => undefined;

export default function NsIOrbitStatesShowcase() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t, language } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board) || 8;

  if (n >= 9 && n <= 11) return <>
    <NsIOrbitActionList groups={stateListGroups} selectedId={stateListItem.id} query="" onQuery={noop} onOpen={noop}
      onActions={noop} onBack={noop} onNew={noop} more={{ count: C.moreCount, label: C.more, onPress: noop }} />
    <NsIOrbitConversationActions selected={n === 9 ? stateListItem : null} confirmDelete={n === 11 ? stateListItem : null}
      deleting={false} onClose={noop} onPin={noop} onRename={noop} onDelete={noop} onCopy={noop}
      onConfirmDelete={noop} onCancelDelete={noop} moves={[{ id: "group", name: C.group, apply: noop }]}
      {...(n === 10 ? { preview: { mode: "rename", item: stateListItem, draft: C.rename } } : {})} />
  </>;

  const shell = {
    searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), onInbox: noop,
    inboxUnread: true, meLabel: t("network.ns.shellMe"), meInitial: nsIOrbitMe.initial, onMe: noop,
  };
  const title = n === 8 ? t("ai.ns.newChat") : n === 14 ? stateGeneration.title : nsIOrbitChat.title;
  const subtitle = n === 8 ? iorbitStatesCopy[language]["iorbitStatesNs.searchOrigin"].replace("{q}", stateSearchPrompt)
    : n === 14 ? stateGeneration.subtitle : nsIOrbitChat.sub;
  const value = n === 8 ? stateSearchPrompt : n === 12 ? C.atTakahashi : n === 13 ? C.atSemiconductor : "";
  return <>
    <NsIOrbitStateFrame shell={shell} title={title} subtitle={subtitle} remaining={82} onList={noop} onNew={noop} offset={Number(y) || 0}
      dock={<>
        {n === 8 ? <NsIOrbitPrefillContext label={C.pageContext} initials={C.contextInitials} enabled onToggle={noop} /> : null}
        {n === 13 ? <ReferenceChips label={C.selected} items={C.selectedChips} /> : null}
        <NsIOrbitStateInput value={value} onChange={noop} onAdd={noop} onSend={noop} onMic={noop} preview />
      </>}>
      {n === 8 ? <NsIOrbitPrefillIntroduction name={nsIOrbitMe.name} /> : n === 14 ? <>
        <NsQuestionBubble text={stateGeneration.question} />
        <ReferenceChips label={C.context} items={stateGeneration.references} />
        <NsIOrbitGeneration stage="web" onStop={noop} />
      </> : <ExampleAnswer evidence={n === 15} />}
    </NsIOrbitStateFrame>
    {n === 12 || n === 13 ? <NsIOrbitReferencePanel key={n} kind={null} onKind={noop} query={value.slice(1)}
      groups={n === 12 ? stateReferences : stateEmptyReferences} missing={n === 13 ? ["memo"] : []}
      {...(n === 12 ? { initialSelected: stateInitialReference } : { selectedCount: 1 })} onDone={noop} onClose={noop} /> : null}
  </>;
}

function ExampleAnswer({ evidence }: { evidence: boolean }) {
  const f = nsIOrbitChat;
  return <>
    <NsQuestionBubble text={evidence ? stateAnswerQuestion : f.question} />
    <View style={styles.conclusion}><NsConclusion parts={evidence ? stateAnswerParts : f.conclusion} /></View>
    <NsAttachment icon="task" title={evidence ? stateAnswerTitle : nsIOrbitChatCopy.tasksTitle} tag={nsIOrbitChatCopy.waiting}
      {...(evidence ? {} : { buttons: <NsSmallButton primary label={nsIOrbitChatCopy.confirm} onPress={noop} /> })}>
      <NsAttBody>
        {(evidence ? f.tasks.slice(0, 1) : f.tasks).map((item, index) => <NsAttItem key={item.title} first={index === 0}
          initial={item.initial} title={item.title} meta={evidence ? C.answerTaskMeta : item.meta}
          right={evidence ? null : <NsSmallButton label={nsIOrbitChatCopy.add} onPress={noop} />} />)}
        {evidence ? <NsIOrbitEvidence initialOpen rows={stateEvidenceRows} onOpen={noop} timeline={<Timeline />}
          footer={<><NsSmallButton label={C.decline} onPress={noop} /><NsSmallButton label={C.addTask} primary onPress={noop} /></>} /> : null}
      </NsAttBody>
    </NsAttachment>
    <NsRefs text={f.refs} action={<NsTinyIcon icon="layers" label={nsIOrbitChatCopy.layers} onPress={noop} />} />
  </>;
}

function Timeline() {
  const { c } = useNsTheme();
  return <View style={styles.timeline}>
    <View style={[styles.line, { backgroundColor: c.line2 }]} />
    {stateTimeline.map((item, index) => <View key={item.date} style={[styles.time, index === 0 ? styles.timeStart : index === 1 ? styles.timeMiddle : styles.timeEnd]}>
      <View style={[styles.dot, { backgroundColor: index === 2 ? c.acc : c.acc2 }]} />
      <NsText style={[styles.small, { color: c.ink }]}>{item.date}</NsText>
      {item.label ? <NsText style={[styles.small, { color: c.ink2 }]}>{item.label}</NsText> : null}
    </View>)}
  </View>;
}

function ReferenceChips({ label, items }: { label: string; items: readonly { kind: string; title: string }[] }) {
  const { c } = useNsTheme();
  return <View style={styles.chips}>
    <NsText style={[styles.small, { color: c.ink2 }]}>{label}</NsText>
    {items.map(item => <View key={item.title} style={[styles.chip, { backgroundColor: c.card, boxShadow: c.liftSm }]}>
      <NsText style={[styles.small, { color: c.ink }]}>{[<NsText key="kind" style={styles.chipKind}>{item.kind}</NsText>, ` ${item.title}`]}</NsText>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  conclusion: { paddingVertical: 9 },
  timeline: { height: 63, position: "relative" },
  line: { height: 1, position: "absolute", top: 12, left: 4, right: 18 },
  time: { position: "absolute", top: 6, gap: 4 },
  timeStart: { left: 0 },
  timeMiddle: { left: "62.5%" },
  timeEnd: { right: 0 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  small: { fontSize: 12, lineHeight: 16 },
  chips: { minHeight: 32, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  chip: { height: 24, justifyContent: "center", borderRadius: 12, paddingHorizontal: 8 },
  chipKind: { fontWeight: "600" },
});
