import { NextResponse } from "next/server";

import {
  failure,
  runtimeBoundaryHeaders,
  success,
} from "../../../../shared/api/envelope";
import { resolveFeatureMode } from "../../../../shared/config/feature-mode";
import { AppError, getHttpStatusForAppErrorCode } from "../../../../shared/errors/app-error";
import {
  ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS,
  type AccountRecommendationBasisPreferenceService,
} from "../../../../features/account-recommendation-basis/contract";
import { createConfiguredAccountRecommendationBasisPreferenceService } from "../../../../features/account-recommendation-basis/service-factory";
import {
  authenticatedApiActorRequiredResponse,
  resolveAuthenticatedApiActor,
  type ResolveAuthenticatedApiActor,
} from "../../_shared/authenticated-actor";

export interface AccountRecommendationBasisPreferenceRouteDependencies {
  createService?: () => AccountRecommendationBasisPreferenceService | null;
  resolveActor?: ResolveAuthenticatedApiActor;
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? body as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

function serviceUnavailable(mode: ReturnType<typeof resolveFeatureMode>): Response {
  const definition = ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS.RECOMMENDATION_BASIS_PREFERENCE_STORE_UNCONFIGURED;
  return NextResponse.json(
    failure(new AppError(definition.appCode, definition.message)),
    {
      headers: runtimeBoundaryHeaders(mode),
      status: getHttpStatusForAppErrorCode(definition.appCode),
    },
  );
}

function resultResponse(
  request: Request,
  result: Awaited<ReturnType<AccountRecommendationBasisPreferenceService["read"]>>
    | Awaited<ReturnType<AccountRecommendationBasisPreferenceService["save"]>>,
  mode: ReturnType<typeof resolveFeatureMode>,
): Response {
  if (result.success === true) {
    const response = NextResponse.json(success(result.data), {
      headers: runtimeBoundaryHeaders(mode),
      status: 200,
    });
    return response;
  }
  return NextResponse.json(
    failure(new AppError(result.error.appCode, result.error.message)),
    {
      headers: runtimeBoundaryHeaders(mode),
      status: getHttpStatusForAppErrorCode(result.error.appCode),
    },
  );
}

export function createAccountRecommendationBasisPreferenceRouteHandlers(
  dependencies: AccountRecommendationBasisPreferenceRouteDependencies = {},
) {
  const resolveActor = dependencies.resolveActor ?? resolveAuthenticatedApiActor;
  const createService = dependencies.createService ?? createConfiguredAccountRecommendationBasisPreferenceService;
  return {
    async GET(request: Request): Promise<Response> {
      const mode = resolveFeatureMode();
      const actor = await resolveActor();
      if (!actor) return authenticatedApiActorRequiredResponse(mode);
      const service = createService();
      if (!service) return serviceUnavailable(mode);
      return resultResponse(request, await service.read({ actorId: actor.id }), mode);
    },
    async PUT(request: Request): Promise<Response> {
      const mode = resolveFeatureMode();
      const actor = await resolveActor();
      if (!actor) return authenticatedApiActorRequiredResponse(mode);
      const service = createService();
      if (!service) return serviceUnavailable(mode);
      return resultResponse(request, await service.save({
        actorId: actor.id,
        input: await readBody(request),
      }), mode);
    },
  };
}
