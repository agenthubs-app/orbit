import type { OrbitApiClient } from "../../../api/client";
import type { HostSetupDraftInput, HostSetupHostNoteInput } from "../../../api/contract/host-console";
import type { HostEventUpdateInput } from "../../../api/contract/host-events";
import { hostSetupResponseSchema } from "../../../api/schema/host-console";
import { hostRead } from "../../../screens/host/host-api";
import { createHostCreateApi } from "../host-create/host-create-api";

export function createHostSetupApi(client: OrbitApiClient, id: string) {
  const path = `/api/host/events/${encodeURIComponent(id)}/setup`;
  const event = createHostCreateApi(client);
  return {
    read: (signal: AbortSignal) => hostRead(client.get<unknown>(path, { signal }), hostSetupResponseSchema),
    save: (body: HostSetupDraftInput, signal: AbortSignal) =>
      hostRead(client.put<unknown>(path, { body, signal }), hostSetupResponseSchema),
    publish: (expectedRevision: number, signal: AbortSignal) =>
      hostRead(client.post<unknown>(`${path}/publish`, { body: { expectedRevision }, signal }), hostSetupResponseSchema),
    saveHostNote: (body: HostSetupHostNoteInput, signal: AbortSignal) =>
      hostRead(client.put<unknown>(`${path}/host-note`, { body, signal }), hostSetupResponseSchema),
    updateEvent: (body: HostEventUpdateInput, signal: AbortSignal) => event.update(id, body, signal),
    event: (signal: AbortSignal) => event.event(id, signal),
    publishEvent: (version: number, signal: AbortSignal) => event.publish(id, version, signal),
  };
}
