import { useEffect, useState } from "react";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import { NsVenueMemo } from "../events-venue/NsVenueMemo";

export function NsRecordVenueMemo({ eventId, attendeeId, offline, initial, onValue }: { eventId: string; attendeeId: string; offline: boolean; initial?: string | null | undefined; onValue?: (attendeeId: string, value: string | null) => void }) {
  const api = useJourneyApi();
  const resource = `${eventId}\n${attendeeId}`;
  const [loaded, setLoaded] = useState<{ resource: string; value: string | null } | null>(null);
  const value = initial !== undefined ? initial : loaded?.resource === resource ? loaded.value : undefined;
  useEffect(() => {
    if (offline || initial !== undefined) return;
    let current = true;
    void api.attendee(eventId, attendeeId).then(result => {
      if (current && result.ok && result.data.attendeeId === attendeeId) {
        const memo = result.data.memo ?? null;
        setLoaded({ resource, value: memo });
        onValue?.(attendeeId, memo);
      }
    });
    return () => { current = false; };
  }, [api, eventId, attendeeId, offline, initial, resource, onValue]);
  // Remount only when the initial read settles: the field's geometry is identical,
  // and no edits can have been made in its read-only pending state.
  return <NsVenueMemo key={`${resource}:${value === undefined ? 'pending' : 'ready'}`}
    initial={value ?? null} layout="group" offline={offline} readOnly={offline || value === undefined}
    write={async text => {
      const result = await api.venueMemo(eventId, attendeeId, text);
      if (result.ok && result.data.attendeeId === attendeeId) onValue?.(attendeeId, result.data.memo);
      return result;
    }} />;
}
