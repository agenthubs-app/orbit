import type { QueueHandler } from "./postgres-queue";

export function defineQueueHandler(handle: QueueHandler["handle"], options: Omit<QueueHandler, "handle">): QueueHandler {
  return { handle, ...options };
}
