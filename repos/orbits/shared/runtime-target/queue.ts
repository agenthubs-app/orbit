import { send as vercelSend } from "@vercel/queue";
import { isSelfhost } from "./index";
import { selfhostPool } from "./database";
import { createPostgresQueue, type QueueSendOptions } from "./postgres-queue";

export async function send(topic: string, payload: unknown, options?: QueueSendOptions) {
  if (!isSelfhost()) return vercelSend(topic, payload, options);
  return createPostgresQueue(selfhostPool()).enqueue(topic, payload, options);
}
