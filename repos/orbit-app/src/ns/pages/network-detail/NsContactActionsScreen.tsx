// Data adapter for the existing contact controller to mount; no new network contract.
import { useEffect, useRef, useState } from "react";
import type { InviteConnectionView, InviteSharedFieldKey, InviteSharedFields, InviteUnlinkResult } from "../../../api/contract/invite-codes";
import { useToast } from "../../../components/ui";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useInviteApi } from "../../../screens/add/invite/invite-api";
import { inviteFieldsFromProfile, inviteKeysWithValues, newInviteKey, orderedInviteKeys, toggleInviteKey, INVITE_KEY_COPY } from "../../../screens/add/invite/invite-model";
import { InviteMergeSuggestionRow, useInviteMerge } from "../../../screens/add/invite/InviteMergeSuggestion";
import { tokyoMonthDay } from "../../../screens/network/contact-detail-model";
import { NsText } from "../../NsText";
import { useDetailStyles } from "../../network-detail-components";
import { NsContactActionSheet, type NsContactAction } from "./NsContactActionSheet";
import type { NsDetailPerson } from "./ns-network-detail-model";

export function NsContactActionsScreen({ action, person, interactions, memos, onClose, onSaved, onMerged, onUnlinked, onDelete }: {
  action: NsContactAction; person: NsDetailPerson; interactions: number; memos: number; onClose: () => void;
  onSaved: (connection: InviteConnectionView) => void; onMerged: (connection: InviteConnectionView) => void; onUnlinked: (result: InviteUnlinkResult) => void; onDelete: () => void;
}) {
  const api = useInviteApi(); const { t } = useOrbitLocale(); const toast = useToast(); const { s } = useDetailStyles();
  const [connection, setConnection] = useState<InviteConnectionView | null>(null);
  const [mine, setMine] = useState<InviteSharedFields | null>(null);
  const [keys, setKeys] = useState<InviteSharedFieldKey[]>([]);
  const [keep, setKeep] = useState(true); const [busy, setBusy] = useState(false); const [ready, setReady] = useState(action === "delete");
  const [error, setError] = useState<string | null>(null); const inFlight = useRef(false); const requestKey = useRef<string | null>(null);
  const merging = useInviteMerge(api);
  useEffect(() => {
    if (action === "delete") return;
    let live = true;
    void Promise.all([api.connection(person.id), action === "share" ? api.profile() : Promise.resolve(null)]).then(([link, profile]) => {
      if (!live) return;
      if (!link.ok) { setError(t(link.status === 404 ? "add.inviteConn.notLinked" : "add.inviteConn.loadFailed")); return; }
      setConnection(link.data); setKeys(orderedInviteKeys(link.data.sharedByMe)); setMine(profile?.ok ? inviteFieldsFromProfile(profile.data.profile) : null); setReady(true);
    }).catch(() => { if (live) setError(t("add.inviteConn.loadFailed")); });
    return () => { live = false; };
  }, [api, person.id, action, t]);
  const confirm = async () => {
    if (inFlight.current || !ready) return;
    if (action === "delete") { onDelete(); return; }
    inFlight.current = true; setBusy(true); setError(null);
    requestKey.current ??= newInviteKey(action === "share" ? "invite-share" : "invite-unlink");
    try {
      if (action === "share") {
        const result = await api.updateShare(connection?.contactId ?? person.id, { idempotencyKey: requestKey.current, sharedKeys: orderedInviteKeys(keys) });
        if (result.ok) { onSaved(result.data); toast.success(t("add.inviteConn.shareSaved")); onClose(); }
        else setError(t(result.reason === "SAMPLE_READ_ONLY" ? "add.inviteConn.sampleReadOnly" : "add.inviteConn.shareFailed"));
      } else {
        const result = await api.unlink(person.id, { idempotencyKey: requestKey.current, keepAsContact: keep });
        if (result.ok) { onUnlinked(result.data); toast.success(t("add.inviteConn.unlinked")); onClose(); }
        else setError(t(result.reason === "SAMPLE_READ_ONLY" ? "add.inviteConn.sampleReadOnly" : "add.inviteConn.unlinkFailed"));
      }
    } finally { requestKey.current = null; inFlight.current = false; setBusy(false); }
  };
  const settle = async (action: "merge" | "dismiss") => {
    const result = await (action === "merge" ? merging.merge(connection?.contactId ?? person.id) : merging.dismiss(connection?.contactId ?? person.id));
    if (result) { setConnection(result); if (action === "merge") onMerged(result); }
  };
  const paused = connection?.pausedFields ?? [];
  const notice = error ? <NsText accessibilityRole="alert" style={s.error}>{error}</NsText> : paused.length && action === "share" ? <NsText style={s.small}>{t("add.inviteConn.paused", { labels: paused.map(key => t(INVITE_KEY_COPY[key])).join(t("add.invite.listSeparator")) })}</NsText> : undefined;
  return <NsContactActionSheet action={action} visible person={person} interactions={interactions} memos={memos} linkedOn={connection ? tokyoMonthDay(connection.connectedAt) : ""}
    keys={keys} available={orderedInviteKeys([...inviteKeysWithValues(mine), ...(connection?.sharedByMe ?? [])])} keep={keep} onToggle={key => setKeys(current => toggleInviteKey(current, key, !current.includes(key)))} onKeep={() => setKeep(value => !value)}
    onClose={onClose} onConfirm={() => void confirm()} busy={busy} ready={ready} notice={notice}
    extra={connection?.mergeSuggestion && action === "share" ? <InviteMergeSuggestionRow contactId={connection.contactId} suggestion={connection.mergeSuggestion} busy={merging.busyId !== null} onMerge={() => void settle("merge")} onDismiss={() => void settle("dismiss")} /> : undefined} />;
}
