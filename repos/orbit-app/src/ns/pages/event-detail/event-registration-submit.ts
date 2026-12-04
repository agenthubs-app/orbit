import type { OrbitApiClient } from "../../../api/client";
import type {
  EventJoinAnswer,
  EventJoinResult,
  EventJoinWechatAnswer,
} from "../../../api/contract/event-join";
import { eventJoinResultSchema } from "../../../api/schema/event-join";
import {
  newIdempotencyKey,
  read,
  type EventsResult,
} from "../../../screens/events/v2/events-api";
/** One receipt per unchanged submission, retained after a lost/failed response; concurrent taps share the request. */
export function createEventRegistrationSubmit(client: OrbitApiClient) {
  const keys = new Map<string, string>(),
    pending = new Map<string, Promise<EventsResult<EventJoinResult>>>();
  return (
    eventId: string,
    answers: readonly EventJoinAnswer[],
    selfIntro: string | undefined = undefined,
    edit = false,
    wechatJoined: EventJoinWechatAnswer | null = null,
  ) => {
    const payload = {
      answers,
      ...(edit ? { edit } : {}),
      ...(selfIntro ? { selfIntro } : {}),
      ...(wechatJoined ? { wechatJoined } : {}),
    };
    const fingerprint = JSON.stringify([eventId, payload]);
    const running = pending.get(fingerprint);
    if (running) return running;
    const key = keys.get(fingerprint) ?? newIdempotencyKey();
    keys.set(fingerprint, key);
    const request = read(
      client.post<unknown>(
        `/api/events/${encodeURIComponent(eventId)}/join/submit`,
        { body: { ...payload, idempotencyKey: key } },
      ),
      eventJoinResultSchema,
    ).finally(() => pending.delete(fingerprint));
    pending.set(fingerprint, request);
    return request;
  };
}
