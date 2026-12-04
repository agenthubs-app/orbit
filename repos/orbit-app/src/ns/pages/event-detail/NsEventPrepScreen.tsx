// B1 会う準備: existing prep/checklist API, server clock and explicit follow-up outbox writes.
// 名刺の残り只存这台设备（AsyncStorage），从不发给服务端（DESIGN §2.5）。
import { NsEventPrepView } from "./NsEventPrepView";
import { NsEventStateView } from "./NsEventStateView";
import { eventPrepVM } from "./ns-event-prep-model";
import { eventDetailCopy, eventRouteParam } from "./ns-event-detail-model";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import * as Crypto from "expo-crypto";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Linking, Platform } from "react-native";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type {
  EventPrepChecklistItem,
  EventPrepResponse,
} from "../../../api/contract/event-prep";
import { useToast } from "../../../components/ui";
import { buildOfflineScheduleMutation } from "../../../data/sync/schedule-outbox-mutation";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useOrbitTimeZone } from "../../../time/OrbitTimeZoneProvider";
import { usePersonalScheduleWriteStatus } from "../../../screens/schedule/personal-schedule-source";
import { newIdempotencyKey } from "../../../screens/events/v2/events-api";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import { useJourneyT } from "../../../screens/events/v2/useJourneyT";

const CARDS_KEY = (eventId: string) => `orbit.events.cardsLeft.${eventId}`;
function PrepContent() {
  const { t } = useJourneyT();
  const { language } = useOrbitLocale();
  const router = useRouter();
  const toast = useToast();
  const locale = useOrbitLocale();
  const api = useJourneyApi();
  const client = useOrbitApiClient();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const actorId = auth.actorId ?? "";
  const writeStatus = usePersonalScheduleWriteStatus({
    actorId,
    ready: auth.ready && auth.signedIn && server.ready && !!actorId,
  });
  const { timeZone } = useOrbitTimeZone();
  // Sprint 0143: one receipt key per follow-up slot for every tap and retry; a tap while saving does nothing.
  const followSave = useRef({ busy: false, keys: new Map<string, string>() });
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const eventId = eventRouteParam(params.id);
  const base = `/events/${encodeURIComponent(eventId)}`;
  const [data, setData] = useState<EventPrepResponse | null>(null);
  // 读不到时为什么（同 Web 7a5de9043）：活动不存在 / 审核中或候补 / 没报名 / 读取失败（重试）。
  const [missing, setMissing] = useState<
    "not_found" | "pending" | "unregistered" | "failed" | null
  >(null);
  const [attempt, setAttempt] = useState(0);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [cards, setCards] = useState<number | null>(null);
  const checklistSave = useRef(false);
  const [checklistBusy, setChecklistBusy] = useState(false);
  const [followDone, setFollowDone] = useState<"added" | "skipped" | null>(
    null,
  );

  useEffect(() => {
    let live = true;
    setMissing(null);
    void api.prep(eventId).then((result) => {
      if (!live) return;
      if (!result.ok) {
        setMissing(
          result.reason === "not_found"
            ? "not_found"
            : result.code === "PREP_PENDING_REVIEW"
              ? "pending"
              : result.code === "PREP_NOT_REGISTERED"
                ? "unregistered"
                : "failed",
        );
        return;
      }
      setData(result.data);
      setNowMs(Date.parse(result.data.now));
    });
    AsyncStorage.getItem(CARDS_KEY(eventId))
      .then((value) => {
        if (live && value !== null && Number.isFinite(Number(value)))
          setCards(Number(value));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [api, eventId, attempt]);
  // 倒计时从服务端时钟开始，每分钟走一格。
  const ticking = nowMs !== null;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(
      () => setNowMs((value) => (value === null ? value : value + 60_000)),
      60_000,
    );
    return () => clearInterval(timer);
  }, [ticking]);

  const toggle = async (item: EventPrepChecklistItem) => {
    if (!data || checklistSave.current) return;
    checklistSave.current = true;
    setChecklistBusy(true);
    // 只翻这一项（函数式更新，连点不会用到旧的 data）；失败时把这一项翻回去。
    const flip = (done: boolean) =>
      setData((current) =>
        current
          ? {
              ...current,
              checklist: current.checklist.map((entry) =>
                entry.key === item.key ? { ...entry, done } : entry,
              ),
            }
          : current,
      );
    flip(!item.done);
    try {
      const saved = await api.checklist(eventId, [
        { ...item, done: !item.done },
      ]);
      if (saved.ok) setData(saved.data);
      else {
        flip(item.done);
        toast.error(locale.t("eventsV2.genericError"));
      }
    } finally {
      checklistSave.current = false;
      setChecklistBusy(false);
    }
  };
  const copyOpener = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text.replace(/^「|」$/g, ""));
      toast.success(t("copied"));
    } catch {
      toast.error(locale.t("eventsV2.genericError"));
    }
  };
  const saveCards = (text: string) => {
    const value = Math.max(0, Math.min(500, Number(text) || 0));
    setCards(value);
    AsyncStorage.setItem(CARDS_KEY(eventId), String(value)).catch(
      () => undefined,
    );
  };
  const addFollowup = async () => {
    const slot = data?.followupSuggestion;
    if (!slot) return;
    // 示例世界只读：不写真实日历。
    if (data?.sample) {
      setFollowDone("added");
      toast.success(t("followAdded"));
      return;
    }
    if (followSave.current.busy) return;
    const body = {
      endsAt: slot.endsAt,
      startsAt: slot.startsAt,
      timeZone,
      title: slot.title,
    };
    const fingerprint = JSON.stringify([eventId, body]);
    const key = followSave.current.keys.get(fingerprint) ?? newIdempotencyKey();
    followSave.current.keys.set(fingerprint, key);
    // Like the personal schedule editor (0134/0141): on the phone a one-off schedule is queued in the device outbox
    // while offline or when the request loses the connection, under the same key; the browser needs the network.
    const outbox = Platform.OS !== "web" ? writeStatus.outbox : null;
    const enqueue = async (queue: NonNullable<typeof outbox>) => {
      await queue.enqueue(
        buildOfflineScheduleMutation({
          mutationId: key,
          entityId: `local:${Crypto.randomUUID()}`,
          operation: "create",
          baseRevision: null,
          requestBody: { ...body, idempotencyKey: key },
          createdAt: new Date().toISOString(),
        }),
      );
      setFollowDone("added");
      toast.success(locale.t("schedule.offlineQueued"));
    };
    followSave.current.busy = true;
    try {
      if (writeStatus.offline) {
        if (outbox) await enqueue(outbox);
        else toast.error(locale.t("sync.needsNetwork"));
        return;
      }
      const response = await client
        .post<unknown>("/api/schedule-items", {
          body: { ...body, idempotencyKey: key },
        })
        .catch(() => null);
      const lost =
        !!response &&
        !response.success &&
        response.status === 0 &&
        response.error.code === "ORBIT_APP_NETWORK_ERROR";
      if (response?.success) {
        setFollowDone("added");
        toast.success(t("followAdded"));
      } else if (lost && outbox) await enqueue(outbox);
      else
        toast.error(
          locale.t(lost ? "sync.needsNetwork" : "eventsV2.genericError"),
        );
    } catch {
      toast.error(locale.t("eventsV2.genericError"));
    } finally {
      followSave.current.busy = false;
    }
  };

  const cp = (
    key: Parameters<typeof eventDetailCopy>[1],
    values?: Record<string, string | number>,
  ) => eventDetailCopy(language, key, values);
  const back = () =>
    router.canGoBack() ? router.back() : router.replace(base as Href);
  if (!data || nowMs === null || missing)
    return (
      <NsEventStateView
        state={
          missing === "not_found" ? "missing" : missing ? "error" : "loading"
        }
        onBack={back}
        onUpcoming={() => router.replace("/events" as Href)}
        onRetry={() => setAttempt((n) => n + 1)}
        {...(missing === "pending" || missing === "unregistered"
          ? {
              message: cp(
                missing === "pending" ? "p.pending" : "p.unregistered",
              ),
              action: {
                label: cp(missing === "pending" ? "p.toDetail" : "p.register"),
                onPress: () =>
                  router.push(
                    (missing === "pending" ? base : `${base}/register`) as Href,
                  ),
              },
            }
          : {})}
      />
    );
  return (
    <NsEventPrepView
      vm={eventPrepVM(data, nowMs, cards, language, cp)}
      onBack={back}
      onMap={() => {
        if (data.mapUrl) void Linking.openURL(data.mapUrl);
      }}
      onToggle={(key) => {
        const item = data.checklist.find((c) => c.key === key);
        if (item) void toggle(item);
      }}
      onFollow={(add) => {
        if (add) void addFollowup();
        else setFollowDone("skipped");
      }}
      onCards={saveCards}
      onCopy={(text) => void copyOpener(text)}
      hideFollow={followDone !== null}
      busy={checklistBusy}
    />
  );
}
export function NsEventPrepScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const { cookieHeader } = useOrbitAuthSession(),
    { baseUrl } = useOrbitApiBaseUrl();
  return (
    <PrepContent key={`${baseUrl}\n${cookieHeader}\n${eventRouteParam(id)}`} />
  );
}
