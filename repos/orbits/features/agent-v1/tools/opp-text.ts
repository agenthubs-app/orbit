/**
 * v5b (round 2, arms B and C): the words of the six opportunity data functions in ONE place — each function's tool
 * description, its parameters and the `note` its result carries (the points the answer must keep). Arm B offers these
 * specs to the main model (registry.ts); arm C reuses the same descriptions and notes in its scenario sub-agents'
 * prompts, so both arms read exactly the same text. Code only — no model call here.
 */
import type { ToolSpec } from "./model";

type Schema = Record<string, unknown>;
const s = (type: string, description?: string, extra: Schema = {}): Schema => ({ type, ...(description ? { description } : {}), ...extra });
const day = (description: string) => s("string", `${description} (YYYY-MM-DD in the user's time zone)`);
const words = (description: string) => s("array", description, { items: s("string") });

function fn(name: string, description: string, properties: Schema, required: string[] = []): ToolSpec {
  return { function: { description, name, parameters: { properties, required, type: "object" } }, type: "function" };
}

/** Said in every description: what the six are for, and what they are not for (a lookup stays with the lookup functions). */
const SCOPE = "Only for a review or a plan across the user's network (盘点 / 体检 / 理一遍 / 该找谁 / 振り返り / 整理 / review / plan) — never for a question about one named person, one record, one day or a simple lookup (use about_person, find_people, agenda, search_records, list_* for those).";

export const OPP_DESCRIPTIONS = {
  event_brief: `Before or after an event, in one call: the event(s) (the user's registered / private / attended events and, for a date window, public catalog events in it), clashes on that day with the user's schedule and other events, notes that link the event, name it or name its date (11/27, 11月27日, Nov 27…), the people on those notes, notes on the event's topic; after it also contacts and card scans added within 3 days, to-dos made since and which plan needs they could fill. Only the user's own records (never a sign-up list). ${SCOPE}`,
  how_connected: "How the user came to know people and companies, in one call: for a person their earliest notes, how they were added, the event where they met, other contacts on those first notes and every sentence that says who introduced whom (介绍 / 引荐 / introduced / 紹介); for a company each person there with title, interactions, last contact, open items and cards waiting for review. Up to 6 targets at once. " + SCOPE,
  needs_and_offers: `Who is looking for what and who has what to offer, from the user's notes: sentences with a need (在找 / 想要 / looking for / 探している …) or an offer (能提供 / 还剩额度 / can offer / 紹介できる …), grouped by person with the note they came from, and the words that appear on both sides (possible matches). You pair people; only pair two when both sides have a sentence. ${SCOPE}`,
  open_matters: `Everything in progress, grouped by person (or company), in one call: open to-dos and follow-ups (days overdue, or days left when due within a week), upcoming schedule items, the newest notes in the window with the sentences that carry a date or a deadline / promise word (and the rest of the note), each marked as written in an incoming or outgoing contact, a promise a later done to-do settled marked settled_by; plus notes and to-dos linked to no one. Ranked by urgency (overdue, due soon, a meeting today, a promise in a note, money at stake); people beyond the size are named. An account with 30 people or fewer is given whole. Use it for "what is in progress / what is stuck / what did I promise / what is waiting on whom". ${SCOPE}`,
  people_for_goal: `People who fit a goal, ranked by code: the goal's words (and your keywords in the languages the records use) matched in each contact's title, company, industry, tags, place, notes field and notes, with the sentences around the match and each person's newest note; a word few records hold counts more than one many share; recent contact and open items count up; weaker matches are named. With a plan: per plan need the target, who was already talked to, the gap, candidates, matching cards waiting for review and matching events in the next 30 days. People already talked to for the plan are listed apart. ${SCOPE}`,
  relationship_review: `A relationship check-up of the whole network, in one call: who is cooling (no contact for since_days after earlier contact), who is one-sided (the user's messages in a row without an answer) and where the user owes something (overdue to-dos, follow-ups); per person the last contact (date, direction, which record, its text), a promise or decision still pending, days of silence, overdue items and the next meeting; the people a group leaves out are named. Importance is scored by code (the user's own tags, how often they were in touch, open items, being in a plan, your topic words). People in touch in the last 14 days or with a meeting coming are listed apart so they are not reported as neglected. ${SCOPE}`,
} as const;

export const OPP_TOOLS: ToolSpec[] = [
  fn("open_matters", OPP_DESCRIPTIONS.open_matters, {
    contact: s("string", "only this person's matters (a contact ref)"),
    from: day("notes written on or after (default 60 days ago)"),
    group_by: s("string", "person (default) | company"),
    side: s("string", "mine (what the user owes or must do) | theirs (what others owe or are waiting on) | all (default)"),
    to: day("schedule items up to (default 30 days ahead)"),
  }),
  fn("relationship_review", OPP_DESCRIPTIONS.relationship_review, {
    focus: s("string", "cooling | one_sided | owed | all (default)"),
    important_only: s("boolean", "only people code scores as important"),
    limit: s("integer", "people per group, 1–12 (default 8)"),
    since_days: s("integer", "silent at least this many days counts as cooling (default 90)"),
    topic: words("optional: words of what the user is focusing on (e.g. 柴烧, tea ware, 茶道具); people whose records mention them rank first"),
  }),
  fn("event_brief", OPP_DESCRIPTIONS.event_brief, {
    event: s("string", "an event ref, or words of the event's name as the user said them"),
    from: day("window start (when no event is named: default today before, 14 days ago after)"),
    phase: s("string", "before (default) | after"),
    to: day("window end (default 14 days after the start)"),
  }),
  fn("people_for_goal", OPP_DESCRIPTIONS.people_for_goal, {
    goal: s("string", "the goal in the user's words, or a plan need's name"),
    keywords: words("3–10 short words a matching record would hold, in the languages the records use (e.g. 功率器件, SiC, GaN, power device, パワーデバイス)"),
    limit: s("integer", "people, 1–20 (default 12)"),
    place: s("string", "only people in this place (city / country, any language)"),
  }, ["goal"]),
  fn("needs_and_offers", OPP_DESCRIPTIONS.needs_and_offers, {
    contact: s("string", "only this person's notes (a contact ref)"),
    limit: s("integer", "people, 1–20 (default 14)"),
    since_days: s("integer", "notes written in the last N days (default 365)"),
  }),
  fn("how_connected", OPP_DESCRIPTIONS.how_connected, {
    target: s("string", "a person (contact ref or name) or a company name"),
    targets: words("several people / companies at once (up to 6)"),
  }),
];

/** The `note` each result carries: what the answer must keep (arm C puts the same lines in the sub-agents' prompts). */
export const OPP_NOTES = {
  event_brief: "Check clashes first. Say who to see, why (the note), an opening line and an order; people only from these notes. Someone on a note who is not a saved contact: say they are not in the contacts. An older note replaced by a newer one (a cancellation) wins as the newer. After the event: rank follow-ups by weight and tie them to the plan needs when there is a plan. Never invent other attendees or the agenda.",
  how_connected: "Say only what the records say: where a first note does not say how they met, say it is not recorded (do not guess an event or an introducer). An event from last year with the same name is another event.",
  needs_and_offers: "Pair two people only when one's need and the other's offer each have a sentence here; say both sources. Same industry or city alone is not a match. Two contacts with the same name at different companies are different people; a contact entered twice is not a pair. Do not pass confidential details (terms, money, deals) from one side to the other in a draft.",
  open_matters: "Per matter say where it stands, who it waits on (the user or the other side) and the date by which something must happen; overdue ones first. A plan or a request is not a promise; a done to-do is not open. A newer note replaces an older date or decision (say which is current).",
  people_for_goal: "Rank by fit, give each person's company and the sentence that fits; adjacent fits go last with how they differ. People already counted for the plan are not new. Same name at another company is another person. Do not pad the list with people whose records do not match.",
  relationship_review: "Pick the ones that matter (importance and silence), not the whole list; per person the last contact date, its record and one concrete next step. Someone in recently_active is not neglected. A one-sided run (several messages without an answer) is a different kind than cooling. Use the newest record about a person (a move or a new role).",
} as const;

export type OppFunction = keyof typeof OPP_NOTES;
export const OPP_FUNCTION_NAMES = OPP_TOOLS.map((tool) => tool.function.name) as OppFunction[];

/** One line for the main prompt (arm B): when the six are the right read. */
export const OPP_PROMPT_LINE = "- A review or plan across the network (who is going cold, what is in progress or stuck, who fits a goal, who should meet whom, how people were met, preparing for or following up an event): one of open_matters, relationship_review, people_for_goal, needs_and_offers, how_connected, event_brief reads what the question needs in one call — use it instead of guessing search words, then read more only for what it says it left out. Never for a lookup of one person, record or day.";
