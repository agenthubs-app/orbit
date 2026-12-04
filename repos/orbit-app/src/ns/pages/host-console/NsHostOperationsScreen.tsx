import * as Clipboard from "expo-clipboard";
import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Linking, View } from "react-native";

import type { HostOverviewResponse } from "../../../api/contract/host-console";
import type { HostEventWriteResult } from "../../../api/contract/host-events";
import type { HostNoticePreview } from "../../../api/contract/host-notices";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { presentConfirm, useToast } from "../../../components/ui";
import { InviteQr } from "../../../screens/add/invite/InviteQr";
import { HostConsoleScreen } from "../../../screens/host/HostConsole";
import { hostMenuActions, PublishEventSheet, StatusBanner, type HostMenuAction } from "../../../screens/host/console-manage";
import { useHostApi, type HostApiResult } from "../../../screens/host/host-api";
import { checkInHref, statusChip, type HostSeg } from "../../../screens/host/host-model";
import { useHostT } from "../../../screens/host/useHostT";
import { useNsFontsReady } from "../../NsText";
import { NsStackScreen } from "../../NsStackScreen";
import { NsHostMatchingScreen } from "../host-matching/NsHostMatchingScreen";
import { NsHostPeopleScreen } from "../host-people/NsHostPeopleScreen";
import { NsHostReportScreen } from "../host-report/NsHostReportScreen";
import { NsHostSetupScreen } from "../host-setup/NsHostSetupScreen";
import type { SettingsNav } from "../host-setup/NsHostSettingsFrame";
import { NsHostOverviewView, overviewWhen } from "./NsHostOverviewView";
import { OpsButton, OpsCard, OpsLoading, OpsText } from "./OperationsParts";
import { OperationsSheet } from "./OperationsSheet";
import { OverviewCancel, OverviewMenu, OverviewNotice } from "./OverviewDialogs";
import { operationsCopy } from "./operations-copy";
import { operationsPresentation } from "./overview-model";

type Dialog = "menu" | "publish" | "cancel" | "notice" | "qr";
type OverviewResult = HostApiResult<HostOverviewResponse>;

export function NsHostOperationsScreen() {
  const { id, seg } = useLocalSearchParams<{ id?: string; seg?: string }>();
  const { actorId } = useOrbitAuthSession();
  const presentation = seg === "people" || seg === "setup" || seg === "report" ? seg : operationsPresentation(seg);
  if (presentation === "legacy") return <HostConsoleScreen />;
  return <OperationsContent key={JSON.stringify([id, actorId])} id={String(id ?? "")} segment={presentation} />;
}

function OperationsContent({ id, segment }: { id: string; segment: "overview" | "matching" | "people" | "setup" | "report" }) {
  const api = useHostApi();
  const router = useRouter();
  const toast = useToast();
  const { baseUrl } = useOrbitApiBaseUrl();
  const { t, language } = useHostT();
  const fontsReady = useNsFontsReady();
  const copy = operationsCopy(language);
  const [snapshot, setSnapshot] = useState<{ api: typeof api; result: OverviewResult } | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState<HostNoticePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const epoch = useRef(0);
  const load = useCallback(async () => {
    if (!id) return;
    const request = ++epoch.current;
    const result = await api.overview(id);
    if (request !== epoch.current) return;
    setSnapshot((previous) => !result.ok && previous?.api === api && previous.result.ok ? previous : { api, result });
  }, [api, id]);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { epoch.current++; };
  }, [load, segment]));

  const current = snapshot?.api === api ? snapshot.result : null;
  const data = current?.ok ? current.data : null;
  const event = data?.event;
  const when = event ? overviewWhen(event, language, t) : "";
  const link = event?.publicSlug ? `${baseUrl.replace(/\/$/, "")}/e/${encodeURIComponent(event.publicSlug)}` : null;
  const go = (next: HostSeg) => {
    setDialog(null);
    if (next === "check-in") router.push(checkInHref(id) as Href);
    else router.setParams({ seg: next === "overview" ? undefined : next });
  };
  const close = () => setDialog(null);
  const cohosts = () => router.push(`/events/${encodeURIComponent(id)}/operations/cohosts?returnSeg=${segment}` as Href);
  const lockedAction = async (action: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try { await action(); } finally { locked.current = false; setBusy(false); }
  };
  const write = (task: () => Promise<HostApiResult<HostEventWriteResult>>, done: (res: HostEventWriteResult) => string) =>
    lockedAction(async () => {
      const result = await task();
      close();
      if (!result.ok) {
        toast.error(t(result.reason === "conflict" ? "conflictError" : result.reason === "sample" ? "evSample" : "saveError"));
        if (result.reason === "conflict") await load();
        return;
      }
      toast.success(done(result.data));
      await load();
    });
  const remind = () => void lockedAction(async () => {
    const preview = await api.noticePreview(id);
    if (!preview.ok) { toast.error(t(preview.reason === "rate_limited" ? "noticeLimit" : "saveError")); return; }
    setNotice(preview.data);
    setDialog("notice");
  });
  const sendNotice = () => void lockedAction(async () => {
    if (!notice?.recipients || !notice.remainingSends) return;
    const sent = await api.noticeSend(id);
    if (sent.ok) {
      toast.success(t("appNotified", { n: sent.data.queued }));
      close();
      await load();
    } else toast.error(t(sent.reason === "sample" ? "appSampleReadOnly" : "saveError"));
  });
  const edit = () => router.push(`/events/${encodeURIComponent(id)}/edit` as Href);
  const open = () => {
    if (link) void Linking.openURL(link).catch(() => toast.error(t("saveError")));
  };
  const choose = async (action: HostMenuAction) => {
    if (!event) return;
    close();
    switch (action) {
      case "cohosts": cohosts(); break;
      case "cancel": setDialog("cancel"); break;
      case "edit": edit(); break;
      case "open": open(); break;
      case "reissue":
        if (await presentConfirm({ cancelLabel: t("cancel"), confirmLabel: t("cfReissue"), icon: "ticket",
          message: t("cfReissueSub", { code: event.participationCode ?? "" }), title: t("cfReissueTitle") })) {
          await write(() => api.reissueCode(id, event.version), (next) => t("cfReissued", { code: next.event.participationCode ?? "" }));
        }
        break;
      case "archive":
        if (await presentConfirm({ cancelLabel: t("cancel"), confirmLabel: t("archive"), message: t("cfArchiveSub"), title: t("cfArchiveTitle") })) {
          await write(() => api.archive(id, event.version, true), () => t("archivedToast"));
        }
        break;
    }
  };
  const nav: SettingsNav = {
    backLabel: segment !== "overview" && event ? event.title : copy("hostNs.console.host"),
    onBack: () => {
      if (segment !== "overview") go("overview");
      else if (router.canGoBack()) router.back();
      else router.replace("/events/center");
    },
    actions: event ? [
      { key: "cohosts", icon: "users", label: copy("hostNs.console.cohosts"), onPress: cohosts },
      { key: "more", icon: "more", label: t("hmMore"), onPress: () => setDialog("menu") },
    ] : [],
  };
  const frame = (body: ReactNode, footer?: ReactNode) => <View style={{ flex: 1 }}>
    <NsStackScreen key={segment} testID={`host-console-${segment}`} nav={nav}>{body}</NsStackScreen>
    {fontsReady ? footer : null}
  </View>;
  return <View style={{ flex: 1 }}>
    {segment === "setup" ? <NsHostSetupScreen id={id} nav={nav} when={when} changed={() => void load()} />
      : segment === "report" ? <NsHostReportScreen id={id} api={api} nav={nav} when={when} />
      : segment === "people" ? <NsHostPeopleScreen id={id} api={api} when={when} title={event?.title} t={t}
      language={language} frame={frame} changed={() => void load()} />
      : segment === "matching" ? <NsHostMatchingScreen key={id} id={id} api={api} when={when} copy={copy} t={t}
      frame={frame} changed={() => void load()} remind={remind} /> : frame(data ? <NsHostOverviewView
      data={data} copy={copy} now={Date.now()} language={language} t={t} busy={busy} link={link} onSegment={go}
      onAction={(kind) => {
        if (kind === "notify") remind();
        else if (kind === "publishMatching") router.setParams({ seg: "matching", publish: "1" });
        else go(kind);
      }} onEdit={edit} onPublish={() => setDialog("publish")}
      onCopy={() => { if (link) void Clipboard.setStringAsync(link).then(() => toast.success(copy("hostNs.console.copied")), () => toast.error(t("saveError"))); }}
      onOpen={open} onQr={() => setDialog("qr")}
      inactiveBanner={data.event.status === "cancelled" || data.event.status === "archived" ? <StatusBanner
        event={data.event} t={t} busy={busy} onEdit={edit} onPublish={() => setDialog("publish")}
        onArchive={(archived) => void write(() => api.archive(id, data.event.version, archived), () => t(archived ? "archivedToast" : "unarchivedToast"))} /> : null} />
      : current || !id ? <OpsCard style={{ gap: 8 }}><OpsText kind="strong">{copy("hostNs.console.error")}</OpsText>
        <OpsButton label={copy("hostNs.console.retry")} action={() => void load()} /></OpsCard> : <OpsLoading copy={copy} />)}
    {event && fontsReady ? <>
      {dialog === "menu" ? <OverviewMenu event={event} copy={copy} when={when} close={close} options={hostMenuActions(event).filter((key) => key !== "cohosts")}
        status={t(statusChip(event.status).label)} choose={(key) => void choose(key)} /> : null}
      {dialog === "cancel" ? <OverviewCancel event={event} copy={copy} when={when} close={close} busy={busy}
        noteError={t("cfNoteInvalid")} confirm={(note) => void write(() => api.cancelEvent(id, event.version, note), (res) => t("cfCancelled", { n: res.notified }))} /> : null}
      {dialog === "publish" ? <PublishEventSheet event={event} t={t} language={language} busy={busy} visible
        onCancel={close} onPublish={() => void write(() => api.publishEvent(id, event.version), () => t("publishedToast"))} /> : null}
      {dialog === "notice" && notice ? <OverviewNotice event={event} copy={copy} busy={busy} close={close} preview={notice} confirm={sendNotice} /> : null}
      {dialog === "qr" && link ? <OperationsSheet title={copy("hostNs.console.qr")} closeLabel={copy("hostNs.console.close")} onClose={close}>
        <View style={{ alignItems: "center" }}><InviteQr text={link} label={copy("hostNs.console.qr")} /></View>
      </OperationsSheet> : null}
    </> : null}
  </View>;
}
