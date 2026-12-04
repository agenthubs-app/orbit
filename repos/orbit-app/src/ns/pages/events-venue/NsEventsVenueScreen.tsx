import * as Clipboard from "expo-clipboard";
import {
  useLocalSearchParams,
  useRouter,
  useFocusEffect,
  type Href,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { EventVenueResponse } from "../../../api/contract/event-venue";
import { eventVenueResponseSchema } from "../../../api/schema/event-venue";
import { useKeyedPageCopy } from "../../../hooks/useKeyedPageCopy";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useToast } from "../../../components/ui";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import { VenuePage } from "../../../screens/events/v2/VenuePage";
import { EventsOfflineNotice } from "../../../screens/events/v2/EventsOfflineNotice";
import { addDesignMock } from "../../../screens/add/add-design-mock";
import { NsEventStateView } from "../event-detail/NsEventStateView";
import { eventRouteParam } from "../event-detail/ns-event-detail-model";
import { NsEventsVenueView } from "./NsEventsVenueView";
import { venueVM, venueTab, venuePersonId } from "./ns-events-venue-model";
import { venueCopy } from "./venue-copy";
function VenueContent({ onRecord }: { onRecord?: (() => void) | undefined }) {
  const params = useLocalSearchParams<{
    id?: string | string[];
    tab?: string;
    view?: string;
    person?: string;
    meet?: string;
    approve?: string;
    record?: string;
  }>();
  const eventId = eventRouteParam(params.id),
    router = useRouter(),
    api = useJourneyApi(),
    { language, t } = useOrbitLocale(),
    toast = useToast();
  const base = `/events/${encodeURIComponent(eventId)}`;
  const copy = useKeyedPageCopy<EventVenueResponse>(
    "event-venue",
    eventId,
    (v) => eventVenueResponseSchema.safeParse(v).success,
  );
  const [data, setData] = useState<EventVenueResponse | null>(null),
    [missing, setMissing] = useState<"missing" | "error" | null>(null),
    [offlineAt, setOfflineAt] = useState<string | null>(null),
    [attempt, setAttempt] = useState(0);
  const saved = useRef<{
      data: EventVenueResponse;
      syncedAt: string;
    } | null>(null),
    mounted = useRef(true),
    busy = useRef(false),
    initialized = useRef(false);
  const devMeeting = addDesignMock("open-path") && params.meet === "1";
  const [meetingClosed, setMeetingClosed] = useState(false),
    [meetingId, setMeetingId] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const res = await api.venue(eventId);
      if (!mounted.current) return;
      if (res.ok) {
        saved.current = { data: res.data, syncedAt: new Date().toISOString() };
        setData(res.data);
        setMissing(null);
        setOfflineAt(null);
        void copy.save(res.data);
      } else if (res.reason === "network" || res.reason === "unavailable") {
        if (saved.current) {
          setData(saved.current.data);
          setOfflineAt(saved.current.syncedAt);
        } else setMissing("error");
      } else setMissing(res.reason === "not_found" ? "missing" : "error");
    } finally {
      busy.current = false;
    }
  }, [api, copy, eventId]);
  useEffect(() => {
    mounted.current = true;
    void copy.read().then((s) => {
      if (!mounted.current) return;
      if (s) {
        saved.current = s;
        const endedSince = Date.parse(s.data.endsAt ?? "") <= Date.now();
        if (s.data.state === "ended" || !endedSince) setData(s.data);
      }
      initialized.current = true;
      void load();
    });
    return () => {
      mounted.current = false;
    };
  }, [copy, load, attempt]);
  useFocusEffect(
    useCallback(() => {
      if (initialized.current) void load();
      const timer = setInterval(() => {
        if (AppState.currentState === "active") void load();
      }, 15000);
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "active" && initialized.current) void load();
      });
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, [load]),
  );
  useEffect(() => {
    if (
      params.person &&
      data &&
      (data.state === "checked_in" || data.state === "before_check_in") &&
      !devMeeting
    )
      router.replace(
        `${base}/people?person=${encodeURIComponent(venuePersonId(data, params.person))}` as Href,
      );
  }, [params.person, data, base, devMeeting, router]);
  useEffect(() => {
    if (data?.state === "ended") onRecord?.();
  }, [data?.state, onRecord]);
  const back = () =>
    router.canGoBack() ? router.back() : router.replace(base as Href);
  if (data?.state === "not_registered")
    return (
      <NsEventStateView
        state="error"
        message={venueCopy(language, "notRegistered")}
        onBack={back}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  if (data?.state === "ended")
    return onRecord ? <NsEventStateView state="loading" onBack={back} onRetry={() => setAttempt((n) => n + 1)} /> : <VenuePage />;
  if (!data || missing)
    return (
      <NsEventStateView
        state={missing ?? "loading"}
        onBack={back}
        onRetry={() => setAttempt((n) => n + 1)}
        {...(missing === "error" ? { message: t("sync.needsNetwork") } : {})}
      />
    );
  const vm = venueVM(data, language),
    selectedId =
      meetingId ??
      (devMeeting && params.person ? venuePersonId(data, params.person) : null),
    selected = selectedId
      ? [
          ...vm.all,
          ...vm.recs,
          ...(vm.next?.people ?? []),
          ...vm.rounds.flatMap((r) => r.mates),
        ].find((p) => p.id === selectedId)
      : null;
  const meeting =
    !meetingClosed && selected && data.meetingSlots?.length
      ? { person: selected, slots: data.meetingSlots }
      : undefined;
  return (
    <NsEventsVenueView
      vm={vm}
      initialTab={venueTab(params.tab, params.view, data.round?.index ?? 1)}
      onBack={back}
      onExit={() => router.replace(base as Href)}
      onPerson={(id) =>
        router.push(`${base}/people?person=${encodeURIComponent(id)}` as Href)
      }
      offline={
        offlineAt ? <EventsOfflineNotice lastSyncedAt={offlineAt} /> : null
      }
      {...(meeting ? { meeting } : {})}
      {...(data.meetingSlots?.length
        ? {
            onMeeting: (id: string) => {
              setMeetingId(id);
              setMeetingClosed(false);
            },
          }
        : {})}
      onMeetingClose={() => {
        setMeetingClosed(true);
        setMeetingId(null);
      }}
      onMeetingDraft={(slots) => {
        const text = venueCopy(language, "meetingDraft", {
          name: selected?.name ?? "",
          slots: slots
            .map((slot) =>
              new Date(slot).toLocaleString(
                language === "en"
                  ? "en-US"
                  : language === "zh"
                    ? "zh-CN"
                    : "ja-JP",
                { timeZone: "Asia/Tokyo" },
              ),
            )
            .join(" · "),
        });
        void Clipboard.setStringAsync(text).then(
          () => toast.success(venueCopy(language, "copied")),
          () => toast.error(t("eventsV2.genericError")),
        );
      }}
    />
  );
}
export function NsEventsVenueScreen({ onRecord }: { onRecord?: (() => void) | undefined } = {}) {
  const p = useLocalSearchParams<{
      id?: string | string[];
      record?: string;
    }>(),
    { baseUrl } = useOrbitApiBaseUrl(),
    { cookieHeader } = useOrbitAuthSession();
  if (p.record === "1") return <VenuePage />;
  return (
    <VenueContent
      onRecord={onRecord}
      key={`${baseUrl}\n${cookieHeader}\n${eventRouteParam(p.id)}`}
    />
  );
}
