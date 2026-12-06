/**
 * AE-WEB2：受信箱「会った人を人脈に追加」的维护任务（每 10 分钟最多一次；规则见 post-event-add-inbox.ts）。
 * 只读本地数据库 + 写收件箱（semanticKey 幂等）；不调 AI。
 */
import type { MaintenanceTask } from "../operations/maintenance/pass";
import type { InboxNotificationUpsert } from "./inbox-record-service";
import { runPostEventAddInbox, type PostEventAddCandidate, type PostEventAddPlan } from "./post-event-add-inbox";

export const POST_EVENT_ADD_INBOX_TASK = "post-event-add-inbox";
const THROTTLE_MS = 10 * 60_000;
const memo = globalThis as typeof globalThis & { __orbitPostEventAddAt?: number; __orbitPostEventAddSkipped?: Set<string> };

export function createPostEventAddInboxMaintenanceTask(input: {
  resolve: () => Promise<{
    candidates: (now: string) => Promise<PostEventAddCandidate[]>;
    existing: (candidates: readonly PostEventAddCandidate[]) => Promise<ReadonlySet<string>>;
    evaluate: (candidate: PostEventAddCandidate) => Promise<PostEventAddPlan | null>;
    write: (notification: InboxNotificationUpsert) => Promise<unknown>;
  } | null>;
}): MaintenanceTask {
  return {
    name: POST_EVENT_ADD_INBOX_TASK,
    async run({ now }) {
      const at = now();
      if (memo.__orbitPostEventAddAt && at.getTime() - memo.__orbitPostEventAddAt < THROTTLE_MS) return { skipped: "throttled" };
      const deps = await input.resolve();
      if (!deps) return { skipped: "database_unconfigured" };
      memo.__orbitPostEventAddAt = at.getTime();
      memo.__orbitPostEventAddSkipped ??= new Set();
      if (memo.__orbitPostEventAddSkipped.size > 5000) memo.__orbitPostEventAddSkipped.clear();
      try {
        return await runPostEventAddInbox({
          candidates: () => deps.candidates(at.toISOString()),
          existing: deps.existing,
          evaluate: deps.evaluate,
          write: deps.write,
          skipped: memo.__orbitPostEventAddSkipped,
        });
      } catch (error) {
        if ((error as { code?: unknown })?.code === "42P01") return { skipped: "schema_missing" };
        throw error;
      }
    },
  };
}
