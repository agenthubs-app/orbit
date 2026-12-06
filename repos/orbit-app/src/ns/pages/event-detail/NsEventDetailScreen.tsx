import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Share } from "react-native";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { EventOverviewResponse } from "../../../api/contract/event-overview";
import type { EventPrepResponse } from "../../../api/contract/event-prep";
import { eventOverviewResponseSchema } from "../../../api/schema/event-overview";
import { EmailNotice } from "../../../email-verification/EmailNotice";
import { useKeyedPageCopy } from "../../../hooks/useKeyedPageCopy";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import {
  announceEventChanged,
  subscribeEventChanged,
} from "../../../screens/events/v2/journey-model";
import { useHostApi } from "../../../screens/host/host-api";
import { useCoverUri } from "../../../screens/events/v2/event-cover";
import {
  relevanceRows,
  useRelevanceT,
} from "../../../screens/events/v2/Relevance";
import { EventsOfflineNotice } from "../../../screens/events/v2/EventsOfflineNotice";
import { useJourneyT } from "../../../screens/events/v2/useJourneyT";
import {
  HostContactCard,
  showHostContact,
} from "../../../screens/events/v2/HostContact";
import { useToast } from "../../../components/ui";
import type { HostOverviewResponse } from "../../../api/contract/host-console";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { read } from "../../../screens/events/v2/events-api";
import { createRecordApi } from "../events-venue-record/ns-events-venue-record-model";
import { afterAddFromRecord } from "../events-after/after-add-model";
import type { NsEvHosting } from "./ns-event-detail-data";
import { eventRouteParam } from "./ns-event-detail-model";
import { eventDetailVM, hostMine, hostRecordLine, withHosting } from "./ns-event-detail-live-model";
import { NsEventDetailView, type NsEvHostGo } from "./NsEventDetailView";
import { NsEventStateView } from "./NsEventStateView";
function EventDetailContent() {
  const params = useLocalSearchParams<{
      id?: string | string[];
      tab?: string | string[];
    }>(),
    id = eventRouteParam(params.id),
    tab = eventRouteParam(params.tab);
  const router = useRouter(),
    api = useJourneyApi(),
    hostApi = useHostApi(),
    client = useOrbitApiClient(),
    toast = useToast(),
    rt = useRelevanceT(),
    { t } = useJourneyT(),
    { language, t: localeT } = useOrbitLocale();
  const [data, setData] = useState<EventOverviewResponse | null>(null),
    [prep, setPrep] = useState<EventPrepResponse | null>(null),
    [missing, setMissing] = useState<"not_found" | "network" | null>(null),
    [offlineAt, setOfflineAt] = useState<string | null>(null),
    [attempt, setAttempt] = useState(0),
    [overlay, setOverlay] = useState<"menu" | "cancel" | null>(null),
    [busy, setBusy] = useState(false),
    [host, setHost] = useState<boolean | null>(null),
    [now, setNow] = useState(Date.now()),
    [overview, setOverview] = useState<HostOverviewResponse | null>(null),
    [mine, setMine] = useState<NsEvHosting["mine"]>(null);
  const writing = useRef(false);
  const copy = useKeyedPageCopy<EventOverviewResponse>(
    "event-overview",
    id,
    (v) => eventOverviewResponseSchema.safeParse(v).success,
  );
  useEffect(() => {
    let live = true;
    setMissing(null);
    void (async () => {
      const saved = await copy.read();
      if (live && saved) setData(saved.data);
      const result = await api.overview(id);
      if (!live) return;
      if (result.ok) {
        setData(result.data);
        setOfflineAt(null);
        setMissing(null);
        void copy.save(result.data);
      } else {
        const lost =
          result.reason === "network" || result.reason === "unavailable";
        if (saved && lost) setOfflineAt(saved.syncedAt);
        else setMissing(lost ? "network" : "not_found");
      }
    })();
    return () => {
      live = false;
    };
  }, [api, copy, id, attempt]);
  useEffect(
    () =>
      subscribeEventChanged((changed) => {
        if (changed === id) setAttempt((n) => n + 1);
      }),
    [id],
  );
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (
      !data ||
      data.hosting !== undefined ||
      data.signedOut ||
      data.sample ||
      host !== null
    )
      return;
    let live = true;
    void hostApi.event(id).then((res) => {
      if (live) setHost(res.ok);
    });
    return () => {
      live = false;
    };
  }, [data, hostApi, id, host]);
  useEffect(() => {
    if (
      data?.registration.status !== "registered" ||
      now >= Date.parse(data.endsAt ?? data.startsAt)
    )
      return;
    let live = true;
    void api.prep(id).then((res) => {
      if (live && res.ok) setPrep(res.data);
    });
    return () => {
      live = false;
    };
  }, [
    api,
    id,
    data?.registration.status,
    data?.endsAt,
    data?.startsAt,
    data?.hosting,
    host,
  ]);
  // 12-06 主催者本人が開いた（#59 / #60）：数字は 運営 overview（運営 › レポート と同じ集計，同 Web）。
  const hosting = data ? (data.hosting ?? host) === true : false;
  const endedNow = data ? now >= Date.parse(data.endsAt ?? data.startsAt) : false;
  const joined = data?.registration.status === "registered" || data?.registration.status === "attended";
  useEffect(() => {
    if (!hosting) return;
    let live = true;
    void hostApi.overview(id).then((res) => {
      if (live && res.ok) setOverview(res.data);
    });
    return () => {
      live = false;
    };
  }, [hosting, hostApi, id, attempt]);
  // 終了 + 本人も参加：「あなたの参加」= 会場の記録 と同じ接口（ふりかえり と同じ口径）。
  const record = useMemo(() => createRecordApi(client, read), [client]);
  useEffect(() => {
    if (!hosting || !endedNow || !joined) return;
    let live = true;
    void record.summary(id, language).then((res) => {
      if (!live) return;
      setMine(res.ok ? hostMine(afterAddFromRecord(res.data), hostRecordLine(res.data.rounds, language)) : hostMine(null, null));
    });
    return () => {
      live = false;
    };
  }, [hosting, endedNow, joined, record, id, language, attempt]);
  const cover = useCoverUri(data?.coverUrl);
  const vm = data
    ? eventDetailVM(
        data,
        prep,
        language,
        now,
        relevanceRows(data.assessment?.relevance, rt),
      )
    : null;
  if (vm) vm.cover = cover ?? null;
  const shown =
    vm && hosting
      ? withHosting(vm, overview, endedNow && joined ? (mine ?? { recap: { k: "plain" }, record: null }) : null)
      : vm;
  useEffect(() => {
    if (tab === "people" && (vm?.state === "today" || vm?.state === "ended"))
      router.replace(`/events/${encodeURIComponent(id)}/people` as Href);
  }, [router, id, tab, vm?.state]);
  const base = `/events/${encodeURIComponent(id)}`;
  const back = () =>
    router.canGoBack()
      ? router.back()
      : router.replace("/events?tab=discover" as Href);
  if (!data || !vm || !shown || missing)
    return (
      <NsEventStateView
        state={
          missing === "not_found" ? "missing" : missing ? "error" : "loading"
        }
        onBack={back}
        {...(missing === "network"
          ? {
              message: localeT("sync.needsNetwork"),
              description: localeT("sync.needsNetworkBody"),
            }
          : {})}
        onUpcoming={() => router.replace("/events" as Href)}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  const cancel = async () => {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    try {
      const result = await api.joinCancel(id);
      if (!result.ok) {
        toast.error(t("cancelFailed"));
        return;
      }
      const held =
        data.registration.status === "registered" ||
        data.registration.status === "attended";
      setData((cur) => {
        if (!cur) return cur;
        const next = {
          ...cur,
          registration: { ...cur.registration, status: "cancelled" as const },
          ...(held && typeof cur.remaining === "number"
            ? {
                remaining: Math.min(
                  cur.remaining + 1,
                  cur.capacity ?? Number.MAX_SAFE_INTEGER,
                ),
              }
            : {}),
        };
        void copy.save(next);
        return next;
      });
      setOverlay(null);
      announceEventChanged(id);
      toast.success(t("cancelled"));
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };
  const follow = async () => {
    const org = data.organizer;
    if (!org.organizerId || writing.current) return;
    writing.current = true;
    try {
      const res = await api.follow(org.organizerId, !org.following);
      if (res.ok)
        setData((cur) =>
          cur
            ? {
                ...cur,
                organizer: { ...cur.organizer, following: !org.following },
              }
            : cur,
        );
      else toast.error(t("cancelFailed"));
    } finally {
      writing.current = false;
    }
  };
  const push = (suffix: string) => router.push(`${base}/${suffix}` as Href);
  return (
    <NsEventDetailView
      vm={shown}
      onHostGo={(go: NsEvHostGo) => {
        const ops = `${base}/operations`;
        // App 運営页用 ?seg=（Web 是 ?tab=）；プロフィール未完了 的お知らせ在 運営 › 概要 的 いま対応すること 里。
        if (go === "ops" || go === "profile") router.push(ops as Href);
        else if (go === "report") router.push(`${ops}?seg=report` as Href);
        else if (go === "people" || go === "review") router.push(`${ops}?seg=people` as Href);
        else if (go === "checkin") router.push(`${ops}/check-in` as Href);
        else if (go === "recap") push("after");
        else push("live?view=record");
      }}
      onBack={back}
      onShare={() =>
        void Share.share({ message: data.title }).catch(() => undefined)
      }
      onRegister={() => push("register")}
      onPrep={() => push("prep")}
      onVenue={() => push(vm.state === "ended" ? "live?view=record" : "live")}
      onAfter={() => push("after")}
      onPerson={(person) => push(`people?person=${encodeURIComponent(person)}`)}
      onHost={() => {
        if (vm.host.page) router.push(vm.host.page as Href);
      }}
      onFollow={() => void follow()}
      onMenu={(key) => {
        setOverlay(null);
        if (key === "calendar") router.push("/task?seg=calendar" as Href);
        else if (key === "profile") router.push("/profile" as Href);
        else if (key === "entry") push("register");
      }}
      onCancel={() => void cancel()}
      overlay={overlay}
      onOverlay={setOverlay}
      busy={busy}
      jumpTo={tab === "people" || tab === "agenda" ? tab : null}
      notice={
        <>
          <EmailNotice />
          {offlineAt ? <EventsOfflineNotice lastSyncedAt={offlineAt} /> : null}
          {showHostContact(data) ? (
            <HostContactCard
              contact={data.hostContact}
              t={t}
              status={data.registration.status}
              priceYen={data.priceYen}
            />
          ) : null}
        </>
      }
    />
  );
}
export function NsEventDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>(),
    { cookieHeader } = useOrbitAuthSession(),
    { baseUrl } = useOrbitApiBaseUrl();
  return (
    <EventDetailContent
      key={`${baseUrl}\n${cookieHeader}\n${eventRouteParam(id)}`}
    />
  );
}
