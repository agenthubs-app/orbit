import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import type { HostEventView } from "../../../api/contract/host-events";
import type { HostNoticePreview } from "../../../api/contract/host-notices";
import Svg, { Circle, Path, Rect } from "../../../components/ui/svg";
import type { IconName } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { noteProblem, type HostMenuAction } from "../../../screens/host/console-manage";
import { HostIcon, HostThumb } from "../../host-components";
import { useNsTheme } from "../../theme";
import { NsText } from "../../NsText";
import { OpsAvatarStack, OpsText } from "./OperationsParts";
import { OperationsSheet, OperationsSheetButton as NsButton } from "./OperationsSheet";
import type { OperationsCopy } from "./operations-copy";

const OPTIONS = {
  cohosts: ["users", "hostNs.console.cohosts"], edit: ["pen", "hostNs.console.edit"],
  reissue: ["refresh", "hostNs.console.reissue"], open: ["out", "hostNs.console.openPage"],
  archive: ["layers", "hostNs.console.archive"], cancel: ["x", "hostNs.console.cancelEvent"],
} as const satisfies Record<HostMenuAction, readonly [IconName, Parameters<OperationsCopy>[0]]>;
type Props = { event: HostEventView; when: string; copy: OperationsCopy; close: () => void };
type WriteProps = Props & { busy: boolean };

export function OverviewMenu({ event, when, copy, close, options, status, choose }: Props & {
  options: readonly HostMenuAction[]; status: string; choose: (action: HostMenuAction) => void;
}) {
  const { c } = useNsTheme();
  return <OperationsSheet title={event.title} subtitle={[when, status].filter(Boolean).join(" · ")}
    closeLabel={copy("hostNs.console.close")} onClose={close}>
    <View style={s.menu}>
      {options.map((key) => {
        const [icon, label] = OPTIONS[key];
        return <UiPressable key={key} onPress={() => choose(key)} accessibilityRole="button" style={s.menuRow}>
          <View style={s.menuIcon}><HostIcon name={icon} size={18} color={c.ink2} /></View><OpsText>{copy(label)}</OpsText>
        </UiPressable>;
      })}
    </View>
  </OperationsSheet>;
}

export function OverviewCancel({ event, when, copy, close, busy, confirm, noteError }: WriteProps & {
  confirm: (note: string | null) => void; noteError: string;
}) {
  const { c } = useNsTheme();
  const [note, setNote] = useState("");
  const invalid = noteProblem(note);
  const lines: [IconName | "wallet", string][] = [
    ["layers", copy("hostNs.console.cancelGroups")],
    ["wallet", copy("hostNs.console.refund")],
    ...(event.cohostCount > 0 ? [["users", copy("hostNs.console.tellCohosts", { n: event.cohostCount })] as [IconName, string]] : []),
    ["lock", copy("hostNs.console.invalidate")],
  ];
  return <OperationsSheet title={copy("hostNs.console.cancelTitle")} subtitle={copy("hostNs.console.cancelSub", { n: event.appliedCount })}
    closeLabel={copy("hostNs.console.close")} onClose={close} testID="host-cancel-sheet"
    footer={<><NsButton label={copy("hostNs.console.stop")} onPress={close} />
      <NsButton label={copy("hostNs.console.cancelConfirm")} primary disabled={busy || invalid}
        onPress={() => confirm(note.trim() || null)} testID="host-cancel-confirm" /></>}>
    <EventObject event={event} when={when} />
    <View style={{ gap: 8 }}>{lines.map(([icon, label]) => <View key={icon} style={[s.row, { gap: 8 }]}>
      <View style={{ width: 16 }}>{icon === "wallet" ? <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={c.acc} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M4 7.5a2 2 0 0 1 2-2h11v3" /><Rect x={4} y={8.5} width={16.5} height={11} rx={2.5} /><Circle cx={16} cy={14} r={1.2} fill={c.acc} />
      </Svg> : <HostIcon name={icon} size={14} color={c.acc} />}</View>
      <OpsText style={s.grow}>{label}</OpsText></View>)}</View>
    <View style={{ gap: 6 }}>
      <OpsText kind="meta">{copy("hostNs.console.hostNote")}</OpsText>
      <View style={[s.noteWell, { backgroundColor: c.well }]}>
        {!note ? <View pointerEvents="none" style={s.placeholder}><OpsText kind="paragraph" style={{ color: c.ink2 }}>{copy("hostNs.console.hostNotePlaceholder")}</OpsText></View> : null}
        <TextInput testID="host-cancel-note" value={note} onChangeText={setNote} multiline
          accessibilityLabel={copy("hostNs.console.hostNote")} style={[s.input, { color: c.ink }]} />
      </View>
      <OpsText kind="meta">{copy("hostNs.console.noteHint", { n: [...note.trim()].length })}</OpsText>
      {invalid ? <NsText accessibilityRole="alert" style={{ color: c.ink }}>{noteError}</NsText> : null}
    </View>
  </OperationsSheet>;
}

export function OverviewChangePreview({ event, when, close, copy, before, after }: Props & {
  before: readonly [string, string]; after: readonly [string, string];
}) {
  const { c, dark } = useNsTheme();
  return <OperationsSheet title={copy("hostNs.console.changeTitle")} subtitle={copy("hostNs.console.changeSub", { n: event.appliedCount })}
    closeLabel={copy("hostNs.console.close")} onClose={close}
    footer={<><NsButton label={copy("hostNs.console.saveQuiet")} onPress={close} /><NsButton label={copy("hostNs.console.saveNotify")} onPress={close} primary /></>}>
    <EventObject event={event} when={when} />
    <View>{before.map((time, index) => <View key={index} style={s.changeRow}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <OpsText kind="strong">{copy(index ? "hostNs.console.end" : "hostNs.console.start")}</OpsText>
        <View style={[s.row, { width: 52, gap: 3, transform: [{ translateY: -1 }] }]}><HostIcon name="pen" size={12} color={dark ? c.acc : c.accInk} strokeWidth={2.4} /><OpsText kind="accent" style={{ lineHeight: 20 }}>{copy("hostNs.console.change")}</OpsText></View>
      </View>
      <View style={[s.row, { gap: 11 / 3 }]}>
        <OpsText kind="small" style={{ color: c.ink, textDecorationLine: "line-through" }}>{time}</OpsText>
        <View style={{ transform: [{ translateX: -1 / 3 }, { translateY: -1 }] }}><HostIcon name="right" size={14} color={c.ink2} /></View>
        <OpsText kind="small" style={{ color: c.ink, fontWeight: "600" }}>{after[index]}</OpsText>
      </View>
    </View>)}</View>
  </OperationsSheet>;
}

export function OverviewNotice({ event, copy, busy, close, preview, sample, confirm }: Omit<WriteProps, "when"> & {
  preview: HostNoticePreview; sample?: { initials: readonly string[]; names: string; organizer: string };
  confirm: () => void;
}) {
  const { c } = useNsTheme();
  const previewTitle = copy("hostNs.console.noticeTitle", { n: preview.recipients });
  return <OperationsSheet title={previewTitle} subtitle={copy("hostNs.console.noticeDesc")} closeLabel={copy("hostNs.console.close")}
    onClose={close} testID="host-notice-sheet" closeWidth={17.33}
    footer={<><NsButton label={copy("hostNs.console.cancel")} onPress={close} /><NsButton label={copy("hostNs.console.send", { n: preview.recipients })}
      primary disabled={busy || !preview.recipients || !preview.remainingSends} onPress={confirm} testID="host-notice-confirm" /></>}>
    <View style={[s.object, { backgroundColor: c.well }]}>
      {sample ? <OpsAvatarStack initials={sample.initials} outline={c.well} /> : null}
      <View style={[s.grow, { gap: 1 }]}>{sample ? <OpsText kind="strong">{sample.names}</OpsText> : null}
        <OpsText kind="small" style={{ lineHeight: 16 }}>{copy("hostNs.console.recipients", { title: event.title })}</OpsText></View>
    </View>
    <View style={[s.attachment, { backgroundColor: c.card, borderColor: c.line2 }]}>
      <View style={s.attachmentHead}>
        <View style={[s.row, { gap: 6 }]}>
          <HostIcon name="bell" size={15} color={c.ink2} />
          <OpsText kind="strong" style={s.grow}>{preview.title}</OpsText>
        </View>
        {sample ? <OpsText kind="meta" style={{ transform: [{ translateY: -2 / 3 }] }}>{sample.organizer}</OpsText> : null}
        <View style={[s.attachmentDivider, { backgroundColor: c.line }]} />
      </View>
      <OpsText kind="paragraph" style={{ paddingHorizontal: 11, paddingVertical: 10, transform: [{ translateY: 1 }] }}>{preview.body}</OpsText>
    </View>
    {sample ? <View style={[s.row, { gap: 6, paddingHorizontal: 12 }]}><HostIcon name="bell" size={13} color={c.ink2} />
      <OpsText kind="small">{copy("hostNs.console.noticeDelivery")}</OpsText></View> : null}
  </OperationsSheet>;
}

function EventObject({ event, when }: { event: HostEventView; when: string }) {
  const { c } = useNsTheme();
  return <View style={[s.object, { backgroundColor: c.well }]}>
    <HostThumb uri={event.coverUrl ?? null} /><View style={[s.grow, { gap: 1 }]}><OpsText kind="strong">{event.title}</OpsText>
      <OpsText kind="small" style={{ lineHeight: 16 }}>{when}</OpsText></View>
  </View>;
}

const s = StyleSheet.create({
  grow: { flex: 1 }, row: { flexDirection: "row", alignItems: "center" },
  menu: { marginTop: -4 },
  menuRow: { minHeight: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 10 },
  menuIcon: { width: 36, alignItems: "center" },
  object: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
  noteWell: { height: 96, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  input: { flex: 1, padding: 0, fontSize: 14, lineHeight: 22, textAlignVertical: "top" },
  placeholder: { position: "absolute", top: 12, left: 14, right: 14 },
  changeRow: { minHeight: 55, paddingVertical: 7, gap: 2, transform: [{ translateY: 1 }] },
  attachment: { borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  attachmentHead: { paddingHorizontal: 11, paddingTop: 5, paddingBottom: 6, gap: 6 },
  attachmentDivider: { position: "absolute", left: 0, right: 0, bottom: -1, height: 1 },
});
