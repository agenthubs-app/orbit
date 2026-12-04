import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useState } from "react";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { GlobalSearchResponse } from "../../../api/contract/global-search";
import { recentSearchKey } from "../../../data/account-local-caches";
import { registerAiTemplatePrefill } from "../../../data/ai-template-prefill";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { localParts } from "../../../time/date-time";
import { useOrbitTimeZone } from "../../../time/OrbitTimeZoneProvider";
import { searchLocalItems } from "../../../screens/search/local-item-search";
import {
  APP_RECENT_SEARCHES_MAX, APP_SEARCH_DEBOUNCE_MS, APP_SEARCHING_DELAY_MS,
  APP_SEMANTIC_PREFERENCE_KEY, rememberAppSearch,
} from "../../../screens/search/search-model";
import { useGlobalSearchSource } from "../../../screens/search/useGlobalSearchSource";
import { useLocalItemSources } from "../../../screens/search/useLocalItemSources";
import { NsSearchView } from "./NsSearchView";
import { searchResultGroups, type NsSearchGroup, type NsSearchStatus } from "./ns-search-model";

export function NsSearchScreen() {
  const { actorId } = useOrbitAuthSession();
  const { baseUrl } = useOrbitApiBaseUrl();
  const { q } = useLocalSearchParams<{ q?: string | string[] }>();
  return <SearchSession key={JSON.stringify([actorId, baseUrl])} actorId={actorId} baseUrl={baseUrl}
    initialQuery={(Array.isArray(q) ? q[0] : q) ?? ""} />;
}

function SearchSession({ actorId, baseUrl, initialQuery }: {
  actorId: string | null | undefined; baseUrl: string | null | undefined; initialQuery: string;
}) {
  const router = useRouter();
  const { t } = useOrbitLocale();
  const text = t as (key: string) => string;
  const { search, eventsOffline } = useGlobalSearchSource();
  const localSources = useLocalItemSources(actorId ?? "");
  const { timeZone } = useOrbitTimeZone();
  const [query, setQuery] = useState(initialQuery);
  const [recent, setRecent] = useState<string[]>([]);
  const [semantic, setSemantic] = useState<boolean | undefined>();
  const [answer, setAnswer] = useState<GlobalSearchResponse | null>(null);
  const [status, setStatus] = useState<NsSearchStatus>("idle");
  const [attempt, setAttempt] = useState(0);
  const key = recentSearchKey("global", actorId);
  const trimmed = query.trim();

  useEffect(() => {
    let current = true;
    void Promise.all([
      AsyncStorage.getItem(APP_SEMANTIC_PREFERENCE_KEY).catch(() => null),
      search({ filter: "all", query: "" }).catch(() => null),
    ]).then(([preference, capability]) => {
      if (current) setSemantic(capability?.ok && capability.data.semantic.available ? preference !== "off" : undefined);
    });
    return () => { current = false; };
  }, [search]);

  useEffect(() => {
    if (!key) return;
    let current = true;
    void AsyncStorage.getItem(key).then(raw => {
      if (!current || !raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) setRecent(parsed.filter((item): item is string => typeof item === "string").slice(0, APP_RECENT_SEARCHES_MAX));
    }).catch(() => undefined);
    return () => { current = false; };
  }, [key]);

  useEffect(() => {
    if (!trimmed) {
      setAnswer(null);
      setStatus("idle");
      return;
    }
    let current = true;
    setStatus("pending");
    const debounce = setTimeout(() => {
      void search({ filter: "all", query: trimmed, semantic }).then(result => {
        if (!current) return;
        clearTimeout(skeleton);
        setAnswer(result.ok ? result.data : null);
        setStatus(result.ok ? "ready" : result.reason === "rate_limited" ? "rate_limited" : "failed");
      }).catch(() => {
        if (!current) return;
        clearTimeout(skeleton);
        setAnswer(null);
        setStatus("failed");
      });
    }, APP_SEARCH_DEBOUNCE_MS);
    const skeleton = setTimeout(() => setStatus("searching"), APP_SEARCH_DEBOUNCE_MS + APP_SEARCHING_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(debounce);
      clearTimeout(skeleton);
    };
  }, [attempt, search, semantic, trimmed]);

  const shownQuery = answer?.query ?? "";
  const local = useMemo(() => searchLocalItems({ ...localSources, query: shownQuery, now: Date.now(), limit: 50 }),
    [localSources, shownQuery]);
  const groups: NsSearchGroup[] = answer ? searchResultGroups(answer, text) : [];
  for (const [kind, icon, label] of [
    ["notes", "note", "search.typeNotes"], ["todos", "task", "search.typeTodos"], ["schedule", "calendar", "search.typeSchedule"],
  ] as const) {
    if (!local[kind].items.length) continue;
    groups.push({ label: text(label), rows: local[kind].items.map(hit => {
      const date = hit.at ? /^\d{4}-\d{2}-\d{2}$/u.test(hit.at) ? hit.at : localParts(hit.at, timeZone).date : "";
      const [, month, day] = date.split("-");
      const stamp = month && day ? `${Number(month)}/${Number(day)}` : "";
      return { ...hit, icon, detail: [hit.done ? text("search.todoDone") : stamp, hit.detail].filter(Boolean).join(" · ") };
    }) });
  }

  const saveRecent = (items: string[]) => {
    setRecent(items);
    if (key) void AsyncStorage.setItem(key, JSON.stringify(items)).catch(() => undefined);
  };
  const remember = () => saveRecent(rememberAppSearch(recent, trimmed));
  const ask = () => {
    if (!trimmed || !actorId || !baseUrl) return;
    remember();
    const prefillIntent = registerAiTemplatePrefill({
      actorId, baseUrl, entryPointId: "ai.new_chat", message: trimmed, references: [],
      template: { id: "search.ask_iorbit", version: 1 },
    });
    router.push({ pathname: "/ai/[id]", params: { id: "new", prefillIntent } } as Href);
  };

  return <NsSearchView query={query} recent={recent} groups={groups} status={status} eventsOffline={eventsOffline} onQuery={setQuery}
    onClear={() => saveRecent([])} onOpen={href => { remember(); router.push(href as Href); }} onAsk={ask}
    onRetry={() => setAttempt(value => value + 1)} onClose={() => { if (router.canGoBack()) router.back(); else router.replace("/task"); }} />;
}
