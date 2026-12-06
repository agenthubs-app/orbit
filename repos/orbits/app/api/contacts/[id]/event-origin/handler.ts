// 2026-12-06 人物ページ「出会ったイベント」— GET /api/contacts/[id]/event-origin（读时现算，不写库、不调 AI）。
import { NextResponse } from "next/server";

import { readContactEventOrigin, type ContactEventOriginContact, type ContactEventOriginDeps } from "../../../../../features/events/journey/contact-event-origin";
import { requestContext } from "../../../../../features/plans/v2/flow-handlers";
import { failure, success } from "../../../../../shared/api/envelope";
import { resolveFeatureMode } from "../../../../../shared/config/feature-mode";
import { AppError, getHttpStatusForAppErrorCode } from "../../../../../shared/errors/app-error";
import { authenticatedApiActorRequiredResponse, resolveAuthenticatedApiActor, type ResolveAuthenticatedApiActor } from "../../../_shared/authenticated-actor";

export interface ContactEventOriginRouteDeps {
  resolveActor?: ResolveAuthenticatedApiActor;
  /** 本人的联系人（别人的 / 已删除 = null）。 */
  readContact?: (contactId: string, actorId: string) => Promise<ContactEventOriginContact | null>;
  /** null = 没有配置数据库（示例 / 本机 mock）：回 null，不显示这张卡。 */
  journey?: () => Promise<ContactEventOriginDeps | null>;
}

async function liveReadContact(contactId: string, actorId: string): Promise<ContactEventOriginContact | null> {
  const { createConfiguredStorageBusinessCardContactWriteProvider } = await import("../../../../../features/contacts/storage/contact-write-live-record-provider");
  const provider = createConfiguredStorageBusinessCardContactWriteProvider({ recordProvider: "orbit-contact-event-origin-read" });
  return provider ? ((await provider.getContact(contactId, actorId)) as ContactEventOriginContact | null) : null;
}

async function liveJourney(): Promise<ContactEventOriginDeps | null> {
  const [{ createJourneyLivePorts }, { configuredJourneyLiveService }] = await Promise.all([import("../../../../../features/events/journey/live"), import("../../../../../features/events/journey/handlers")]);
  const ports = createJourneyLivePorts();
  const service = await configuredJourneyLiveService();
  if (!ports || !service) return null;
  return { ports, attendeeProfile: (actorId, eventId, attendeeId, language) => service.attendeeProfile(actorId, eventId, attendeeId, language) };
}

export function createContactEventOriginGetHandler(deps: ContactEventOriginRouteDeps = {}) {
  return async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
    const mode = resolveFeatureMode(process.env.ORBIT_MODULE_MODE ?? process.env.ORBIT_FEATURE_MODE);
    const actor = await (deps.resolveActor ?? resolveAuthenticatedApiActor)();
    if (!actor) return authenticatedApiActorRequiredResponse(mode);
    const headers = { "cache-control": "private, no-store" };
    const { id } = await context.params;
    const contactId = (id ?? "").trim();
    if (!contactId || contactId.length > 500) return NextResponse.json(failure(new AppError("VALIDATION_ERROR", "Contact required")), { status: 400, headers });
    if (mode !== "live" && !deps.journey) return NextResponse.json(success(null), { headers });
    try {
      const contact = await (deps.readContact ?? liveReadContact)(contactId, actor.id);
      if (!contact) return NextResponse.json(failure(new AppError("NOT_FOUND", "Contact not found")), { status: 404, headers });
      const journey = await (deps.journey ?? liveJourney)();
      if (!journey) return NextResponse.json(success(null), { headers });
      const origin = await readContactEventOrigin({ actorId: actor.id, contact, language: requestContext(request).language, ...journey });
      return NextResponse.json(success(origin), { headers });
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError("SERVICE_UNAVAILABLE", "Event origin unavailable");
      return NextResponse.json(failure(appError), { status: getHttpStatusForAppErrorCode(appError.code), headers });
    }
  };
}
