import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";

import type { HostCenterEventRow, HostCenterFilter, HostCenterResponse } from "../../../api/contract/host-events";
import { hostCenterResponseSchema } from "../../../api/schema/host-events";
import { useToast } from "../../../components/ui";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { hostRead, useHostApi } from "../../../screens/host/host-api";
import { desktopPath } from "../../../screens/host/host-model";
import { useHostT } from "../../../screens/host/useHostT";
import { useNsFontsReady } from "../../NsText";
import { NsChip, NsSheet } from "../../controls";
import { HostCenterCodeSheet, HostCenterTemplateSheet } from "./HostCenterSheets";
import { NsHostCenterView } from "./NsHostCenterView";
import { centerCopy as C, hostMessage } from "./host-copy";
import { centerFilters, centerPath, centerPending, centerViewData, mergeCenterRows, parseCenterFilter, type CenterData } from "./ns-host-center-model";

const FILTER_LABELS = { all: C.fAll, upcoming: C.fUpcoming, live: C.fLive, ended: C.fEnded, inactive: C.fInactive };
type Result = { key: string; api: ReturnType<typeof useHostApi>; data: HostCenterResponse; rows: readonly HostCenterEventRow[]; now: number };
type Failure = Pick<Result, "key" | "api">;

export function NsHostCenterScreen() {
  const router = useRouter();
  const api = useHostApi();
  const client = useOrbitApiClient();
  const toast = useToast();
  const { t, language } = useHostT();
  const fontsReady = useNsFontsReady();
  const params = useLocalSearchParams<{ filter?: string | string[]; q?: string | string[] }>();
  const filter = parseCenterFilter(params.filter);
  const routeQuery = Array.isArray(params.q) ? params.q[0] ?? "" : params.q ?? "";
  const [query, setQuery] = useState(routeQuery);
  const search = query.trim().slice(0, 80);
  const [revision, retry] = useState(0);
  const key = JSON.stringify([filter, search, revision]);
  const [result, setResult] = useState<Result | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [moreFailed, setMoreFailed] = useState<Failure | null>(null);
  const [org, setOrg] = useState<{ api: typeof api; value: CenterData["org"] } | null>(null);
  const [sheet, setSheet] = useState<"code" | "template" | "filter" | null>(null);
  const generation = useRef(0);
  const fetchingMore = useRef(false);
  const sending = useRef(false);

  useEffect(() => setQuery(routeQuery), [routeQuery]);
  const read = useCallback((page: number) => {
    if (!search && page === 1) return api.center(filter);
    return hostRead(client.get<unknown>(centerPath(filter, search, page)), hostCenterResponseSchema);
  }, [api, client, filter, search]);

  useEffect(() => {
    const id = ++generation.current;
    fetchingMore.current = false;
    const load = async () => {
      const response = await read(1);
      if (id !== generation.current) return;
      if (response.ok) {
        setResult({ key, api, data: response.data, rows: response.data.events, now: Date.now() });
      } else {
        setFailure({ key, api });
      }
    };
    const timer = setTimeout(() => void load(), search ? 250 : 0);
    return () => { generation.current++; clearTimeout(timer); };
  }, [api, key, read, search]);

  useEffect(() => {
    let active = true;
    void api.myProfiles().then((response) => {
      if (!active) return;
      const profile = response.ok ? response.data.profiles[0] : undefined;
      setOrg({ api, value: profile ? { name: profile.displayName, events: profile.eventCount } : null });
    });
    return () => { active = false; };
  }, [api]);

  const current = result?.key === key && result.api === api ? result : null;
  const more = async () => {
    if (!current || current.data.page >= Math.min(100, current.data.pageCount) || fetchingMore.current) return;
    const id = generation.current;
    fetchingMore.current = true;
    setMoreFailed(null);
    try {
      const response = await read(current.data.page + 1);
      if (id !== generation.current) return;
      if (!response.ok || response.data.page <= current.data.page) {
        setMoreFailed({ key, api });
        return;
      }
      setResult({ ...current, data: response.data, rows: mergeCenterRows(current.rows, response.data.events) });
    } finally {
      if (id === generation.current) fetchingMore.current = false;
    }
  };

  const sendPc = async (path: string) => {
    if (sending.current) return;
    sending.current = true;
    try {
      const response = await api.desktopLink(path);
      if (response.ok) toast.success(t("appPcSent")); else toast.error(t("saveError"));
    } finally { sending.current = false; }
  };

  const organizer = org?.api === api ? org.value : null;
  const failed = failure?.key === key && failure.api === api;
  // Keep the search field mounted while the next query or filter is loading.
  const display = current ?? (!failed && result?.api === api ? result : null);
  const data = display ? centerViewData(display.data, display.rows, organizer, search, display.now)
    : failed ? { ...centerPending, state: "error" as const, org: organizer }
    : centerPending;
  const close = () => setSheet(null);
  const chooseFilter = (next: HostCenterFilter) => {
    close();
    router.setParams({ filter: next });
  };
  const filterTitle = hostMessage(C.filter, language);
  const closeLabel = hostMessage(C.close, language);
  return <View style={{ flex: 1 }}>
    <NsHostCenterView data={data} query={query} filtered={filter !== "all"} moreFailed={moreFailed?.key === key && moreFailed.api === api}
      actions={{
        back: () => router.canGoBack() ? router.back() : router.replace("/events"),
        open: (href) => router.push(href as Href), create: () => router.push("/events/center/new"),
        templates: () => setSheet("template"), notice: () => void sendPc(`${desktopPath.create}?from=notice`), join: () => setSheet("code"),
        query: setQuery, filter: () => setSheet("filter"), retry: () => retry((r) => r + 1), more: () => void more(),
      }} />
    {fontsReady ? <>
      <NsSheet visible={sheet === "filter"} onClose={close} title={filterTitle} closeLabel={closeLabel}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {centerFilters.map((item) => <NsChip key={item} label={hostMessage(FILTER_LABELS[item], language)} selected={item === filter}
            count={data.counts?.[item]} onPress={() => chooseFilter(item)} />)}
        </View>
      </NsSheet>
      <HostCenterCodeSheet visible={sheet === "code"} onClose={close} api={api} t={t} closeLabel={closeLabel} />
      <HostCenterTemplateSheet visible={sheet === "template"} onClose={close} t={t} closeLabel={closeLabel}
        onPick={(id) => { close(); void sendPc(desktopPath.template(id)); }} />
    </> : null}
  </View>;
}
