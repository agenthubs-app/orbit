import { useEffect, useState } from "react";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import { NsVenueMemo } from "../events-venue/NsVenueMemo";

export function NsRecordVenueMemo({ eventId, attendeeId, offline }: { eventId: string; attendeeId: string; offline: boolean }) {
  const api = useJourneyApi();
  const [value, setValue] = useState<string | null | undefined>();
  useEffect(() => {
    if (offline) return;
    let current = true;
    void api.attendee(eventId, attendeeId).then(result => {
      if (current && result.ok && result.data.attendeeId === attendeeId) setValue(result.data.memo ?? null);
    });
    return () => { current = false; };
  }, [api, eventId, attendeeId, offline]);
  return value !== undefined ? (
    <NsVenueMemo initial={value} layout="group" offline={offline} write={text => api.venueMemo(eventId, attendeeId, text)} />
  ) : null;
}
