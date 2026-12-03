/**
 * The functions the model may call (tool-use rewrite r0): their JSON schemas and the code behind each. `ask_user` and
 * `reply` end the turn and are handled by the loop (tools/loop.ts).
 */
import { getAccount, getMyProfile, listCardScans, listMemories, listPlans, listRules, readInbox } from "./account";
import { findPeople, getContact, listContacts } from "./contacts";
import { listMyEvents, searchEvents } from "./events";
import type { ToolSpec } from "./model";
import { freeTime, listInteractions, listNotes, listSchedule, listTodos, type Args } from "./records";
import type { ToolTurn } from "./turn";
import { VOCABULARY_WORDS } from "../web/vocabulary";
import { webFetch, webSearch } from "./web";
import { proposeContact, proposeMemoryOrRule, proposeNote, proposeSchedule, proposeTodo, proposeUndo } from "./writes";

type Schema = Record<string, unknown>;
const s = (type: string, description?: string, extra: Schema = {}): Schema => ({ type, ...(description ? { description } : {}), ...extra });
const day = (description: string) => s("string", `${description} (YYYY-MM-DD in the user's time zone, or an ISO time)`);
const refs = (description: string) => s("array", description, { items: s("string") });
const paging = {
  count_only: s("boolean", "true: return only the exact total (and groups), no items"),
  cursor: s("string", "next_cursor of the previous call, to read the next page"),
  limit: s("integer", "items per page, 1–50 (default 20)"),
};

function fn(name: string, description: string, properties: Schema, required: string[] = []): ToolSpec {
  return { function: { description, name, parameters: { properties, required, type: "object" } }, type: "function" };
}

export const READ_TOOLS: ToolSpec[] = [
  fn("find_people", "Find which saved contact(s) the user means by a name, nickname, surname + title, reading (pinyin / romaji / kana), or company + role. Returns result found (one person + why) | candidates (≤5, with company, title, last interaction, events met at) | not_found (close names + what would help). Never invents a person.", { context: s("string", "other details the user gave about the person (company, where met, role)"), said: s("string", "the user's own words for the person, e.g. 小林, 田中さん, the Acme CTO") }, ["said"]),
  fn("list_contacts", "List / count / group the user's contacts with filters. Exact total. Use count_only or group_by for 'how many' and 'which company has most'.", {
    added_from: day("added on or after"), added_to: day("added on or before"), company: s("string", "company name contains"), group_by: s("string", "company | tier | source | stage | month_added"),
    has_open_todos: s("boolean", "has open to-dos about them"), in_ids: refs("only these contact refs (to filter inside an earlier list)"),
    last_interaction_after: day("last recorded interaction on or after"), last_interaction_before: day("last recorded interaction before (people never interacted are NOT included; see no_interaction_since)"),
    met_at_event: s("string", "an event ref, or 'any': on a note linked to that event"), never_interacted: s("boolean", "no interaction ever recorded"),
    no_interaction_since: day("no interaction recorded since (includes never interacted)"),
    sort: s("string", "name | added_newest | added_oldest | last_interaction_newest | last_interaction_oldest | open_todos"),
    source: s("array", "how they were added: business_card_ocr, qr_scan, manual, event_import, external_contacts, referral", { items: s("string") }),
    stage: s("array", "e.g. captured (saved but not reviewed), active", { items: s("string") }), text: s("string", "words in name, company, title or tags"),
    tier: s("array", "relationship tier: core, active, new, dormant, unassessed", { items: s("string") }), ...paging,
  }),
  fn("get_contact", "One contact's profile, counts of notes and open to-dos, last interaction, tier, how they were added. Never contact methods (only has_email / has_phone).", { id: s("string", "contact ref") }, ["id"]),
  fn("list_notes", "The user's notes (memos). Filters: person, event, words, when written. Exact total.", { contact: s("string", "contact ref: notes linked to this person"), event: s("string", "event ref"), from: day("written on or after"), in_ids: refs("only these memo refs"), order: s("string", "newest (default) | oldest"), text: s("string", "words in title or body"), to: day("written on or before"), ...paging }),
  fn("list_interactions", "Recorded interactions (notes that record meeting / calling / messaging someone), by when they happened. Exact total.", { channel: s("string", "phone | meeting | message | email | other"), contact: s("string", "contact ref: interactions with this person"), from: day("happened on or after"), in_ids: refs("only these memo refs"), order: s("string", "newest (default) | oldest"), to: day("happened on or before"), ...paging }),
  fn("list_todos", "The user's to-dos. status open (default) | completed | all. Deadlines (due) and planned days. Exact total.", { contact: s("string", "contact ref: to-dos about this person"), due_from: day("due or planned on or after"), due_to: day("due or planned on or before"), in_ids: refs("only these to-do refs"), overdue: s("boolean", "due or planned day already passed"), sort: s("string", "due (default, soonest first) | newest | oldest"), status: s("string", "open | completed | all"), text: s("string", "words in title or notes"), ...paging }),
  fn("list_schedule", "The user's schedule items in a window, repeating items expanded into each occurrence (moved / cancelled ones applied). Default window: today + 30 days.", { contact: s("string", "contact ref"), from: day("window start"), in_ids: refs("only these schedule refs"), text: s("string", "words in title, notes, place"), to: day("window end (inclusive day)"), ...paging }),
  fn("free_time", "Free slots between the user's own schedule items, private events and registered events, within working hours. Other people's calendars are not visible.", { from: day("window start"), min_minutes: s("integer", "shortest free slot, default 30"), to: day("window end (inclusive day)"), working_hours: s("string", "HH:MM-HH:MM, default 09:00-18:00") }),
  fn("list_my_events", "The user's own events: registered platform events, private events, «我去过» attended notes.", { from: day("starting on or after"), text: s("string", "words in title / place / note"), to: day("starting on or before"), which: s("string", "registered | private | attended | all (default)"), ...paging }),
  fn("search_events", "Public platform events (the catalog). Default from now on. Returns the user's saved event preferences too, so you can rank by them.", { free_only: s("boolean"), from: day("starting on or after"), include_past: s("boolean"), text: s("string", "topic or place words (any word matches)"), to: day("starting on or before"), ...paging }),
  fn("read_inbox", "Notifications in the user's Orbit inbox, newest first, with the unread total.", { limit: s("integer"), unread_only: s("boolean") }),
  fn("get_my_profile", "The user's own profile card (their own name, company, title, what they offer / seek).", {}),
  fn("get_account", "The user's plan tier and this month's AI usage and limits, notification switches, memory switches, web search switch.", {}),
  fn("list_plans", "The user's plans (我的计划): goal, status, progress score, people talked to.", {}),
  fn("list_card_scans", "Business-card scans and how many cards wait for review.", {}),
  fn("list_memories", "What the user asked Orbit to remember (saved memory entries) and the memory switches.", { applies_to: s("string", "omit (or all) for every entry; or only the entries used for one task: event.recommend | contact.recommend | memo.summarize | todo.plan | schedule.plan") }),
  fn("list_rules", "The user's scheduled tasks (recurring checks Orbit runs).", {}),
  fn("web_search", `Search the public web. Every word must be the user's own words in this conversation (as they wrote them) or a search word (${[...VOCABULARY_WORDS].join(", ")}); never a person's name or text found only in the user's records, nothing private. A company name found only on the user's contacts is not sent until the user OKs the exact query (code asks them). At most 2 per turn.`, { query: s("string") }, ["query"]),
  fn("web_fetch", "Open one web page: a URL the user wrote or one a search of this turn returned. At most 2 per turn.", { url: s("string") }, ["url"]),
];

const ops = (description: string, item: Schema) => ({ ops: s("array", description, { items: { properties: item, type: "object" } }) });

export const WRITE_TOOLS: ToolSpec[] = [
  fn("propose_todo", "Propose to-do changes for the confirmation card (nothing is written until the user presses confirm).", ops("one or more operations", { action: s("string", "create | update | complete | reopen | delete"), due: s("string", "deadline 'YYYY-MM-DD HH:MM' or YYYY-MM-DD (null to clear)"), field_named_by_user: s("boolean", "moving a date of a to-do that has both a planned day and a deadline: true only when the user's own words say which of the two"), people: refs("contact refs the to-do is about"), planned_day: s("string", "day to do it, YYYY-MM-DD (null to clear)"), ref: s("string", "the to-do's ref (not for create)"), title: s("string") }), ["ops"]),
  fn("propose_note", "Propose new notes for the confirmation card. Use interaction when the user actually met / called / messaged someone.", ops("one or more notes", { body: s("string", "the user's own words"), interaction: { properties: { channel: s("string", "phone | meeting | message | email | other"), day: s("string", "YYYY-MM-DD"), direction: s("string", "incoming | outgoing | mutual"), people: refs("contact refs actually met / called") }, type: "object" }, people: refs("contact refs the note is about"), title: s("string") }), ["ops"]),
  fn("propose_schedule", "Propose schedule items or private events for the confirmation card.", ops("one or more operations", { action: s("string", "create | update | delete"), all_day: s("boolean"), ends: s("string", "'YYYY-MM-DD HH:MM'"), kind: s("string", "schedule (default) | private_event"), location: s("string"), occurrence_day: s("string", "YYYY-MM-DD, for one occurrence of a repeating item"), people: refs("contact refs"), ref: s("string", "the item's ref (not for create)"), scope: s("string", "this_occurrence | whole_series (repeating items)"), starts: s("string", "'YYYY-MM-DD HH:MM' (or YYYY-MM-DD with all_day)"), title: s("string") }), ["ops"]),
  fn("propose_contact", "Propose contact changes for the confirmation card.", ops("one or more operations", { action: s("string", "create | update | delete"), company: s("string"), email: s("string", "only when the user typed it"), name: s("string"), phone: s("string", "only when the user typed it"), ref: s("string", "the contact's ref (not for create)"), title: s("string", "job title") }), ["ops"]),
  fn("propose_memory_or_rule", "Propose saving / changing / forgetting a memory entry, or pausing / resuming / cancelling a scheduled task, for the confirmation card.", ops("one or more operations", { action: s("string", "remember | change_memory | forget | pause_rule | resume_rule | cancel_rule"), applies_to: refs("all | event.recommend | contact.recommend | memo.summarize | todo.plan | schedule.plan"), category: s("string", "identity | goal | preference | constraint"), content: s("string"), ref: s("string", "memory: or rule: ref (not for remember)") }), ["ops"]),
  fn("propose_undo", "Propose undoing a confirmed card of this conversation (the last one by default), as a new confirmation card.", { card: s("string", "the card's request id from the conversation state (optional)") }),
];

export const ASK_USER: ToolSpec = fn("ask_user", "Ask the user one short question and end the turn. Options are records returned by a function this turn (give their ref) or plain choices. Use only when you cannot go on without the answer.", { options: s("array", "2–5 options", { items: { properties: { id: s("string", "for a plain choice: the key a function gave for it (e.g. in held options), if any"), label: s("string"), ref: s("string", "a record ref returned this turn") }, required: ["label"], type: "object" } }), question: s("string") }, ["question"]);

export const REPLY: ToolSpec = fn("reply", "Give the final answer and end the turn. Write it in the user's language. Put the records you talk about as refs in a records block so the user gets cards.", {
  blocks: s("array", "the answer in order", { items: { properties: { items: s("array", "for points: [{head?, text}]", { items: { properties: { head: s("string"), text: s("string") }, type: "object" } }), refs: refs("for records: refs returned by functions this turn"), text: s("string", "for conclusion / paragraph"), type: s("string", "conclusion (first sentence, the answer itself) | paragraph | points | records") }, required: ["type"], type: "object" } }),
  language: s("string", "zh | ja | en — the language of the user's message"),
}, ["language", "blocks"]);

type Handler = (turn: ToolTurn, args: Args) => Promise<unknown>;

export const HANDLERS: Record<string, Handler> = {
  find_people: findPeople, free_time: freeTime, get_account: getAccount, get_contact: getContact, get_my_profile: getMyProfile,
  list_card_scans: listCardScans, list_contacts: listContacts, list_interactions: listInteractions, list_memories: listMemories,
  list_my_events: listMyEvents, list_notes: listNotes, list_plans: listPlans, list_rules: listRules, list_schedule: listSchedule,
  list_todos: listTodos, propose_contact: proposeContact, propose_memory_or_rule: proposeMemoryOrRule, propose_note: proposeNote,
  propose_schedule: proposeSchedule, propose_todo: proposeTodo, propose_undo: proposeUndo, read_inbox: readInbox, search_events: searchEvents,
  web_fetch: webFetch, web_search: webSearch,
};

/* ── stages (r02 s): what the model is offered on its first call, and the groups it opens when it needs them ── */

const ACCOUNT_NAMES = ["read_inbox", "get_my_profile", "get_account", "list_plans", "list_card_scans", "list_memories", "list_rules"];

/** Groups of functions not offered until the model opens them (open_tools) or calls one of them by name. */
/** The reads a change needs its refs from that stage one does not offer (forgetting a memory, pausing a scheduled task). */
const CHANGE_READ_NAMES = ["list_memories", "list_rules"];

export const TOOL_GROUPS = {
  account: READ_TOOLS.filter((tool) => ACCOUNT_NAMES.includes(tool.function.name)),
  changes: [...WRITE_TOOLS, ...READ_TOOLS.filter((tool) => CHANGE_READ_NAMES.includes(tool.function.name))],
} as const;
export type ToolGroup = keyof typeof TOOL_GROUPS;

export const OPEN_TOOLS: ToolSpec = fn("open_tools", "Open more functions for this turn; they are offered from your next step on. Reads of contacts, notes, to-dos, schedule, events and the web are already available and need nothing opened; a draft, advice or a request Orbit cannot do needs nothing opened either. You may call it in the same step as your first reads. changes = propose creating / changing / completing / deleting to-dos, notes, recorded calls and meetings, schedule items, private events, contacts, memory entries, scheduled tasks, or undoing a card — open it only when the user asks for a change now. account = the user's own profile, plan and AI usage, settings and switches, saved memory, scheduled tasks, inbox, plans (我的计划), business-card scans.", { groups: s("array", "changes | account", { items: s("string") }) }, ["groups"]);

/** The functions of the first call: the everyday reads, the web, open_tools and the two endings. */
export const STAGE_ONE_TOOLS: ToolSpec[] = [...READ_TOOLS.filter((tool) => !ACCOUNT_NAMES.includes(tool.function.name)), OPEN_TOOLS, ASK_USER, REPLY];

export function groupOfTool(name: string): ToolGroup | null {
  for (const [group, tools] of Object.entries(TOOL_GROUPS)) if (tools.some((tool) => tool.function.name === name)) return group as ToolGroup;
  return null;
}

/** The functions offered on a call, given the groups opened so far (the order keeps the first call's prefix stable). */
export function offeredTools(open: ReadonlySet<ToolGroup>): ToolSpec[] {
  const extra = [...new Set((Object.keys(TOOL_GROUPS) as ToolGroup[]).filter((group) => open.has(group)).flatMap((group) => TOOL_GROUPS[group]))];
  return [...STAGE_ONE_TOOLS.slice(0, -2), ...extra, ASK_USER, REPLY];
}

export const ALL_TOOLS: ToolSpec[] = [...READ_TOOLS, ...WRITE_TOOLS, OPEN_TOOLS, ASK_USER, REPLY];
