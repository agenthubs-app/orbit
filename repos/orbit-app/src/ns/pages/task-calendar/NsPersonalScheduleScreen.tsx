// C2: original personal-schedule consumer/controller preserved; new-event render uses board 8.
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Crypto from "expo-crypto";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { Button, UiText } from "../../../components/ui";
import { useOrbitTimeZone } from "../../../time/OrbitTimeZoneProvider";
import { OfflineNotice } from "../../../components/OfflineNotice";
import { usePersonalScheduleItem, usePersonalScheduleWriteStatus } from "../../../screens/schedule/personal-schedule-source";
import { personalSchedulePath, readPersonalSchedule, personalScheduleReceiptMatches } from "../../../api/personal-schedule";
import type { PersonalScheduleContract } from "../../../api/contract/tasks";
import { buildPersonalScheduleChange, newScheduleDraft, personalScheduleDraft, type PersonalScheduleDraft } from "../../../view-models/personal-schedule-editor";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { mirrorFreshness } from "../../../data/sync/mirror-freshness";
import { useSyncedCollection } from "../../../hooks/useSyncedCollection";
import { personalScheduleDraftOverlap } from "../../../screens/calendar/personal-schedule-overlap";
import { localDayStart, resolveLocalDateTime } from "../../../time/date-time";
import { buildOfflineScheduleMutation, isOfflineScheduleEditable } from "../../../data/sync/schedule-outbox-mutation";

import { PersonalScheduleScreen } from "../../../screens/schedule/PersonalScheduleScreen";
import { NsCalendarAddView } from "./NsCalendarAddView";
import { calendarItemEntry, calendarDraftForDate } from "./ns-task-calendar-model";
import { calendarProjection } from "../../../screens/calendar/calendar-projection";
export function NsPersonalScheduleScreen() {
  const auth = useOrbitAuthSession(); const server = useOrbitApiBaseUrl(); const params = useLocalSearchParams<{ id?: string | string[]; focus?: string | string[]; contactId?: string | string[]; date?: string | string[] }>();
  const id = (Array.isArray(params.id) ? params.id[0] : params.id) ?? "";
  const actorId = auth.actorId ?? ""; const ready = auth.ready && auth.signedIn && server.ready && !!actorId;
  const scopeKey = JSON.stringify([actorId, server.baseUrl, id, ready]);
  if (id) return <PersonalScheduleScreen />;
  return <PersonalScheduleEditor key={scopeKey} id={id} actorId={actorId} ready={ready} scopeKey={scopeKey} focusTime={(Array.isArray(params.focus) ? params.focus[0] : params.focus) === "time"} initialDate={(Array.isArray(params.date) ? params.date[0] : params.date) ?? ""} contactId={(Array.isArray(params.contactId) ? params.contactId[0] : params.contactId) ?? ""} />;
}
function PersonalScheduleEditor({ id, actorId, ready, scopeKey, focusTime, contactId, initialDate }: { id: string; actorId: string; ready: boolean; scopeKey: string; focusTime: boolean; contactId: string; initialDate: string }) {
  const router = useRouter(); const { timeZone, canSave } = useOrbitTimeZone();
  const insets = useSafeAreaInsets();
  const locale = useOrbitLocale();
  const [editZone, setEditZone] = useState(timeZone);
  const client = useOrbitApiClient({ scopeKey });
  // The form starts from the device mirror (sprint 0108); saving still needs the network.
  const source = usePersonalScheduleItem({ actorId, ready, scopeKey, id });
  const writeStatus = usePersonalScheduleWriteStatus({ actorId, ready });
  const overlapMirror = useSyncedCollection<Record<string, unknown>>({ kind: "personal_schedule" });
  const scope = useMemo(() => ({ active: true, busy: false, controller: new AbortController(), keys: new Map<string, string>() }), [client]);
  const current = useRef(scope); current.current = scope;
  const [baseline, setBaseline] = useState<PersonalScheduleContract | null>(null);
  const [latest, setLatest] = useState<PersonalScheduleContract | null>(null);
  // UX-8: a new schedule starts at the next full hour for one hour, like iOS Calendar — never "YYYY-MM-DD / —".
  // ?contactId= (contact detail 📅): a new schedule starts with that person linked.
  const initialNew = useRef((draft => contactId && !id ? { ...draft, contactIds: [contactId] } : draft)(calendarDraftForDate(newScheduleDraft(editZone),initialDate)));
  const [draft, setDraft] = useState(() => id ? personalScheduleDraft(null, editZone) : initialNew.current);
  const [loading, setLoading] = useState(!!id); const [saving, setSaving] = useState(false);
  const [error, setError] = useState(""); const [message, setMessage] = useState(""); const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [timePickerRequest, setTimePickerRequest] = useState(0);
  const [mutationScope, setMutationScope] = useState<"occurrence" | "series" | null>(null);
  const originalDraft = baseline || id ? personalScheduleDraft(baseline, editZone) : initialNew.current;
  const clean = JSON.stringify(draft) === JSON.stringify(originalDraft);
  const reminderStart = baseline && draft.startDate === originalDraft.startDate && draft.startTime === originalDraft.startTime && draft.allDay === baseline.allDay ? Date.parse(baseline.startsAt)
    : draft.allDay ? localDayStart(draft.startDate, editZone) : (() => { const value = resolveLocalDateTime(draft.startDate, draft.startTime, editZone); return value ? Date.parse(value) : null; })();
  const reminderElapsed = typeof draft.reminderMinutes === "number" && reminderStart !== null && reminderStart - draft.reminderMinutes * 60_000 < Date.now();
  const stateRef = useRef({ baseline, draft, clean, editZone }); stateRef.current = { baseline, draft, clean, editZone };
  const stale = !!baseline && !!latest && baseline.updatedAt !== latest.updatedAt;
  // Sprint 0134: on the phone, a write queues in the device outbox while offline, for a schedule created
  // offline, or behind this schedule's own queued change. Only non-recurring personal schedules (design D7).
  const outbox = writeStatus.outbox ?? source.outbox ?? null;
  const isLocal = id.startsWith("local:");
  const queueMode = Platform.OS !== "web" && !!outbox && (writeStatus.offline || isLocal || !!source.queued);
  const repeatBlocked = queueMode && !!id && !!baseline && !isOfflineScheduleEditable(baseline, actorId);
  const writeBlocked = (writeStatus.offline && !queueMode) || repeatBlocked;
  const overlap = mirrorFreshness(overlapMirror, ready).readable
    ? personalScheduleDraftOverlap({ actorId, baseline, draft, now: Date.now(), records: overlapMirror.records, zone: editZone })
    : { kind: "unavailable" as const };
  useEffect(() => {
    scope.active = true;
    if (scope.controller.signal.aborted) scope.controller = new AbortController();
    return () => { scope.active = false; scope.controller.abort(); };
  }, [scope]);
  useEffect(() => {
    if (!ready || !id) { setLoading(false); return; }
    setLoading(source.loading);
    const item = source.item;
    if (!item) { if (!source.loading && (source.errorKey || source.errorText)) setError(locale.t(source.errorKey ?? "schedule.readFailed")); return; }
    if (item.id !== id || item.ownerUserId !== actorId || item.accountId !== actorId) { setError(locale.t("schedule.readUnconfirmed")); return; }
    setLatest(item); setError("");
    if (!stateRef.current.baseline || stateRef.current.clean) { const savedZone = item.timeZone ?? stateRef.current.editZone; setEditZone(savedZone); setBaseline(item); setDraft(personalScheduleDraft(item, savedZone)); }
  }, [ready, id, actorId, source.item, source.loading, source.errorKey, source.errorText]);
  useEffect(() => {
    if (baseline?.timeZone || !clean || saving || editZone === timeZone) return;
    setEditZone(timeZone);
    if (!id) {
      const next = calendarDraftForDate(newScheduleDraft(timeZone), initialDate);
      initialNew.current = contactId ? { ...next, contactIds: [contactId] } : next;
      setDraft(initialNew.current);
    } else setDraft(personalScheduleDraft(baseline, timeZone));
  }, [timeZone, editZone, clean, saving, baseline, id, initialDate, contactId]);
  const discard = () => { const zone = latest?.timeZone ?? timeZone; setBaseline(latest); setEditZone(zone); setDraft(personalScheduleDraft(latest, zone)); setError(""); };
  async function save(remove = false) {
    if (!ready || !scope.active || current.current !== scope || scope.busy || (id && !baseline)) return;
    // QA-D: these used to return silently, so 保存 / 削除を確認 looked dead.
    if (stale) { setError(locale.t("schedule.newVersion")); return; }
    if (writeBlocked) { setError(locale.t(repeatBlocked ? "schedule.repeatNeedsNetwork" : "sync.needsNetwork")); return; }
    if (baseline?.recurrence && !mutationScope) { setError(locale.t("personal60.scopeRequired")); return; }
    if (!remove && !canSave) { setError(locale.t("schedule.timezoneUnavailable")); return; }
    const change = remove ? { kind: "ready" as const, fields: {} } : buildPersonalScheduleChange(baseline, draft, editZone);
    if (change.kind === "invalid") { setError(locale.t(change.messageKey)); return; } if (change.kind === "unchanged") return;
    const receiptFields = { ...(baseline ? { recurrence: baseline.recurrence ?? null, reminderMinutes: baseline.reminderMinutes ?? null } : {}), ...change.fields };
    const body = baseline ? { expectedUpdatedAt: baseline.updatedAt, ...(baseline.recurrence ? { scope: mutationScope } : {}), ...(remove ? {} : { patch: change.fields }) } : change.fields;
    const method = remove ? "delete" : baseline ? "patch" : "post";
    const path = personalSchedulePath(id || undefined); const fingerprint = JSON.stringify([method, path, body]);
    const key = scope.keys.get(fingerprint) ?? `ios:personal:${Crypto.randomUUID()}`; scope.keys.set(fingerprint, key);
    const enqueue = async (queue: NonNullable<typeof outbox>) => {
      const entityId = id || `local:${Crypto.randomUUID()}`;
      const mutation = buildOfflineScheduleMutation({ mutationId: key, entityId, operation: remove ? "delete" : baseline ? "update" : "create",
        baseRevision: id && !isLocal ? source.baseRevision ?? null : null, requestBody: { ...body, idempotencyKey: key }, createdAt: new Date().toISOString() });
      await queue.enqueue(mutation);
      scope.keys.delete(fingerprint);
      if (!scope.active || current.current !== scope) return;
      if (!remove && id && router.canGoBack()) router.back(); else router.replace((remove ? "/schedule" : `/schedule/personal/${encodeURIComponent(entityId)}`) as Href);
    };
    if (queueMode && outbox) {
      if (!remove && change.fields.recurrence) { setError(locale.t("schedule.repeatNeedsNetwork")); return; }
      scope.busy = true; setSaving(true); setError(""); setMessage("");
      try { await enqueue(outbox); } catch { if (scope.active && current.current === scope) setError(locale.t("schedule.operationFailed")); }
      finally { scope.busy = false; if (scope.active && current.current === scope) setSaving(false); }
      return;
    }
    scope.busy = true; setSaving(true); setError(""); setMessage("");
    try {
      const result = await client[method]<unknown>(path, { headers: { "x-orbit-personal-schedule-version": "3" }, body: { ...body, idempotencyKey: key }, signal: scope.controller.signal });
      if (!scope.active || current.current !== scope) return;
      // Sprint 0141: the connection dropped during the request: on the phone a non-recurring schedule is queued
      // with the same receipt key, like an offline write (repeating ones still need the network).
      if (!result.success && result.status === 0 && result.error.code === "ORBIT_APP_NETWORK_ERROR" && Platform.OS !== "web" && outbox &&
          (!baseline || isOfflineScheduleEditable(baseline, actorId)) && (remove || !change.fields.recurrence)) { await enqueue(outbox); return; }
      if (!result.success) { setError(locale.t("schedule.operationFailed")); return; }
      const item = readPersonalSchedule(result.data);
      if (result.status < 200 || result.status >= 300 || !item || !personalScheduleReceiptMatches(result.data, actorId, id || undefined, receiptFields, remove) || (baseline && Date.parse(item.updatedAt) <= Date.parse(baseline.updatedAt))) { setError(locale.t("schedule.saveUnconfirmed")); return; }
      const readback = await client.get<unknown>(personalSchedulePath(item.id), { headers: { "x-orbit-personal-schedule-version": "3" }, signal: scope.controller.signal });
      if (!scope.active || current.current !== scope) return;
      const verified = readback.success ? readPersonalSchedule(readback.data) : null;
      if (remove) {
        const confirmed = !readback.success && readback.status === 404 && readback.error.code === "NOT_FOUND"
          || !!verified && verified.updatedAt === item.updatedAt && personalScheduleReceiptMatches({ scheduleItem: verified, deleted: true }, actorId, item.id, {}, true);
        if (!confirmed) { setError(locale.t("schedule.saveUnconfirmed")); return; }
        scope.keys.delete(fingerprint);
        if (!await writeStatus.confirmSaved()) { if (scope.active && current.current === scope) setError(locale.t("sync.mutationPending")); return; }
        router.replace("/schedule" as Href); return;
      }
      if (!verified || !readback.success || verified.updatedAt !== item.updatedAt || !personalScheduleReceiptMatches(readback.data, actorId, item.id, receiptFields)) { setError(locale.t("schedule.saveUnconfirmed")); return; }
      scope.keys.delete(fingerprint);
      setBaseline(verified); setLatest(verified); setDraft(personalScheduleDraft(verified, verified.timeZone ?? editZone)); setMessage(locale.t("schedule.saved"));
      // The detail page reads the device copy: pull the saved change first.
      if (!await writeStatus.confirmSaved()) { if (scope.active && current.current === scope) setError(locale.t("sync.mutationPending")); return; }
      // An edit was opened from its detail page: go back to it rather than stacking a second copy (a new schedule replaces the form).
      if (id && router.canGoBack()) router.back(); else router.replace(`/schedule/personal/${encodeURIComponent(verified.id)}?saved=${encodeURIComponent(verified.updatedAt)}` as Href);
    } catch { if (scope.active && current.current === scope) setError(locale.t("schedule.operationFailed")); }
    finally { scope.busy = false; if (scope.active && current.current === scope) setSaving(false); }
  }
  const exit = () => { if (router.canGoBack()) router.back(); else router.replace((id ? `/schedule/personal/${encodeURIComponent(id)}` : "/schedule") as Href); };
  const cancel = () => { if (saving) return; if (clean) exit(); else setConfirmExit(true); };
  const preview = calendarProjection({ actorId, dateKey: draft.startDate || initialDate, mode: "day", now: new Date(), timeZone: editZone, language: locale.language, events: {events: []}, tasks: {tasks: []}, scheduleItems: {scheduleItems: overlapMirror.records.map(r=>r.payload)} });
  const entries = preview.kind === "ready" ? preview.selectedItems.flatMap(item=>{const e=calendarItemEntry(item,locale.language); return e?[e]:[];}) : [];
  if (!id) return <NsCalendarAddView draft={draft} entries={entries} zone={editZone} onChange={next=>{if(!scope.busy && scope.active)setDraft(next);}} onSave={()=>void save()} onCancel={cancel} disabled={!ready || saving || stale || writeBlocked} overlap={overlap.kind === "known_overlap" ? { title: overlap.title } : null}
    notice={<>{writeStatus.offline?<OfflineNotice lastSyncedAt={writeStatus.lastSyncedAt} queues="schedule"/>:null}{error?<UiText accessibilityRole="alert">{error}</UiText>:null}{confirmExit?<View><UiText accessibilityRole="alert">{locale.t("personal53.unsaved")}</UiText><Button label={locale.t("schedule.keepEditing")} onPress={()=>setConfirmExit(false)}/><Button label={locale.t("schedule.discardChanges")} onPress={exit}/></View>:null}</>}/>
  return null;
}
