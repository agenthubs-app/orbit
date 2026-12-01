import { resolveAuthenticatedApiActor, type ResolveAuthenticatedApiActor } from "../../../_shared/authenticated-actor";
import { success, failure } from "../../../../../shared/api/envelope";
import { AppError } from "../../../../../shared/errors/app-error";
import { createConfiguredTransactionalPostgresRuntime } from "../../../../../shared/storage/transactional-postgres";
import { readAccountDeletionSummary } from "../../../../../features/account/data-rights/deletion-summary";
import type { AccountDeletionSummaryContract } from "../../../../../shared/contract/account-deletion-summary";

export function createAccountDeletionSummaryGetHandler(deps: {
  resolveActor?: ResolveAuthenticatedApiActor;
  read?: (actorId: string, userId: string) => Promise<AccountDeletionSummaryContract>;
} = {}) {
  return async function GET(): Promise<Response> {
    const headers = { "cache-control": "no-store" };
    try {
      const actor = await (deps.resolveActor ?? resolveAuthenticatedApiActor)();
      if (!actor) return Response.json(failure(new AppError("UNAUTHORIZED", "Sign in to view account data.")), { status: 401, headers });
      const runtime = deps.read ? null : createConfiguredTransactionalPostgresRuntime();
      if (!deps.read && !runtime) return Response.json(failure(new AppError("SERVICE_UNAVAILABLE", "Account summary is unavailable.")), { status: 503, headers });
      const data = deps.read ? await deps.read(actor.id, actor.userId ?? actor.id) : await readAccountDeletionSummary({
        db: runtime!.client, workspaceId: runtime!.workspaceId, actorId: actor.id, integrationUserId: actor.userId ?? actor.id,
      });
      return Response.json(success(data), { headers });
    } catch (error) { return Response.json(failure(error), { status: 500, headers }); }
  };
}
