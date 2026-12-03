import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { OfflineBar } from "../../../components/ui";
import type { NetworkAnalysisDimension, NetworkAnalysisPeopleDTO, NetworkAnalysisPeopleSort, NetworkAnalysisPersonRow } from "../../../api/contract/network-analysis-view";
import { analysisDimensionFrom, bucketIdFrom, bucketLabel, networkListHref, SORT_KEY } from "../../../screens/network-analysis/analysis-labels";
import { useNetworkAnalysisPeopleLocal, useNetworkAnalysisFirstPage, useNetworkAnalysisView, isLockedListFailure, readNetworkAnalysisPage, type CachedReadState } from "../../../screens/network-analysis/analysis-api";
import { NsDetailSegments } from "../../network-detail-components";
import { NsAnalysisDrillView } from "./NsAnalysisDrillView";
import { NsAnalysisView } from "./NsAnalysisView";
import { analysisPerson, buildAnalysisModel, emptyAnalysis, evidenceNames, AX } from "./ns-network-analysis-model";
import type { NsAnalysisDrillVM } from "./ns-network-analysis-types";
import type { ContactCardDTO } from "../../../api/contract/contact-card-page";

export function NsAnalysisDrillScreen() {
  const params = useLocalSearchParams<{ dimension?: string | string[]; bucketId?: string | string[] }>();
  const dimension = analysisDimensionFrom(params.dimension); const bucketId = bucketIdFrom(params.bucketId);
  const auth = useOrbitAuthSession(); const server = useOrbitApiBaseUrl(); const { language } = useOrbitLocale();
  return <AnalysisDrillSession key={JSON.stringify([dimension, bucketId, auth.actorId, auth.cookieHeader, server.baseUrl, language])} dimension={dimension} bucketId={bucketId} />;
}
function AnalysisDrillSession({ dimension, bucketId }: { dimension: NetworkAnalysisDimension | null; bucketId: string }) {
  const { t, language } = useOrbitLocale(); const router = useRouter(); const client = useOrbitApiClient(); const local = useLocalContacts(false);
  const [sort, setSort] = useState<NetworkAnalysisPeopleSort | null>(null);
  const device = useNetworkAnalysisPeopleLocal(dimension, bucketId, sort);
  const remote = useNetworkAnalysisFirstPage(device.available ? null : dimension, bucketId, sort);
  const page = device.available && !device.locked ? device.page(null) : null;
  const first: CachedReadState<NetworkAnalysisPeopleDTO> = device.available ? page ? { status: "ready", data: page, offline: device.offline, verified: true } : device.locked ? { status: "failed", error: { code: "CONFLICT", message: "locked", context: { reason: "LOCKED" } }, httpStatus: 409, offline: device.offline } : { status: "loading" } : remote;
  const locked = isLockedListFailure(first); const lockView = useNetworkAnalysisView(locked && !device.available);
  const live = useRef(true); useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const data = first.status === "ready" ? first.data : null;
  const identity = `${dimension}|${bucketId}|${sort ?? ""}|${data?.asOf ?? ""}`; const current = useRef(identity); current.current = identity;
  const [more, setMore] = useState<{ key: string; items: NetworkAnalysisPersonRow[]; cursor: string | null; failed: boolean } | null>(null); const [loading, setLoading] = useState(false); const pending = useRef<string | null>(null);
  const extra = more?.key === identity ? more : null; const cursor = extra ? extra.cursor : data?.nextCursor ?? null;
  const loadMore = async () => {
    if (!data || !dimension || !cursor || pending.current === identity) return;
    const requestKey = identity; pending.current = identity; setLoading(true);
    const next = device.available ? device.page(cursor) : await readNetworkAnalysisPage(client, dimension, bucketId, data.sort, cursor);
    if (pending.current === requestKey) pending.current = null;
    if (!live.current || current.current !== requestKey) return;
    setLoading(false);
    setMore({ key: identity, items: next ? [...new Map([...(extra?.items ?? []), ...next.items].map(p => [p.id, p])).values()] : extra?.items ?? [], cursor: next?.nextCursor ?? (next ? null : cursor), failed: !next });
  };
  const nav = (href: string) => router.push(href as Href); const back = () => router.canGoBack() ? router.back() : router.replace("/contacts/dashboard" as Href);
  const base = { tab: "structure" as const, onTab: () => {}, onBack: back, onNavigate: nav, onOpenPerson: (id: string) => nav(`/contacts/${encodeURIComponent(id)}`), onRecompute: remote.refresh, onAddTask: () => {} };
  if (locked) {
    const lock = device.locked ?? (lockView.status === "ready" && lockView.data.lock.state === "locked" ? lockView.data.lock : null);
    if (lock) { const vm = buildAnalysisModel({ view: { asOf: new Date().toISOString(), lock: { state: "locked", ...lock } }, snapshot: null, names: evidenceNames(local.rows), contacts: local.rows.flatMap(r => r.card ? [r.card as ContactCardDTO] : []), summary: null, planGoal: null, seeking: [], t, language, now: Date.now() }); return <NsAnalysisView {...base} vm={vm} />; }
    return <NsAnalysisView {...base} onRecompute={lockView.refresh} vm={emptyAnalysis(lockView.status === "failed" ? "error" : "open")} loading={lockView.status !== "failed"} />;
  }
  if (!dimension || first.status !== "ready") return <NsAnalysisView {...base} vm={emptyAnalysis(!dimension || first.status === "failed" ? "error" : "open")} loading={Boolean(dimension) && first.status === "loading"} />;
  const people = [...new Map([...first.data.items, ...(extra?.items ?? [])].map(p => [p.id, p])).values()].map(p => analysisPerson(p, Date.now()));
  const stages = first.data.stages; const total = stages.active + stages.nurture;
  const vm: NsAnalysisDrillVM = { title: bucketLabel(dimension, bucketId, t, language), sub: { t: AX.fromAnalysis, p: { n: first.data.total } }, backHref: "/contacts/dashboard", tierTabs: null, search: null,
    sort: null, people, mobilePeople: people, paging: { page: 1, pages: 1, from: people.length ? 1 : 0, to: people.length, total: first.data.total },
    about: { title: t("networkAnalysis.stageBreakdown"), stack: total ? [{ color: "", pct: stages.active / total * 100, label: t("networkAnalysis.stageActive"), n: stages.active }, { color: "", pct: stages.nurture / total * 100, label: t("networkAnalysis.stageNurture"), n: stages.nurture }] : [], obs: null, listHref: networkListHref(dimension, bucketId), review: null } };
  return <NsAnalysisDrillView vm={vm} onBack={back} onNavigate={nav} onOpenPerson={base.onOpenPerson} onMore={() => void loadMore()} hasMore={Boolean(cursor) && !extra?.failed} loadingMore={loading} notice={first.offline ? <OfflineBar offline pending={0} /> : extra?.failed ? <AnalysisButton label={t("networkAnalysis.loadFailed")} onPress={() => void loadMore()} /> : undefined} sortControl={first.data.sorts.length > 1 ? <NsDetailSegments label={t("networkAnalysis.sortLabel")} value={first.data.sort} onChange={value => { setLoading(false); setSort(value as NetworkAnalysisPeopleSort); }} items={first.data.sorts.map(key => ({ key, label: t(SORT_KEY[key]) }))} /> : undefined} />;
}
import { AnalysisButton } from "../../network-analysis-components";
