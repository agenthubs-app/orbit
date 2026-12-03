import type { ReactElement, ReactNode } from "react";
import { StyleSheet, View, type RefreshControlProps } from "react-native";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { NsButtonRow, NsSheet } from "../../controls";
import { NsSmallButton } from "../../home-components";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { NsTaskDetailButton, NsTaskDetailFrame, NsTaskDue, NsTaskHistory, NsTaskKeyValue, NsTaskNotes, NsTaskObject, NsTaskSectionHead, NsTaskSource } from "../../task-detail-components";
import { nsTaskDetailCopy, type NsTaskDetailData } from "./ns-task-detail-model";

export function NsTaskDetailView(p: { data: NsTaskDetailData | null; onBack: () => void; onEdit: () => void; onComplete: () => void; onDelete: () => void; onContact: () => void; onSource: () => void;
  confirmDelete: boolean; onShowDelete: () => void; onCloseDelete: () => void; busy?: boolean | undefined; completeDisabled?: boolean; refreshControl?: ReactElement<RefreshControlProps>; notice?: ReactNode; initialOffset?: number }) {
  const { language } = useOrbitLocale();
  const copy = nsTaskDetailCopy[language];
  const { s } = useStyles();
  const d = p.data;
  const kind = d?.kind ?? "";
  const deleteSub = d?.dueShort ? copy.dueSub.replace("{kind}", kind).replace("{date}", d.dueShort) : kind;
  return <>
    <NsTaskDetailFrame backLabel={copy.back} title={d?.title ?? ""} sub={kind} onBack={p.onBack} initialOffset={p.initialOffset ?? 0} refreshControl={p.refreshControl}
      bar={d ? <View style={s.barButtons}><NsButtonRow><NsTaskDetailButton label={copy.editTask} onPress={p.onEdit} disabled={p.busy ?? false} testID="ns-task-detail-edit" /><NsTaskDetailButton label={d.completed ? copy.reopen : copy.done} primary icon={d.completed ? "undo" : "check"} onPress={p.onComplete} disabled={Boolean(p.busy || p.completeDisabled)} testID="ns-task-detail-complete" /></NsButtonRow></View> : undefined}>
      {p.notice}
      {d ? <>
        <NsCard style={s.form}>
          {d.contact ? <NsTaskObject initial={d.contact.initial} seed={d.contact.seed} title={d.contact.name} sub={d.contact.sub} tag={d.tag} onPress={p.onContact} /> : null}
          <View>
            <NsTaskKeyValue label={copy.due} action={<NsSmallButton label={copy.edit} onPress={p.onEdit} />}><NsTaskDue text={d.due ?? copy.none} overdue={d.overdue ? copy.overdue : null} /></NsTaskKeyValue>
            <NsTaskKeyValue label={copy.time}>{d.time ?? copy.none}</NsTaskKeyValue>
            <NsTaskKeyValue label={copy.reminder} action={!d.reminder ? <NsSmallButton label={copy.setUp} onPress={p.onEdit} /> : undefined}>{d.reminder ?? copy.notSet}</NsTaskKeyValue>
            {d.event ? <NsTaskKeyValue label={copy.event}>{d.event}</NsTaskKeyValue> : null}
          </View>
          {d.notes ? <NsTaskNotes label={copy.memo} text={d.notes} /> : null}
        </NsCard>
        {d.source ? <NsCard style={s.card}><NsTaskSectionHead title={copy.source} list /><NsTaskSource source={d.source} onPress={p.onSource} /></NsCard> : null}
        {d.history.length ? <NsCard style={s.card}><NsTaskSectionHead title={copy.history} /><NsTaskHistory entries={d.history} /></NsCard> : null}
        <View style={s.deleteRow}><NsTaskDetailButton label={copy.remove} icon="trash" height={36} onPress={p.onShowDelete} disabled={p.busy ?? false} testID="ns-task-detail-delete" /></View>
      </> : null}
    </NsTaskDetailFrame>
    {d ? <NsSheet visible={p.confirmDelete} onClose={p.onCloseDelete} title={copy.confirm} closeLabel={copy.close} testID="ns-task-detail-delete-sheet"
      footer={<><NsTaskDetailButton label={copy.cancel} height={36} onPress={p.onCloseDelete} disabled={p.busy ?? false} /><NsTaskDetailButton label={copy.doRemove} height={36} primary onPress={p.onDelete} disabled={p.busy ?? false} testID="ns-task-detail-confirm-delete" /></>}>
      <NsTaskObject initial={d.contact?.initial ?? ""} seed={d.contact?.seed} title={d.title} sub={deleteSub} tag={d.tag} />
      <NsText maxFontSizeMultiplier={1} style={s.consequence}>{copy.keep}</NsText>
    </NsSheet> : null}
  </>;
}
const useStyles = createNsStyles(c => StyleSheet.create({
  barButtons: { marginTop: -16 },
  form: { paddingVertical: 12, paddingHorizontal: 14, gap: 14 },
  card: { paddingVertical: 12, paddingHorizontal: 14 },
  deleteRow: { marginTop: 12, flexDirection: "row", justifyContent: "flex-end" },
  consequence: { paddingHorizontal: 12, color: c.ink, fontSize: 14, lineHeight: 22 },
}));
