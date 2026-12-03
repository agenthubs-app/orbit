"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { changedFields, clearTempDraft, draftFromEvent, draftToInput, readTempDraft, tokyoInputs, writeTempDraft, type CoverChange, type DraftProblem, type EventDraft } from "../../../orbit-2026/host/HostEventForm";
import { hostEventApi, failureOf } from "../../../orbit-2026/host/host-api";
import { dragFocus } from "../../../orbit-2026/host/CoverField";
import { coverApi, prepareCover } from "../../../orbit-2026/host/cover-upload";
import { templateKeyOf, templateQuestions } from "../../../orbit-2026/host/setup-model";
import { eventsApi, newIdempotencyKey, pollAssessment } from "../../../orbit-2026/events/events-api";
import type { HostEventChangePreview, HostEventView, HostEventUpdateInput } from "../../../../../../shared/contract/host-events";
import type { NsMsg, NsText } from "../../ns-text";
import { FX } from "./form-copy";
import { importedDraft, type FormVM } from "./form-vm";

const ERR: Record<DraftProblem, NsText> = { evInvalidName: FX.err_name, evInvalidDate: FX.err_date, evInvalidTime: FX.err_time, evInvalidVenue: FX.err_venue, evInvalidFee: FX.err_fee, evInvalidProfile: FX.err_profile, evInvalidContact: FX.err_contact, evInvalidAgenda: FX.err_agenda, evInvalidQuestion: FX.err_question };
const storage = () => { try { return window.localStorage; } catch { return null; } };

export function useHostForm({ mode, eventId, fixture }: { mode: "create" | "edit"; eventId?: string; fixture?: FormVM }) {
  const router = useRouter();
  const { language } = useOrbitLanguage();
  const [vm, setVM] = useState<FormVM | null>(fixture ?? null);
  const [failed, setFailed] = useState<NsMsg | null>(null);
  const [toast, setToast] = useState<NsMsg | null>(null);
  const [busy, setBusy] = useState(false);
  const [publishOpen, setPublishOpen] = useState(fixture?.publishOpen ?? false);
  const [change, setChange] = useState<{ preview: HostEventChangePreview; patch: Omit<HostEventUpdateInput, "expectedVersion"> } | null>(null);
  const [conflict, setConflict] = useState(false);
  const event = useRef<HostEventView | null>(null);
  const userKey = useRef("");
  const cover = useRef<CoverChange>({ kind: "keep" });
  const coverSize = useRef({ width: 0, height: 0 });
  const measureCover = (url: string) => { coverSize.current = { width: 0, height: 0 }; const image = new Image(); image.onload = () => { if (cover.current.kind === "new" && cover.current.url === url) coverSize.current = { width: image.naturalWidth, height: image.naturalHeight }; }; image.src = url; };
  const sequence = useRef(0);
  const reader = useRef<AbortController | null>(null);
  const current = useRef(vm); current.current = vm;
  const busyRef = useRef(false);
  const lock = () => { if (busyRef.current) return false; busyRef.current = true; setBusy(true); return true; };
  const unlock = () => { busyRef.current = false; setBusy(false); };
  const load = useCallback(async () => {
    if (fixture) return;
    const seq = ++sequence.current;
    const [profiles, result, session] = await Promise.all([hostEventApi.profiles(), eventId ? hostEventApi.event(eventId) : null, fetch("/api/auth/session").then(r => r.json()).catch(() => null)]);
    if (seq !== sequence.current) return;
    if (!profiles.ok) { setFailed(FX.loadFailed); return; }
    if (result && !result.ok) { setFailed(failureOf(result) === "forbidden" ? FX.noAccess : failureOf(result) === "not_found" ? FX.notFound : FX.loadFailed); return; }
    const view = result?.ok ? result.data : null;
    event.current = view;
    userKey.current = session?.user?.id ?? "";
    let draft = draftFromEvent(view, profiles.data.profiles);
    let savedTime: string | null = null;
    if (!view) {
      draft.questions = templateQuestions(templateKeyOf(null), language);
      const temp = readTempDraft(storage(), userKey.current, new Date());
      if (temp) { draft = { ...draft, ...temp.draft, organizerProfileId: profiles.data.profiles.some(p => p.profileId === temp.draft.organizerProfileId) ? temp.draft.organizerProfileId : draft.organizerProfileId }; savedTime = new Date(temp.savedAt).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }); }
    }
    setVM({ draft, profiles: profiles.data.profiles.map(p => ({ id: p.profileId, name: p.displayName, slug: p.slug, followers: view?.organizerProfileId === p.profileId ? view.followerCount : null })), coverUrl: view?.coverUrl ?? null, read: null, showAgenda: Boolean(view || draft.agenda?.some(row => row.at || row.title || row.detail)), canEdit: !view || (!["cancelled", "archived"].includes(view.lifecycle) && (view.myRole === "owner" || view.myRole === "manager" || view.capabilities.includes("event.edit"))), status: view?.lifecycle ?? "draft", savedTime });
    setConflict(false); setFailed(null);
  }, [fixture, eventId, language]);
  useEffect(() => { void load(); return () => { sequence.current++; reader.current?.abort(); }; }, [load]);
  useEffect(() => () => { if (cover.current.kind === "new") URL.revokeObjectURL(cover.current.url); }, []);
  useEffect(() => {
    if (fixture || mode !== "create" || !vm || !userKey.current || event.current) return;
    const timer = setTimeout(() => writeTempDraft(storage(), userKey.current, vm.draft, new Date()), 800);
    return () => clearTimeout(timer);
  }, [vm?.draft, fixture, mode]);
  const setDraft = (draft: EventDraft) => { if (busyRef.current || !current.current?.canEdit) return; setVM(v => v && ({ ...v, draft, descriptionCount: undefined, dateLabel: undefined, previewWhen: undefined, publishWhen: undefined })); };
  const setCover = async (file: File) => {
    if (busyRef.current || !current.current?.canEdit) return;
    const res = await prepareCover(file);
    if (!res.ok) { setToast((res as { error?: string }).error === "tooLarge" ? FX.coverTooLarge : FX.coverType); return; }
    const ready = res as Extract<typeof res, { ok: true }>;
    if (cover.current.kind === "new") URL.revokeObjectURL(cover.current.url);
    cover.current = { kind: "new", ...ready, focusY: 0.5 };
    measureCover(ready.url);
    setVM(v => v && ({ ...v, coverUrl: ready.url, coverUrlM: undefined, coverFocus: 0.5 }));
  };
  const removeCover = () => { if (busyRef.current || !current.current?.canEdit) return; const previous = cover.current; if (previous.kind === "new") URL.revokeObjectURL(previous.url); cover.current = previous.kind === "new" && !event.current?.coverUrl ? { kind: "keep" } : { kind: "remove" }; setVM(v => v && ({ ...v, coverUrl: null, coverUrlM: undefined, coverFocus: undefined })); };
  const applyCover = async (base: HostEventView): Promise<HostEventView | null> => {
    const c = cover.current;
    if (c.kind === "keep") return base;
    const result = c.kind === "new" ? await coverApi.upload(base.eventId, c.blob, c.name, c.focusY) : await coverApi.remove(base.eventId);
    if (!result.ok) { setToast(FX.coverFailed); return null; }
    const fresh = await hostEventApi.event(base.eventId);
    if (!fresh.ok) { setToast(FX.loadFailed); return null; }
    if (c.kind === "new") URL.revokeObjectURL(c.url);
    cover.current = { kind: "keep" };
    setVM(v => v && ({ ...v, coverUrl: fresh.data.coverUrl ?? null, coverFocus: undefined }));
    return fresh.data;
  };
  const patch = async (fields: Omit<HostEventUpdateInput, "expectedVersion">, notify?: boolean) => {
    const base = event.current;
    if (!base) return false;
    const res = await hostEventApi.update(base.eventId, { ...fields, expectedVersion: base.version, ...(notify === undefined ? {} : { notify }) });
    if (!res.ok) { if (failureOf(res) === "conflict") setConflict(true); setToast(failureOf(res) === "conflict" ? FX.conflict : FX.saveError); return false; }
    if (res.data.changePreview && notify === undefined) { setChange({ preview: res.data.changePreview, patch: fields }); return false; }
    event.current = res.data.event; setChange(null); setToast(FX.saved); return true;
  };
  const save = async (publish: boolean) => {
    const v = current.current;
    if (!v?.canEdit || !lock()) return;
    try {
      const result = draftToInput(v.draft, { forPublish: publish });
      if (!result.input) {
        if (!publish && mode === "create" && !fixture && !event.current && writeTempDraft(storage(), userKey.current, v.draft, new Date())) { setToast({ t: FX.tempSavedToast, p: { what: ERR[result.problem!] } }); setVM(v => v && ({ ...v, savedTime: new Date().toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }) })); }
        else setToast(ERR[result.problem!]);
        return;
      }
      if (fixture) { if (publish) setPublishOpen(true); else setToast(FX.sampleError); return; }
      let createdNow = false;
      if (!event.current) {
        const res = await hostEventApi.create(result.input);
        if (!res.ok) { setToast(failureOf(res) === "sample" ? FX.sampleError : FX.saveError); return; }
        event.current = res.data.event; createdNow = true;
        clearTempDraft(storage(), userKey.current);
      } else {
        const base = await applyCover(event.current);
        if (!base) return;
        event.current = base;
        const fields = changedFields(base, result.input);
        if (Object.keys(fields).length && !await patch(fields)) return;
      }
      const base = await applyCover(event.current!);
      if (!base) { if (createdNow && !publish) router.replace(`/app/events/${encodeURIComponent(event.current!.eventId)}/edit`, { scroll: false }); return; }
      event.current = base;
      setVM(v => v && ({ ...v, profiles: v.profiles.map(p => ({ ...p, followers: p.id === base.organizerProfileId ? base.followerCount : p.followers })) }));
      if (publish) setPublishOpen(true); else { setToast(FX.draftSaved); if (createdNow) router.replace(`/app/events/${encodeURIComponent(base.eventId)}/edit`, { scroll: false }); }
    } finally { unlock(); }
  };
  const publish = async () => {
    if (!lock()) return;
    try {
      if (fixture) { setToast(FX.sampleError); return; }
      const base = event.current;
      if (!base) return;
      const res = await hostEventApi.publish(base.eventId, base.version);
      if (!res.ok) { setToast(failureOf(res) === "conflict" ? FX.conflict : FX.saveError); return; }
      router.push(`/app/events/${encodeURIComponent(res.data.event.eventId)}/operations`);
    } finally { unlock(); }
  };
  const read = async (url: string, file?: File) => {
    if (!current.current?.canEdit || !lock()) return;
    reader.current?.abort(); const controller = new AbortController(); reader.current = controller;
    const started = Date.now();
    try {
      let posterAssetId: string | undefined;
      if (file) { const upload = await eventsApi.uploadPoster(file); if (!upload.ok) { setToast(FX.loadFailed); return; } posterAssetId = upload.data.posterAssetId; }
      const result = await eventsApi.create(posterAssetId ? { sourceKind: "poster", posterAssetId, idempotencyKey: newIdempotencyKey() } : { sourceKind: "url", url, idempotencyKey: newIdempotencyKey() });
      if (!result.ok) { setToast(FX.loadFailed); return; }
      const item = result.data.status === "reading" ? await pollAssessment(result.data.id, () => {}, controller.signal) : result.data;
      if (controller.signal.aborted) return;
      if (!item || item.status === "failed") { setToast(FX.loadFailed); return; }
      const prepared = file ? await prepareCover(file) : null;
      if (controller.signal.aborted) { if (prepared?.ok) URL.revokeObjectURL((prepared as Extract<typeof prepared, { ok: true }>).url); return; }
      let posterCover: string | null = null;
      if (prepared?.ok) {
        const ready = prepared as Extract<typeof prepared, { ok: true }>;
        if (cover.current.kind === "new") URL.revokeObjectURL(cover.current.url);
        cover.current = { kind: "new", ...ready, focusY: 0.5 }; posterCover = ready.url; measureCover(ready.url);
      }
      setVM(v => { if (!v) return v; const mapped = importedDraft(v.draft, item.facts); return { ...v, ...(posterCover ? { coverUrl: posterCover, coverUrlM: undefined, coverFocus: 0.5 } : {}), draft: mapped.draft, read: { kind: file ? "poster" : "url", source: item.facts.url ? item.facts.url.replace(/^https?:\/\//u, "") : file?.name ?? url.replace(/^https?:\/\//u, ""), seconds: Math.round((Date.now() - started) / 1000), fields: posterCover ? [...mapped.fields, "cover" as const] : mapped.fields }, showAgenda: true, descriptionCount: undefined, dateLabel: undefined, previewWhen: undefined, publishWhen: undefined }; });
    } finally { if (!controller.signal.aborted) unlock(); }
  };
  return { cropCover: (focus: number, dy: number, box: { width: number; height: number }) => { if (cover.current.kind !== "new" || busyRef.current || !current.current?.canEdit) return; const focusY = dragFocus(focus, dy, box, coverSize.current); cover.current = { ...cover.current, focusY }; setVM(v => v && ({ ...v, coverFocus: focusY })); }, vm, failed, toast, busy, conflict, change, publishOpen, retry: load, setDraft, setCover, removeCover, save, publish, read, closeToast: () => setToast(null), closePublish: () => setPublishOpen(false), closeChange: () => setChange(null), confirmChange: async (notify: boolean) => { if (!change || !lock()) return; try { await patch(change.patch, notify); } finally { unlock(); } }, tryOther: () => setVM(v => v && ({ ...v, read: null })), template: (id: EventDraft["templateId"]) => { const v = current.current; if (v) setDraft({ ...v.draft, templateId: id, questions: id ? templateQuestions(templateKeyOf(id), language) : [] }); } };
}
