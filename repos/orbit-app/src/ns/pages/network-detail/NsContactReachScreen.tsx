// contact-reach R42 ⑦ 連絡する (App, full screen; same structure as Web R41's ContactReachModal):
//   message (canSend or canStart): the template body, 「候補の時間を入れる」 (only when canProposeMeeting; the day-list
//     picker from the bottom), and a real send — ONE POST …/messages { body, proposal? } with one Idempotency-Key per
//     opening. canStart only: POST conversations/start first. Times need the network (offline 送信 waits, the text stays);
//     plain text offline goes through the device outbox. 409 MEETING_ALREADY_ACTIVE: that meeting + 日程を変更.
//   e-mail draft (anything else, read failures included): to / subject / body; inserted times are a paragraph of text
//     (R43 formatMeetingRangesText: the painted ranges; picking again replaces only it); 「コピー」 and 「メールアプリで開く」 (mailto, disabled
//     without an address). No relationship request is made on this path.
// Unsent text stays on this device (contact-reach-model, AsyncStorage) per account + contact + path; a send clears it.
import * as Clipboard from "expo-clipboard";
import { randomUUID } from "expo-crypto";
import { useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, View } from "react-native";

import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { formatMeetingRangesText, replaceMeetingSlotsText } from "../../../api/compute/meeting-slots";
import { AppScreen } from "../../../components/AppScreen";
import { RetryCard, Skeleton, useToast } from "../../../components/ui";
import { useApiResource } from "../../../hooks/useApiResource";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useLocalRelationshipConversations } from "../../../hooks/useLocalRelationshipMessages";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useRelationshipMessageOutbox } from "../../../hooks/useRelationshipMessageOutbox";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { localContactDetail } from "../../../view-models/contacts-local";
import { MeetingProposalSheet } from "../../../screens/calendar/MeetingProposalSheet";
import { type MeetingSlotSelection } from "../../../screens/calendar/MeetingSlotPickerSheet";
import { AppointmentProposalCard } from "../../../screens/inbox/AppointmentProposalCard";
import { detailContactFrom } from "../../../screens/network/contact-detail-model";
import {
  cachedReachEligibility, clearReachDraft, loadReachEligibility, mailtoHref, proposalOf, reachPathOf, readReachDraft, rememberReachEligibility,
  saveReachDraft, sendReachMessage, startReachConversation, usableEmail, type ReachDraft, type ReachEligibility, type ReachPath,
} from "../../../screens/network/contact-reach-model";

import { NsContactReachView } from "./NsContactReachView";
import { NsMeetingSlotsScreen } from "./NsMeetingSlotsScreen";
import { NsText } from "../../NsText";
import { detailCopy } from "./ns-network-detail-model";

type ReachError = "network.reach.sendFailed" | "network.reach.offline" | "network.reach.offlineProposal" | "network.reach.stale" | "network.reach.meetingUnavailable";

export function NsContactReachScreen({ contactId }: { contactId: string }) {
  const auth = useOrbitAuthSession();
  const { t } = useOrbitLocale();

  const client = useOrbitApiClient();
  const account = auth.accountId ?? auth.actorId ?? null;
  const local = useLocalContacts();
  const remote = useApiResource<Record<string, unknown>>(`/api/contacts/${encodeURIComponent(contactId)}`, () => false, { scopeKey: contactId, cachePolicy: "network-only", enabled: !local.available });
  const contact = useMemo(() => local.available ? detailContactFrom(localContactDetail(local.rows, contactId)) : remote.kind === "success" ? detailContactFrom(remote.data) : null, [local.available, local.rows, contactId, remote]);
  // undefined: still reading (the contact page's answer is used when there is one); null: not readable → e-mail draft.
  const [eligibility, setEligibility] = useState<ReachEligibility | null | undefined>(() => (account ? cachedReachEligibility(account, contactId) : undefined));
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void loadReachEligibility(client, contactId, controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      // A failed re-read keeps the contact page's answer (the path must not flip under the person's hands).
      setEligibility((current) => value ?? (current === undefined ? null : current));
      if (value && account) rememberReachEligibility(account, contactId, value);
      setChecked(true);
    });
    return () => controller.abort();
  }, [account, client, contactId]);

  const title = contact ? t("network.reach.title", { name: contact.displayName }) : "";
  if (!contact || (eligibility === undefined && !checked)) {
    const loading = local.available ? local.freshness.loading || !contact && eligibility === undefined : remote.kind === "loading";
    return (
      <AppScreen inset="kit" title={title} backIcon="x" backAccessibilityLabel={t("network.detail.back")}>
        <View testID="contact-reach">{loading || contact ? <Skeleton lines={6} /> : <RetryCard title={t("network.detail.notFound")} onRetry={() => (local.available ? local.refresh() : remote.refresh())} />}</View>
      </AppScreen>
    );
  }
  const path = reachPathOf(eligibility);
  return <ReachSession key={`${account}:${contactId}:${path}`} contactId={contactId} account={account} name={contact.displayName} organization={contact.organization} email={contact.primaryEmail} eligibility={eligibility ?? null} path={path} title={title} />;
}

function ReachSession({ contactId, account, name, organization, email, eligibility, path, title }: { contactId: string; account: string | null; name: string; organization: string; email: string; eligibility: ReachEligibility | null; path: ReachPath; title: string }) {
  const { t, language } = useOrbitLocale();

  const toast = useToast();
  const router = useRouter();
  const auth = useOrbitAuthSession();
  const client = useOrbitApiClient();
  const threads = useLocalRelationshipConversations();
  const outbox = useRelationshipMessageOutbox(threads);
  const offline = auth.offline || (threads.available && threads.freshness.offline);
  // null body: the kept draft / template is still being read (a bone of the same size stands in).
  const [body, setBody] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [proposal, setProposal] = useState<MeetingSlotSelection | null>(null);
  const [picked, setPicked] = useState<MeetingSlotSelection | null>(null);
  const [insertedBlock, setInsertedBlock] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeAppointmentId, setActiveAppointmentId] = useState<string | null>(eligibility?.activeAppointmentId ?? null);
  const [activeUnknown, setActiveUnknown] = useState(false);
  const [canPropose, setCanPropose] = useState(Boolean(eligibility?.canProposeMeeting));
  const [conversation, setConversation] = useState(() => eligibility?.conversationId && eligibility.qualificationVersion ? { id: eligibility.conversationId, version: eligibility.qualificationVersion } : null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ReachError | null>(null);
  const [reschedule, setReschedule] = useState<string | null>(null);
  const composeId = useRef(randomUUID());
  const attempt = useRef<{ fingerprint: string; revision: number } | null>(null);
  const loaded = useRef(false);

  // What was kept on this device, else the template (0 AI calls).
  useEffect(() => {
    let alive = true;
    void (async () => {
      const saved = await readReachDraft(account, contactId, path);
      if (!alive) return;
      if (saved) {
        setBody(saved.body); setSubject(saved.subject ?? "");
        if (path === "orbit") setProposal(saved.proposal ?? null); else { setPicked(saved.picked ?? null); setInsertedBlock(saved.insertedBlock ?? null); }
        loaded.current = true;
        return;
      }
      const result = await client.post<{ draft?: { subject?: unknown; body?: unknown } }>(`/api/contacts/${encodeURIComponent(contactId)}/reconnect-draft`, { body: { language } }).catch(() => null);
      if (!alive) return;
      const draft = result?.success ? result.data?.draft : undefined;
      setBody((current) => current ?? (typeof draft?.body === "string" ? draft.body : ""));
      if (typeof draft?.subject === "string") setSubject((current) => current || (draft.subject as string));
      loaded.current = true;
    })();
    return () => { alive = false; };
    // One read per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Keep what was written on this device.
  useEffect(() => {
    if (body === null || !loaded.current) return;
    const draft: ReachDraft = path === "orbit" ? { body, proposal } : { body, subject, picked, insertedBlock };
    void saveReachDraft(account, contactId, path, draft);
  }, [account, contactId, path, body, subject, proposal, picked, insertedBlock]);

  const insertEmailTimes = (selection: MeetingSlotSelection) => {
    const lineKey = selection.format === "in_person" ? "network.reach.linePlace" : selection.format === "video" ? "network.reach.lineLink" : "network.reach.linePhone";
    const paragraph = formatMeetingRangesText(selection.ranges ?? selection.slots, { language, timeZone: selection.timeZone, durationMinutes: selection.durationMinutes, medium: selection.format });
    const block = paragraph && selection.place ? `${paragraph}\n${t(lineKey, { value: selection.place })}` : paragraph;
    setBody((current) => replaceMeetingSlotsText(current ?? "", block, { previous: insertedBlock }));
    setInsertedBlock(block || null); setPicked(selection);
  };

  const done = async (message: "network.reach.sent" | "network.reach.queued") => {
    await clearReachDraft(account, contactId, "orbit");
    toast.success(t(message));
    if (router.canGoBack()) router.back(); else router.replace(`/contacts/${encodeURIComponent(contactId)}` as Href);
  };

  const send = async () => {
    if (path !== "orbit" || sending || body === null || !body.trim()) return;
    setError(null);
    if (offline) {
      // Plain text waits in the device outbox when the conversation already exists; times need the server now.
      if (!proposal && conversation && outbox.enabled) {
        setSending(true);
        try { await outbox.enqueue({ conversationId: conversation.id, body: body.trim(), qualificationVersion: conversation.version, retireDraftThrough: null }); await done("network.reach.queued"); }
        catch { setError("network.reach.sendFailed"); }
        finally { setSending(false); }
        return;
      }
      setError(proposal ? "network.reach.offlineProposal" : "network.reach.offline");
      return;
    }
    setSending(true);
    try {
      let target = conversation;
      if (!target) {
        const started = await startReachConversation(client, contactId);
        if (!started.ok) { setError(started.reason === "stale" ? "network.reach.stale" : "network.reach.sendFailed"); return; }
        target = { id: started.conversationId, version: started.qualificationVersion };
        setConversation(target);
      }
      const request = { body: body.trim(), qualificationVersion: target.version, ...(proposal ? { proposal: proposalOf(proposal) } : {}) };
      // A retry of the same content reuses the key (the server answers with the first delivery); changed content is a new send.
      const fingerprint = JSON.stringify([target.id, request]);
      if (!attempt.current || attempt.current.fingerprint !== fingerprint) attempt.current = { fingerprint, revision: (attempt.current?.revision ?? -1) + 1 };
      const result = await sendReachMessage(client, { conversationId: target.id, senderAccountId: auth.actorId ?? "", request, idempotencyKey: `reach:${composeId.current}:${attempt.current.revision}` });
      if (result.ok) { await done("network.reach.sent"); return; }
      if (result.reason === "active") { setProposal(null); setActiveAppointmentId(result.appointmentId); setActiveUnknown(!result.appointmentId); return; }
      if (result.reason === "meeting_unavailable") { setCanPropose(false); setError("network.reach.meetingUnavailable"); return; }
      setError(result.reason === "stale" ? "network.reach.stale" : "network.reach.sendFailed");
    } finally { setSending(false); }
  };

  const copyDraft = () => {
    void Clipboard.setStringAsync(subject ? `${subject}\n\n${body ?? ""}` : body ?? "").then(() => toast.success(t("network.reach.copied")), () => toast.error(t("network.reach.copyFailed")));
  };
  const mailto = path === "email" ? mailtoHref(email, subject, body ?? "") : null;
  const openMail = () => { if (mailto) Linking.openURL(mailto).catch(() => toast.error(t("network.reach.openMailFailed"))); };

  const sendDisabled = sending || body === null || !body.trim() || (offline && Boolean(proposal || !conversation || !outbox.enabled));
  const active = activeAppointmentId || activeUnknown ? <View testID="ns-contact-reach-active"><NsText>{t("network.reach.active")}</NsText>{activeAppointmentId ? <AppointmentProposalCard appointmentId={activeAppointmentId} peerName={name} offline={offline} onReschedule={meeting => setReschedule(meeting.appointmentId)} /> : null}</View> : undefined;
  const notice = error ? <NsText accessibilityRole="alert" testID="ns-contact-reach-error">{t(error)}</NsText> : path === "orbit" && offline && (proposal || !conversation || !outbox.enabled) ? <NsText accessibilityRole="alert">{t(proposal ? "network.reach.offlineProposal" : "network.reach.offline")}</NsText> : undefined;
  return <NsContactReachView person={{ id: contactId, seed: contactId, name, initial: Array.from(name)[0] ?? "", sub: [organization, detailCopy(language, path === "orbit" ? "orbitUser" : "cardContact")].filter(Boolean).join(" · ") }}
    path={path} email={usableEmail(email) ? email.trim() : ""} body={body} subject={subject} proposal={proposal} onBody={value => { setBody(value); setError(null); }} onSubject={setSubject}
    onBack={() => router.canGoBack() ? router.back() : router.replace(`/contacts/${encodeURIComponent(contactId)}` as Href)} onSend={() => void send()} onCopy={copyDraft} onMail={openMail} onPicker={() => setPickerOpen(true)} onRemove={() => setProposal(null)} sendDisabled={sendDisabled} mailDisabled={!mailto} canPropose={canPropose} inserted={Boolean(insertedBlock)} active={active} notice={notice}
    picker={<><NsMeetingSlotsScreen open={pickerOpen} minimum={path === "orbit" ? 3 : 1} requirePlace={path === "orbit"} initial={path === "orbit" ? proposal : picked}
      person={{ id: contactId, seed: contactId, name, initial: Array.from(name)[0] ?? "", sub: [organization, detailCopy(language, "slotsIntoMessage")].filter(Boolean).join(" · ") }}
      onClose={() => setPickerOpen(false)} onInsert={selection => { setPickerOpen(false); setError(null); if (path === "orbit") setProposal(selection); else insertEmailTimes(selection); }} />
      {reschedule ? <MeetingProposalSheet open appointmentId={reschedule} contactId={contactId} onClose={() => setReschedule(null)} onSent={() => setReschedule(null)} /> : null}</>} />;
}
