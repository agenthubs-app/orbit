import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";

import type { HostEventView } from "../../../api/contract/host-events";
import type { OrganizerProfile } from "../../../api/contract/organizer-profile";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useToast } from "../../../components/ui/Toast";
import { useHostApi, type HostApiResult } from "../../../screens/host/host-api";
import { createCopy as F, hostMessage, type HostLanguage, type HostMessage } from "../host-center/host-copy";
import { COVER_MAX_BYTES, POSTER_MAX_BYTES, createHostCreateApi, readAnnouncement } from "./host-create-api";
import { dragFocus, type CoverSize } from "./host-create-cover-focus";
import { changedFields, draftFromEvent, draftToInput, importedDraft, type EventDraft, type ReadField } from "./host-create-draft";
import { pickImage, type PickedImage } from "./host-create-image";
import { createDraftStorage } from "./host-create-storage";
import { templateQuestions, type TemplateId } from "./host-create-templates";

export type CreateParams = Record<string, string | string[] | undefined>;
type CoverChange = { kind: "new"; image: PickedImage; fromPoster: boolean; focusY: number } | { kind: "remove" };
type NoticeRead = { poster: boolean; source: string; seconds: number; fields: ReadField[]; missing: ReadField[] };
type Form = { draft: EventDraft; profiles: readonly OrganizerProfile[] };
type Scope = readonly [server: string, actor: string];

function canEditEvent(event: HostEventView | null) {
  return !event || (event.lifecycle === "draft" &&
    (event.myRole === "owner" || event.myRole === "manager" || event.capabilities.includes("event.edit")));
}

export function useHostCreate(eventId: string | undefined, params: CreateParams, scope: Scope, language: HostLanguage) {
  const router = useRouter();
  const toast = useToast();
  const hostApi = useHostApi();
  const client = useOrbitApiClient({ scopeKey: JSON.stringify(scope) });
  const api = useMemo(() => createHostCreateApi(client), [client]);
  const [server, actor] = scope;
  const storage = useMemo(() => createDraftStorage(AsyncStorage, [server, actor]), [server, actor]);
  const [form, setForm] = useState<Form | null>(null);
  const [eventView, setEventView] = useState<HostEventView | null>(null);
  const [problem, setProblem] = useState<HostMessage | null>(null);
  const [loadError, setLoadError] = useState<HostMessage | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [read, setRead] = useState<NoticeRead | null>(null);
  const [reading, setReading] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [cover, setCoverView] = useState<CoverChange | null>(null);
  const [noticeUrl, setNoticeUrl] = useState("");
  const currentEvent = useRef<HostEventView | null>(null);
  const currentDraft = useRef<EventDraft | null>(null);
  const currentCover = useRef<CoverChange | null>(null);
  const coverVersion = useRef<number | null>(null);
  const lifetime = useRef<AbortController | null>(null);
  const locked = useRef(false);
  const tempTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recentParams = useRef(params);
  recentParams.current = params;

  function flushTemp() {
    if (tempTimer.current === null) return;
    clearTimeout(tempTimer.current);
    tempTimer.current = null;
    if (actor && currentDraft.current && !currentEvent.current) {
      const now = new Date();
      return storage.write(currentDraft.current, now);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    const { signal } = controller;
    const template = recentParams.current.template;
    const templateId = template === "mixer" || template === "study" || template === "roundtable" ? template : undefined;
    const resumeId = eventId ?? currentEvent.current?.eventId;
    async function load() {
      const [profiles, result, temp] = await Promise.all([
        hostApi.myProfiles(), resumeId ? api.event(resumeId, signal) : null,
        resumeId || !actor ? null : storage.read(new Date()),
      ]);
      if (signal.aborted) return;
      if (result && !result.ok) {
        setLoadError(result.reason === "forbidden" ? F.noAccess : result.reason === "not_found" ? F.notFound : F.loadFailed);
        return;
      }
      if (!profiles.ok) { setLoadError(F.loadFailed); return; }
      const event = result?.ok ? result.data : null;
      if (!canEditEvent(event)) {
        setLoadError(F.noAccess);
        return;
      }
      const choices = profiles.data.profiles;
      let draft = draftFromEvent(event, choices, language, templateId);
      if (temp) {
        draft = { ...temp.draft, organizerProfileId: choices.some(profile => profile.profileId === temp.draft.organizerProfileId)
          ? temp.draft.organizerProfileId : draft.organizerProfileId };
        if (templateId) draft = { ...draft, templateId, questions: templateQuestions(templateId, language) };
      }
      currentDraft.current = draft;
      currentEvent.current = event;
      setEventView(event);
      setForm({ draft, profiles: choices });
      setSavedAt(temp?.savedAt ?? null);
      setLoadError(null);
    }
    void load().catch(() => { if (!signal.aborted) setLoadError(F.loadFailed); });
    return () => {
      controller.abort();
      void flushTemp();
    };
  }, [actor, api, attempt, eventId, hostApi, language, storage]);

  function adoptEvent(event: HostEventView) {
    currentEvent.current = event;
    setEventView(event);
  }

  function changeDraft(update: Partial<EventDraft>) {
    if (locked.current) return;
    updateDraft(update);
  }

  function setCover(value: CoverChange | null) {
    currentCover.current = value;
    setCoverView(value);
  }

  function cropCover(image: PickedImage, startFocus: number, dy: number, box: CoverSize) {
    const current = currentCover.current;
    if (locked.current || conflict || confirmation || !canEditEvent(currentEvent.current) ||
        current?.kind !== "new" || current.fromPoster || current.image !== image) return;
    const focusY = dragFocus(startFocus, dy, box, image);
    if (focusY !== current.focusY) setCover({ ...current, focusY });
  }

  function updateDraft(update: Partial<EventDraft>) {
    if (!currentDraft.current) return;
    const draft = { ...currentDraft.current, ...update };
    currentDraft.current = draft;
    setForm(value => value && { ...value, draft });
    if (!conflict) setProblem(null);
    if (actor && !currentEvent.current) {
      if (tempTimer.current !== null) clearTimeout(tempTimer.current);
      tempTimer.current = setTimeout(() => {
        void flushTemp()?.then(ok => { if (!ok && !lifetime.current?.signal.aborted) setProblem(F.tempFailed); });
      }, 800);
    }
  }

  function run(action: (signal: AbortSignal) => Promise<void>) {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || locked.current || conflict) return;
    locked.current = true;
    setBusy(true);
    setProblem(null);
    void action(signal).catch(() => {
      if (!signal.aborted) setProblem(F.saveError);
    }).finally(() => {
      locked.current = false;
      if (!signal.aborted) setBusy(false);
    });
  }

  function fail(reason: Extract<HostApiResult<unknown>, { ok: false }>["reason"], fallback: HostMessage) {
    if (reason === "conflict") {
      setConflict(true);
      setProblem(F.conflict);
    } else {
      setProblem(reason === "sample" ? F.sampleError : reason === "forbidden" ? F.noAccess : fallback);
    }
  }

  async function refreshCoverVersion(base: HostEventView, signal: AbortSignal) {
    const fresh = await api.event(base.eventId, signal);
    if (signal.aborted) return null;
    if (!fresh.ok) { fail(fresh.reason, F.loadFailed); return null; }
    if (fresh.data.version !== coverVersion.current || fresh.data.lifecycle !== "draft") {
      fail("conflict", F.loadFailed);
      return null;
    }
    coverVersion.current = null;
    adoptEvent(fresh.data);
    return fresh.data;
  }

  async function saveDraft(forPublish: boolean, signal: AbortSignal) {
    const draft = currentDraft.current;
    const cover = currentCover.current;
    if (!draft || (currentEvent.current && currentEvent.current.lifecycle !== "draft")) return;
    const checked = draftToInput(draft, forPublish);
    if (!checked.input) {
      const message = F[checked.problem];
      if (!forPublish && !currentEvent.current && actor) {
        const now = new Date();
        const saved = await storage.write(draft, now);
        if (signal.aborted) return;
        if (saved) {
          setProblem({ t: F.tempSavedToast, p: { what: message } });
          setSavedAt(now.toISOString());
          return;
        }
      }
      setProblem(message);
      return;
    }
    let base = currentEvent.current;
    if (base && coverVersion.current !== null) {
      base = await refreshCoverVersion(base, signal);
      if (!base) return;
    }
    if (!base) {
      const result = await api.create(checked.input, signal);
      if (signal.aborted) return;
      if (!result.ok) { fail(result.reason, F.saveError); return; }
      base = result.data.event;
      adoptEvent(base);
      setSavedAt(null);
      if (actor && !await storage.clear()) toast.error(hostMessage(F.tempFailed, language));
      if (signal.aborted) return;
    } else {
      const fields = changedFields(base, checked.input);
      if (Object.keys(fields).length) {
        const result = await api.update(base.eventId, { ...fields, expectedVersion: base.version }, signal);
        if (signal.aborted) return;
        if (!result.ok) { fail(result.reason, F.saveError); return; }
        if (result.data.changePreview || result.data.event.lifecycle !== "draft") { fail("conflict", F.saveError); return; }
        base = result.data.event;
        adoptEvent(base);
      } else if (cover) {
        const fresh = await api.event(base.eventId, signal);
        if (signal.aborted) return;
        if (!fresh.ok) { fail(fresh.reason, F.loadFailed); return; }
        if (fresh.data.version !== base.version || fresh.data.lifecycle !== "draft") { fail("conflict", F.saveError); return; }
      }
    }

    if (cover) {
      const result = cover.kind === "new" ? await api.uploadCover(base.eventId, cover.image, cover.focusY, signal)
        : await api.removeCover(base.eventId, signal);
      if (signal.aborted) return;
      if (!result.ok) { fail(result.reason, F.coverFailed); return; }
      // The cover response has no version. Only accept the one version added by this mutation.
      coverVersion.current = base.version + 1;
      setCover(null);
      adoptEvent({ ...base, coverUrl: result.data.coverUrl });
      const fresh = await refreshCoverVersion(base, signal);
      if (!fresh) return;
      base = fresh;
    }
    if (forPublish) setConfirmation(true);
    else {
      toast.success(hostMessage(F.draftSaved, language));
      if (!eventId) router.replace({ pathname: "/events/center/new", params: { ...recentParams.current, eventId: base.eventId } } as Href);
    }
  }

  function publish() {
    if (!confirmation || !currentEvent.current) return;
    run(async signal => {
      const base = currentEvent.current!;
      const result = await api.publish(base.eventId, base.version, signal);
      if (signal.aborted) return;
      setConfirmation(false);
      if (!result.ok) { fail(result.reason, F.saveError); return; }
      adoptEvent(result.data.event);
      router.push({ pathname: "/events/[id]/operations", params: { id: result.data.event.eventId } } as Href);
    });
  }

  function readNotice(poster: boolean) {
    run(async signal => {
      const started = Date.now();
      const picked = poster ? await pickImage(POSTER_MAX_BYTES) : null;
      if (signal.aborted || (poster && !picked)) return;
      if (picked && "problem" in picked) {
        setProblem(picked.problem === "coverTooLarge" ? F.posterTooLarge : F[picked.problem]);
        return;
      }
      const image = picked && "image" in picked ? picked.image : null;
      const url = noticeUrl.trim();
      if (!image && !/^https?:\/\/[^\s/]+\S*$/iu.test(url)) { setProblem(F.errUrl); return; }
      setReading(true);
      const item = await readAnnouncement(api.assessments, image ? { image } : { url }, signal).finally(() => {
        if (!signal.aborted) setReading(false);
      });
      if (signal.aborted || !currentDraft.current) return;
      if (!item) { setProblem(F.readFailed); return; }
      const mapped = importedDraft(currentDraft.current, item.facts);
      updateDraft(mapped.draft);
      setRead({
        poster: Boolean(image), source: (item.facts.url || image?.name || url).replace(/^https?:\/\//u, ""),
        seconds: Math.round((Date.now() - started) / 1000), fields: mapped.fields, missing: mapped.missing,
      });
      if (image) setCover({ kind: "new", image, fromPoster: true, focusY: 0.5 });
    });
  }

  return {
    form, eventView, problem, loadError, busy, confirmation, cover, read, reading, savedAt, conflict, noticeUrl,
    setNoticeUrl, changeDraft, publish, readNotice, cropCover,
    canCropCover: !busy && !conflict && !confirmation && canEditEvent(eventView),
    save: (forPublish: boolean) => run(signal => saveDraft(forPublish, signal)),
    pickCover: () => run(async signal => {
      const picked = await pickImage(COVER_MAX_BYTES);
      if (!picked || signal.aborted) return;
      if ("problem" in picked) { setProblem(F[picked.problem]); return; }
      setCover({ kind: "new", image: picked.image, fromPoster: false, focusY: 0.5 });
    }),
    removeCover: () => { if (!locked.current) setCover(currentEvent.current?.coverUrl ? { kind: "remove" } : null); },
    template: (id: TemplateId | null) => { if (!currentEvent.current) changeDraft({ templateId: id, questions: templateQuestions(id, language) }); },
    closeConfirmation: () => { if (!locked.current) setConfirmation(false); },
    retry: () => {
      setForm(null);
      setLoadError(null);
      setProblem(null);
      setConflict(false);
      setCover(null);
      setRead(null);
      coverVersion.current = null;
      setAttempt(n => n + 1);
    },
    back: () => {
      if (locked.current) return;
      if (confirmation) { setConfirmation(false); return; }
      void flushTemp();
      if (router.canGoBack()) router.back();
      else router.replace("/events/center");
    },
  };
}
