import { Redirect, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { nsIOrbitChat, nsIOrbitChatCopy, nsIOrbitMe } from "../../../fixtures/ns-iorbit-mobile";
import {
  stateAnswerParts, stateAnswerQuestion, stateAnswerTitle, stateEmptyReferences, stateEvidenceRows,
  stateGeneration, stateInitialReference, statePickerAnswerParts, stateListGroups, stateListItem,
  stateReferences, stateSearchPrompt, stateTimeline, stateLayoutCopy as C,
} from "../../../fixtures/ns-iorbit-states-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { Icon, type IconSize } from "../../../src/components/ui/Icon";
import { NsCard, NsTag } from "../../../src/ns/components";
import { NsHuman, nsAvatarPick } from "../../../src/ns/human";
import { NsSmallButton } from "../../../src/ns/home-components";
import { NsConclusion, NsTinyIcon } from "../../../src/ns/iorbit-components";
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
        <QuestionPreview text={stateGeneration.question} />
        <ReferenceChips label={C.context} items={stateGeneration.references} />
        <NsIOrbitGeneration stage="web" onStop={noop} />
      </> : <ExampleAnswer evidence={n === 15} />}
    </NsIOrbitStateFrame>
    {n === 12 || n === 13 ? <NsIOrbitReferencePanel key={n} kind={null} onKind={noop} query={value.slice(1)}
      groups={n === 12 ? stateReferences : stateEmptyReferences} missing={n === 13 ? ["memo"] : []}
      {...(n === 12 ? { initialSelected: stateInitialReference, showAtHint: true } : { selectedCount: 1 })} onDone={noop} onClose={noop} /> : null}
  </>;
}

function QuestionPreview({ text }: { text: string }) {
  const { c, dark } = useNsTheme();
  return <View style={styles.questionLine}>
    <NsText style={[styles.question, { color: c.ink, backgroundColor: dark ? "rgba(187, 168, 243, 0.16)" : c.accSoft }]}>{text}</NsText>
  </View>;
}

function ExampleAnswer({ evidence }: { evidence: boolean }) {
  const f = nsIOrbitChat;
  const { c } = useNsTheme();
  return <>
    <QuestionPreview text={evidence ? stateAnswerQuestion : f.question} />
    <View style={styles.conclusion}><NsConclusion parts={evidence ? stateAnswerParts : statePickerAnswerParts} /></View>
    <NsCard style={styles.answerCard}>
      <View style={styles.answerInside}>
        <View style={[styles.answerHead, { borderBottomColor: c.line }]}>
          <Icon name="task" size={15 as IconSize} color={c.ink2} />
          <NsText style={[styles.answerTitle, styles.headBaseline, { color: c.ink }]}>{evidence ? stateAnswerTitle : nsIOrbitChatCopy.tasksTitle}</NsText>
          {!evidence ? <NsText style={[styles.answerDetail, styles.headBaseline, { color: c.ink2 }]}>{nsIOrbitChatCopy.tasksCount}</NsText> : null}
          <View style={styles.spacer} />
          <View style={styles.tagBaseline}><NsTag label={nsIOrbitChatCopy.waiting} /></View>
        </View>
        <View style={styles.answerBody}>
          {(evidence ? f.tasks.slice(0, 1) : f.tasks).map((item, index) => <PreviewAnswerItem key={item.title} item={item} first={index === 0} evidence={evidence} />)}
          {evidence ? <NsIOrbitEvidence initialOpen rows={stateEvidenceRows} onOpen={noop} timeline={<Timeline />}
            footer={<><NsSmallButton label={C.decline} onPress={noop} /><NsSmallButton label={C.addTask} primary onPress={noop} /></>} /> : null}
        </View>
        {!evidence ? <View style={[styles.answerFooter, { borderTopColor: c.line, backgroundColor: c.well }]}>
          <NsSmallButton primary label={nsIOrbitChatCopy.confirm} onPress={noop} />
        </View> : null}
      </View>
    </NsCard>
    <View style={styles.refs}>
      <Icon name="book" size={13 as IconSize} color={c.ink2} />
      <NsText style={[styles.answerDetail, { color: c.ink2 }]}>{f.refs}</NsText>
      <View style={styles.spacer} />
      <NsTinyIcon icon="copy" label={nsIOrbitChatCopy.layers} onPress={noop} />
    </View>
  </>;
}

function PreviewAnswerItem({ item, evidence, first }: { item: typeof nsIOrbitChat.tasks[number]; evidence: boolean; first: boolean }) {
  const { c } = useNsTheme();
  const [i, b] = nsAvatarPick(item.initial, undefined);
  return <View style={[styles.answerRow, !first && { borderTopWidth: 1, borderTopColor: c.line }]}>
    <NsHuman i={i} b={b} size={34} />
    <View style={styles.spacer}>
      <NsText numberOfLines={1} style={[styles.answerTitle, { color: c.ink }]}>{item.title}</NsText>
      <NsText numberOfLines={1} style={[styles.answerDetail, { color: c.ink2 }]}>{evidence ? C.answerTaskMeta : item.meta}</NsText>
    </View>
    {!evidence ? <><NsSmallButton label={nsIOrbitChatCopy.add} onPress={noop} /><NsTinyIcon icon="x" label={nsIOrbitChatCopy.close} onPress={noop} /></> : null}
  </View>;
}

function Timeline() {
  const { c } = useNsTheme();
  return <View style={styles.timeline}>
    <View style={[styles.line, { backgroundColor: c.line2 }]} />
    {stateTimeline.map((item, index) => <View key={item.date} style={[styles.time, index === 0 ? styles.timeStart : index === 1 ? styles.timeMiddle : styles.timeEnd]}>
      <View style={[styles.dot, index === 2 ? { backgroundColor: c.card, borderColor: c.acc, borderWidth: 2.5 } : { backgroundColor: c.acc2 }]} />
      <NsText style={[styles.small, { color: c.ink, fontWeight: "600", marginTop: 4 }]}>{item.date}</NsText>
      {item.label ? <NsText style={[styles.small, { color: c.ink2 }]}>{item.label}</NsText> : null}
    </View>)}
  </View>;
}

function ReferenceChips({ label, items }: { label: string; items: readonly { kind: string; title: string }[] }) {
  const { c, dark } = useNsTheme();
  return <View style={styles.chips}>
    <NsText style={[styles.small, { color: c.ink2 }]}>{label}</NsText>
    {items.map(item => <View key={item.title} style={[styles.chip, { backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${c.chipRing}` }]}>
      <NsText style={[styles.small, { color: c.ink2 }]}>{item.kind}</NsText><NsText style={[styles.small, { color: c.ink }]}>{item.title}</NsText>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  questionLine: { alignItems: "flex-end", paddingTop: 4, paddingBottom: 12 },
  question: { maxWidth: "82%", paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, fontSize: 14, lineHeight: 22 },
  conclusion: { paddingVertical: 0 },
  answerCard: { borderRadius: 12 },
  answerInside: { borderRadius: 12, overflow: "hidden" },
  answerHead: { height: 40, alignItems: "center", flexDirection: "row", gap: 6, paddingHorizontal: 12, borderBottomWidth: 1 },
  headBaseline: { transform: [{ translateY: 2 / 3 }] },
  tagBaseline: { transform: [{ translateY: 1 / 3 }] },
  answerTitle: { fontWeight: "600", fontSize: 14, lineHeight: 20 },
  answerDetail: { fontSize: 12, lineHeight: 20 },
  answerBody: { paddingHorizontal: 12 },
  spacer: { flex: 1, minWidth: 0 },
  answerRow: { height: 52, flexDirection: "row", alignItems: "center", gap: 8 },
  answerFooter: { height: 44, alignItems: "center", justifyContent: "flex-end", flexDirection: "row", paddingHorizontal: 12, borderTopWidth: 1 },
  refs: { height: 28, alignItems: "center", flexDirection: "row", gap: 6 },
  timeline: { height: 63, position: "relative" },
  line: { height: 2, position: "absolute", top: 8, left: 4, right: 20 },
  time: { position: "absolute", top: 4, gap: 4 },
  timeStart: { left: 0 },
  timeMiddle: { left: "57%" },
  timeEnd: { right: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  small: { fontSize: 12, lineHeight: 16 },
  chips: { minHeight: 24, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  chip: { height: 24, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 6, paddingLeft: 12, paddingRight: 10 },
});
