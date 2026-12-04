import { useState } from "react";
import { View } from "react-native";
import type { HostEventUpdateInput, HostEventView } from "../../../api/contract/host-events";
import { agendaItemsToDraft, blankAgendaRow } from "../../../api/compute/host-agenda";
import type { HostT } from "../../../screens/host/host-model";
import { OpsButton, OpsText } from "../host-console/OperationsParts";
import { OperationsSheet } from "../host-console/OperationsSheet";
import { SetupInput } from "./NsHostSetupView";
import { setupEventPatch } from "./setup-model";

export function NsHostSetupDetails({ kind, event, t, close, busy, conflict, save }: {
  kind: "contact" | "agenda"; event: HostEventView; t: HostT; close: () => void;
  busy: boolean; conflict: boolean; save: (patch: HostEventUpdateInput) => void;
}) {
  const [version] = useState(event.version);
  const [contact, setContact] = useState({ wechatId: event.contact?.wechatId ?? "", lineId: event.contact?.lineId ?? "", note: event.contact?.note ?? "" });
  const [rows, setRows] = useState(() => event.agenda?.length ? agendaItemsToDraft(event.agenda) : [blankAgendaRow()]);
  const patch = setupEventPatch(version, kind === "contact" ? { contact } : { agenda: rows });
  const submit = () => { if (patch && !busy && !conflict) save(patch); };
  const editRow = (index: number, field: "at" | "title" | "detail", value: string) =>
    setRows((old) => old.map((row, i) => i === index ? { ...row, [field]: value } : row));
  return <OperationsSheet title={t(kind === "contact" ? "evContact" : "evAgenda")} closeLabel={t("cancel")}
    onClose={() => { if (!busy) close(); }} footer={<OpsButton label={t(kind === "contact" ? "evContactSaveBtn" : "evAgendaSave")}
      disabled={busy || conflict || !patch} primary size={40} action={submit} testID="host-setup-details-save" />}>
    {conflict ? <OpsText kind="small">{t("conflictFirst")}</OpsText> : null}
    {kind === "contact" ? <>
      <OpsText kind="small">{t("evContactSub")}</OpsText>
      {([["wechatId", "evContactWechat", 60], ["lineId", "evContactLine", 60], ["note", "evContactMessage", 200]] as const)
        .map(([field, label, length]) => <View key={field} style={{ gap: 6 }}>
          <OpsText kind="meta">{t(label)}</OpsText>
          <SetupInput label={t(label)} value={contact[field]} maxLength={length} multiline={field === "note"}
            onChange={busy ? undefined : (value) => setContact((old) => ({ ...old, [field]: value }))} />
        </View>)}
      {!patch ? <OpsText kind="small">{t("evContactNoteInvalid")}</OpsText> : null}
    </> : <>
      {rows.map((row, i) => <View key={i} style={{ gap: 6 }}>
        {([["at", "evAgendaTime", 5], ["title", "evAgendaTitlePh", 60], ["detail", "evAgendaDetailPh", 120]] as const)
          .map(([field, label, length]) => <SetupInput key={field} label={t(label)} value={row[field]} maxLength={length}
            placeholder={t(label)} onChange={busy ? undefined : (value) => editRow(i, field, value)} />)}
        {rows.length > 1 ? <OpsButton label={t("evAgendaRemove")} disabled={busy}
          action={() => setRows((old) => old.filter((_, rowIndex) => rowIndex !== i))} /> : null}
      </View>)}
      {rows.length < 40 ? <OpsButton label={t("evAgendaAddRow")} disabled={busy}
        action={() => setRows((old) => [...old, blankAgendaRow()])} /> : null}
    </>}
  </OperationsSheet>;
}
