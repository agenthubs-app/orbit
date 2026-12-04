import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { EventAttendeeProfile } from "../../../api/contract/event-attendee-profile";
import type { EventOverviewResponse } from "../../../api/contract/event-overview";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import {
  readAttendee,
  writeAttendee,
} from "../../../screens/events/v2/attendee-cache";
import { NsEventPeopleView } from "./NsEventPeopleView";
import { NsEventStateView } from "./NsEventStateView";
import {
  eventDetailCopy,
  eventPersonDetail,
  eventPersonRow,
  eventPeopleFilter,
  eventRouteParam,
} from "./ns-event-detail-model";

function PeopleContent() {
  const params = useLocalSearchParams<{
    id?: string | string[];
    filter?: string | string[];
    person?: string | string[];
  }>();
  const eventId = eventRouteParam(params.id),
    personId = eventRouteParam(params.person);
  const router = useRouter(),
    api = useJourneyApi();
  const { language } = useOrbitLocale();
  const cp = (key: Parameters<typeof eventDetailCopy>[1]) =>
    eventDetailCopy(language, key);
  const { baseUrl } = useOrbitApiBaseUrl(),
    { cookieHeader } = useOrbitAuthSession();
  const identity = `${baseUrl}\n${cookieHeader}`;
  const [answer, setAnswer] = useState<{
      owner: string;
      eventId: string;
      data: EventOverviewResponse;
    } | null>(null),
    [failure, setFailure] = useState<"missing" | "error" | null>(null),
    [attempt, setAttempt] = useState(0);
  const [profile, setProfile] = useState<{
      owner: string;
      eventId: string;
      personId: string;
      data: EventAttendeeProfile;
    } | null>(null),
    [personFailure, setPersonFailure] = useState<"missing" | "error" | null>(
      null,
    );
  const initialFilter = eventRouteParam(params.filter);
  const [filter, setFilter] = useState<"all" | "known" | "planFit">(
    initialFilter === "known" || initialFilter === "planFit"
      ? initialFilter
      : "all",
  );
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setFilter(
      initialFilter === "known" || initialFilter === "planFit"
        ? initialFilter
        : "all",
    );
  }, [initialFilter]);
  const data =
    answer?.owner === identity && answer.eventId === eventId
      ? answer.data
      : null;
  useEffect(() => {
    let live = true;
    setFailure(null);
    setPersonFailure(null);
    void api.overview(eventId, true).then((res) => {
      if (!live) return;
      if (res.ok) setAnswer({ owner: identity, eventId, data: res.data });
      else setFailure(res.reason === "not_found" ? "missing" : "error");
    });
    return () => {
      live = false;
    };
  }, [api, eventId, identity, attempt]);
  useEffect(() => {
    let live = true;
    setPersonFailure(null);
    if (
      !personId ||
      !data ||
      data.rosterLocked ||
      !data.attendees.some((p) => p.attendeeId === personId)
    )
      return;
    const cached = readAttendee(identity, eventId, personId);
    if (cached)
      setProfile({ owner: identity, eventId, personId, data: cached.data });
    if (cached?.fresh) return;
    void api.attendee(eventId, personId).then((res) => {
      if (!live) return;
      if (res.ok) {
        writeAttendee(identity, eventId, res.data);
        setProfile({ owner: identity, eventId, personId, data: res.data });
      } else if (!cached)
        setPersonFailure(res.reason === "not_found" ? "missing" : "error");
    });
    return () => {
      live = false;
    };
  }, [api, eventId, personId, identity, attempt, data]);
  const rows = useMemo(
    () =>
      data?.attendees.map((p) => eventPersonRow(p, data.startsAt, now)) ?? [],
    [data, now],
  );
  const seed = rows.find((p) => p.id === personId);
  const currentProfile =
    profile?.owner === identity &&
    profile.eventId === eventId &&
    profile.personId === personId
      ? profile.data
      : null;
  const back = () => {
    if (personId) router.setParams({ person: undefined });
    else if (router.canGoBack()) router.back();
    else router.replace(`/events/${encodeURIComponent(eventId)}` as Href);
  };
  if (!data || failure)
    return (
      <NsEventStateView
        state={failure ?? personFailure ?? "loading"}
        onBack={back}
        onUpcoming={() => router.replace("/events" as Href)}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  if (data.rosterLocked)
    return (
      <NsEventStateView
        state="error"
        message={cp(
          data.registration.status === "pending_review"
            ? "u.gatePending"
            : data.registration.status === "waitlisted"
              ? "d.sayWaitlisted"
              : "u.gate",
        )}
        onBack={back}
      />
    );
  if (personId && (!seed || !currentProfile))
    return (
      <NsEventStateView
        state={!seed ? "missing" : (personFailure ?? "loading")}
        onBack={back}
        onUpcoming={() => router.replace("/events" as Href)}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  const detail = seed
    ? eventPersonDetail(seed, currentProfile, data, (key) => cp(key))
    : null;
  return (
    <NsEventPeopleView
      back={personId ? cp("u.title") : data.title}
      onBack={back}
      detail={detail}
      people={eventPeopleFilter(rows, filter, query)}
      total={data.attendeeCounts.all}
      filter={filter}
      onFilter={setFilter}
      query={query}
      onQuery={setQuery}
      onPerson={(id) => router.setParams({ person: id })}
      onContact={() => {
        if (detail?.contact?.contactId)
          router.push(
            `/contacts/${encodeURIComponent(detail.contact.contactId)}` as Href,
          );
      }}
    />
  );
}

export function NsEventPeopleScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>(),
    { cookieHeader } = useOrbitAuthSession(),
    { baseUrl } = useOrbitApiBaseUrl();
  return (
    <PeopleContent
      key={`${baseUrl}\n${cookieHeader}\n${eventRouteParam(id)}`}
    />
  );
}
