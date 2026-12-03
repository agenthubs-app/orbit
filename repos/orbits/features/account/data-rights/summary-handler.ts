import { NextResponse } from "next/server";
import { resolveAuthenticatedApiActor, type ResolveAuthenticatedApiActor, authenticatedApiActorRequiredResponse } from "../../../app/api/_shared/authenticated-actor";
import { success, failure } from "../../../shared/api/envelope";
import type { AccountExportSummaryContract } from "../../../shared/contract/account";
import { AppError } from "../../../shared/errors/app-error";
import { createConfiguredTransactionalPostgresRuntime } from "../../../shared/storage/transactional-postgres";
import { createAccountExportCategoryCountReader } from "./domain-reader";

export function createAccountExportSummaryGetHandler(deps: {
  resolveActor?: ResolveAuthenticatedApiActor;
  read?: (actorId: string) => Promise<AccountExportSummaryContract>;
} = {}) {
  return async function GET(): Promise<Response> {
    try {
      const actor = await (deps.resolveActor ?? resolveAuthenticatedApiActor)();
      if (!actor) return authenticatedApiActorRequiredResponse("live");
      const runtime = deps.read ? null : createConfiguredTransactionalPostgresRuntime();
      const read = deps.read ?? (runtime ? createAccountExportCategoryCountReader({ db: runtime.client, workspaceId: runtime.workspaceId }) : null);
      if (!read) throw new Error("Export counts storage unavailable");
      return NextResponse.json(success(await read(actor.id)), { headers: { "cache-control": "private, no-store" } });
    } catch {
      return NextResponse.json(failure(new AppError("SERVICE_UNAVAILABLE", "Export counts are temporarily unavailable.")), { status: 503 });
    }
  };
}
