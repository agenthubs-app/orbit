import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useState } from "react";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import { useJourneyT } from "../../../screens/events/v2/useJourneyT";
import { NsEventStateView } from "./NsEventStateView";
import { eventRouteParam } from "./ns-event-detail-model";
export function NsEventRegisterCodeScreen() {
  const { code } = useLocalSearchParams<{ code?: string | string[] }>(),
    api = useJourneyApi(),
    router = useRouter(),
    { t } = useJourneyT();
  const value = eventRouteParam(code);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    let live = true;
    setInvalid(false);
    const raw = value.trim().toUpperCase().replace(/[\s-]/gu, ""),
      printed = /^[A-Z0-9]{8}$/u.test(raw)
        ? `${raw.slice(0, 4)}-${raw.slice(4)}`
        : value.trim().toUpperCase();
    if (!printed) {
      setInvalid(true);
      return;
    }
    void api.byCode(printed).then(async (res) => {
      if (!live) return;
      if (!res.ok || !res.data.eventId) {
        setInvalid(true);
        return;
      }
      const overview = await api.overview(res.data.eventId);
      if (!live) return;
      const settled =
        overview.ok &&
        (overview.data.hosting ||
          !["none", "cancelled"].includes(overview.data.registration.status));
      const base = `/events/${encodeURIComponent(res.data.eventId)}`;
      router.replace((settled ? base : `${base}/register`) as Href);
    });
    return () => {
      live = false;
    };
  }, [api, router, value]);
  return (
    <NsEventStateView
      state={invalid ? "error" : "loading"}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/events" as Href)
      }
      {...(invalid
        ? {
            message: t("inviteInvalid"),
            action: {
              label: t("register"),
              onPress: () => router.replace("/events/assess?mode=code" as Href),
            },
          }
        : {})}
    />
  );
}
