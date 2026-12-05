import * as Clipboard from "expo-clipboard";
import {
  useLocalSearchParams,
  useRouter,
  useFocusEffect,
  type Href,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import type { EventAttendeeProfile } from "../../../api/contract/event-attendee-profile";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useBackHandler } from "../../../components/ui/useBackHandler";
import { read } from "../../../screens/events/v2/events-api";
import { createRecordApi } from "../events-venue-record/ns-events-venue-record-model";
import { NsVenuePersonView } from "./NsVenuePersonView";
import { venuePersonDetail } from "./venue-person-model";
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
    client = useOrbitApiClient(),
    { offline: authOffline } = useOrbitAuthSession(),
    { language, t } = useOrbitLocale(),
    toast = useToast();
  const [person, setPerson] = useState<EventAttendeeProfile | null>(null);
  const [adding, setAdding] = useState(false);
  const personRequest = useRef(0), addBusy = useRef(false);
  const legacyPersonOpened = useRef<string | null>(null);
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
  const openPerson = useCallback(async (id: string, legacy = false) => {
    const seq = ++personRequest.current;
    const result = await api.attendee(eventId, id);
    if (!mounted.current || seq !== personRequest.current) return;
    if (result.ok && result.data.attendeeId === id) {
      setPerson(result.data);
      return;
    }
    const href = (base + "/people?person=" + encodeURIComponent(id)) as Href;
    if (legacy) router.replace(href);
    else router.push(href);
  }, [api, base, eventId, router]);
  const legacyPersonId = params.person && data && (data.state === "checked_in" || data.state === "before_check_in") && !devMeeting
    ? venuePersonId(data, params.person) : null;
  useEffect(() => {
    if (legacyPersonId && legacyPersonOpened.current !== legacyPersonId) {
      legacyPersonOpened.current = legacyPersonId;
      void openPerson(legacyPersonId, true);
    } else if (!legacyPersonId) legacyPersonOpened.current = null;
  }, [legacyPersonId, openPerson]);
  const closePerson = () => {
    ++personRequest.current;
    setPerson(null);
    if (params.person) router.setParams({ person: undefined });
  };
  useBackHandler(!!person, closePerson);
  useEffect(() => {
    if (data?.state === "ended") onRecord?.();
  }, [data?.state, onRecord]);
  const back = () => {
    ++personRequest.current;
    return router.canGoBack() ? router.back() : router.replace(base as Href);
  };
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
  const offline = Boolean(offlineAt || authOffline);
  const addPerson = async (attendeeId: string) => {
    if (offline || addBusy.current) return;
    addBusy.current = true;
    setAdding(true);
    try {
      const result = await createRecordApi(client, read).add(eventId, attendeeId);
      if (!mounted.current) return;
      if (!result.ok || result.data.attendeeId !== attendeeId) {
        toast.error(t("eventsV2.genericError"));
        return;
      }
      const contactId = result.data.contactId;
      setPerson(current => current?.attendeeId === attendeeId ? { ...current, contactId } : current);
      void load();
    } catch {
      if (mounted.current) toast.error(t("eventsV2.genericError"));
    } finally {
      addBusy.current = false;
      if (mounted.current) setAdding(false);
    }
  };
  const venue = (
    <NsEventsVenueView
      vm={vm}
      initialMap={params.view === "map"}
      initialAgenda={params.tab === "agenda"}
      initialTab={venueTab(params.tab, params.view, data.round?.index ?? 1)}
      onBack={back}
      onExit={() => { ++personRequest.current; router.replace(base as Href); }}
      onPerson={id => void openPerson(id)}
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
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} accessibilityElementsHidden={!!person} importantForAccessibility={person ? "no-hide-descendants" : "auto"}>
        {venue}
      </View>
      {person ? (
        <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
          <NsVenuePersonView key={person.attendeeId} person={venuePersonDetail(person, language)} onBack={closePerson} offline={offline}
            writeMemo={text => api.venueMemo(eventId, person.attendeeId, text)}
            {...(person.contactId ? { onContact: () => router.push(("/contacts/" + encodeURIComponent(person.contactId!)) as Href) }
              : { onAdd: () => void addPerson(person.attendeeId), adding })} />
        </View>
      ) : null}
    </View>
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
