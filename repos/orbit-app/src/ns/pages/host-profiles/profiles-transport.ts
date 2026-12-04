import type { FetchLike } from "../../../api/client";
import type { ApiFailureEnvelope } from "../../../api/types";

// Preserve the live create route's SLUG_TAKEN message as a reason before it is translated.
export function profileWriteFetch(fetcher: FetchLike): FetchLike {
  return async (input, init) => {
    const response = await fetcher(input, init);
    if (response.status !== 400 || init?.method !== "POST" ||
      new URL(String(input)).pathname !== "/api/host/organizer-profiles") return response;
    const body = await response.clone().json().catch(() => null) as ApiFailureEnvelope | null;
    if (body?.success !== false || body.error?.code !== "VALIDATION_ERROR" || body.error.message !== "SLUG_TAKEN") return response;
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    return new Response(JSON.stringify({
      ...body, error: { ...body.error, context: { ...body.error.context, reason: "SLUG_TAKEN" } },
    }), { status: response.status, headers });
  };
}
