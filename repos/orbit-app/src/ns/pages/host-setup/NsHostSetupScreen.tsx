import * as Clipboard from "expo-clipboard";
import { useNavigation, usePreventRemove } from "expo-router/react-navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { hostSetupHostNoteInputSchema } from "../../../api/schema/host-console";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { HostSetupQuestion, HostSetupResponse } from "../../../api/contract/host-console";
import type { HostEventUpdateInput } from "../../../api/contract/host-events";
import { HOST_QUESTION_MAX, templateLibraryQuestions } from "../../../api/domain/host-question-library";
import { presentConfirm, useToast } from "../../../components/ui";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { newIdempotencyKey } from "../../../screens/events/v2/events-api";
import { hostDateShort, hostTime } from "../../../screens/host/host-model";
import { useHostT } from "../../../screens/host/useHostT";
import { NsButtonRow } from "../../controls";
import { HostBone } from "../../host-components";
import { OpsButton, OpsCard, OpsText } from "../host-console/OperationsParts";
import { OperationsSheet } from "../host-console/OperationsSheet";
import { NsHostSetupDetails } from "./NsHostSetupDetails";
import { NsHostQuestionLibrary } from "./NsHostQuestionLibrary";
import { NsHostSettingsFrame, type SettingsNav } from "./NsHostSettingsFrame";
import { NsHostSetupView, SetupInput } from "./NsHostSetupView";
import { e4Copy } from "./settings-copy";
import { createHostSetupApi } from "./setup-api";
import { addSetupQuestions, setupDraftInput, setupDraftOf, type SetupDraft } from "./setup-model";

export function NsHostSetupScreen(props: { id: string; nav: SettingsNav; when: string; changed: () => void }) {
  const { actorId } = useOrbitAuthSession();
  const client = useOrbitApiClient();
  const api = useMemo(() => createHostSetupApi(client, props.id), [client, props.id]);
  // Session replacement revokes every in-flight write and drops the preceding actor's draft.
  const previous = useRef(api);
  const revision = useRef(0);
  if (previous.current !== api) { previous.current = api; revision.current++; }
  return <SetupSession key={JSON.stringify([actorId, revision.current])} api={api} {...props} />;
}

function SetupSession({ id, nav, when, api, changed }: {
  id: string; nav: SettingsNav; when: string; api: ReturnType<typeof createHostSetupApi>; changed: () => void;
}) {
  const toast = useToast();
  const navigation = useNavigation();
  const { t: host, language: locale } = useHostT();
  const { baseUrl } = useOrbitApiBaseUrl();
  const language = locale === "zh" || locale === "en" ? locale : "ja";
  const t = e4Copy(language);
  const [data, setData] = useState<HostSetupResponse | null>(null);
  const [draft, setDraft] = useState<SetupDraft | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "conflict" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [details, setDetails] = useState<"contact" | "agenda" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [capacity, setCapacity] = useState<string | null>(null);
  const [library, setLibrary] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Parameters<typeof NsHostQuestionLibrary>[0]["category"]>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [question, setQuestion] = useState<{ index: number; item: HostSetupQuestion; options: string } | null>(null);
  const scope = useRef<AbortController | null>(null);
  const lock = useRef(false);
  const autoSaving = useRef(false);
  const leaving = useRef(false);
  const pendingLeave = useRef<Parameters<typeof navigation.dispatch>[0] | null>(null);
  const [allowLeave, setAllowLeave] = useState(false);
  const allowEdit = Boolean(data?.event.capabilities.includes("experience.configure")) &&
    !data?.sample && !["ended", "cancelled", "archived"].includes(data?.event.status ?? "");
  const mayEditDetails = allowEdit && Boolean(data?.event.capabilities.includes("event.edit"));
  const canPublishForm = data?.event.capabilities.includes("experience.publish") ?? false;
  const allowPublish = data !== null && allowEdit && (data.event.lifecycle === "draft"
    ? data.event.capabilities.includes("event.edit") && (Boolean(draft?.questions.length) || data.formPublished || canPublishForm)
    : canPublishForm);

  async function load(signal: AbortSignal) {
    if (!id) { setState("error"); return; }
    const result = await api.read(signal);
    if (signal.aborted) return;
    if (!result.ok) { setState((current) => current === "conflict" ? current : "error"); return; }
    setData(result.data);
    setDraft(setupDraftOf(result.data));
    setState("ready");
    setSaveFailed(false);
  }
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    void loadRef.current(controller.signal);
    return () => controller.abort();
  }, [api]);

  const update = (partial: Partial<SetupDraft>) => {
    if (!allowEdit || leaving.current || (lock.current && !autoSaving.current)) return;
    setDraft((current) => current && ({ ...current, ...partial }));
  };
  const dirty = data && draft && JSON.stringify(draft) !== JSON.stringify(setupDraftOf(data));
  const publishedWithoutChanges = Boolean(data?.formPublished && data.event.lifecycle !== "draft" && !dirty && !data.unpublishedChanges);
  const submit = async (publish: boolean, automatic = false) => {
    if (lock.current || !scope.current || !data || !draft || state === "conflict" || !allowEdit || (publish && (!allowPublish || publishedWithoutChanges))) return false;
    const input = setupDraftInput(data, draft);
    if (!input) { if (!automatic) toast.error(t("hostNs.setup.invalid")); return false; }
    const signal = scope.current.signal;
    lock.current = true;
    autoSaving.current = automatic;
    if (!automatic) setBusy(true);
    const fail = (reason: string) => {
      if (signal.aborted) return false;
      if (reason === "conflict") setState("conflict");
      else setSaveFailed(true);
      if (!automatic || reason === "conflict") toast.error(host(reason === "conflict" ? "conflictFirst" : "saveError"));
      return false;
    };
    try {
      if (publish && data.event.lifecycle === "draft") {
        const org = data.event.organizerName;
        const confirmed = await presentConfirm({
          title: host("cfPubTitle"), cancelLabel: host("cancel"), confirmLabel: t("hostNs.setup.publish"),
          message: org ? host("cfPubSub", { org, n: data.event.followerCount }) : host("cfPubSubNoOrg"),
        });
        if (!confirmed || signal.aborted) return false;
      } else if (publish && data.formPublished && data.event.appliedCount > 0) {
        const confirmed = await presentConfirm({
          title: host("suPubChangesTitle"), message: host("suPubChangesBody"),
          cancelLabel: host("cancel"), confirmLabel: t("hostNs.setup.publishChanges"),
        });
        if (!confirmed || signal.aborted) return false;
      }
      let current = data;
      if (dirty || (publish && !data.revision)) {
        const saved = await api.save(input, signal);
        if (signal.aborted) return false;
        if (!saved.ok) return fail(saved.reason);
        current = saved.data;
        setData(current);
        setDraft((latest) => latest === draft ? setupDraftOf(current) : latest);
      }
      if (publish) {
        if (current.event.lifecycle === "draft") {
          // The event publish operation exposes the draft and publishes its initial questions together.
          // Never refresh the write version silently after a competing event edit.
          const latest = await api.event(signal);
          if (signal.aborted) return false;
          if (!latest.ok) return fail(latest.reason);
          if (latest.data.version !== current.event.version) return fail("conflict");
          const verified = await api.read(signal);
          if (signal.aborted) return false;
          if (!verified.ok) return fail(verified.reason);
          if (verified.data.revision !== current.revision || verified.data.event.version !== current.event.version) return fail("conflict");
          const published = await api.publishEvent(current.event.version, signal);
          if (signal.aborted) return false;
          if (!published.ok) return fail(published.reason);
          setData({ ...current, event: published.data.event });
          changed();
          const refreshed = await api.read(signal);
          if (signal.aborted) return false;
          if (!refreshed.ok) return fail(refreshed.reason);
          const savedRevision = current.revision;
          current = refreshed.data;
          // First event publication only publishes the form automatically when it has questions.
          if (!current.formPublished) {
            if (current.revision !== savedRevision) return fail("conflict");
            const form = await api.publish(current.revision, signal);
            if (signal.aborted) return false;
            if (!form.ok) return fail(form.reason);
            current = form.data;
          }
          setData(current);
          setDraft(setupDraftOf(current));
        } else {
          const published = await api.publish(current.revision, signal);
          if (signal.aborted) return false;
          if (!published.ok) return fail(published.reason);
          setData(published.data);
          setDraft(setupDraftOf(published.data));
          changed();
        }
      }
      if (!signal.aborted) setSaveFailed(false);
      if (!signal.aborted && !automatic) toast.success(t(publish ? "hostNs.setup.done" : "hostNs.setup.saved"));
      return true;
    } finally {
      lock.current = false;
      autoSaving.current = false;
      if (!signal.aborted && !automatic) setBusy(false);
    }
  };
  const saveRef = useRef(submit);
  saveRef.current = submit;
  useEffect(() => {
    if (!dirty || !allowEdit || state !== "ready" || busy || details || question || capacity !== null || note !== null || library) return;
    const timer = setTimeout(() => void saveRef.current(false, true), 1500);
    return () => clearTimeout(timer);
  }, [data?.revision, draft, dirty, allowEdit, state, busy, details, question, capacity, note, library]);

  const canLeave = async () => {
    if (leaving.current || lock.current) { toast.info(host("suSaving")); return false; }
    leaving.current = true;
    try {
      if (!dirty) return true;
      if (state === "conflict" || !allowEdit || saveFailed) {
        const confirmed = await presentConfirm({
          title: host("suUnsaved"), cancelLabel: host("cancel"), confirmLabel: host("evDiscardTemp"), destructive: true,
        });
        return confirmed && scope.current?.signal.aborted === false;
      }
      return await submit(false);
    } finally {
      leaving.current = false;
    }
  };
  const goBack = async () => { if (await canLeave()) nav.onBack(); };
  usePreventRemove(!allowLeave && (Boolean(dirty) || busy), ({ data: removal }) => {
    void canLeave().then((proceed) => {
      if (!proceed) return;
      pendingLeave.current = removal.action;
      setAllowLeave(true);
    });
  });
  useEffect(() => {
    if (!allowLeave || !pendingLeave.current) return;
    const action = pendingLeave.current;
    pendingLeave.current = null;
    const timer = setTimeout(() => navigation.dispatch(action), 0);
    return () => clearTimeout(timer);
  }, [allowLeave, navigation]);
  const retry = async () => {
    if (lock.current || !scope.current) return;
    if (state === "conflict" && !await presentConfirm({ cancelLabel: host("cancel"), confirmLabel: t("hostNs.console.retry"), title: host("conflictFirst") })) return;
    if (scope.current.signal.aborted) return;
    await load(scope.current.signal);
  };
  const saveDetails = async (body: HostEventUpdateInput) => {
    if (!scope.current || !mayEditDetails || state === "conflict" || lock.current) return;
    const { signal } = scope.current;
    lock.current = true;
    setBusy(true);
    try {
      const result = await api.updateEvent(body, signal);
      if (signal.aborted) return;
      if (!result.ok) {
        if (result.reason === "conflict") setState("conflict");
        toast.error(host(result.reason === "conflict" ? "conflictFirst" : "saveError"));
        return;
      }
      setData((current) => current && { ...current, event: result.data.event });
      setDetails(null);
      toast.success(host("evSaved"));
      changed();
    } finally { lock.current = false; if (!signal.aborted) setBusy(false); }
  };
  const saveNote = async () => {
    if (note === null || !scope.current || !allowEdit || state === "conflict" || lock.current) return;
    const input = hostSetupHostNoteInputSchema.safeParse({ hostNote: note.trim() || null });
    if (!input.success) { toast.error(t("hostNs.setup.invalid")); return; }
    const { signal } = scope.current;
    lock.current = true;
    setBusy(true);
    try {
      const result = await api.saveHostNote(input.data, signal);
      if (signal.aborted) return;
      if (!result.ok) { toast.error(host("saveError")); return; }
      // The host-note endpoint edits a separate notice field. Keep the draft and its form revision.
      setData((current) => current && { ...current, hostNote: result.data.hostNote });
      setNote(null);
      toast.success(host("evSaved"));
    } finally { lock.current = false; if (!signal.aborted) setBusy(false); }
  };
  const editQuestion = (index: number) => {
    const item = draft?.questions[index];
    if (!draft || lock.current || (!item && draft.questions.length >= HOST_QUESTION_MAX)) return;
    setQuestion({ index, item: item ?? { id: newIdempotencyKey(), prompt: "", kind: "free", options: [], required: false },
      options: item?.options.join("\n") ?? "" });
  };
  const commitQuestion = (remove = false) => {
    if (!draft || !question || lock.current) return;
    const options = question.item.kind === "free" ? [] : question.options.split("\n").map((option) => option.trim()).filter(Boolean);
    const item = { ...question.item, prompt: question.item.prompt.trim(), options };
    const questions = [...draft.questions];
    if (remove) questions.splice(question.index, 1);
    else questions[question.index] = item;
    if (!data || !setupDraftInput(data, { ...draft, questions })) { toast.error(t("hostNs.setup.invalid")); return; }
    update({ questions });
    setQuestion(null);
  };
  if (library && draft) return <NsHostQuestionLibrary t={t} language={language} questions={draft.questions}
    query={query} setQuery={setQuery} category={category} setCategory={setCategory} selected={selected} setSelected={setSelected}
    onClose={() => setLibrary(false)} onAdd={() => {
      update({ questions: addSetupQuestions(draft.questions, selected, language) });
      setLibrary(false);
    }} />;
  const dock = allowEdit && state !== "conflict" ? <NsButtonRow>
    {!data?.formPublished ? <OpsButton label={t("hostNs.setup.save")} size={40} disabled={busy} action={() => void submit(false)} testID="host-setup-save" /> : null}
    {allowPublish ? <OpsButton label={t(data?.formPublished ? "hostNs.setup.publishChanges" : "hostNs.setup.publish")}
      size={40} primary disabled={busy || publishedWithoutChanges} action={() => void submit(true)} style={{ boxShadow: "none" }} testID="host-setup-publish" /> : null}
  </NsButtonRow> : null;
  return <>
    <NsHostSettingsFrame nav={{ ...nav, onBack: () => void goBack() }} title={t("hostNs.setup.title")} subtitle={when || undefined} dock={dock} testID="ns-host-setup">
      {saveFailed && state === "ready" ? <OpsCard style={{ gap: 8 }}><OpsText>{host("saveError")}</OpsText>
        <OpsButton label={t("hostNs.setup.save")} action={() => void submit(false)} disabled={busy} />
      </OpsCard> : null}
      {state === "error" || state === "conflict" ? <OpsCard style={{ gap: 8 }}>
        <OpsText>{state === "conflict" ? host("conflictFirst") : t("hostNs.console.error")}</OpsText>
        <OpsButton label={t("hostNs.console.retry")} action={() => void retry()} />
      </OpsCard> : null}
      {data && draft ? <>
        {!allowEdit ? <OpsCard><OpsText kind="small">{t("hostNs.setup.readOnly")}</OpsText></OpsCard> : null}
        <NsHostSetupView data={data} draft={draft} t={t} when={when}
          deadline={data.registrationClosesAt ? [hostDateShort(data.registrationClosesAt, host), hostTime(data.registrationClosesAt)].join(" ") : t("hostNs.setup.untilEnd")}
          locked={!allowEdit || state === "conflict" || busy} onDraft={update}
          onTemplate={(template) => update({ questions: templateLibraryQuestions(template, language) })}
          onLibrary={() => { setQuery(""); setCategory("all"); setSelected([]); setLibrary(true); }} onEditQuestion={editQuestion}
          {...(mayEditDetails ? { onDetails: setDetails } : {})}
          onCapacity={() => setCapacity(draft.capacity)}
          {...(allowEdit && data.formPublished ? { onNote: () => setNote(data.hostNote ?? "") } : {})}
          onCopy={() => {
            if (!data.applyPath) return;
            const text = new URL(data.applyPath, baseUrl).href;
            void Clipboard.setStringAsync(text).then(() => toast.success(host("copied")), () => toast.error(host("saveError")));
          }} />
      </> : state === "loading" ? <OpsCard style={{ gap: 8, minHeight: 132 }}><HostBone width={134} />
        <HostBone width="86%" height={22} /><HostBone width="64%" /><HostBone width="100%" height={4} /></OpsCard> : null}
    </NsHostSettingsFrame>
    {details && data ? <NsHostSetupDetails kind={details} event={data.event} t={host} close={() => setDetails(null)}
      busy={busy} conflict={state === "conflict"} save={(input) => void saveDetails(input)} /> : null}
    {note !== null ? <OperationsSheet title={t("hostNs.console.hostNote")} closeLabel={t("hostNs.setup.cancel")} onClose={() => setNote(null)}
      footer={<OpsButton label={t("hostNs.setup.confirm")} primary size={40} disabled={busy} action={() => void saveNote()} testID="host-setup-save-note" />}>
      <SetupInput label={t("hostNs.console.hostNote")} value={note} onChange={busy ? undefined : setNote} multiline maxLength={140} testID="host-setup-note" />
      <OpsText kind="meta">{t("hostNs.console.noteHint", { n: [...note].length })}</OpsText>
    </OperationsSheet> : null}
    {capacity !== null ? <OperationsSheet title={t("hostNs.setup.capacity")} closeLabel={t("hostNs.setup.cancel")} onClose={() => setCapacity(null)}
      footer={<OpsButton label={t("hostNs.setup.confirm")} primary size={40} action={() => {
        if (!data || !draft || !setupDraftInput(data, { ...draft, capacity })) { toast.error(t("hostNs.setup.invalid")); return; }
        update({ capacity });
        setCapacity(null);
      }} />}>
      <SetupInput label={t("hostNs.setup.capacity")} value={capacity} onChange={setCapacity} numeric maxLength={5} />
    </OperationsSheet> : null}
    {question ? <OperationsSheet title={t("hostNs.setup.edit")} closeLabel={t("hostNs.setup.cancel")} onClose={() => setQuestion(null)}>
      <SetupInput label={t("hostNs.setup.questionPrompt")} value={question.item.prompt} maxLength={200}
        onChange={(prompt) => setQuestion({ ...question, item: { ...question.item, prompt } })} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["single", "multiple", "free"] as const).map((kind) => <OpsButton key={kind} label={t(`hostNs.setup.${kind}`)}
          primary={kind === question.item.kind} action={() => setQuestion({ ...question, item: { ...question.item, kind } })} />)}
        <OpsButton label={t(question.item.required ? "hostNs.setup.required" : "hostNs.setup.optional")}
          action={() => setQuestion({ ...question, item: { ...question.item, required: !question.item.required } })} />
      </View>
      {question.item.kind !== "free" ? <SetupInput label={t("hostNs.setup.questionOptions")} value={question.options}
        multiline onChange={(options) => setQuestion({ ...question, options })} /> : null}
      <NsButtonRow>
        {draft?.questions[question.index] ? <OpsButton label={t("hostNs.setup.remove")} action={() => commitQuestion(true)} size={40} /> : null}
        <OpsButton label={t("hostNs.setup.confirm")} primary action={() => commitQuestion()} size={40} />
      </NsButtonRow>
    </OperationsSheet> : null}
  </>;
}
