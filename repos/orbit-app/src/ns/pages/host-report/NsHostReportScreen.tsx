import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";

import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { hostReportResponseSchema } from "../../../api/schema/host-console";
import { useToast } from "../../../components/ui";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { hostRead, type HostApi } from "../../../screens/host/host-api";
import { desktopPath } from "../../../screens/host/host-model";
import { useHostT } from "../../../screens/host/useHostT";
import { HostBone } from "../../host-components";
import { OpsButton, OpsCard, OpsText } from "../host-console/OperationsParts";
import { NsHostSettingsFrame, type SettingsNav } from "../host-setup/NsHostSettingsFrame";
import { e4Copy } from "../host-setup/settings-copy";
import { NsHostOverallReport, NsHostPersonalReport, ReportTabs } from "./NsHostReportView";

export function NsHostReportScreen({ id, api, nav, when }: {
  id: string; api: HostApi; nav: SettingsNav; when: string;
}) {
  const router = useRouter();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const mine = view === "mine";
  const client = useOrbitApiClient();
  const { actorId } = useOrbitAuthSession();
  const { language, t: host } = useHostT();
  const t = e4Copy(language);
  const toast = useToast();
  const [revision, setRevision] = useState(0);
  const request = useMemo(() => ({ api, client, actorId, id, mine, revision }), [api, client, actorId, id, mine, revision]);
  const [snapshot, setSnapshot] = useState<{
    request: typeof request; result: Awaited<ReturnType<HostApi["report"]>>;
  } | null>(null);
  const sending = useRef(false);

  useEffect(() => {
    if (!request.id) return;
    let active = true;
    const controller = new AbortController();
    const result = request.mine
      ? hostRead(request.client.get<unknown>(`/api/host/events/${encodeURIComponent(request.id)}/report?view=mine`, { signal: controller.signal }), hostReportResponseSchema)
      : request.api.report(request.id);
    void result.then((result) => { if (active) setSnapshot({ request, result }); });
    return () => { active = false; controller.abort(); };
  }, [request]);
  const current = snapshot?.request === request ? snapshot.result : null;
  const sendPc = async () => {
    if (sending.current || !id) return;
    sending.current = true;
    try {
      const result = await api.desktopLink(desktopPath.report(id));
      if (result.ok) toast.success(host("appPcSent"));
      else toast.error(host("saveError"));
    } finally { sending.current = false; }
  };
  return <NsHostSettingsFrame nav={nav} title={t("hostNs.report.title")} subtitle={when || undefined} testID="ns-host-report">
    <ReportTabs t={t} mine={mine} change={(next) => router.setParams({ view: next ? "mine" : "all" })} />
    {current?.ok ? mine ? <NsHostPersonalReport mine={current.data.mine} t={t}
      onPlan={() => router.push("/task?seg=plan")} onDraft={(contact) => router.push(`/contacts/${encodeURIComponent(contact)}` as Href)} />
      : current.data.all ? <NsHostOverallReport all={current.data.all} approved={current.data.event.approvedCount} t={t} /> : null
      : current || !id ? <OpsCard style={{ gap: 10 }}><OpsText>{t("hostNs.console.error")}</OpsText>
        <OpsButton label={t("hostNs.console.retry")} action={() => setRevision((n) => n + 1)} /></OpsCard>
      : <OpsCard style={{ gap: 8, minHeight: 132 }}><HostBone width={130} /><HostBone width="90%" height={22} />
        <HostBone width="70%" /><HostBone width="100%" height={5} /></OpsCard>}
    <OpsCard><OpsButton label={t("hostNs.report.pc")} icon="out" action={() => void sendPc()} /></OpsCard>
  </NsHostSettingsFrame>;
}
