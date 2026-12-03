import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, Linking, View } from "react-native";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import type { HostAdmissionDecision, HostPeopleResponse, HostPeopleRow, HostPersonResponse } from "../../../api/contract/host-console";
import type { HostEventView } from "../../../api/contract/host-events";
import { presentConfirm, useToast } from "../../../components/ui";
import { InviteQr } from "../../../screens/add/invite/InviteQr";
import { runDecisions } from "../../../screens/host/HostPeopleTab";
import type { HostApi } from "../../../screens/host/host-api";
import { hostDateLong, type HostT } from "../../../screens/host/host-model";
import { decidable, noApplicants, type PeopleQuery, type RowIssue } from "../../../screens/host/people-view";
import { NsStackScreen } from "../../NsStackScreen";
import { useNsFontsReady } from "../../NsText";
import { OpsButton, OpsCard, OpsText } from "../host-console/OperationsParts";
import { OperationsSheet } from "../host-console/OperationsSheet";
import { operationPeopleLabels } from "./people-labels";
import { NsHostPeopleView, PeopleLink, PeopleSettings } from "./NsHostPeopleView";
import { HostPersonLoading, NsHostPersonView, PersonDock } from "./NsHostPersonView";
import { PeopleActionSheet, PeopleSheetRow } from "./PeopleActionSheet";
import { HostSectionTitle, PeopleLoading } from "./PeopleParts";
import { peopleCopy } from "./people-copy";
import { appendPeople, peopleBucket, peopleBuckets, peopleDecisions, personDetail } from "./people-model";

const decisionLabel = { approve: "pApprove", reject: "pReject", waitlist: "pWait" } as const;
const decisionIcon = { approve: "check", reject: "x", waitlist: "clock" } as const;
const decisionDone = { approve: "dApproved", reject: "dRejected", waitlist: "dWaitlisted" } as const;

export function NsHostPeopleScreen({ id, api, when, title, t, language, frame, changed }: {
  id: string; api: HostApi; when: string; title?: string | undefined; t: HostT; language: string;
  frame: (body: ReactNode, footer?: ReactNode) => ReactNode; changed: () => void;
}) {
  const params = useLocalSearchParams<{ bucket?: string; person?: string }>();
  const router = useRouter();
  const copy = peopleCopy(language);
  const labels = operationPeopleLabels(copy, t);
  const toast = useToast();
  const { baseUrl } = useOrbitApiBaseUrl();
  const ready = useNsFontsReady();
  const explicitBucket = peopleBucket(params.bucket);
  const [query, setQuery] = useState<PeopleQuery>({ bucket: explicitBucket ?? "pending", q: "", incomplete: false });
  const [snapshot, setSnapshot] = useState<{
    api: HostApi; query: PeopleQuery; data: HostPeopleResponse; rows: readonly HostPeopleRow[];
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [issues, setIssues] = useState<Map<string, RowIssue>>(new Map());
  const [menuId, setMenuId] = useState<string | null>(null);
  const [qr, setQr] = useState(false);
  const [person, setPerson] = useState<{ api: HostApi; data: HostPersonResponse } | null>(null);
  const [personFailed, setPersonFailed] = useState(false);
  const [retryPerson, setRetryPerson] = useState(0);
  const requestId = useRef(0);
  const lock = useRef(false);
  const pickBucket = useRef(!explicitBucket);
  const active = snapshot?.api === api && snapshot.query === query ? snapshot : null;
  const data = snapshot?.api === api ? snapshot.data : undefined;
  const event = data?.event;
  const rows = active?.rows ?? [];
  const personId = typeof params.person === "string" && params.person ? params.person : null;
  const openPerson = (person: string) => {
    setMenuId(null);
    router.setParams({ person });
  };
  const closePerson = useCallback(() => router.setParams({ person: "" }), [router]);

  const load = useCallback(async (next: PeopleQuery, page?: { cursor: string; rows: readonly HostPeopleRow[] }) => {
    const seq = ++requestId.current;
    const result = await api.people(id, { ...next, ...(page ? { cursor: page.cursor } : {}) });
    if (seq !== requestId.current) return null;
    if (!result.ok) {
      if (page) toast.error(t("loadError"));
      else setFailed(true);
      return null;
    }
    if (pickBucket.current) {
      pickBucket.current = false;
      const first = (["pending", "waitlisted", "approved", "rejected"] as const).find((bucket) => result.data.counts[bucket] > 0);
      if (first && !result.data.counts[next.bucket] && first !== next.bucket) {
        setQuery({ ...next, bucket: first });
        return null;
      }
    }
    setFailed(false);
    setSnapshot({ api, query: next, data: result.data, rows: page ? appendPeople(page.rows, result.data.rows) : result.data.rows });
    return result.data;
  }, [api, id, t, toast]);

  useEffect(() => {
    if (!explicitBucket) return;
    pickBucket.current = false;
    setQuery((previous) => previous.bucket === explicitBucket ? previous : { ...previous, bucket: explicitBucket });
  }, [explicitBucket]);
  useEffect(() => {
    setFailed(false);
    const timer = setTimeout(() => void load(query), query.q ? 250 : 0);
    return () => { clearTimeout(timer); requestId.current++; };
  }, [load, query]);
  useEffect(() => {
    setPerson(null);
    setPersonFailed(false);
    if (!personId) return;
    let current = true;
    void api.person(id, personId).then((response) => {
      if (!current) return;
      if (response.ok) setPerson({ api, data: response.data });
      else setPersonFailed(true);
    });
    return () => { current = false; };
  }, [api, id, personId, retryPerson]);
  useEffect(() => {
    if (!personId) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { closePerson(); return true; });
    return () => sub.remove();
  }, [closePerson, personId]);

  const update = (patch: Partial<PeopleQuery>) => {
    requestId.current++;
    setQuery((previous) => ({ ...previous, ...patch }));
    setSelected(new Set());
    setIssues(new Map());
    setMenuId(null);
    if (patch.bucket) {
      pickBucket.current = false;
      setSelecting(false);
      router.setParams({ bucket: patch.bucket });
    }
  };
  const exclusively = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try { await work(); } finally { lock.current = false; setBusy(false); }
  };
  const decide = (targets: readonly HostPeopleRow[], decision: HostAdmissionDecision) => void exclusively(async () => {
    const eligible = targets.filter((row) => peopleDecisions(row.status, row.applicationVersion).includes(decision));
    if (!eligible.length) return;
    if (decision === "reject" && !await presentConfirm({
      cancelLabel: t("pRejectKeep"), confirmLabel: t("pRejectConfirm"), destructive: true, icon: "mail",
      title: eligible.length === 1 ? t("pRejectTitleOne", { name: eligible[0]!.name }) : t("pRejectTitleMany", { n: eligible.length }),
      message: t("pRejectBody"),
    })) return;
    setMenuId(null);
    const { failed: rejected, ok } = await runDecisions(eligible, (row) => api.decide(id, row.actorId, decision, row.applicationVersion));
    const fresh = await load(query);
    const remaining = new Set((fresh?.rows ?? []).map((row) => row.actorId));
    setIssues(new Map([...rejected].filter(([actorId]) => !fresh || remaining.has(actorId))));
    setSelected(new Set([...rejected.keys()].filter((actorId) => !fresh || remaining.has(actorId))));
    if (!rejected.size) {
      toast.success(eligible.length === 1 ? t("pDone", { name: eligible[0]!.name, what: t(decisionDone[decision]) }) : t("pBulkDone", { n: ok }));
      setSelecting(false);
    } else if (!ok && [...rejected.values()].every((issue) => issue === "conflict")) toast.error(t("conflictFirst"));
    else toast.error(t("pBulkPartial", { ok, ng: rejected.size }));
    if (ok) changed();
    if (personId) {
      if (rejected.has(personId)) setRetryPerson((n) => n + 1);
      else closePerson();
    }
  });
  const toggle = (actorId: string) => setSelected((previous) => {
    const next = new Set(previous);
    if (next.has(actorId)) next.delete(actorId);
    else next.add(actorId);
    return next;
  });
  const link = data?.applyPath ? `${baseUrl.replace(/\/$/, "")}${data.applyPath}` : null;
  const copyLink = () => { if (link) void Clipboard.setStringAsync(link).then(() => toast.success(t("copied")), () => toast.error(t("saveError"))); };
  const sample = data?.sample === true;
  const menuRow = rows.find((row) => row.actorId === menuId);
  const selectedRows = rows.filter((row) => selected.has(row.actorId));

  if (personId) {
    const current = person?.api === api && person.data.actorId === personId ? person.data : null;
    const row = rows.find((item) => item.actorId === personId);
    const decisions = current && !current.sample ? peopleDecisions(current.status, current.applicationVersion ?? row?.applicationVersion) : [];
    return <View style={{ flex: 1 }}>
      <NsStackScreen key={personId} nav={{ backLabel: labels.title, onBack: closePerson }} testID="host-person-page">
        {current ? <NsHostPersonView person={personDetail(current, t)} labels={labels.person} />
          : personFailed ? <OpsCard><OpsText kind="small">{t("loadError")}</OpsText>
            <OpsButton label={t("kRetry")} action={() => setRetryPerson((n) => n + 1)} /></OpsCard>
            : <HostPersonLoading answers={labels.person.answers} profile={labels.person.profile} />}
      </NsStackScreen>
      {ready && current && decisions.length ? <PersonDock note={t("pdDecideNote")}>
        {decisions.map((decision) => <OpsButton key={decision} size={40} style={{ flex: 1 }} label={t(decisionLabel[decision])}
          primary={decision === "approve"} disabled={busy} action={() => decide([{
            actorId: current.actorId, name: current.name, initial: current.initial, org: current.org, role: current.role,
            answer: null, profileScore: current.profileScore ?? 0, profileIncomplete: false, attendCount: current.attendCount,
            status: current.status, applicationVersion: current.applicationVersion ?? row?.applicationVersion ?? 0,
          }], decision)} />)}
      </PersonDock> : null}
    </View>;
  }

  const group = rows.map((row) => ({
    id: row.actorId, initial: row.initial, name: row.name, org: [row.org, row.role].filter(Boolean).join(" · "),
    subtitle: [row.attendCount ? t("pTimes", { n: row.attendCount }) : t("pFirstTime"), row.answer,
      row.wechatAutoAdmitted ? copy("hostNs.people.wechatAuto") : null].filter(Boolean).join(" · "),
    score: row.profileScore, status: t(row.profileIncomplete ? "pIncompleteTag" : "pdComplete"),
    issue: issues.has(row.actorId) ? t(issues.get(row.actorId) === "conflict" ? "pRowConflict" : "pRowFailed") : undefined,
    selected: selecting ? selected.has(row.actorId) : undefined,
  }));
  const segmentList = data ? peopleBuckets.map((bucket) => ({
    key: bucket, label: bucket === "approved" ? labels.planned : t(`pdStatus_${bucket}`), count: data.counts[bucket],
    active: query.bucket === bucket, onPress: () => { if (!busy && query.bucket !== bucket) update({ bucket }); },
  })) : [];
  const empty = active ? noApplicants(active.data) && !query.q && !query.incomplete : false;
  const selectedDecisions = sample ? [] : peopleDecisions(query.bucket, selectedRows.length ? 1 : 0);
  const siteTitle = event?.title ?? title ?? "";
  const onOpenSettings = () => router.setParams({ seg: "setup" });
  const footer = selectedDecisions.length ? <PersonDock note={t("pSelected", { n: selectedRows.length })}>
    {selectedDecisions.map((decision) => <OpsButton key={decision} size={40} style={{ flex: 1 }} label={t(decisionLabel[decision])}
      disabled={busy} primary={decision === "approve"} action={() => decide(selectedRows, decision)} />)}
  </PersonDock> : undefined;
  const tools = <>
    <OpsButton label={t("pIncomplete")} action={() => { if (!busy) update({ incomplete: !query.incomplete }); }} primary={query.incomplete} />
    {!sample && rows.some(decidable) ? <OpsButton label={t(selecting ? "cancel" : "pSelect")} action={() => {
      setSelecting(!selecting); setSelected(new Set());
    }} /> : null}
    {selecting ? <OpsButton label={t("pSelectEveryone")} action={() => setSelected(new Set(rows.filter(decidable).map((row) => row.actorId)))} /> : null}
  </>;

  return <>
    {frame(data ? <NsHostPeopleView title={labels.title} when={when || (event ? eventWhen(event, language, t) : "")}
      band={{ title: empty ? copy("hostNs.people.noApplications") : data.remaining == null ?
        copy("hostNs.people.count", { n: data.counts.approved }) : copy("hostNs.people.remaining", { n: data.remaining }),
        total: data.capacity ?? data.counts.approved, filled: data.counts.approved,
        detail: empty && event?.admissionMode === "first_come" ? copy("hostNs.people.noApplicationsDetail") : undefined }}
      labels={labels} groups={empty ? [] : [{ rows: group }]} loading={!active && !failed} {...(!empty ? { segments: segmentList,
        search: { label: t("pSearchPh"), value: query.q, onChange: (q: string) => { if (!busy) update({ q }); }, tools } } : {})}
      actions={{ open: openPerson, menu: (actorId) => setMenuId(actorId), select: selecting ? (actorId) => {
        if (rows.some((row) => row.actorId === actorId && decidable(row))) toggle(actorId);
      } : undefined }}
      tail={<>
        {failed ? <OpsCard><OpsText>{t("appLoadError")}</OpsText><OpsButton label={t("kRetry")} action={() => void load(query)} /></OpsCard> : null}
        {active && data.nextCursor ? <OpsButton label={t("pMore", { n: data.more })} disabled={busy} action={() =>
          void exclusively(async () => { if (data.nextCursor) await load(query, { cursor: data.nextCursor, rows }); })} /> : null}
        {link ? <PeopleLink title={copy("hostNs.people.application")} openLabel={copy("hostNs.people.openLink")}
          copyLabel={copy("hostNs.people.copy")} qrLabel={copy("hostNs.people.qr")} codeLabel={copy("hostNs.people.code")}
          showLabel={copy("hostNs.people.show")} link={link} code={event?.participationCode} onCopy={copyLink}
          onOpen={() => void Linking.openURL(link).catch(() => toast.error(t("saveError")))} onQr={() => setQr(true)} /> : null}
        {event ? <PeopleSettings title={labels.settings} label={copy("hostNs.people.review")} values={[
          { label: copy("hostNs.people.questions"), value: copy("hostNs.people.questionCount", { n: data.questionCount }) },
          { label: copy("hostNs.people.admission"), value: t(event.admissionMode === "review" ? "modeReview" : "modeFirstCome") },
          ...(event.registrationClosesAt ? [{ label: copy("hostNs.people.deadline"), value: hostDateLong(event.registrationClosesAt, language, t) }] : []),
        ]} open={onOpenSettings} /> : null}
      </>} /> : <>
        <HostSectionTitle title={labels.title} subtitle={when || undefined} />
        {failed ? <OpsCard><OpsText>{t("appLoadError")}</OpsText><OpsButton label={t("kRetry")} action={() => void load(query)} />
          {!!siteTitle && query.q ? <OpsButton label={t("pClearSearch")} action={() => update({ q: "" })} /> : null}</OpsCard>
          : <PeopleLoading title={labels.title} settings={labels.settings} />}
      </>, footer)}
    {menuRow && ready ? <PeopleActionSheet title={menuRow.name} closeLabel={t("cancel")} close={() => setMenuId(null)}
      subtitle={[menuRow.org, menuRow.role].filter(Boolean).join(" · ")}>
      <View style={{ marginTop: -4 }}>
        <PeopleSheetRow icon="user" label={copy("hostNs.people.viewApplication")} onPress={() => openPerson(menuRow.actorId)} />
        {!sample ? peopleDecisions(menuRow.status, menuRow.applicationVersion).map((decision) => <PeopleSheetRow key={decision}
          icon={decisionIcon[decision]} label={t(decisionLabel[decision])} onPress={() => decide([menuRow], decision)} />) : null}
      </View>
    </PeopleActionSheet> : null}
    {qr && link && ready ? <OperationsSheet title={copy("hostNs.people.qr")} closeLabel={t("cancel")} onClose={() => setQr(false)}>
      <View style={{ alignItems: "center" }}><InviteQr text={link} label={copy("hostNs.people.qr")} /></View>
    </OperationsSheet> : null}
  </>;
}

function eventWhen(event: HostEventView, language: string, t: HostT): string {
  return [hostDateLong(event.startsAt, language, t), event.venueName].filter(Boolean).join(" · ");
}
