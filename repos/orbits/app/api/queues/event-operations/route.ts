import { handleCallback } from "@vercel/queue";
import { isSelfhost } from "../../../../shared/runtime-target";
import { handler } from "../../../../shared/runtime-target/handlers/event-operations";

export const maxDuration = 300;
const consume = handleCallback(handler.handle, { retry: handler.retry, visibilityTimeoutSeconds: handler.visibilityTimeoutSeconds });

export async function POST(request: Request): Promise<Response> {
  // Selfhost consumes only from PostgreSQL, never through a public callback.
  if (isSelfhost()) return new Response(null, { status: 404 });
  return consume(request);
}
