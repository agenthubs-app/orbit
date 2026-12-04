import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { EventAfterResponse } from "../../../api/contract/event-after";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useToast } from "../../../components/ui";
import {
  useJourneyApi,
  confirmAfterWithKey,
} from "../../../screens/events/v2/journey-api";
import { newIdempotencyKey } from "../../../screens/events/v2/events-api";
import { NsEventStateView } from "../event-detail/NsEventStateView";
import { eventRouteParam } from "../event-detail/ns-event-detail-model";
import { NsEventsAfterView } from "./NsEventsAfterView";
import { afterVM, afterConfirmItems } from "./ns-events-after-model";
import { afterCopy } from "./after-copy";
function AfterContent() {
  const params = useLocalSearchParams<{
      id?: string | string[];
    }>(),
    eventId = eventRouteParam(params.id),
    api = useJourneyApi(),
    client = useOrbitApiClient(),
    router = useRouter(),
    { language, t } = useOrbitLocale(),
    toast = useToast();
  const base = `/events/${encodeURIComponent(eventId)}`;
  const [data, setData] = useState<EventAfterResponse | null>(null),
    [failure, setFailure] = useState<"missing" | "error" | null>(null),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false);
  const confirm = useRef({ busy: false, keys: new Map<string, string>() }),
    live = useRef(true);
  useEffect(() => {
    live.current = true;
    setFailure(null);
    void api.after(eventId).then((res) => {
      if (!live.current) return;
      if (res.ok) setData(res.data);
      else setFailure(res.reason === "not_found" ? "missing" : "error");
    });
    return () => {
      live.current = false;
    };
  }, [api, eventId, attempt]);
  const back = () =>
    router.canGoBack() ? router.back() : router.replace(base as Href);
  if (!data || failure)
    return (
      <NsEventStateView
        state={failure ?? "loading"}
        onBack={back}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  const vm = afterVM(data, language);
  return (
    <NsEventsAfterView
      vm={vm}
      busy={busy}
      onBack={() => router.replace(base as Href)}
      onPick={() => router.push(`${base}/live?tab=people` as Href)}
      onScan={() => router.push("/contacts/new/scan" as Href)}
      onPerson={(id) =>
        router.push(`${base}/people?person=${encodeURIComponent(id)}` as Href)
      }
      onConfirm={(excluded) => {
        if (confirm.current.busy || data.confirmedAt) return;
        const items = afterConfirmItems(vm.steps, excluded);
        if (!items.length) return;
        const fingerprint = JSON.stringify(items),
          key = confirm.current.keys.get(fingerprint) ?? newIdempotencyKey();
        confirm.current.keys.set(fingerprint, key);
        confirm.current.busy = true;
        setBusy(true);
        void confirmAfterWithKey(client, eventId, items, key)
          .then((res) => {
            if (!live.current) return;
            if (res.ok && res.data.confirmed > 0) {
              setData((d) =>
                d ? { ...d, confirmedAt: res.data.confirmedAt } : d,
              );
              toast.success(afterCopy(language, "confirmed"));
            } else toast.error(t("eventsV2.genericError"));
          })
          .catch(() => {
            if (live.current) toast.error(t("eventsV2.genericError"));
          })
          .finally(() => {
            confirm.current.busy = false;
            if (live.current) setBusy(false);
          });
      }}
      onCopy={(draft) => {
        void Clipboard.setStringAsync(`${draft.subject}\n\n${draft.body}`).then(
          () => toast.success(afterCopy(language, "copied")),
          () => toast.error(t("eventsV2.genericError")),
        );
      }}
      onMail={(draft) => {
        void Linking.openURL(
          `mailto:${draft.to ? encodeURIComponent(draft.to) : ""}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`,
        ).catch(() => toast.error(t("eventsV2.genericError")));
      }}
    />
  );
}
export function NsEventsAfterScreen() {
  const { id } = useLocalSearchParams<{
      id?: string | string[];
    }>(),
    { baseUrl } = useOrbitApiBaseUrl(),
    { cookieHeader } = useOrbitAuthSession();
  return (
    <AfterContent key={`${baseUrl}\n${cookieHeader}\n${eventRouteParam(id)}`} />
  );
}
