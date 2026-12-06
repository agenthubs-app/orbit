import { isSelfhost } from "../../../shared/runtime-target";
import { createConfiguredPostgresLiveRecordStore } from "../../../shared/storage/configured-live-record-store";
import {
  getConfiguredEventOperationsDispatchRuntime,
  readEventOperationsPendingWork,
} from "../../events/event-operations/cloud-worker";
import { publishEventOperationsWake } from "../../events/event-operations/queue";
import { getConfiguredIngestV2 } from "../../acquisition/business-card-ingest-v2/configured";
import { redispatchPendingCardWork } from "../../acquisition/business-card-dispatch-scan";
import { getConfiguredCardUploadSources } from "../../acquisition/storage/business-card-upload-source-runtime";
import { createAgentRunRetentionMaintenanceTask } from "../../agent/retention/maintenance-task";
import { redispatchPendingAgentActions } from "../../agent/runtime/dispatch-scan";
import { dispatchPasswordResetMail } from "../../auth/password-reset-dispatch";
import { NotificationDeliveryUnconfigured, runNotificationDeliveryPass } from "../../notifications/delivery-pass";
import { createConfiguredCanonicalReminderMaintenanceTask } from "../../notifications/configured-canonical-reminder-maintenance";
import { createPlanEventAttendanceMaintenanceTask, PLAN_EVENT_ATTENDANCE_TASK } from "../../plans/event-attendance-reconcile";
import { createPlanMatchMaintenanceTask } from "../../plans/match-maintenance-task";
import { AI_PLAN_GENERATOR_ID, createPlanPhaseMaintenanceTask, PLAN_PHASE_TASK } from "../../plans/phase-refinement";
import { createConfiguredAiPhaseRefiner } from "../../plans/ai-generator";
import { createPlanEventRegistrationMaintenanceTask, PLAN_EVENT_REGISTRATION_TASK } from "../../plans/event-registration-reconcile";
import { createPlanDailyRunGate } from "../../plans/maintenance-daily-gate";
import { readRuntimeRegistrationsForPlanActor } from "../../plans/event-attribution-runtime";
import { planTokyoDate } from "../../plans/week";
import { resolvePlanService } from "../../plans/service-factory";
import { getConfiguredPlanMatchingRuntime } from "../../plans/matching-runtime";
import { createReadCostMaintenanceTask } from "../read-cost/maintenance-task";
import { createConfiguredMemoExtractionProvider } from "../../contacts/memo-extraction/provider";
import { listMemoExtractionRescanCandidates } from "../../contacts/memo-extraction/rescan";
import { runConfiguredMemoExtraction } from "../../contacts/memo-extraction/store";
import { createNewContactLayersDeps } from "../../network-analysis/layers-runtime";
import { createNetworkSnapshotMaintenanceTask } from "../../network-analysis/maintenance-task";
import { getConfiguredNetworkAnalysisRuntime } from "../../network-analysis/runtime";
import { createContactInsightsMaintenanceTask } from "../../contacts/insights/maintenance-task";
import { getConfiguredContactInsightsRuntime } from "../../contacts/insights/runtime";
import { createContactImportMaintenanceTask } from "../../contacts/import/maintenance-task";
import { getConfiguredContactImportMaintenance } from "../../contacts/import/runtime";
import { getConfiguredInviteCodeRuntime } from "../../invite-codes/configured";
import { createInviteAttemptsCleanupMaintenanceTask, createInviteProfileSyncMaintenanceTask } from "../../invite-codes/sync";
import { getConfiguredEventAssessmentRuntime } from "../../events/assessment/configured";
import { createEventAssessmentReadingMaintenanceTask } from "../../events/assessment/job";
import { createEventNotificationMaintenanceTask } from "../../events/journey/notification-job";
import { configuredJourneyLiveService } from "../../events/journey/handlers";
import { createPostgresInboxRecordRepository } from "../../notifications/storage/inbox-record-repository";
import { createSecretaryDigestMaintenanceTask } from "../../notifications/secretary/digest-job";
import { clearDailySlot, writeDailySlot } from "../../notifications/secretary/digest";
import { createHostArchiveMaintenanceTask, createHostMatchingUsageMaintenanceTask, createHostNoticeMaintenanceTask } from "../../events/host/maintenance";
import { createEventAssessmentRecomputeMaintenanceTask, eventPickNotification } from "../../events/assessment/recompute-job";
import { createAutomationDispatchMaintenanceTask } from "../../agent/automations/dispatch-configured";
import { createPostEventAddInboxMaintenanceTask } from "../../notifications/post-event-add-inbox-job";
import type { MaintenanceTask } from "./pass";

// The production task list. Each task checks its own configuration and reports
// `skipped` instead of failing when a subsystem is intentionally absent (no
// private Blob, no mail transport, no push database), so an unconfigured
// environment does not turn every scheduled pass into an alert.

export function createConfiguredMaintenanceTasks({
  env = process.env,
  workerId = "maintenance",
}: { env?: NodeJS.ProcessEnv; workerId?: string } = {}): MaintenanceTask[] {
  const queueAvailable = isSelfhost(env) || env.VERCEL === "1";
  // W0017：3 个计划日任务共用一个把关（每个东京自然日最多真正执行一次，一轮 pass 只读一次当日状态）。
  const planDailyGate = createPlanDailyRunGate({
    resolveStore: () => getConfiguredPlanMatchingRuntime()?.dailyRuns ?? null,
    taskNames: [PLAN_EVENT_ATTENDANCE_TASK, PLAN_PHASE_TASK, PLAN_EVENT_REGISTRATION_TASK],
    tokyoDate: planTokyoDate,
  });
  return [
    createConfiguredCanonicalReminderMaintenanceTask({ env, workerId }),
    {
      // A queue publish is a wake, not the work ledger. This scan repairs a
      // lost producer publish and also wakes outbox rows created by event
      // registration/check-in paths that do not go through generation start.
      name: "event_operations_redispatch",
      async run() {
        if (!queueAvailable) return { skipped: "queue_unavailable" };
        const configured = getConfiguredEventOperationsDispatchRuntime();
        if (!configured) return { skipped: "database_unconfigured" };
        await configured.ready;
        const pending = await readEventOperationsPendingWork({
          aiRequestFingerprint: configured.aiRequestFingerprint,
          client: configured.client,
          workspaceId: configured.workspaceId,
        });
        if (!pending.generationPending && !pending.outboxPending) {
          return { examined: 0, published: 0 };
        }
        await publishEventOperationsWake({
          reason: "maintenance",
          workspaceId: configured.workspaceId,
        });
        return {
          examined: Number(pending.generationPending) + Number(pending.outboxPending),
          published: 1,
        };
      },
    },
    {
      // Re-publishes one queue wake per pipeline whenever the database still
      // holds unfinished card work, expired raw uploads or pending cleanups.
      name: "business_card_redispatch",
      async run() {
        if (!queueAvailable) return { skipped: "queue_unavailable" };
        const configured = createConfiguredPostgresLiveRecordStore();
        if (!configured) return { skipped: "database_unconfigured" };
        const { examined, published, failed } = await redispatchPendingCardWork({
          client: configured.client, workspaceId: configured.workspaceId,
        });
        return { examined, published, failed };
      },
    },
    {
      name: "agent_action_redispatch",
      async run() {
        if (!queueAvailable) return { skipped: "queue_unavailable" };
        const configured = createConfiguredPostgresLiveRecordStore();
        if (!configured) return { skipped: "database_unconfigured" };
        const { examined, published, failed } = await redispatchPendingAgentActions({
          client: configured.client, workspaceId: configured.workspaceId,
        });
        return { examined, published, failed };
      },
    },
    {
      // Safety net for the password-reset queue: delivers up to three leased
      // mails whose queue wake was lost.
      name: "password_reset_redelivery",
      async run() {
        const counts = await dispatchPasswordResetMail(3);
        if (!counts.configured) return { skipped: "mail_unconfigured" };
        return { sent: counts.sent, retry: counts.retry };
      },
    },
    {
      // Physically deletes consumed or expired raw uploads once every issued
      // upload grant has expired (the repository owns that fence).
      name: "raw_upload_reclaim",
      async run() {
        const sources = await getConfiguredCardUploadSources();
        if (!sources) return { skipped: "private_blob_unconfigured" };
        const v1 = await sources.reap("v1");
        const v2 = await sources.reap("v2");
        return { deleted: v1.deleted + v2.deleted, failed: v1.failed + v2.failed };
      },
    },
    {
      // Orphaned V2 derivative images whose batch item never attached them.
      // V1 derivative cleanup runs inside the V1 queue tick that
      // business_card_redispatch wakes.
      name: "derivative_image_reclaim",
      async run() {
        const ingest = getConfiguredIngestV2();
        if (!ingest) return { skipped: "database_unconfigured" };
        await ingest.ready;
        if (!ingest.store.reapUnattachedWrites) return { skipped: "filesystem_store" };
        return { deleted: await ingest.store.reapUnattachedWrites() };
      },
    },
    // W0010: runs network-need match jobs whose review page was closed (or whose
    // single-card day has ended). Bounded per pass; each job bills at most one AI call.
    // W0017: stays on every pass (the retry must not wait a day); an idle pass is one
    // indexed due-claim statement that returns no rows.
    createPlanMatchMaintenanceTask({
      resolveWorker: () => getConfiguredPlanMatchingRuntime()?.worker ?? null,
    }),
    // W0015: marks the plan's event attended for contacts confirmed as met at it when the
    // inline best-effort plan write after the contact commit failed. Idempotent, bounded.
    // W0017: at most one real run per Tokyo day (continued batches the same day when capped).
    createPlanEventAttendanceMaintenanceTask({
      gate: planDailyGate,
      resolve: () => {
        const runtime = getConfiguredPlanMatchingRuntime();
        if (!runtime) return null;
        return {
          planServiceFor: (actorId) => {
            const resolution = resolvePlanService({ actorId, mode: "live" });
            if (resolution.success === false) throw new Error(resolution.error.message);
            return resolution.service;
          },
          repository: runtime.repository,
        };
      },
    }),
    // W0012: writes the "entered a new phase" progress entry (and, for a one-year plan,
    // the week-level actions of the new quarter) for plans nobody opened this week.
    // W0048b: also refines the skeleton phases of AI plans one phase ahead (background pool).
    // Idempotent per plan + phase, bounded per batch; W0017: one real run per Tokyo day.
    createPlanPhaseMaintenanceTask({
      gate: planDailyGate,
      resolve: () => {
        const runtime = getConfiguredPlanMatchingRuntime();
        if (!runtime) return null;
        const planServiceFor = (actorId: string) => {
          const resolution = resolvePlanService({ actorId, mode: "live" });
          if (resolution.success === false) throw new Error(resolution.error.message);
          return resolution.service;
        };
        // W0048b（D46②）：ORBIT_PLAN_GENERATOR=ai 时补细 AI 计划的骨架阶段（事务外调用、每阶段 1 次后台池操作）。
        const refineActor = createConfiguredAiPhaseRefiner(planServiceFor, env);
        const listRefinement = runtime.repository.listActorsNeedingPhaseRefinement?.bind(runtime.repository);
        return {
          listActorsEnteringPhase: (input) => runtime.repository.listActorsEnteringPhase(input),
          planServiceFor,
          ...(refineActor && listRefinement
            ? {
                refinement: {
                  listActorsNeedingRefinement: (input: { limit: number; today: string; afterActorId?: string | null }) =>
                    listRefinement({ ...input, aiGeneratorId: AI_PLAN_GENERATOR_ID }),
                  refineActor,
                },
              }
            : {}),
        };
      },
      tokyoDate: planTokyoDate,
    }),
    // W0012: replays the registration state onto plan event items when the inline best-effort
    // sync after a registration / cancellation failed. Idempotent, version-guarded, ≤50 per batch;
    // W0017: one ordered sweep per Tokyo day, continued across passes until it reaches the end.
    createPlanEventRegistrationMaintenanceTask({
      gate: planDailyGate,
      resolve: () => {
        const runtime = getConfiguredPlanMatchingRuntime();
        if (!runtime) return null;
        return {
          listActiveEventItems: (input) => runtime.repository.listActiveEventItems(input),
          planServiceFor: (actorId) => {
            const resolution = resolvePlanService({ actorId, mode: "live" });
            if (resolution.success === false) throw new Error(resolution.error.message);
            return resolution.service;
          },
          readRegistrations: readRuntimeRegistrationsForPlanActor,
        };
      },
    }),
    // W0048a: network-analysis snapshot jobs (auto recompute claimed by a leased worker that reserves
    // one background-pool operation), deferred enrichment batches, and the bounded memo-extraction
    // rescan opened by the AI usage ledger. Each pass handles at most 10 jobs and 10 memos; an idle
    // pass is one indexed due-claim statement. Skipped until the tables are migrated.
    createNetworkSnapshotMaintenanceTask({
      resolve: () => {
        const runtime = getConfiguredNetworkAnalysisRuntime();
        const records = createConfiguredPostgresLiveRecordStore();
        if (!runtime || !records) return null;
        const memoProvider = createConfiguredMemoExtractionProvider();
        return {
          layers: createNewContactLayersDeps({ runtime, store: records.store }),
          listMemoCandidates: memoProvider
            ? (now) => listMemoExtractionRescanCandidates(runtime.client, { now, workspaceId: runtime.workspaceId })
            : undefined,
          runMemoExtraction: memoProvider ? (job) => runConfiguredMemoExtraction(job, { provider: memoProvider }) : undefined,
          runtime,
        };
      },
    }),
    // W0051: per-contact insights. Claims dirty rows per actor (≤20 contacts per batch), reserves one
    // background-pool operation per batch, defers the whole batch to the next Tokyo day when the pool is
    // used up, and marks interrupted (lease-expired) rows failed instead of re-calling. ≤10 batches per pass;
    // an idle pass is one partial-index claim statement. Skipped until the table is migrated.
    createContactInsightsMaintenanceTask({
      resolve: () => getConfiguredContactInsightsRuntime(),
    }),
    // W0053：导入解析行 7 天清理 + 三层更新重试。
    createContactImportMaintenanceTask({
      resolve: () => getConfiguredContactImportMaintenance(),
    }),
    {
      name: "notification_redelivery",
      async run({ deadline }) {
        try {
          const pass = await runNotificationDeliveryPass({ deadline, workerId });
          return {
            actors: pass.actorCount,
            deferredActors: pass.deferredActors,
            claimed: pass.result.claimed,
            sent: pass.result.sent,
            retried: pass.result.retried,
            deadLettered: pass.result.deadLettered,
          };
        } catch (error) {
          if (error instanceof NotificationDeliveryUnconfigured) return { skipped: error.reason };
          throw error;
        }
      },
    },
    // AI A4 (0111): run sets whose action ended over a year ago are deleted
    // whole, a bounded number per pass; open sets are never touched.
    createAgentRunRetentionMaintenanceTask({ env }),
    // R15 (added before the read-cost rollup, which stays last): invite connections — copy each side's changed profile onto the other side's contact
    // (shared fields only; fields the owner edited stop syncing), ≤500 connections per pass.
    createInviteProfileSyncMaintenanceTask({ resolve: () => getConfiguredInviteCodeRuntime()?.storage ?? null }),
    // R15: drop invite preview / redeem rate-limit windows older than two days.
    createInviteAttemptsCleanupMaintenanceTask({ resolve: () => getConfiguredInviteCodeRuntime()?.attempts ?? null }),
    // R26: event assessments — reclaim reads stuck over 2 minutes (→ timeout), pick up leases that expired (≤20), purge 7-day-old posters.
    createEventAssessmentReadingMaintenanceTask({ resolve: () => getConfiguredEventAssessmentRuntime() }),
    // R26 (DESIGN §6.5): hourly, rule-only recompute of Orbit-event assessments whose attendee list changed (≤100); an
    // event_pick inbox note when the score moves ≥10 or the list is first published.
    createEventAssessmentRecomputeMaintenanceTask({
      resolve: () => {
        const runtime = getConfiguredEventAssessmentRuntime();
        if (!runtime) return null;
        return {
          notify: async (notice) => {
            const { createConfiguredInboxRuntime } = await import("../../notifications/inbox-record-service-factory");
            const inbox = createConfiguredInboxRuntime();
            if (inbox) await inbox.service.upsert(eventPickNotification(notice));
          },
          orbitEvents: runtime.orbitEvents,
          plan: runtime.plan,
          repository: runtime.repository,
        };
      },
    }),
    // R27 (SC-R27-13): event_deadline (48h before the deadline, planned-not-registered) / event_prep (event day 08:00, registered)
    // inbox notes, idempotent per person × event × kind, ≤ dailyCap per person per day; at most every 10 minutes.
    createEventNotificationMaintenanceTask({
      resolve: () => {
        const runtime = getConfiguredEventAssessmentRuntime();
        if (!runtime) return null;
        const query = (sql: string, values?: readonly unknown[]) => runtime.client.query(sql, values as unknown[]) as Promise<{ rows: Array<Record<string, unknown>> }>;
        return {
          query,
          workspaceId: runtime.workspaceId,
          write: async (actorId, item) => {
            const { createJourneyLivePorts } = await import("../../events/journey/live");
            return (await createJourneyLivePorts()?.upsertInbox(actorId, item)) ?? false;
          },
        };
      },
    }),
    createSecretaryDigestMaintenanceTask({
      resolve: async () => {
        const runtime = getConfiguredEventAssessmentRuntime();
        if (!runtime) return null;
        const journey = await configuredJourneyLiveService();
        if (!journey) return null;
        const repository = createPostgresInboxRecordRepository({ client: runtime.client, workspaceId: runtime.workspaceId });
        return {
          actors: async (after: string, limit: number) => {
            const rows = await runtime.client.query<{ actor_id: string }>(
              `select distinct actor_id from plans where workspace_id=$1 and status='active' and actor_id>$2 order by actor_id limit $3`,
              [runtime.workspaceId, after, limit],
            );
            return rows.rows.map(row => row.actor_id);
          },
          recommendations: (actorId: string) => journey.dailyCandidates(actorId, 'ja'),
          write: (actorId: string, winner: import("../../../shared/contract/event-discover").EventDiscoverRow, day: string, at: string) => writeDailySlot(repository, actorId, winner, day, at),
          clear: (actorId: string, day: string, at: string) => clearDailySlot(repository, actorId, day, at),
        };
      },
    }),
    // AE-WEB2 (12-06): 受信箱「会った人を人脈に追加」 — first local 08:00 after the event, once per person × event, only when
    // someone recommended (else a tablemate) is still outside the network. Local DB reads only; at most every 10 minutes.
    createPostEventAddInboxMaintenanceTask({
      resolve: async () => {
        const { createConfiguredInboxRuntime } = await import("../../notifications/inbox-record-service-factory");
        const inbox = createConfiguredInboxRuntime();
        if (!inbox) return null;
        const { readPostEventAddCandidates, postEventAddPlan, postEventAddSemanticKey } = await import("../../notifications/post-event-add-inbox");
        const { inboxNotificationId } = await import("../../notifications/inbox-record-service");
        const { INBOX_RECORD_COLLECTION } = await import("../../notifications/storage/inbox-record-repository");
        return {
          candidates: (now: string) => readPostEventAddCandidates(inbox.client, inbox.workspaceId, now),
          existing: async (candidates) => {
            const ids = new Map(candidates.map((c) => [inboxNotificationId(c.actorId, postEventAddSemanticKey(c.eventId)), `${c.actorId}\u0000${c.eventId}`]));
            const found = await inbox.client.query<{ record_id: string }>(
              `select record_id from orbit_records where workspace_id=$1 and collection_name=$2 and record_id=any($3::text[])`,
              [inbox.workspaceId, INBOX_RECORD_COLLECTION, [...ids.keys()]],
            );
            return new Set(found.rows.flatMap((row) => { const key = ids.get(row.record_id); return key ? [key] : []; }));
          },
          evaluate: async (candidate) => {
            const { readVenueRecordLive } = await import("../../events/journey/venue-record-live");
            const { recordListQuery } = await import("../../events/journey/venue-record-reader");
            try {
              return postEventAddPlan(await readVenueRecordLive(candidate.actorId, candidate.eventId, recordListQuery.parse({ context: "1", limit: "1" }), "ja"));
            } catch (error) {
              if ((error as { code?: unknown })?.code === "NOT_FOUND") return null;
              throw error;
            }
          },
          write: (notification) => inbox.service.upsert(notification),
        };
      },
    }),
    // R17 (host/DESIGN.md §2.10, §2.2): fixed-template host notices (outbox → inbox + mail, non-production mail redirected) and
    // the 30-day auto-archive of host-created events (hourly).
    createHostNoticeMaintenanceTask(),
    createHostArchiveMaintenanceTask(),
    createHostMatchingUsageMaintenanceTask(),
    // agent-design AG15: scheduled rules of every account, their pending inbox deliveries and one-off timers (due index).
    createAutomationDispatchMaintenanceTask(),
    // Monitoring O2/O3: daily read-cost rollup, Neon reconciliation, retention
    // and admin alerts. Days already final are skipped, so heartbeat passes are cheap.
    createReadCostMaintenanceTask({ env }),
  ];
}
