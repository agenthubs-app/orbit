import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { RetryCard, presentActionSheet, presentConfirm } from "../../../components/ui";
import { useToast } from "../../../components/ui/Toast";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { MemoOfflineNotice } from "../../../screens/memo/MemoOfflineNotice";
import { deleteNoteOnServer, hasPendingNoteWrite } from "../../../screens/memo/delete-note";
import { bodyAfterTitle } from "../../../screens/memo/memo-mention-model";
import { useNotesListSource } from "../../../screens/notes/notes-source";
import { NsButton } from "../../controls";
import { MemoText, useMemoStyles } from "../../task-memo-components";
import { NsMemoListView } from "./NsMemoViews";
import { memoDate, memoGroup, memoMentionLink, type MemoFilter, type MemoRow } from "./ns-task-memo-model";
import { taskMemoCopy } from "./task-memo-copy";
import { usePullRefresh } from "../../pull-refresh";

const GROUPS = ["week", "last", "older"] as const;
const MUTATION_LABEL = { queued: "notes.outboxQueued", conflict: "notes.outboxConflict", failed: "notes.outboxFailed" } as const;

export function NsMemoListScreen({ actorId, scopeKey }: { actorId: string; scopeKey: string }) {
  const router = useRouter();
  const { contactId: rawId } = useLocalSearchParams<{ contactId?: string | string[] }>();
  const contactId = (Array.isArray(rawId) ? rawId[0] : rawId)?.trim();
  const { language, t } = useOrbitLocale();
  const copy = taskMemoCopy[language];
  const { s } = useMemoStyles();
  const toast = useToast();
  const client = useOrbitApiClient({ scopeKey });
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filter, setFilter] = useState<MemoFilter>("all");
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const source = useNotesListSource({ actorId, scopeKey, association: "all", contactId, noteKind: filter, q: debouncedQuery });
  // 12-06 TAB-NOANIM：进页的后台同步不把整页拉开转圈，只有自己下拉才转。
  const pull = usePullRefresh(source.refreshing, source.refresh);
  const notes = source.notes?.filter(note => !deleted.has(note.id)) ?? [];
  const blank = source.notes !== null && notes.length === 0 && !query.trim() && filter === "all" && !contactId
    && !source.loading && !source.failure && !source.invalid;
  const groups = new Map(GROUPS.map(group => [group, [] as MemoRow[]] as const));
  const now = new Date();
  for (const note of notes) {
    const links = note.mentions.flatMap(mention => {
      const link = memoMentionLink(mention);
      return link ? [link] : [];
    });
    const first = links.find(link => link.kind === "contact") ?? links[0];
    const association = first?.label || (note.contactIds.length
      ? copy.people.replace("{count}", String(note.contactIds.length))
      : note.eventIds.length ? copy.events.replace("{count}", String(note.eventIds.length)) : copy.none);
    const row: MemoRow = {
      id: note.id, icon: note.noteKind === "meeting" ? "users" : "note", title: note.title, date: memoDate(note.updatedAt), association,
      excerpt: bodyAfterTitle(note.title, note.body, note.mentions).body.replace(/\s+/gu, " ").trim() || t("notes.noAdditionalText"),
    };
    if (note.usedForPlan) row.tag = { label: copy.plan, tone: "goal" };
    else if (note.noteKind === "voice") row.tag = { label: copy.voice, tone: "plain" };
    if (note.localMutationState) row.status = t(MUTATION_LABEL[note.localMutationState]);
    groups.get(memoGroup(note.updatedAt, now))?.push(row);
  }

  async function offerDelete(id: string) {
    const note = notes.find(value => value.id === id);
    if (!note || note.id.startsWith("local:") || source.offline) return;
    if (hasPendingNoteWrite(note)) { toast.error(t("notes.deletePending")); return; }
    const choice = await presentActionSheet({ title: note.title, options: [
      { key: "delete", label: t("notes.deleteNote"), destructive: true }, { key: "cancel", label: t("common.cancel") },
    ] });
    if (choice !== "delete") return;
    const confirmed = await presentConfirm({ title: t("notes.deleteConfirm"), message: t("notes.deleteBody"),
      confirmLabel: t("notes.deleteNote"), cancelLabel: t("common.cancel"), destructive: true, icon: "trash" });
    if (!confirmed) return;
    const outcome = await deleteNoteOnServer(client, note).catch(() => "failed" as const);
    if (outcome !== "deleted") {
      toast.error(t(outcome === "pending" ? "notes.deletePending" : outcome === "conflict" ? "notes.deleteConflict" : "notes.deleteFailed"));
      return;
    }
    setDeleted(current => new Set([...current, id]));
    toast.success(t("notes.deleted"));
    source.refresh();
  }

  const notice = <>
    {source.offline ? <MemoOfflineNotice lastSyncedAt={source.lastSyncedAt} /> : null}
    {contactId ? <NsButton label={t("notes.allNotes")} onPress={() => router.push("/notes")} /> : null}
    {source.failure || source.invalid || source.pageError
      ? <RetryCard title={source.failure || source.pageError || t("notes.invalidPayload")} onRetry={source.refresh} /> : null}
    {!blank && source.notes !== null && !notes.length && !source.loading
      ? <MemoText style={[s.meta, s.metaCenter]}>{t(query || filter !== "all" ? "notes.emptySearch" : "notes.emptyLinked")}</MemoText> : null}
  </>;
  return <NsMemoListView query={query} filter={filter} onQuery={setQuery} onFilter={setFilter}
    groups={GROUPS.flatMap(group => {
      const items = groups.get(group)!;
      return items.length ? [{ label: copy[group], items }] : [];
    })}
    ownTab={Boolean(contactId)} empty={blank} loading={source.loading} loadingMore={source.loadingMore} total={source.total}
    hasMore={source.hasMore} onLoadMore={source.loadMore} notice={notice} addDisabled={source.offline && Platform.OS === "web"}
    refresh={{ refreshing: pull.refreshing, onRefresh: pull.onRefresh }}
    onBack={() => contactId && router.canGoBack() ? router.back() : router.replace("/task")}
    onOpen={id => router.push(`/notes/${encodeURIComponent(id)}` as Href)} onDelete={id => { void offerDelete(id); }}
    onAdd={() => router.push(contactId ? `/notes/new?contactId=${encodeURIComponent(contactId)}` as Href : "/notes/new")} />;
}
