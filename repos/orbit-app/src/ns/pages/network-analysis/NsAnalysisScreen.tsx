// A2 live adapter: existing local-first view/snapshot, bounded contact pages, existing commands.
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { View } from "react-native";
import * as Crypto from "expo-crypto";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useToast, OfflineBar } from "../../../components/ui";
import { aiLimitParams } from "../../../api/ai-limit";
import { ORBIT_API_ENDPOINTS } from "../../../api/endpoints";
import { profileDetailSchema } from "../../../api/profile-detail-contract";
import { useApiResource } from "../../../hooks/useApiResource";
import { contactCardSummarySchema } from "../../../api/schema/contact-card-page";
import { usePageCopyResource } from "../../../hooks/usePageCopyResource";
import { useNetworkList } from "../../../screens/network/useNetworkList";
import { useNetworkMerge } from "../../../screens/network/useNetworkMerge";
import { usePlanApi } from "../../../screens/plan/plan-api";
import { analysisTabFrom } from "../../../screens/network-analysis/analysis-labels";
import { useNetworkAnalysisViewLocalFirst, useNetworkSnapshot, useNetworkAnalysisPeopleLocal, useNetworkAnalysisFirstPage, recomputeNetworkSnapshot, type NetworkSnapshotView } from "../../../screens/network-analysis/analysis-api";
import { NsSheet } from "../../controls";
import { NsDetailSegments } from "../../network-detail-components";
import { NsAnalysisView } from "./NsAnalysisView";
import { buildAnalysisModel, emptyAnalysis, evidenceNames, AX, analysisText } from "./ns-network-analysis-model";
import type { NetworkAnalysisViewDTO, NetworkAnalysisPersonRow } from "../../../api/contract/network-analysis-view";
import type { ContactCardDTO } from "../../../api/contract/contact-card-page";
import type { NsAnalysisTab } from "./ns-network-analysis-types";

export function NsAnalysisScreen() {
  const auth = useOrbitAuthSession(); const server = useOrbitApiBaseUrl(); const { language } = useOrbitLocale();
  return <AnalysisSession key={JSON.stringify([server.baseUrl, auth.actorId, auth.cookieHeader, language])} />;
}
function AnalysisSession() {
  const { t, language } = useOrbitLocale(); const router = useRouter(); const params = useLocalSearchParams<{ tab?: string | string[] }>();
  const [tab, setTab] = useState<NsAnalysisTab>(() => analysisTabFrom(params.tab));
  useEffect(() => setTab(analysisTabFrom(params.tab)), [params.tab]);
  const view = useNetworkAnalysisViewLocalFirst(); const local = useLocalContacts(false);
  const open = view.status === "ready" && view.verified === true && view.data.lock.state === "open";
  const snapshot = useNetworkSnapshot(language, open);
  const [computed, setComputed] = useState<NetworkSnapshotView | null>(null); const [busy, setBusy] = useState(false);
  const live = useRef(true); useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const client = useOrbitApiClient(); const toast = useToast();
  const push = (href: string) => router.push(href as Href);
  const choose = (next: NsAnalysisTab) => { setTab(next); router.setParams({ tab: next }); };
  const recompute = async () => {
    if (busy) return;
    if (view.status === "failed") { view.refresh(); return; }
    if (!open) return;
    setBusy(true);
    const outcome = await recomputeNetworkSnapshot(client, language);
    if (!live.current) return;
    setBusy(false);
    if (outcome.kind === "ok") setComputed(outcome.snapshot);
    else if (outcome.kind === "monthlyLimited") toast.error(t("networkAnalysis.recomputeMonthlyLimited", aiLimitParams(outcome.detail, language)));
    else if (outcome.kind === "limited" && outcome.detail?.limit) toast.error(t("networkAnalysis.recomputeDailyLimited", aiLimitParams(outcome.detail, language)));
    else toast.error(t(outcome.kind === "limited" ? "networkAnalysis.recomputeLimited" : outcome.kind === "needsContacts" ? "networkAnalysis.recomputeNeedsContacts" : "networkAnalysis.recomputeFailed"));
  };
  const taskWrites = useRef(new Map<string, { key: string; pending: boolean }>());
  const addTask = async (title: string) => {
    const previous = taskWrites.current.get(title);
    if (previous?.pending) return;
    const command = { key: previous?.key ?? `app-${Crypto.randomUUID()}`, pending: true };
    taskWrites.current.set(title, command);
    const d = new Date(Date.now() + 9 * 3_600_000); const dueAt = d.toISOString().slice(0, 10);
    const result = await client.post<unknown>(ORBIT_API_ENDPOINTS.tasks, { body: { category: "other", title: title.slice(0, 200), plannedDate: dueAt, idempotencyKey: command.key } }).catch(() => null);
    if (result?.success) taskWrites.current.delete(title); else command.pending = false;
    if (live.current) (result?.success ? toast.success : toast.error)(analysisText(result?.success ? AX.taskAdded : AX.taskFailed, language));
  };
  const shared = { tab, onTab: choose, onBack: () => router.canGoBack() ? router.back() : router.replace("/contacts" as Href), onNavigate: push, onOpenPerson: (id: string) => push(`/contacts/${encodeURIComponent(id)}`), onRecompute: () => void recompute(), recomputing: busy, onAddTask: (text: string) => void addTask(text) };
  if (view.status !== "ready") return <NsAnalysisView {...shared} vm={emptyAnalysis(view.status === "failed" ? "error" : "open")} loading={view.status === "loading"} />;
  const cards = local.rows.flatMap(r => r.card ? [r.card as ContactCardDTO] : []);
  const names = evidenceNames(local.rows);
  if (view.data.lock.state === "locked") return <NsAnalysisView {...shared} vm={buildAnalysisModel({ view: view.data, snapshot: null, names, contacts: cards, summary: null, planGoal: null, seeking: [], t, language, now: Date.now() })} notice={view.offline ? <OfflineBar offline pending={0} /> : undefined} />;
  return <AnalysisOpen {...shared} view={view.data} snapshot={computed ?? (snapshot.status === "ready" ? snapshot.data : null)} names={names} contacts={cards} offline={view.offline} snapshotFailed={snapshot.status === "failed"} onSnapshotRetry={snapshot.refresh} />;
}
function AnalysisOpen(p: Omit<Parameters<typeof NsAnalysisView>[0], "vm"> & { view: NetworkAnalysisViewDTO; snapshot: NetworkSnapshotView | null; names: ReturnType<typeof evidenceNames>; contacts: ContactCardDTO[]; offline: boolean; snapshotFailed: boolean; onSnapshotRetry: () => void }) {
  const { t, language } = useOrbitLocale();
  const reference = p.view.lock.state === "open" && p.view.lock.reference;
  const summaryRead = useApiResource<unknown>("/api/contacts/summary", () => false, { enabled: !reference && (p.tab === "structure" || p.tab === "insight"), cachePolicy: "network-only" });
  const parsedSummary = summaryRead.kind === "success" || summaryRead.kind === "empty" ? contactCardSummarySchema.safeParse(summaryRead.data) : null;
  const summary = parsedSummary?.success ? parsedSummary.data : null;
  const planApi = usePlanApi(); const [planGoal, setPlanGoal] = useState<string | null>(null);
  useEffect(() => { if (!p.view.structure?.hasPlan || reference) return; let live = true; void planApi.summary().then(r => { if (live && r.ok) setPlanGoal(r.data.current?.goal ?? null); }); return () => { live = false; }; }, [planApi, p.view.structure?.hasPlan, reference]);
  const profile = usePageCopyResource<unknown>(ORBIT_API_ENDPOINTS.profile, () => false, { enabled: !p.view.structure?.hasPlan && !reference, copy: { id: "self-profile" }, accept: value => profileDetailSchema.safeParse(value).success });
  const parsed = profile.kind === "success" || profile.kind === "empty" ? profileDetailSchema.safeParse(profile.data) : null;
  const seeking = parsed?.success ? parsed.data.profile?.seeking ?? [] : [];
  const input = { view: p.view, snapshot: p.snapshot, names: p.names, contacts: p.contacts, summary, planGoal, seeking, language, t, now: Date.now() };
  const vm = buildAnalysisModel(input);
  const notice = p.offline ? <OfflineBar offline pending={0} /> : p.snapshotFailed ? <View><AnalysisRetry onRetry={p.onSnapshotRetry} /></View> : undefined;
  if (p.tab === "opportunities") return <AnalysisOpportunityData p={p} input={input} notice={notice} />;
  if (p.tab === "insight" && p.view.structure?.hasPlan && !reference) return <AnalysisInsightData p={p} input={input} notice={notice} />;
  return <NsAnalysisView {...p} vm={vm} notice={notice} />;
}
function AnalysisOpportunityData({ p, input, notice }: { p: Parameters<typeof AnalysisOpen>[0]; input: Parameters<typeof buildAnalysisModel>[0]; notice: React.ReactNode }) {
  const reconnect = useOpportunityRows("reconnect", Boolean(p.view.opportunities?.some(o => o.kind === "reconnect")));
  const stalled = useOpportunityRows("stalled", Boolean(p.view.opportunities?.some(o => o.kind === "stalled")));
  return <NsAnalysisView {...p} vm={buildAnalysisModel({ ...input, opportunityPeople: { reconnect, stalled } })} notice={notice} />;
}
function AnalysisInsightData({ p, input, notice }: { p: Parameters<typeof AnalysisOpen>[0]; input: Parameters<typeof buildAnalysisModel>[0]; notice: React.ReactNode }) {
  const { t, language } = useOrbitLocale();
  const [entered, setEntered] = useState(""); const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"recent" | "added">("recent"); const [sorting, setSorting] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setQuery(entered), entered ? 250 : 0); return () => clearTimeout(timer); }, [entered]);
  const merge = useNetworkMerge(); const list = useNetworkList({ goalRelated: true, goalRelatedIds: merge.goalIds, query, sort });
  const [shown, setShown] = useState(7); const [accumulated, setAccumulated] = useState<{ key: string; items: ContactCardDTO[] }>({ key: "", items: [] });
  const listKey = `${query}|${sort}`;
  useEffect(() => { setShown(7); }, [listKey]);
  useEffect(() => { setAccumulated(old => ({ key: listKey, items: [...new Map([...(old.key === listKey ? old.items : []), ...list.items].map(c => [c.id, c])).values()] })); }, [list.items, listKey]);
  const cards = list.fromDevice ? list.items : accumulated.key === listKey ? accumulated.items : [];
  const insightPeople = cards.slice(0, shown);
  const vm = buildAnalysisModel({ ...input, summary: list.summary ?? input.summary, insightPeople });
  if (vm.insight.list && entered.trim()) vm.insight.list.total = list.matched;
  const more = () => { setShown(n => n + 7); if (shown >= cards.length && list.hasMore) list.loadMore(); };
  const cp = (key: string) => analysisText(key, language);
  return <><NsAnalysisView {...p} vm={vm} query={entered} onQuery={setEntered} onSort={() => setSorting(true)} onMoreInsight={shown < cards.length || list.hasMore ? more : undefined} notice={notice} />
    <NsSheet visible={sorting} onClose={() => setSorting(false)} title={cp(AX.sortTitle)} closeLabel={t("common.close")}><NsDetailSegments label={cp(AX.sortTitle)} value={sort} onChange={value => { setSort(value === "added" ? "added" : "recent"); setSorting(false); }} items={[{ key: "recent", label: cp(AX.sortRecent) }, { key: "added", label: cp(AX.sortAdded) }]} /></NsSheet></>;
}
function useOpportunityRows(kind: "reconnect" | "stalled", enabled: boolean): NetworkAnalysisPersonRow[] {
  const device = useNetworkAnalysisPeopleLocal(enabled ? "opportunity" : null, kind, null);
  const remote = useNetworkAnalysisFirstPage(enabled && !device.available ? "opportunity" : null, kind, null);
  return enabled ? (device.available ? device.page(null)?.items ?? [] : remote.status === "ready" ? remote.data.items : []).slice(0, 3) : [];
}
import { AnalysisButton } from "../../network-analysis-components";
function AnalysisRetry({ onRetry }: { onRetry: () => void }) { const { t } = useOrbitLocale(); return <AnalysisButton label={t("networkAnalysis.aiUnavailable")} icon="refresh" onPress={onRetry} />; }
