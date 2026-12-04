import type { OrbitApiClient } from "../../../api/client";
import type { HostEventInput, HostEventUpdateInput } from "../../../api/contract/host-events";
import { hostEventCoverResultSchema, hostEventViewSchema, hostEventWriteResultSchema } from "../../../api/schema/host-events";
import { createEventsApi, newIdempotencyKey, type EventsApi } from "../../../screens/events/v2/events-api";
import { hostRead } from "../../../screens/host/host-api";

export const COVER_MAX_BYTES = 8 * 1024 * 1024;
export const POSTER_MAX_BYTES = 6 * 1024 * 1024;
export const COVER_TRANSFER_TARGET = 4 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

export interface EventImage {
  name: string;
  mimeType: string;
  bytes: Uint8Array<ArrayBuffer>;
}

export function validateImage(image: EventImage, maxBytes = COVER_MAX_BYTES): "coverType" | "coverTooLarge" | null {
  if (!IMAGE_TYPES.has(image.mimeType) || !image.bytes.byteLength) return "coverType";
  return image.bytes.byteLength > maxBytes ? "coverTooLarge" : null;
}

function multipart(image: EventImage, focusY: number) {
  const boundary = `Orbit-${newIdempotencyKey()}`;
  const filename = image.name.replace(/[^a-zA-Z0-9._-]/gu, "_").slice(-128) || "cover";
  const encode = new TextEncoder();
  const before = encode.encode(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${image.mimeType}\r\n\r\n`);
  const focus = Math.round(Math.max(0, Math.min(1, focusY)) * 1000) / 1000;
  const after = encode.encode(`\r\n--${boundary}\r\nContent-Disposition: form-data; name="focusY"\r\n\r\n${focus}\r\n--${boundary}--\r\n`);
  const rawBody = new Uint8Array(before.length + image.bytes.length + after.length);
  rawBody.set(before);
  rawBody.set(image.bytes, before.length);
  rawBody.set(after, before.length + image.bytes.length);
  return { headers: { "content-type": `multipart/form-data; boundary=${boundary}` }, rawBody };
}

export function createHostCreateApi(client: OrbitApiClient) {
  const event = (id: string) => `/api/host/events/${encodeURIComponent(id)}`;
  return {
    assessments: createEventsApi(client),
    event: (id: string, signal: AbortSignal) => hostRead(client.get<unknown>(event(id), { signal }), hostEventViewSchema),
    create: (body: HostEventInput, signal: AbortSignal) =>
      hostRead(client.post<unknown>("/api/host/events", { body, signal }), hostEventWriteResultSchema),
    update: (id: string, body: HostEventUpdateInput, signal: AbortSignal) =>
      hostRead(client.patch<unknown>(event(id), { body, signal }), hostEventWriteResultSchema),
    publish: (id: string, expectedVersion: number, signal: AbortSignal) =>
      hostRead(client.post<unknown>(`${event(id)}/publish`, { body: { expectedVersion }, signal }), hostEventWriteResultSchema),
    uploadCover: (id: string, image: EventImage, focusY: number, signal: AbortSignal) =>
      hostRead(client.post<unknown>(`${event(id)}/cover`, { ...multipart(image, focusY), signal }), hostEventCoverResultSchema),
    removeCover: (id: string, signal: AbortSignal) =>
      hostRead(client.delete<unknown>(`${event(id)}/cover`, { signal }), hostEventCoverResultSchema),
  };
}

type AssessmentReader = Pick<EventsApi, "create" | "detail" | "uploadPoster">;
type NoticeSource = { url: string } | { image: EventImage };

export async function readAnnouncement(api: AssessmentReader, source: NoticeSource, signal: AbortSignal) {
  const idempotencyKey = newIdempotencyKey();
  const result = await (async () => {
    if ("url" in source) return api.create({ sourceKind: "url", url: source.url, idempotencyKey });
    const uploaded = await api.uploadPoster(source.image.bytes, source.image.mimeType);
    return uploaded.ok && !signal.aborted
      ? api.create({ sourceKind: "poster", posterAssetId: uploaded.data.posterAssetId, idempotencyKey })
      : null;
  })();
  if (!result?.ok || signal.aborted) return null;

  let item = result.data;
  const deadline = Date.now() + 90_000;
  while (item.status === "reading" && !signal.aborted && Date.now() < deadline) {
    await new Promise<void>(resolve => setTimeout(resolve, 2_000));
    if (signal.aborted) return null;
    const next = await api.detail(item.id);
    if (next.ok) item = next.data;
    else if (next.reason !== "network" && next.reason !== "unavailable" && next.reason !== "rate_limited") return null;
  }
  return signal.aborted || item.status === "failed" || item.status === "reading" ? null : item;
}
