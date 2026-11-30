import { NextResponse } from "next/server";

import {
  failure,
  runtimeBoundaryHeaders,
  success,
} from "../../../../shared/api/envelope";
import { resolveFeatureMode } from "../../../../shared/config/feature-mode";
import { AppError, getHttpStatusForAppErrorCode } from "../../../../shared/errors/app-error";
import {
  ACCOUNT_APPEARANCE_PREFERENCE_ERROR_DEFINITIONS,
  type AccountAppearance,
  type AccountAppearancePreferenceService,
} from "../../../../features/account-appearance/contract";
import {
  ACCOUNT_APPEARANCE_COOKIE,
  ACCOUNT_APPEARANCE_COOKIE_MAX_AGE,
  serializeAccountAppearanceCookie,
} from "../../../../features/account-appearance/cookie";
import { createConfiguredAccountAppearancePreferenceService } from "../../../../features/account-appearance/service-factory";
import {
  authenticatedApiActorRequiredResponse,
  resolveAuthenticatedApiActor,
  type ResolveAuthenticatedApiActor,
} from "../../_shared/authenticated-actor";

export interface AccountAppearancePreferenceRouteDependencies {
  createService?: () => AccountAppearancePreferenceService | null;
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

function requestCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

function setAppearanceCookie(response: NextResponse, request: Request, appearance: AccountAppearance): void {
  response.cookies.set(ACCOUNT_APPEARANCE_COOKIE, serializeAccountAppearanceCookie(appearance), {
    maxAge: ACCOUNT_APPEARANCE_COOKIE_MAX_AGE,
    path: "/",
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
  });
}

function serviceUnavailable(mode: ReturnType<typeof resolveFeatureMode>): Response {
  const definition = ACCOUNT_APPEARANCE_PREFERENCE_ERROR_DEFINITIONS.APPEARANCE_PREFERENCE_STORE_UNCONFIGURED;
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
  result: Awaited<ReturnType<AccountAppearancePreferenceService["read"]>>
    | Awaited<ReturnType<AccountAppearancePreferenceService["save"]>>,
  mode: ReturnType<typeof resolveFeatureMode>,
): Response {
  if (result.success === true) {
    const response = NextResponse.json(success(result.data), {
      headers: runtimeBoundaryHeaders(mode),
      status: 200,
    });
    // 本机副本：首屏由根 layout 读它写 <html data-accent / data-bg>。GET 只在不一致时刷新。
    const value = serializeAccountAppearanceCookie(result.data);
    if (requestCookie(request, ACCOUNT_APPEARANCE_COOKIE) !== value) {
      setAppearanceCookie(response, request, result.data);
    }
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

export function createAccountAppearancePreferenceRouteHandlers(
  dependencies: AccountAppearancePreferenceRouteDependencies = {},
) {
  const resolveActor = dependencies.resolveActor ?? resolveAuthenticatedApiActor;
  const createService = dependencies.createService ?? createConfiguredAccountAppearancePreferenceService;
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
