import { z } from "zod";

import { EVENT_AREA_ONLINE, EVENT_PRICE_FREE } from "../../../api/compute/event-score-input";
import { agendaDraftToItems, agendaItemsToDraft, blankAgendaRow } from "../../../api/compute/host-agenda";
import { normalizeHostContact } from "../../../api/compute/host-contact";
import type { EventAssessmentFacts } from "../../../api/contract/event-assessment";
import type { HostEventInput, HostEventUpdateInput, HostEventView } from "../../../api/contract/host-events";
import type { OrganizerProfile } from "../../../api/contract/organizer-profile";
import { hostAgendaInput, hostEventContactInputObject, hostEventInputObject, hostQuestionList } from "../../../api/schema/host-events";
import type { HostLanguage } from "../host-center/host-copy";
import { templateQuestions, type TemplateId } from "./host-create-templates";

export const draftSchema = z.object({
  title: z.string(), date: z.string(), start: z.string(), end: z.string(), venueName: z.string(),
  online: z.boolean(), capacity: z.string(), feeKind: hostEventInputObject.shape.feeKind,
  feeAmount: z.string(), feeUrl: z.string(), organizerProfileId: z.string(), description: z.string(),
  questions: hostQuestionList, templateId: z.enum(["mixer", "study", "roundtable"]).nullable(),
  wechatId: z.string().default(""), lineId: z.string().default(""), contactNote: z.string().default(""),
  agenda: z.array(z.object({ at: z.string(), title: z.string(), detail: z.string() })).default([blankAgendaRow()]),
});
export type EventDraft = z.output<typeof draftSchema>;
export type DraftProblem = "errName" | "errDate" | "errTime" | "errVenue" | "errFee" | "errProfile"
  | "errContact" | "errAgenda" | "errQuestion" | "errDescription";

const DAY = 24 * 60 * 60 * 1000;

export function tokyoInputs(iso: string | null | undefined) {
  const ms = Date.parse(iso ?? "");
  const local = Number.isFinite(ms) ? new Date(ms + 9 * 60 * 60 * 1000).toISOString() : "";
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

function tokyoIso(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date) || !/^\d{2}:\d{2}$/u.test(time)) return null;
  const ms = Date.parse(`${date}T${time}:00+09:00`);
  if (!Number.isFinite(ms)) return null;
  const iso = new Date(ms).toISOString();
  const roundTrip = tokyoInputs(iso);
  return roundTrip.date === date && roundTrip.time === time ? iso : null;
}

export function draftFromEvent(event: HostEventView | null, profiles: readonly OrganizerProfile[], language: HostLanguage, template?: TemplateId): EventDraft {
  const start = tokyoInputs(event?.startsAt);
  const end = tokyoInputs(event?.endsAt);
  return {
    title: event?.title ?? "", date: start.date, start: event ? start.time : "19:00", end: event ? end.time : "21:30",
    venueName: event?.venueName ?? "", online: event?.online ?? false,
    capacity: event?.capacity == null ? "" : String(event.capacity),
    feeKind: event?.feeKind ?? "free", feeAmount: event?.feeAmountYen == null ? "" : String(event.feeAmountYen), feeUrl: event?.feeUrl ?? "",
    organizerProfileId: event?.organizerProfileId ?? profiles[0]?.profileId ?? "", description: event?.description ?? "",
    questions: event ? [] : templateQuestions(template ?? "mixer", language), templateId: event ? null : template ?? null,
    wechatId: event?.contact?.wechatId ?? "", lineId: event?.contact?.lineId ?? "", contactNote: event?.contact?.note ?? "",
    agenda: event?.agenda?.length ? agendaItemsToDraft(event.agenda) : [blankAgendaRow()],
  };
}

export function draftToInput(draft: EventDraft, forPublish: boolean): { input: HostEventInput; problem: null } | { input: null; problem: DraftProblem } {
  const fail = (problem: DraftProblem) => ({ input: null, problem });
  const title = draft.title.trim();
  if (!hostEventInputObject.shape.title.safeParse(title).success) return fail("errName");
  if (!draft.date) return fail("errDate");
  const startsAt = tokyoIso(draft.date, draft.start);
  let endsAt = tokyoIso(draft.date, draft.end);
  if (!startsAt || !endsAt) return fail("errTime");
  if (endsAt <= startsAt) endsAt = new Date(Date.parse(endsAt) + DAY).toISOString();

  const venueName = draft.venueName.trim() || null;
  if ((!venueName && !draft.online) || !hostEventInputObject.shape.venueName.safeParse(venueName).success) return fail("errVenue");
  const amount = draft.feeAmount.trim() ? Number(draft.feeAmount.replace(/[,，¥￥\s]/gu, "")) : null;
  const feeUrl = draft.feeKind === "external_link" ? draft.feeUrl.trim() : null;
  const capacity = draft.capacity.trim() ? Number(draft.capacity) : null;
  if ((amount !== null && (!Number.isInteger(amount) || amount < 0)) || (draft.feeKind === "amount" && !amount)
      || (feeUrl !== null && !/^https:\/\/\S+$/u.test(feeUrl))
      || !hostEventInputObject.shape.feeAmountYen.safeParse(amount).success
      || !hostEventInputObject.shape.feeUrl.safeParse(feeUrl).success
      || !hostEventInputObject.shape.capacity.safeParse(capacity).success) return fail("errFee");
  if (!draft.organizerProfileId) return fail("errProfile");

  const questions = draft.questions.map(question => ({
    ...question, prompt: question.prompt.trim(),
    options: question.kind === "free" ? [] : question.options.map(option => option.trim()).filter(Boolean),
  }));
  if (questions.some(question => question.kind !== "free" && question.options.length < 2)
      || !hostQuestionList.safeParse(questions).success) return fail("errQuestion");
  const rawContact = { lineId: draft.lineId.trim() || null, note: draft.contactNote.trim() || null, wechatId: draft.wechatId.trim() || null };
  if (!hostEventContactInputObject.safeParse(rawContact).success) return fail("errContact");
  const contact = normalizeHostContact(rawContact);
  const agenda = agendaDraftToItems(draft.agenda);
  if ((forPublish && agenda.length === 0) || !hostAgendaInput.safeParse(agenda).success) return fail("errAgenda");
  const description = draft.description.trim() || null;
  if (!hostEventInputObject.shape.description.safeParse(description).success) return fail("errDescription");

  return {
    input: {
      title, startsAt, endsAt, timezone: "Asia/Tokyo", venueName, online: draft.online, capacity, description,
      feeKind: draft.feeKind, feeAmountYen: draft.feeKind === "free" || draft.feeKind === "external_link" ? null : amount,
      feeUrl, organizerProfileId: draft.organizerProfileId,
      ...(draft.templateId ? { templateId: draft.templateId } : {}), ...(questions.length ? { questions } : {}),
      ...(contact ? { contact } : {}), ...(agenda.length ? { agenda } : {}),
    },
    problem: null,
  };
}

const PATCH_FIELDS = ["title", "venueName", "online", "capacity", "feeKind", "feeAmountYen", "feeUrl", "description", "organizerProfileId"] as const;
export function changedFields(event: HostEventView, input: HostEventInput): Omit<HostEventUpdateInput, "expectedVersion"> {
  const fields: Omit<HostEventUpdateInput, "expectedVersion"> = Object.fromEntries(
    PATCH_FIELDS.filter(key => (input[key] ?? null) !== (event[key] ?? null)).map(key => [key, input[key]]),
  );
  if (Date.parse(input.startsAt) !== Date.parse(event.startsAt ?? "")) fields.startsAt = input.startsAt;
  if (Date.parse(input.endsAt) !== Date.parse(event.endsAt ?? "")) fields.endsAt = input.endsAt;
  const contact = normalizeHostContact(input.contact);
  if (JSON.stringify(contact) !== JSON.stringify(normalizeHostContact(event.contact))) fields.contact = contact;
  const agenda = agendaDraftToItems(agendaItemsToDraft(input.agenda));
  if (JSON.stringify(agenda) !== JSON.stringify(agendaDraftToItems(agendaItemsToDraft(event.agenda)))) fields.agenda = agenda;
  return fields;
}

export type ReadField = "title" | "date" | "start" | "end" | "venueName" | "feeKind";
export function importedDraft(current: EventDraft, facts: EventAssessmentFacts) {
  const start = tokyoInputs(facts.startsAt);
  const end = tokyoInputs(facts.endsAt);
  const amount = facts.price?.replace(/[^0-9]/gu, "");
  const free = facts.price === EVENT_PRICE_FREE || facts.price === "0";
  const online = facts.area === EVENT_AREA_ONLINE;
  const missing: ReadField[] = [];
  const fields: ReadField[] = [];
  const present = (field: ReadField, value: unknown) => (value ? fields : missing).push(field);
  present("title", facts.title);
  present("date", start.date);
  present("start", start.time);
  present("end", end.time);
  present("venueName", facts.venue || online);
  present("feeKind", free || Number(amount) > 0);
  const draft: EventDraft = {
    ...current, title: facts.title || current.title, date: start.date, start: start.time, end: end.time,
    venueName: facts.venue || current.venueName, online: online || current.online,
    ...(amount && Number(amount) > 0 ? { feeKind: "amount", feeAmount: amount } : free ? { feeKind: "free", feeAmount: "" } : {}),
    ...(facts.agenda?.length ? { agenda: facts.agenda.slice(0, 40).map(item => ({
      at: /^\d{2}:\d{2}$/u.test(item.at) ? item.at : tokyoInputs(item.at).time,
      title: item.title, detail: item.detail ?? "",
    })) } : {}),
  };
  return { draft, fields, missing };
}
