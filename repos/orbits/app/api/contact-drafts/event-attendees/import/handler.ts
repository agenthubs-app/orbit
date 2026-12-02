import { NextResponse } from "next/server";
import { z } from "zod";
import { importSingleEventAttendeeLive } from "../../../../../features/acquisition/single-event-attendee-import-live";
import { AppError } from "../../../../../shared/errors/app-error";

import {
  eventAttendeeImportFailureContext,
  eventAttendeeImportFailureToAppError,
  type EventAttendeeImportInput,
} from "../../../../../features/acquisition/event-attendee-contract";
import { createEventAttendeeImportServiceForActor } from "../../../../../features/acquisition/service-factory";
import {
  failure,
  runtimeBoundaryHeaders,
  success,
} from "../../../../../shared/api/envelope";
import { resolveFeatureMode } from "../../../../../shared/config/feature-mode";
import { getHttpStatusForAppErrorCode } from "../../../../../shared/errors/app-error";
import {
  authenticatedApiActorRequiredResponse,
  resolveAuthenticatedApiActor,
  type ResolveAuthenticatedApiActor,
} from "../../../_shared/authenticated-actor";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readFormText(
  formData: FormData,
  fieldName: string,
): string | undefined {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value : undefined;
}

async function readEventAttendeeImportInput(
  request: Request,
): Promise<EventAttendeeImportInput> {
  const url = new URL(request.url);
  const queryInput: EventAttendeeImportInput = {
    eventId: url.searchParams.get("eventId") ?? undefined,
    relationshipStatusFilter:
      url.searchParams.get("relationshipStatusFilter") ?? undefined,
    scenario: url.searchParams.get("scenario"),
  };
  const contentType = request.headers.get("content-type") ?? "";

  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const formData = await request.formData();

    return {
      ...queryInput,
      eventId: readFormText(formData, "eventId") ?? queryInput.eventId,
      relationshipStatusFilter:
        readFormText(formData, "relationshipStatusFilter") ??
        queryInput.relationshipStatusFilter,
    };
  }

  if (!contentType.includes("application/json")) {
    return queryInput;
  }

  const rawBody = await request.text();

  if (!rawBody.trim()) {
    return queryInput;
  }

  const parsedBody: unknown = JSON.parse(rawBody);
  const body = isRecord(parsedBody) ? parsedBody : {};

  return {
    ...queryInput,
    eventId:
      typeof body.eventId === "string" ? body.eventId : queryInput.eventId,
    relationshipStatusFilter:
      typeof body.relationshipStatusFilter === "string"
        ? body.relationshipStatusFilter
        : queryInput.relationshipStatusFilter,
  };
}

export function createEventAttendeeDraftImportPostHandler(
  resolveActor: ResolveAuthenticatedApiActor = resolveAuthenticatedApiActor,
  singleImport = importSingleEventAttendeeLive,
) {
  return async function POST(request: Request): Promise<Response> {
    const mode = resolveFeatureMode(
      process.env.ORBIT_MODULE_MODE ?? process.env.ORBIT_FEATURE_MODE,
    );
    const actor = await resolveActor();

    if (!actor) {
      return authenticatedApiActorRequiredResponse(mode);
    }

    if ((request.headers.get("content-type") ?? "").includes("application/json")) {
      const body: unknown = await request.clone().json().catch(() => null);
      if (isRecord(body) && "attendeeId" in body) {
        const input = z.object({ eventId: z.string().trim().min(1).max(500), attendeeId: z.string().trim().min(1).max(500) }).strict().safeParse(body);
        if (!input.success) return NextResponse.json(failure(new AppError("VALIDATION_ERROR", "Invalid attendee import")), { status: 400 });
        if (mode !== "live") return NextResponse.json(failure(new AppError("SERVICE_UNAVAILABLE", "Single attendee import needs live storage")), { status: 503 });
        try {
          const data = await singleImport(actor.id, input.data.eventId, input.data.attendeeId);
          return NextResponse.json(success(data), { headers: runtimeBoundaryHeaders(mode) });
        } catch (error) {
          const appError = error instanceof AppError ? error : new AppError("SERVICE_UNAVAILABLE", "Could not add attendee");
          return NextResponse.json(failure(appError), { status: getHttpStatusForAppErrorCode(appError.code) });
        }
      }
    }

    const importService = createEventAttendeeImportServiceForActor(
      actor.id,
      mode,
    );
    const result = await importService.importEventAttendees(
      await readEventAttendeeImportInput(request),
    );

    if (result.success === false) {
      const appError = eventAttendeeImportFailureToAppError(result);

      return NextResponse.json(
        failure(appError, eventAttendeeImportFailureContext(result, mode)),
        {
          headers: runtimeBoundaryHeaders(mode),
          status: getHttpStatusForAppErrorCode(appError.code),
        },
      );
    }

    return NextResponse.json(success(result.data), {
      headers: runtimeBoundaryHeaders(mode),
      status: 200,
    });
  };
}
