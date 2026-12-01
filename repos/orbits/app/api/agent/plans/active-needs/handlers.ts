import { NextResponse } from "next/server";
import { resolveAuthenticatedApiActor, type ResolveAuthenticatedApiActor } from "../../../_shared/authenticated-actor";
import { readActivePlanNeedsProjection } from "../../../../../features/plans/active-needs-projection";
import { failure, success } from "../../../../../shared/api/envelope";
import { AppError } from "../../../../../shared/errors/app-error";
import { createConfiguredTransactionalPostgresRuntime } from "../../../../../shared/storage/transactional-postgres";

export function createActivePlanNeedsGet(deps: {
  resolveActor?: ResolveAuthenticatedApiActor;
  runtime?: typeof createConfiguredTransactionalPostgresRuntime;
} = {}) {
  return async function GET(): Promise<Response> {
    const headers = { "cache-control": "private, no-store" };
    try {
      const actor = await (deps.resolveActor ?? resolveAuthenticatedApiActor)();
      if (!actor) return NextResponse.json(failure(new AppError("UNAUTHORIZED", "Sign in to access this resource.")), { headers, status: 401 });
      const runtime = (deps.runtime ?? createConfiguredTransactionalPostgresRuntime)();
      if (!runtime) return NextResponse.json(failure(new AppError("SERVICE_UNAVAILABLE", "Plan needs require a configured database.")), { headers, status: 503 });
      return NextResponse.json(success(await readActivePlanNeedsProjection(runtime.client, runtime.workspaceId, actor.id)), { headers });
    } catch {
      return NextResponse.json(failure(new AppError("SERVICE_UNAVAILABLE", "Plan needs are unavailable.")), { headers, status: 503 });
    }
  };
}
