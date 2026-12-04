import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { HostCohostInviteResult, HostCohostMember, HostCohostRole, HostCohostsResponse } from "../../../api/contract/host-cohosts";
import { presentActionSheet, useToast } from "../../../components/ui";
import { historyText, REASON_MAX } from "../../../screens/host/HostCohostsSheet";
import { useHostApi } from "../../../screens/host/host-api";
import { consoleHref, hostDateShort } from "../../../screens/host/host-model";
import { useHostT } from "../../../screens/host/useHostT";
import { HostSkeletonRow } from "../../host-components";
import { OpsButton, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { OperationsSheet } from "../host-console/OperationsSheet";
import { NsHostSettingsFrame } from "../host-setup/NsHostSettingsFrame";
import { SetupInput } from "../host-setup/NsHostSetupView";
import { e4Copy } from "../host-setup/settings-copy";
import { cohostRoles, memberWrite, roleLabels } from "./cohosts-model";
import { NsHostCohostsView } from "./NsHostCohostsView";

export function NsHostCohostsScreen() {
  const { id, returnSeg } = useLocalSearchParams<{ id: string; returnSeg?: string }>();
  const { actorId, cookieHeader } = useOrbitAuthSession();
  const { baseUrl } = useOrbitApiBaseUrl();
  return <CohostsSession key={JSON.stringify([id, actorId, cookieHeader, baseUrl])}
    eventId={id ?? ""} returnSeg={returnSeg} baseUrl={baseUrl} />;
}

function CohostsSession({ eventId, returnSeg, baseUrl }: { eventId: string; returnSeg?: string | undefined; baseUrl: string }) {
  const api = useHostApi();
  const router = useRouter();
  const toast = useToast();
  const { t, language } = useHostT();
  const copy = e4Copy(language);
  const [data, setData] = useState<HostCohostsResponse | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState("");
  const [role, setRole] = useState<HostCohostRole>("check_in");
  const [issued, setIssued] = useState<HostCohostInviteResult | null>(null);
  const [edit, setEdit] = useState<{ member: HostCohostMember; role: HostCohostRole | "remove" } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const readEpoch = useRef(0);
  const active = useRef(false);
  const load = useCallback(async () => {
    if (!eventId) { setFailed(true); return; }
    const request = ++readEpoch.current;
    const result = await api.cohosts(eventId);
    if (request !== readEpoch.current) return;
    setFailed(!result.ok);
    if (result.ok) setData(result.data);
  }, [api, eventId]);

  useEffect(() => {
    active.current = true;
    void load();
    if (eventId) void api.event(eventId).then((result) => {
      if (active.current && result.ok) setCover(result.data.coverUrl ?? null);
    });
    return () => { active.current = false; readEpoch.current++; };
  }, [api, eventId, load]);

  const write = async (action: () => Promise<void>) => {
    if (lock.current || !data?.canManage || data.sample) return;
    lock.current = true;
    ++readEpoch.current;
    setBusy(true);
    try { await action(); } finally { lock.current = false; if (active.current) setBusy(false); }
  };
  const fail = async (code: string) => {
    if (!active.current) return;
    toast.error(t(code === "conflict" ? "conflictFirst" : "saveError"));
    if (code === "conflict") { setEdit(null); await load(); }
  };
  const invite = () => write(async () => {
    const result = await api.inviteCohost(eventId, role, target);
    if (!active.current) return;
    if (!result.ok) { await fail(result.reason); return; }
    setIssued(result.data);
    setTarget("");
    toast.success(t("coIssued"));
    await load();
  });
  const revoke = (id: string) => write(async () => {
    const result = await api.revokeInvite(eventId, id);
    if (!active.current) return;
    if (!result.ok) { await fail(result.reason); return; }
    setData(result.data);
    if (issued?.inviteId === id) setIssued(null);
    toast.success(t("coRevoked"));
  });
  const save = () => write(async () => {
    const input = edit && memberWrite(edit.member, edit.role, reason);
    if (!input) return;
    const { actorId, role, expectedRevision, reason: note } = input;
    const result = role === "remove"
      ? await api.removeCohost(eventId, actorId, note, expectedRevision)
      : await api.changeRole(eventId, actorId, role, note, expectedRevision);
    if (!active.current) return;
    if (!result.ok) { await fail(result.reason); return; }
    setData(result.data);
    setEdit(null);
    toast.success(t(role === "remove" ? "coRemoved" : "coSaved", { name: edit!.member.name }));
  });
  const openMenu = async (member: HostCohostMember) => {
    if (member.role === "owner" || lock.current) return;
    const key = await presentActionSheet({
      title: t("coMemberMenu", { name: member.name }),
      options: [...cohostRoles.filter((role) => role !== member.role).map((role) => ({ key: role, label: t("coMakeRole", { role: t(roleLabels[role]) }) })),
        { key: "remove", label: t("coRemove"), destructive: true }],
    });
    if (!key || !active.current) return;
    setReason("");
    setEdit({ member, role: key as HostCohostRole | "remove" });
  };
  const issuedLink = issued?.link.startsWith("/") ? `${baseUrl.replace(/\/$/u, "")}${issued.link}` : issued?.link;
  const copyText = (value: string) => void Clipboard.setStringAsync(value).then(() => toast.success(t("copied")), () => toast.error(t("saveError")));
  const guarded = busy || data?.sample === true;
  const inviteCard = data?.canManage ? <OpsSection title={t("coInvite")} style={{ gap: 10 }}>
    <SetupInput label={t("coTarget")} value={target} maxLength={200} keyboardType="email-address" placeholder={t("coTargetPh")} onChange={guarded ? undefined : setTarget} testID="host-cohost-target" />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{cohostRoles.map((option) =>
      <OpsButton key={option} label={t(roleLabels[option])} primary={role === option} disabled={guarded}
        action={() => setRole(option)} testID={`host-cohost-role-${option}`} />)}</View>
    <OpsText kind="small">{t("coInviteNote")}</OpsText><OpsButton label={t("coIssue")} primary disabled={guarded}
      action={() => void invite()} testID="host-cohost-issue" />
    {issued && issuedLink ? <View style={{ gap: 8 }}>
      <OpsText kind="small">{t("coOnce")}</OpsText>
      {([[t("coLink"), issuedLink], [t("coCode"), issued.shortCode]] as const).map(([label, value]) => <View key={label} style={{ flexDirection: "row", gap: 8 }}>
        <OpsText style={{ flex: 1 }}>{label} · {value}</OpsText><OpsButton label={t("copy")} icon="copy" action={() => copyText(value)} />
      </View>)}
      <OpsText kind="small">{t("coExpires", { d: hostDateShort(issued.expiresAt, t) })}</OpsText>
    </View> : null}
    {data.invites.map((item) => <View key={item.inviteId} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}><OpsText kind="strong">{item.inviteeLabel ?? t("coLink")}</OpsText>
        <OpsText kind="small">{t("coPending", { role: t(roleLabels[item.role]) })} · {t("coExpires", { d: hostDateShort(item.expiresAt, t) })}</OpsText>
      </View><OpsButton label={t("coRevoke")} disabled={guarded} action={() => void revoke(item.inviteId)} />
    </View>)}
  </OpsSection> : null;
  const nav = { backLabel: copy("hostNs.cohosts.back"), onBack: () => {
    if (router.canGoBack()) router.back();
    else router.replace((eventId ? consoleHref(eventId, returnSeg === "setup" || returnSeg === "report" || returnSeg === "matching" || returnSeg === "people" ? returnSeg : "overview") : "/events/center") as Href);
  } };
  const editTitle = edit?.role === "remove" ? t("coRemove") : edit ? t("coMakeRole", { role: t(roleLabels[edit.role]) }) : "";
  return <>
    <NsHostSettingsFrame nav={nav} title={copy("hostNs.cohosts.title")} subtitle={copy("hostNs.cohosts.subtitle")} testID="ns-host-cohosts">
      {failed ? <OpsCard style={{ gap: 8 }}><OpsText>{t("loadError")}</OpsText><OpsButton label={copy("hostNs.console.retry")} action={() => void load()} /></OpsCard> : null}
      {data ? <NsHostCohostsView data={data} title={data.eventTitle} cover={cover} copy={copy} t={t} invite={inviteCard}
        busy={guarded} memberAction={(member) => void openMenu(member)}
        history={data.history.map((item) => ({ title: historyText(item, t), detail: t("hMeta", { by: item.byName, reason: item.reason }), date: hostDateShort(item.at, t) }))} />
        : !failed ? <OpsCard><HostSkeletonRow trailing /><HostSkeletonRow trailing /><HostSkeletonRow trailing /></OpsCard> : null}
    </NsHostSettingsFrame>
    {edit ? <OperationsSheet title={editTitle} closeLabel={t("cancel")} onClose={() => { if (!lock.current) setEdit(null); }}>
      <OpsText kind="strong">{edit.member.name}</OpsText>
      {edit.role === "remove" ? <OpsText kind="small">{t("coRemoveSub")}</OpsText> : null}
      <SetupInput label={t("coReason")} value={reason} maxLength={REASON_MAX} onChange={setReason}
        placeholder={t("coReasonPh")} testID="host-cohost-reason" />
      <OpsText kind="meta">{t("coCounter", { n: [...reason].length })}</OpsText>
      <OpsButton label={t(edit.role === "remove" ? "coRemoveConfirm" : "coSave")} primary
        disabled={guarded || !memberWrite(edit.member, edit.role, reason)} action={() => void save()} testID="host-cohost-save" />
    </OperationsSheet> : null}
  </>;
}
