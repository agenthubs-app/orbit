import type { OrbitApiClient } from "../../../api/client";
import type { OrganizerProfileInput } from "../../../api/contract/organizer-profile";
import { organizerProfileSchema } from "../../../api/schema/organizer-profile";
import { hostRead } from "../../../screens/host/host-api";

const profilesPath = "/api/host/organizer-profiles";

export function createProfilesApi(client: OrbitApiClient) {
  return {
    create: (body: OrganizerProfileInput, signal: AbortSignal) =>
      hostRead(client.post<unknown>(profilesPath, { body, signal }), organizerProfileSchema),
    update: (profileId: string, body: OrganizerProfileInput, signal: AbortSignal) =>
      hostRead(client.put<unknown>(`${profilesPath}/${encodeURIComponent(profileId)}`, { body, signal }), organizerProfileSchema),
  };
}
