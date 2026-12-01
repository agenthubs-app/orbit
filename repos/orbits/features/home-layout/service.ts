import { createHash } from "node:crypto";

import { DEFAULT_HOME_LAYOUT, homeLayoutSchema, completeHomeWidgetSlots, HOME_LAYOUT_SCHEMA_VERSION, LEGACY_HOME_WIDGET_KEYS } from "../../shared/api-schema/home-layout";
import type { HomeLayoutContract, HomeLayoutUpdateInput } from "../../shared/contract/home-layout";
import type { LiveRecord, LiveRecordStoreLike } from "../../shared/storage/live-record-store";
import { createPostgresLiveRecordStore } from "../../shared/storage/postgres-live-record-store";
import type { TransactionalPostgresClient } from "../../shared/storage/transactional-postgres";

const LAYOUTS = "homeLayouts";
const MUTATIONS = "homeLayoutMutations";

export type HomeLayoutPutResult =
  | { kind: "saved"; layout: HomeLayoutContract }
  | { kind: "conflict"; current: HomeLayoutContract }
  | { kind: "mutation_reused" };

function digest(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function mutationRecordId(actorId: string, mutationId: string): string {
  return digest(["home-layout", actorId, mutationId]);
}

function record(collectionName: string, recordId: string, actorId: string, workspaceId: string,
  payload: Record<string, unknown>, at: string, createdAt = at): LiveRecord<Record<string, unknown>> {
  return {
    collectionName, createdAt, evidenceIds: [], lifecycleState: "active", payload,
    recordId, searchText: "", sourceId: `home-layout:${actorId}`, sourceType: "system",
    updatedAt: at, userId: actorId, workspaceId,
  };
}

async function readLayout(store: LiveRecordStoreLike<Record<string, unknown>>, workspaceId: string, actorId: string): Promise<HomeLayoutContract> {
  const stored = await store.getRecord({ collectionName: LAYOUTS, includeDeleted: true, recordId: actorId, userId: actorId, workspaceId });
  if (!stored) return homeLayoutSchema.parse(DEFAULT_HOME_LAYOUT);
  if (stored.lifecycleState !== "active" || stored.userId !== actorId || stored.payload.actorId !== actorId) {
    throw new Error("Home layout storage record is invalid.");
  }
  const parsed = homeLayoutSchema.safeParse(stored.payload.layout);
  if (!parsed.success) throw new Error("Home layout storage record is invalid.");
  return parsed.data;
}

/** A layout is one actor-owned orbit_record; receipts are separate durable records. */
export function createHomeLayoutService({ client, workspaceId }: { client: TransactionalPostgresClient; workspaceId: string }) {
  const readStore = createPostgresLiveRecordStore<Record<string, unknown>>({ client });
  return {
    get: (actorId: string) => readLayout(readStore, workspaceId, actorId),
    put: (actorId: string, input: HomeLayoutUpdateInput): Promise<HomeLayoutPutResult> =>
      client.transaction(async (tx) => {
        // All writes for one actor serialize, including the receipt check. Read committed
        // lets a waiter see the committed winner before checking expectedRevision.
        await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [JSON.stringify(["home-layout", workspaceId, actorId])]);
        const store = createPostgresLiveRecordStore<Record<string, unknown>>({ client: tx });
        const receiptId = mutationRecordId(actorId, input.mutationId);
        const fingerprint = digest(input);
        const prior = await store.getRecord({ collectionName: MUTATIONS, includeDeleted: true, recordId: receiptId, userId: actorId, workspaceId });
        if (prior) {
          if (prior.lifecycleState !== "active" || prior.userId !== actorId || prior.payload.actorId !== actorId || prior.payload.fingerprint !== fingerprint) {
            return { kind: "mutation_reused" };
          }
          const result = prior.payload.result;
          if (result && typeof result === "object" && "kind" in result) {
            const candidate = result as HomeLayoutPutResult;
            if (candidate.kind === "saved") { const parsed = homeLayoutSchema.safeParse(candidate.layout); if (parsed.success) return { ...candidate, layout: parsed.data }; }
            if (candidate.kind === "conflict") { const parsed = homeLayoutSchema.safeParse(candidate.current); if (parsed.success) return { ...candidate, current: parsed.data }; }
          }
          throw new Error("Home layout mutation receipt is invalid.");
        }

        const current = await readLayout(store, workspaceId, actorId);
        // Older clients cannot express the added keys or hidden flags. Apply only
        // their known-key edits and preserve the rest of the current layout.
        const surface = (name: "app" | "web") => {
          if (name === "app") return input.app;
          if (input.schemaVersion === HOME_LAYOUT_SCHEMA_VERSION) return completeHomeWidgetSlots(input[name], name);
          const incoming = input[name].filter(slot => LEGACY_HOME_WIDGET_KEYS.some(key => key === slot.key)).map(slot => ({...slot, hidden: slot.hidden ?? false}));
          const legacyEcho = current[name].filter(slot => LEGACY_HOME_WIDGET_KEYS.some(key => key === slot.key)).map(({ key, size }) => ({ key, size }));
          const echoedInput = input[name].filter(slot => LEGACY_HOME_WIDGET_KEYS.some(key => key === slot.key));
          if (echoedInput.every(slot => slot.hidden === undefined) && JSON.stringify(echoedInput) === JSON.stringify(legacyEcho)) return current[name];
          const oldVisible = current[name].filter(slot => !slot.hidden && LEGACY_HOME_WIDGET_KEYS.some(key => key === slot.key));
          if (JSON.stringify(incoming) === JSON.stringify(oldVisible)) return current[name];
          // Preserve the added keys in place, applying only the legacy subsequence.
          const ordered = [...incoming, ...current[name].filter(slot => LEGACY_HOME_WIDGET_KEYS.some(key => key === slot.key) && !incoming.some(item => item.key === slot.key)).map(slot => ({...slot, hidden: true}))];
          let next = 0;
          return current[name].map(slot => LEGACY_HOME_WIDGET_KEYS.some(key => key === slot.key) ? ordered[next++]! : slot);
        };
        const app = surface("app"), web = surface("web");
        const webChanged = JSON.stringify(web) !== JSON.stringify(current.web);
        const result: HomeLayoutPutResult = input.expectedRevision !== current.revision
          ? { kind: "conflict", current }
          : { kind: "saved", layout: {
            revision: current.revision + 1, schemaVersion: HOME_LAYOUT_SCHEMA_VERSION, app, web,
            ...((input.hintDismissedAt ?? current.hintDismissedAt) ? { hintDismissedAt: input.hintDismissedAt ?? current.hintDismissedAt } : {}),
            ...(current.webCustomizedAt || webChanged ? { webCustomizedAt: current.webCustomizedAt ?? new Date().toISOString() } : {}),
          } };
        const at = new Date().toISOString();
        if (result.kind === "saved") {
          const existing = await store.getRecord({ collectionName: LAYOUTS, includeDeleted: true, recordId: actorId, userId: actorId, workspaceId });
          await store.upsertRecord(record(LAYOUTS, actorId, actorId, workspaceId, { actorId, layout: result.layout }, at, existing?.createdAt ?? at));
        }
        await store.upsertRecord(record(MUTATIONS, receiptId, actorId, workspaceId, { actorId, fingerprint, result }, at));
        return result;
      }, { isolation: "read committed" }),
  };
}
