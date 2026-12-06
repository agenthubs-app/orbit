import { defineQueueHandler } from "../queue-handler";
import { PasswordResetDeliveryPending, processPasswordResetQueueWake } from "../../../features/auth/password-reset-queue-worker";



// The queue/v2beta trigger makes this function private to Vercel's queue infrastructure.
export const handler = defineQueueHandler(async (message: { version?: unknown }) => {
  if (message?.version !== 1) return;
  await processPasswordResetQueueWake();
}, {
  visibilityTimeoutSeconds: 120,
  retry: (error) => ({ afterSeconds: error instanceof PasswordResetDeliveryPending ? error.afterSeconds : 60 }),
});
