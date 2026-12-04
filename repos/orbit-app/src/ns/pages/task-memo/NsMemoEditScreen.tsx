import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import * as Crypto from "expo-crypto";
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";

import { notePath, ORBIT_API_ENDPOINTS } from "../../../api/endpoints";
import { EmptyState, RetryCard } from "../../../components/ui";
import { buildOfflineNoteMutation } from "../../../data/sync/note-outbox-mutation";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { MemoOfflineNotice } from "../../../screens/memo/MemoOfflineNotice";
import { activeMemoMentionQuery, editableNoteTitle, insertMemoMention, noteTitleFor, updateMemoMentionRanges } from "../../../screens/memo/memo-mention-model";
import { useNoteDetailSource, useNotesWriteStatus } from "../../../screens/notes/notes-source";
import { useNoteContactSummaries } from "../../../screens/notes/useNoteContactSummaries";
import { noteDraftStorage } from "../../../storage/note-draft-storage";
import { contactsToSummaries } from "../../../view-models/contacts";
import { buildRichNoteCreateRequest, buildRichNoteUpdateRequest, confirmedNote, noteAssociationsForReceipt, type NoteView, type RichNoteDraft } from "../../../view-models/notes";
import { NsCard, NsSkeletonRow } from "../../components";
import { MemoText, useMemoStyles } from "../../task-memo-components";
import { NsMemoEditView } from "./NsMemoEditView";
import { NsMemoDetailView } from "./NsMemoViews";
import { memoDate, memoMentionLink, memoPlanEligible, unlinkMemoAssociation, type MemoKind, type MemoLink } from "./ns-task-memo-model";
import { useMemoEvents } from "./memo-events";
import { taskMemoCopy } from "./task-memo-copy";

type Scope = { actorId: string; scopeKey: string; draftServer?: string; isScopeCurrent?: () => boolean };
type EditorProps = Scope & { note?: NoteView; baseRevision?: string | null; linkedContactId?: string | undefined; linkedContactName?: string | undefined };
type Draft = RichNoteDraft & { noteKind: MemoKind; usedForPlan: boolean };
const currentScope = () => true;

function initialDraft(note: NoteView | undefined, linkedContactId: string | undefined): Draft {
  return {
    title: note ? editableNoteTitle(note.title, note.body) : "",
    body: note?.body ?? "",
    manualContactIds: note?.manualContactIds ?? (linkedContactId ? [linkedContactId] : []),
    mentions: note?.mentions ?? [],
    eventIds: note?.eventIds ?? [],
    noteKind: note ? (note.noteKind ?? "free") : "meeting",
    usedForPlan: Boolean(note?.usedForPlan),
  };
}

function first(value?: string | string[]) {
  return (Array.isArray(value) ? value[0] : value)?.trim();
}

export function NsNewMemoScreen(props: Scope) {
  const { contactId, contactName } = useLocalSearchParams<{ contactId?: string | string[]; contactName?: string | string[] }>();
  return <MemoEditor {...props} linkedContactId={first(contactId)} linkedContactName={first(contactName)} />;
}

export function NsEditMemoScreen({ noteId, ...scope }: Scope & { noteId: string }) {
  const source = useNoteDetailSource({ actorId: scope.actorId, noteId, scopeKey: scope.scopeKey });
  const router = useRouter();
  const { t, language } = useOrbitLocale();
  const { s } = useMemoStyles();
  if (source.note) return <MemoEditor {...scope} note={source.note} baseRevision={source.baseRevision} />;
  return <NsMemoDetailView title={taskMemoCopy[language].editTitle} sub=""
    onBack={() => router.canGoBack() ? router.back() : router.replace("/notes")} notice={<>
      {source.offline ? <MemoOfflineNotice lastSyncedAt={source.lastSyncedAt} /> : null}
      {source.loading ? <NsCard style={s.pad}><NsSkeletonRow /></NsCard> : null}
      {source.failure ? <RetryCard title={source.failure} onRetry={source.refresh} /> : null}
      {source.missing ? <EmptyState title={t(source.offline ? "sync.notOnDevice" : "notes.missing")} /> : null}
    </>} />;
}

function MemoEditor({ actorId, scopeKey, draftServer = "local", isScopeCurrent = currentScope, note, baseRevision, linkedContactId, linkedContactName }: EditorProps) {
  const router = useRouter();
  const client = useOrbitApiClient({ scopeKey });
  const { t, language } = useOrbitLocale();
  const copy = taskMemoCopy[language];
  const { s } = useMemoStyles();
  const write = useNotesWriteStatus(actorId);
  const { id: noteId } = note ?? {};
  const draftScope = useMemo(() => ({ accountId: actorId, server: draftServer, ...(noteId ? { noteId } : {}) }), [actorId, draftServer, noteId]);
  const [draft, setDraft] = useState(() => initialDraft(note, linkedContactId));
  const [dirty, setDirty] = useState(false);
  const [caret, setCaret] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [people, setPeople] = useState<MemoLink[]>([]);
  const [searching, setSearching] = useState(false);
  const version = useRef(note?.version ?? 0);
  const pending = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const revision = useRef(0);
  const autosave = useRef(true);
  const mutationKey = useRef(Crypto.randomUUID());
  const localId = useRef(`local:${Crypto.randomUUID()}`);
  const owns = () => mounted.current && isScopeCurrent();
  const initial = useRef(note);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; pending.current?.abort(); };
  }, []);
  useEffect(() => {
    if (!note || dirty || note.version <= version.current) return;
    version.current = note.version;
    setDraft(initialDraft(note, linkedContactId));
  }, [note, dirty, linkedContactId]);
  useEffect(() => {
    let open = true;
    const originalRevision = revision.current;
    void noteDraftStorage.load(draftScope).then(stored => {
      if (!stored || !open || !owns() || !autosave.current || revision.current !== originalRevision) return;
      const { savedAt: _savedAt, ...rest } = stored;
      const starting = initialDraft(initial.current, linkedContactId);
      setDraft({ ...starting, ...rest,
        manualContactIds: [...new Set([...stored.manualContactIds, ...(linkedContactId ? [linkedContactId] : [])])],
        noteKind: stored.noteKind ?? starting.noteKind, usedForPlan: stored.usedForPlan ?? starting.usedForPlan });
      setDirty(true);
    }).catch(() => { if (open && owns()) setError(t("notes.autosaveFailed")); });
    return () => { open = false; };
  }, [draftScope, linkedContactId]);
  useEffect(() => {
    if (!dirty || busy) return;
    const timer = setTimeout(() => {
      if (!autosave.current || !owns()) return;
      void noteDraftStorage.save(draftScope, { ...draft, savedAt: new Date().toISOString() })
        .catch(() => { if (owns()) setError(t("notes.autosaveFailed")); });
    }, 500);
    return () => clearTimeout(timer);
  }, [draft, dirty, busy, draftScope, t]);

  function patch(value: Draft) {
    if (pending.current) return;
    const eligible = memoPlanEligible(value.noteKind, value);
    revision.current += 1;
    autosave.current = true;
    mutationKey.current = Crypto.randomUUID();
    setDraft({ ...value, usedForPlan: value.usedForPlan && eligible });
    setDirty(true);
    setError("");
  }

  const local = useLocalContacts(false);
  const localPeople = useMemo(() => contactsToSummaries({
    contacts: local.rows.flatMap(row => row.card ? [row.card] : []),
  }, language), [local.rows, language]);
  const events = useMemoEvents(scopeKey, true);
  const activeQuery = activeMemoMentionQuery(draft.body.slice(0, caret ?? draft.body.length));
  const active = activeQuery && !draft.mentions.some(mention => activeQuery.start >= mention.start && activeQuery.start < mention.end) ? activeQuery : null;
  const lookup = active?.query;
  useEffect(() => {
    if (lookup === undefined || Platform.OS !== "web") return;
    const request = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      void client.post<unknown>(ORBIT_API_ENDPOINTS.contactsSearch, { body: { query: lookup, limit: 5 }, signal: request.signal })
        .then(result => {
          if (!request.signal.aborted) setPeople(result.success
            ? contactsToSummaries(result.data, language).slice(0, 5).map(contact => ({
              id: contact.id, kind: "contact", label: contact.name, seed: contact.id,
              detail: [contact.organization, contact.role].filter(Boolean).join(" · "),
            }))
            : []);
        }).catch(() => { if (!request.signal.aborted) setPeople([]); })
        .finally(() => { if (!request.signal.aborted) setSearching(false); });
    }, 200);
    return () => { clearTimeout(timer); request.abort(); };
  }, [lookup, client, language]);
  const matches = (value: string) => lookup !== undefined && value.toLocaleLowerCase(language).includes(lookup.toLocaleLowerCase(language));
  const candidates: MemoLink[] = Platform.OS === "web" ? [...people] : localPeople
    .filter(contact => [contact.name, contact.organization, contact.role].some(matches)).slice(0, 5).map(contact => ({
      id: contact.id, kind: "contact", label: contact.name, seed: contact.id,
      detail: [contact.organization, contact.role].filter(Boolean).join(" · "),
    }));
  for (const event of events.filter(event => matches(event.title)).slice(0, 5)) {
    candidates.push({ id: event.id, kind: "event", label: event.title, ...(event.startsAt ? { detail: memoDate(event.startsAt) } : {}) });
  }
  const manualPeople = useNoteContactSummaries(draft.manualContactIds, scopeKey);
  const links = new Map<string, MemoLink>();
  for (const id of draft.manualContactIds) {
    const label = manualPeople.get(id)?.name ?? (id === linkedContactId ? linkedContactName : undefined) ?? t("notes.deletedContact");
    links.set(`contact:${id}`, { id, kind: "contact", label, seed: id });
  }
  for (const id of draft.eventIds) {
    const label = events.find(event => event.id === id)?.title || copy.mentionEvent;
    links.set(`event:${id}`, { id, kind: "event", label });
  }
  for (const mention of draft.mentions) {
    const link = memoMentionLink(mention);
    if (link) links.set(`${link.kind}:${link.id}`, link.kind === "contact" ? { ...link, seed: link.id } : link);
  }

  function changeBody(body: string) {
    const mentions = updateMemoMentionRanges(draft.body, body, draft.mentions);
    if (!mentions) { setError(t("notes.unknownMentionEdit")); return; }
    patch({ ...draft, body, mentions });
  }

  function choose(link: MemoLink) {
    if (!active) return;
    const { body, mention } = insertMemoMention(draft.body, active, link);
    const mentions = updateMemoMentionRanges(draft.body, body, draft.mentions);
    if (!mentions) { setError(t("notes.unknownMentionEdit")); return; }
    patch({ ...draft, body, mentions: [...mentions, mention] });
    setCaret(mention.end + 1);
  }

  const offlineWeb = Platform.OS === "web" && write.offline;
  const title = noteTitleFor(draft.title, draft.body);
  const empty = !title || (Boolean(noteId) && !draft.body.trim());
  const eligible = memoPlanEligible(draft.noteKind, draft);
  const saveDisabled = empty || offlineWeb || (Boolean(noteId) && !dirty);
  const goBack = () => router.canGoBack() ? router.back() : router.replace("/notes");

  async function save() {
    if (!owns() || pending.current || saveDisabled) return;
    const data = { ...draft, title, body: draft.body.trim() ? draft.body : draft.title, usedForPlan: eligible && draft.usedForPlan };
    const request = note ? buildRichNoteUpdateRequest(data, version.current, mutationKey.current, language)
      : buildRichNoteCreateRequest(data, mutationKey.current, language);
    if (!request.success) { setError(request.error); return; }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      if (Platform.OS !== "web") {
        const entityId = note?.id ?? localId.current;
        await write.enqueueOfflineMutation(buildOfflineNoteMutation({
          mutationId: request.body.idempotencyKey, entityId, operation: note ? "update" : "create",
          baseRevision: note ? (baseRevision ?? null) : null, requestBody: request.body, createdAt: new Date().toISOString(),
        }));
        autosave.current = false;
        await noteDraftStorage.clear(draftScope);
        if (owns()) {
          if (note) goBack();
          else router.replace(`/notes/${encodeURIComponent(entityId)}` as Href);
        }
        return;
      }
      const result = note ? await client.patch<unknown>(notePath(note.id), { body: request.body, signal: controller.signal })
        : await client.post<unknown>(ORBIT_API_ENDPOINTS.notes, { body: request.body, signal: controller.signal });
      if (!owns() || controller.signal.aborted) return;
      const saved = result.success && result.status >= 200 && result.status < 300
        ? confirmedNote(result.data, { actorId, title: request.body.title, body: request.body.body,
          manualContactIds: request.body.manualContactIds, mentions: request.body.mentions, ...noteAssociationsForReceipt(request.body),
          noteKind: data.noteKind, usedForPlan: data.usedForPlan, ...(note ? { noteId: note.id } : {}) }, language)
        : null;
      if (!saved) {
        setError(result.success ? t(note ? "notes.updateUnconfirmed" : "notes.createUnconfirmed") : result.error.message);
        return;
      }
      autosave.current = false;
      await noteDraftStorage.clear(draftScope);
      if (!await write.confirmSaved(saved.id, saved.version)) {
        if (owns()) setError(t("sync.mutationPending"));
      } else if (owns()) {
        if (note) goBack();
        else router.replace(`/notes/${encodeURIComponent(saved.id)}` as Href);
      }
    } catch {
      if (owns()) setError(Platform.OS === "web" ? t(note ? "notes.updateUnconfirmed" : "notes.createUnconfirmed") : t("sync.mutationPending"));
    } finally {
      if (pending.current === controller) pending.current = null;
      if (owns()) setBusy(false);
    }
  }

  async function cancel() {
    if (!owns() || pending.current) return;
    if (!dirty) { goBack(); return; }
    autosave.current = false;
    try {
      await noteDraftStorage.save(draftScope, { ...draft, savedAt: new Date().toISOString() });
      if (owns()) goBack();
    } catch {
      autosave.current = true;
      if (owns()) setError(t("notes.draftSaveFailed"));
    }
  }

  const date = note ? copy.updated.replace("{date}", memoDate(note.updatedAt))
    : new Intl.DateTimeFormat(language, { month: "long", day: "numeric", weekday: "short" }).format(new Date());
  return <NsMemoEditView edit={Boolean(note)} date={date} title={draft.title} body={draft.body} mentions={draft.mentions} kind={draft.noteKind}
    links={[...links.values()]} planEligible={eligible} planChecked={draft.usedForPlan} busy={busy} saveDisabled={saveDisabled}
    candidates={active ? candidates : undefined} searching={Boolean(active) && searching}
    notice={<>
      {write.offline ? <MemoOfflineNotice lastSyncedAt={write.lastSyncedAt} /> : null}
      {error ? <MemoText style={s.hint}>{error}</MemoText> : null}
    </>}
    onBack={() => { if (!pending.current) void (saveDisabled ? cancel() : save()); }} onCancel={() => { void cancel(); }}
    onSave={() => { void save(); }} onTitle={titleValue => patch({ ...draft, title: titleValue })} onBody={changeBody}
    onSelection={setCaret} onKind={noteKind => patch({ ...draft, noteKind })} onChoose={choose}
    onRemove={link => patch(unlinkMemoAssociation(draft, link.kind, link.id))}
    onPlan={usedForPlan => patch({ ...draft, usedForPlan })} />;
}
