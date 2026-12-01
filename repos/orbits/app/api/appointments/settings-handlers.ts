import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveAuthenticatedApiActor, authenticatedApiActorRequiredResponse, type ResolveAuthenticatedApiActor } from "../_shared/authenticated-actor";
import { createConfiguredAppointmentService } from "../../../features/appointments/runtime";
import type { AppointmentService } from "../../../features/appointments/service";
import { configuredAppointmentSettingsReader, type createAppointmentSettingsReader } from "../../../features/appointments/settings-reader";
import { localParts, resolveLocalDateTime } from "../../../features/tasks/local-date-time";
import { success } from "../../../shared/api/envelope";
import { AppError } from "../../../shared/errors/app-error";
import { appointmentMutationErrorResponse, publicAppointment } from "./handlers";

const windowSchema = z.object({ from: z.string().datetime({ offset: true }), to: z.string().datetime({ offset: true }) })
  .refine(value => Date.parse(value.to) > Date.parse(value.from) && Date.parse(value.to) - Date.parse(value.from) <= 7 * 86_400_000);

export function createAppointmentSettingsGetHandler(deps: {
  resolveActor?: ResolveAuthenticatedApiActor;
  service?: Pick<AppointmentService, "get"> | null;
  read?: ReturnType<typeof createAppointmentSettingsReader>;
  now?: () => number;
} = {}) {
  return async (request: Request, route: { params: Promise<{ id: string }> }): Promise<Response> => {
    try {
      const actor = await (deps.resolveActor ?? resolveAuthenticatedApiActor)();
      if (!actor) return authenticatedApiActorRequiredResponse("live");
      const { id } = await route.params;
      if (!id.trim() || id.length > 256) throw new AppError("VALIDATION_ERROR", "Invalid appointment id.");
      const service = deps.service === undefined ? createConfiguredAppointmentService() : deps.service;
      if (!service) throw new AppError("SERVICE_UNAVAILABLE", "Appointment storage unavailable.");
      const appointment = await service.get({ actorId: actor.id, appointmentId: id });
      const params = new URL(request.url).searchParams;
      if ([...params.keys()].some(key => !["view", "from", "to"].includes(key) || params.getAll(key).length !== 1)) throw new AppError("VALIDATION_ERROR", "Invalid schedule window.");
      const confirmed = appointment.confirmed;
      const from = confirmed ? resolveLocalDateTime(localParts(confirmed.startsAtUtc, confirmed.timezone).date, "00:00", confirmed.timezone) ?? confirmed.startsAtUtc
        : new Date(deps.now?.() ?? Date.now()).toISOString();
      const fallback = { from, to: new Date(Date.parse(from) + 7 * 86_400_000).toISOString() };
      const window = windowSchema.safeParse(params.has("from") || params.has("to") ? { from: params.get("from"), to: params.get("to") } : fallback);
      if (!window.success) throw new AppError("VALIDATION_ERROR", "Schedule window must be within seven days.");
      const extension = await (deps.read ?? configuredAppointmentSettingsReader())(appointment, actor.id, window.data);
      return NextResponse.json(success({ ...publicAppointment(appointment, actor.id), ...extension }), { headers: { "cache-control": "private, no-store" } });
    } catch (error) { return appointmentMutationErrorResponse(error); }
  };
}
