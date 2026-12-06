import { type Href, useRouter } from "expo-router";
import * as Crypto from "expo-crypto";
import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";

import { EmptyState, RetryCard, presentConfirm } from "../../../components/ui";
import { useToast } from "../../../components/ui/Toast";
import { buildOfflineNoteMutation } from "../../../data/sync/note-outbox-mutation";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { MemoOfflineNotice } from "../../../screens/memo/MemoOfflineNotice";
import { deleteNoteOnServer, hasPendingNoteWrite } from "../../../screens/memo/delete-note";
import { useNoteDetailSource } from "../../../screens/notes/notes-source";
import { useNoteContactSummaries } from "../../../screens/notes/useNoteContactSummaries";
import { noteFromPayload } from "../../../view-models/notes";
import { NsCard, NsSkeletonRow } from "../../components";
import { NsButton } from "../../controls";
import { usePullRefresh } from "../../pull-refresh";
import { MemoText, useMemoStyles } from "../../task-memo-components";
import { NsMemoDetailView } from "./NsMemoViews";
import { memoBodyParts, memoDate, memoMentionLink, type MemoLink } from "./ns-task-memo-model";
import { useMemoEvents } from "./memo-events";
import { taskMemoCopy } from "./task-memo-copy";

const STATUS = { queued: "notes.outboxQueued", conflict: "notes.outboxConflict", failed: "notes.outboxFailed" } as const;

export function NsMemoDetailScreen({ actorId, noteId, scopeKey }: { actorId: string; noteId: string; scopeKey: string }) {
  const router = useRouter();
  const { t, language } = useOrbitLocale();
  const copy = taskMemoCopy[language];
  const { s } = useMemoStyles();
  const client = useOrbitApiClient({ scopeKey });
  const toast = useToast();
  const source = useNoteDetailSource({ actorId, noteId, scopeKey });
  const note = source.note;
  const canonicalId = note?.id;
  const redirected = useRef<string | null>(null);
  useEffect(() => {
    if (!noteId.startsWith("local:") || !canonicalId || canonicalId === noteId || canonicalId === redirected.current) return;
    redirected.current = canonicalId;
    router.replace(`/notes/${encodeURIComponent(canonicalId)}` as Href);
  }, [noteId, canonicalId, router]);

  const contacts = useNoteContactSummaries(note?.contactIds ?? [], scopeKey);
  const eventNames = new Map(useMemoEvents(scopeKey, Boolean(note?.eventIds.length)).map(event => [event.id, event.title]));
  const mentioned = new Map<string, MemoLink>();
  for (const mention of note?.mentions ?? []) {
    const link = memoMentionLink(mention);
    if (link) mentioned.set(`${link.kind}:${link.id}`, link);
  }
  const links: MemoLink[] = [];
  for (const id of note?.contactIds ?? []) {
    const label = contacts.get(id)?.name ?? mentioned.get(`contact:${id}`)?.label;
    if (label) links.push({ kind: "contact", id, label, seed: id });
  }
  for (const id of note?.eventIds ?? []) {
    const label = eventNames.get(id) ?? mentioned.get(`event:${id}`)?.label;
    if (label) links.push({ kind: "event", id, label });
  }
  const openLink = (link: MemoLink) => {
    if (link.kind === "contact" && contacts.has(link.id)) router.push(`/contacts/${encodeURIComponent(link.id)}` as Href);
    if (link.kind === "event" && eventNames.has(link.id)) router.push(`/events/${encodeURIComponent(link.id)}` as Href);
  };
  const back = () => router.canGoBack() ? router.back() : router.replace("/notes");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (!note || busy || source.offline || hasPendingNoteWrite(note)) {
      if (note && hasPendingNoteWrite(note)) setError(t("notes.deletePending"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const confirmed = await presentConfirm({ title: t("notes.deleteConfirm"), message: t("notes.deleteBody"),
        confirmLabel: t("notes.deleteNote"), cancelLabel: t("common.cancel"), destructive: true, icon: "trash" });
      if (!confirmed) return;
      const outcome = await deleteNoteOnServer(client, note).catch(() => "failed" as const);
      if (outcome !== "deleted") {
        setError(t(outcome === "pending" ? "notes.deletePending" : outcome === "conflict" ? "notes.deleteConflict" : "notes.deleteFailed"));
        return;
      }
      source.refresh();
      toast.success(t("notes.deleted"));
      back();
    } finally { setBusy(false); }
  }

  const failed = source.failedMutation;
  const conflict = source.conflictMutation;
  const serverNote = conflict?.serverSnapshot ? noteFromPayload({ note: conflict.serverSnapshot }, actorId, conflict.id, language) : null;

  async function settleFailed(discard: boolean) {
    if (!failed || busy) return;
    setBusy(true);
    setError("");
    try {
      if (discard) {
        await source.discardFailed?.(failed.mutationId);
        if (failed.operation === "create") router.replace("/notes");
      } else await source.retryFailed?.(failed.mutationId);
    } catch { setError(t("notes.conflictResolutionFailed")); }
    finally { setBusy(false); }
  }

  async function settleConflict(choice: "server" | "local" | "new") {
    if (!conflict || !serverNote || busy) return;
    setBusy(true);
    setError("");
    try {
      if (choice === "server") {
        await source.resolveConflict({ mutationId: conflict.mutationId, resolution: "server" });
        return;
      }
      const parsed: unknown = JSON.parse(conflict.requestJson ?? "null");
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new TypeError("Invalid note outbox request");
      const local = choice === "local";
      if (local && !source.baseRevision) throw new Error(t("sync.notOnDevice"));
      const entityId = local ? conflict.id : `local:${Crypto.randomUUID()}`;
      const mutationId = Crypto.randomUUID();
      const requestBody: Record<string, unknown> = { ...parsed, idempotencyKey: mutationId };
      if (local) requestBody.expectedVersion = serverNote.version;
      else delete requestBody.expectedVersion;
      const replacement = buildOfflineNoteMutation({ mutationId, entityId, operation: local ? "update" : "create",
        baseRevision: local ? source.baseRevision : null, requestBody, createdAt: new Date().toISOString() });
      await source.resolveConflict({ mutationId: conflict.mutationId, resolution: "replace", replacement });
      if (!local) router.replace(`/notes/${encodeURIComponent(entityId)}` as Href);
    } catch { setError(t("notes.conflictResolutionFailed")); }
    finally { setBusy(false); }
  }

  const kind = note?.noteKind ?? "free";
  const sub = note ? `${copy[kind]} · ${copy.updated.replace("{date}", memoDate(note.updatedAt))}` : "";
  const notice = <>
    {source.offline ? <MemoOfflineNotice lastSyncedAt={source.lastSyncedAt} /> : null}
    {source.loading ? <NsCard style={s.pad}><NsSkeletonRow /></NsCard> : null}
    {source.failure ? <RetryCard title={source.failure} onRetry={source.refresh} /> : null}
    {source.missing ? <EmptyState title={t(source.offline ? "sync.notOnDevice" : "notes.missing")} /> : null}
    {note?.localMutationState ? <MemoText style={s.meta}>{t(STATUS[note.localMutationState])}</MemoText> : null}
    {failed && source.retryFailed ? <NsCard style={[s.pad, s.stack]}>
      <NsButton label={t("common.retry")} disabled={busy} onPress={() => { void settleFailed(false); }} />
      <NsButton label={t("sync.discardChange")} disabled={busy} onPress={() => { void settleFailed(true); }} />
    </NsCard> : null}
    {note && serverNote ? <NsCard style={[s.pad, s.stack]}>
      <MemoText style={s.bold}>{t("notes.conflictTitle")}</MemoText>
      <MemoText style={s.meta}>{t("notes.conflictLocalLabel")}</MemoText><MemoText style={s.normal}>{note.body}</MemoText>
      <MemoText style={s.meta}>{t("notes.conflictServerLabel")}</MemoText><MemoText style={s.normal}>{serverNote.body}</MemoText>
      <NsButton label={t("notes.keepLocalVersion")} disabled={busy} onPress={() => { void settleConflict("local"); }} />
      <NsButton label={t("notes.useServerVersion")} disabled={busy} onPress={() => { void settleConflict("server"); }} />
      <NsButton label={t("notes.saveAsNewNote")} disabled={busy} onPress={() => { void settleConflict("new"); }} />
    </NsCard> : null}
    {error ? <MemoText style={s.hint}>{error}</MemoText> : null}
  </>;
  const footer = note && !note.id.startsWith("local:")
    ? <View><NsButton label={t("notes.deleteNote")} disabled={busy || source.offline} onPress={() => { void remove(); }} /></View> : null;
  const pull = usePullRefresh(source.refreshing, source.refresh);
  return <NsMemoDetailView title={note?.title ?? copy.title} sub={sub} ownTab notice={notice} footer={footer} onBack={back}
    refresh={{ refreshing: pull.refreshing, onRefresh: pull.onRefresh }} links={links} onOpenLink={openLink}
    {...(note ? { parts: memoBodyParts(note.title, note.body, note.mentions) } : {})}
    {...(kind === "meeting" && note ? { plan: { checked: Boolean(note.usedForPlan), ...(note.contactIds.length === 1 ? {} : { sub: copy.planRequirements }) } } : {})}
    {...(note && !(source.offline && Platform.OS === "web") ? { onEdit: () => router.push(`/notes/${encodeURIComponent(note.id)}/edit` as Href) } : {})} />;
}
