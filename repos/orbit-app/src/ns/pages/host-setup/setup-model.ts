import type { HostSetupDraftInput, HostSetupQuestion, HostSetupResponse } from "../../../api/contract/host-console";
import type { HostEventContactInput, HostEventUpdateInput } from "../../../api/contract/host-events";
import { agendaDraftToItems, agendaRowChecks, type AgendaDraftRow } from "../../../api/compute/host-agenda";
import { normalizeHostContact } from "../../../api/compute/host-contact";
import { hostAgendaInput, hostEventContactInputObject } from "../../../api/schema/host-events";
import { addLibraryQuestions } from "../../../api/domain/host-question-library";
import { hostSetupDraftInputSchema } from "../../../api/schema/host-console";
import type { HostLanguage } from "../host-center/host-copy";

export type SetupDraft = { description: string; questions: readonly HostSetupQuestion[]; capacity: string };

export function setupDraftOf(setup: HostSetupResponse): SetupDraft {
  return { description: setup.description, questions: setup.questions, capacity: setup.capacity?.toString() ?? "" };
}

export function setupDraftInput(source: HostSetupResponse, draft: SetupDraft): HostSetupDraftInput | null {
  const capacity = draft.capacity.trim();
  if (capacity && !/^\d+$/u.test(capacity)) return null;
  const result = hostSetupDraftInputSchema.safeParse({
    expectedRevision: source.revision,
    description: draft.description.trim(),
    questions: draft.questions,
    capacity: capacity ? Number(capacity) : null,
    registrationClosesAt: source.registrationClosesAt,
    admissionMode: source.admissionMode,
    ...(source.wechatAutoAdmit !== undefined ? { wechatAutoAdmit: source.wechatAutoAdmit } : {}),
  });
  return result.success ? result.data : null;
}

export function addSetupQuestions(questions: readonly HostSetupQuestion[], ids: readonly string[], language: HostLanguage) {
  return addLibraryQuestions(questions, ids, language).questions;
}

type DetailsDraft =
  | { contact: HostEventContactInput }
  | { agenda: readonly AgendaDraftRow[] };

export function setupEventPatch(version: number, detail: DetailsDraft): HostEventUpdateInput | null {
  if ("contact" in detail) {
    const checked = hostEventContactInputObject.safeParse(detail.contact);
    return checked.success ? { expectedVersion: version, contact: normalizeHostContact(checked.data as HostEventContactInput) } : null;
  }
  if (!detail.agenda.length || agendaRowChecks(detail.agenda, null, null).some((row) => row.problem)) return null;
  const agenda = agendaDraftToItems(detail.agenda);
  return hostAgendaInput.safeParse(agenda).success ? { expectedVersion: version, agenda } : null;
}
