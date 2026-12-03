/**
 * The functions the model may call (tool-use rewrite r0): their JSON schemas and the code behind each. `ask_user` and
 * `reply` end the turn and are handled by the loop (tools/loop.ts).
 */
import { getAccount, listCardScans, listMemories, listPlans, listRules, readInbox } from "./account";
import { aboutPerson, agenda, peopleSummary, searchRecords } from "./combined";
import { findPeople, listContacts } from "./contacts";
import { myContext } from "./context";
import { listMyEvents, searchEvents } from "./events";
import type { ToolSpec } from "./model";
import { listInteractions, listNotes, listSchedule, listTodos, type Args } from "./records";
import type { ToolTurn } from "./turn";
import { VOCABULARY_WORDS } from "../web/vocabulary";
import { webFetch, webSearch } from "./web";
import { proposeContact, proposeMemoryOrRule, proposeNote, proposeSchedule, proposeTodo, proposeUndo } from "./writes";
import { eventBrief } from "./event-brief";
import { howConnected } from "./how-connected";
import { needsAndOffers } from "./needs-offers";
import { openMatters } from "./open-matters";
import { OPP_TOOLS } from "./opp-text";
import { peopleForGoal } from "./people-for-goal";
import { relationshipReview } from "./relationship-review";

type Schema = Record<string, unknown>;
const s = (type: string, description?: string, extra: Schema = {}): Schema => ({ type, ...(description ? { description } : {}), ...extra });
const day = (description: string) => s("string", `${description} (YYYY-MM-DD in the user's time zone, or an ISO time)`);
const refs = (description: string) => s("array", description, { items: s("string") });
/** v3 exit: page sizes by record size (contacts ≤ 30, notes ≤ 15, others ≤ 50), so a page rarely has to be cut. */
const pagingUpTo = (max: number, fallback = 20) => ({
  count_only: s("boolean", "true: return only the exact total (and groups), no items"),
  cursor: s("string", "next_cursor of the previous call, to read the next page"),
  limit: s("integer", `items per page, 1–${max} (default ${Math.min(fallback, max)})`),
});
const paging = pagingUpTo(50);

function fn(name: string, description: string, properties: Schema, required: string[] = []): ToolSpec {
  return { function: { description, name, parameters: { properties, required, type: "object" } }, type: "function" };
}

export const READ_TOOLS: ToolSpec[] = [
  fn("people_summary", "Several people in one call (up to 12 contact refs): per person company, title, place, industry, relationship tier, last contact (a note or an interaction, with its date), the newest note's gist and open to-dos. Use it instead of calling about_person person by person when a question weighs several people (a shortlist, who to meet or ask, who is going cold); about_person for one person's whole picture.", { refs: refs("contact refs (from find_people / list_contacts / search_records / list_plans), up to 12") }, ["refs"]),
  fn("about_person", "Everything the records say about ONE person in one call: profile (company, title, place, the notes field), last contact (a note or an interaction), notes linked to them and notes that name them (count + newest 5), recent interactions, open and recently done to-dos, upcoming schedule items, likely duplicate contacts (a same name at another company is another person). Use it for any question about a person. A name instead of a ref is looked up first.", { context: s("string", "with a name: other details the user gave (company, role, place)"), ref: s("string", "the contact's ref (from find_people / list_contacts), or the person's name as the user said it") }, ["ref"]),
  fn("agenda", "What is on in a window, in one call: schedule items (repeats expanded), the user's registered / private / attended events, open to-dos due or planned in it, the overdue count and clashes; free_slots adds the free time between them. Use it for any question about a day, a week or 'what do I have / am I free'. Only the window given is read: without to, the from day alone (today when neither is given); pass to for a longer window.", { free_slots: s("boolean", "also give the free slots per day (within working hours)"), from: day("window start"), min_minutes: s("integer", "with free_slots: shortest free slot, default 30"), to: day("window end (inclusive day)"), working_hours: s("string", "with free_slots: HH:MM-HH:MM, default 09:00-18:00") }),
  fn("search_records", "One word search over all the user's records: contacts (name, company, title, tags, place, notes field), notes, to-dos (open and done), schedule and the user's own events (registered, private, attended). Only matching records are read. Per kind the exact total and the first few. Public platform events are searched too only when kinds includes events or the user asks about events. Use it for a topic, company, project or place.", { kinds: s("array", "only these kinds: contacts | notes | todos | schedule | events (default all)", { items: s("string") }), text: s("string", "the word(s) as the user said them") }, ["text"]),
  fn("find_people", "Find which saved contact(s) the user means by a name, nickname, surname + title, reading (pinyin / romaji / kana), another name or reading written in the contact's notes, a company or a title alone, or a phone number / e-mail the user typed (compared in code; only who it is comes back). Returns found (one person + why + related: counts of notes, open to-dos, upcoming) | candidates (with evidence: newest note, open to-do, company, place) | not_found. Never invents a person.", { context: s("string", "other details the user gave about the person (company, where met, role, place)"), exclude: refs("contact refs to leave out — for 'the other one / 另一个 / もう一人': the person(s) just shown"), phone_or_email: s("string", "a phone number or e-mail address the user typed, to find whose it is"), said: s("string", "the user's own words for the person, e.g. 小林, 田中さん, the Acme CTO") }),
  fn("list_contacts", "List / count / group the user's contacts with filters. Exact total. Use count_only or group_by for 'how many', 'which company has most' and per-place / per-industry counts. Items show place and industry when saved; a count of 20 or fewer also names them (few_items).", {
    added_from: day("added on or after"), added_to: day("added on or before"), company: s("string", "company name contains"), group_by: s("string", "company | tier | source | stage | month_added | location (city / place) | industry | has_company | has_email; key (none) = not filled in"),
    has_company: s("boolean", "a company is saved (false: none is)"), has_email: s("boolean", "an e-mail is on file (the address is never shown)"), has_phone: s("boolean", "a phone number is on file (the number is never shown)"),
    has_open_todos: s("boolean", "has open to-dos about them"), in_ids: refs("only these contact refs (to filter inside an earlier list)"), industry: s("string", "words in their saved industry"), location: s("string", "where they are: a city / place / country as the user said it"),
    last_interaction_after: day("last recorded interaction on or after"), last_interaction_before: day("last recorded interaction before (people never interacted are NOT included; see no_interaction_since)"),
    met_at_event: s("string", "an event ref, or 'any': on a note linked to that event"), never_interacted: s("boolean", "no interaction ever recorded"),
    no_interaction_since: day("no interaction recorded since (includes never interacted)"),
    sort: s("string", "name | added_newest | added_oldest | last_interaction_newest | last_interaction_oldest | open_todos | interactions_most (most recorded interactions) | interactions_dropped (fewer interactions in the last 90 days than in the 90 before: cooling off) | interactions_grew"),
    source: s("array", "how they were added: business_card_ocr, qr_scan, manual, event_import, external_contacts, referral", { items: s("string") }),
    stage: s("array", "e.g. captured (saved but not reviewed), active", { items: s("string") }), text: s("string", "words in name, company, title, tags, place or the notes field"),
    tier: s("array", "relationship tier: core, active, new, dormant, unassessed", { items: s("string") }), ...pagingUpTo(30),
  }),
  fn("list_notes", "The user's notes (memos). Filters: person, event, words, when written. Exact total. For a whole history (整个来往 / これまでの全部 / everything with someone) use whole_history: code reads page after page in time order as far as one result holds and says how many of the total it read.", { contact: s("string", "contact ref: notes linked to this person"), event: s("string", "event ref"), from: day("written on or after"), in_ids: refs("only these memo refs"), order: s("string", "newest (default; oldest with whole_history) | oldest"), text: s("string", "words in title or body"), to: day("written on or before"), whole_history: s("boolean", "true: read in time order as far as one result holds (short bodies), not one page"), ...pagingUpTo(15) }),
  fn("list_interactions", "Recorded interactions (notes that record meeting / calling / messaging someone), by when they happened. Exact total.", { channel: s("string", "phone | meeting | message | email | other"), contact: s("string", "contact ref: interactions with this person"), from: day("happened on or after"), in_ids: refs("only these memo refs"), order: s("string", "newest (default) | oldest"), to: day("happened on or before"), ...pagingUpTo(15) }),
  fn("list_todos", "The user's to-dos. status open (default) | completed | all. due = deadline; planned_day = the day the user plans to do it (not a deadline). Exact total. A window that holds today also returns today's schedule and open to-dos due in the next 3 days.", { contact: s("string", "contact ref: to-dos about this person"), due_from: day("due or planned on or after"), due_to: day("due or planned on or before"), in_ids: refs("only these to-do refs"), overdue: s("boolean", "due or planned day already passed"), sort: s("string", "due (default, soonest first) | newest | oldest"), status: s("string", "open | completed | all"), text: s("string", "words in title or notes"), ...paging }),
  fn("list_schedule", "The user's schedule items in a window, repeating items expanded into each occurrence (moved / cancelled ones applied). Default window: today + 30 days.", { contact: s("string", "contact ref"), from: day("window start"), in_ids: refs("only these schedule refs"), text: s("string", "words in title, notes, place"), to: day("window end (inclusive day)"), ...paging }),
  fn("list_my_events", "The user's own events: registered platform events, private events, «我去过» attended notes.", { from: day("starting on or after"), in_ids: refs("only these event refs (to read one event again)"), text: s("string", "words in title / place / note"), to: day("starting on or before"), which: s("string", "registered | private | attended | all (default)"), ...paging }),
  fn("search_events", "Public platform events (the catalog). Default from now on (events with no date yet included). Returns the user's saved event preferences too, so you can rank by them. When nothing matches, say so and offer a web search in one sentence (要不要上网找找？ / Webで探しましょうか？ / want me to look on the web?) — do not search the web unless the user asks.", { free_only: s("boolean"), from: day("starting on or after"), in_ids: refs("only these event refs, whatever their date (to read one event again)"), include_past: s("boolean"), text: s("string", "topic or place words (any word matches)"), to: day("starting on or before"), ...paging }),
  fn("read_inbox", "Notifications in the user's Orbit inbox, newest first, with the unread total.", { limit: s("integer"), unread_only: s("boolean") }),
  fn("my_context", "The user's own profile card (name, company, title, what they focus on, offer and seek) and every saved memory entry in effect today (with refs), plus the memory switches.", {}),
  fn("get_account", "The user's plan tier and this month's AI usage and limits, notification switches, memory switches, web search switch.", {}),
  fn("list_plans", "The user's plans (我的计划): goal, status, progress score, how many people talked to and who (recent); for an active plan also its steps and its network needs (the kinds of people it needs: who, keywords to recognise them, how many, and per need who was already talked to, intro routes and suggested candidates). Use it for any question about a goal, a plan or which kinds of people are missing.", {}),
  fn("list_card_scans", "Business-card scans: each batch with what its cards say (name, company, title; never contact methods) and how many wait for review, plus how many contacts were already saved from a scan and not reviewed yet.", {}),
  fn("list_memories", "What the user asked Orbit to remember (saved memory entries) and the memory switches.", { applies_to: s("string", "omit (or all) for every entry; or only the entries used for one task: event.recommend | contact.recommend | memo.summarize | todo.plan | schedule.plan") }),
  fn("list_rules", "The user's scheduled tasks (recurring checks Orbit runs).", {}),
  // v5b (arm B): the six opportunity data functions, for reviews and plans across the network (opp-text.ts holds their words)
  ...OPP_TOOLS,
  fn("web_search", `Search the public web. Every word must be the user's own words in this conversation (as they wrote them) or a search word (${[...VOCABULARY_WORDS].join(", ")}); never a person's name or text found only in the user's records, nothing private (a phone number or e-mail address the user typed in this conversation may be searched as typed; stored ones never). A company name found only on the user's contacts is not sent until the user OKs the exact query: call web_search with it and code shows the user the exact query and asks (do not ask about it yourself). For a person in the user's records, search their company (with a search word such as role or official site), not their name. At most 2 per turn.`, { query: s("string") }, ["query"]),
  fn("web_fetch", "Open one web page: a URL the user wrote or one a search of this turn returned. At most 2 per turn.", { url: s("string") }, ["url"]),
];

/** v3 cards: how an item relates to the card still waiting from an earlier turn (tools/cards.ts places it). */
const PLACEMENT: Schema = {
  adds: s("boolean", "true: an extra item beside the waiting card's items"),
  replaces: s("integer", "with revises: which item of the waiting card (its number) when it has several"),
  revises: s("string", "pending_card: this changes an item of the card still waiting for confirmation (the user corrects or changes it)"),
};
const ops = (description: string, item: Schema) => ({ ops: s("array", description, { items: { additionalProperties: false, properties: { ...item, ...PLACEMENT }, type: "object" } }) });

/** v2 core: a write function's arguments are closed (unsupported arguments are an error, see writes.ts onlyKeys). */
const closed = (tool: ToolSpec): ToolSpec => ({ ...tool, function: { ...tool.function, parameters: { ...tool.function.parameters, additionalProperties: false } } });

export const WRITE_TOOLS: ToolSpec[] = ([
  fn("propose_todo", "Propose to-do changes for the confirmation card (nothing is written until the user presses confirm).", ops("one or more operations", { action: s("string", "create | update | complete | reopen | delete"), due: s("string", "deadline 'YYYY-MM-DD HH:MM' or YYYY-MM-DD (null to clear)"), field_named_by_user: s("boolean", "moving a date of a to-do that has both a planned day and a deadline: true only when the user's own words say which of the two"), not_duplicate: s("boolean", "create only: true when an open to-do that looks the same was shown and the user wants another one anyway"), people: refs("contact refs the to-do is about (create only)"), planned_day: s("string", "day to do it, YYYY-MM-DD (null to clear)"), ref: s("string", "the to-do's ref (not for create)"), title: s("string"), when_words: s("string", "with a date: the user's own words for it, copied as written (周五 / 周五前 / 金曜まで / by Friday). Code puts the date in due when they say a deadline (前 / まで / by / before / 截止), otherwise in planned_day; give the date in either field") }), ["ops"]),
  fn("propose_note", "Propose new notes for the confirmation card. Use interaction when the user actually met / called / messaged someone.", ops("one or more notes", { body: s("string", "the user's own words"), interaction: { additionalProperties: false, properties: { channel: s("string", "phone | meeting | message | email | other"), day: s("string", "YYYY-MM-DD"), direction: s("string", "incoming | outgoing | mutual"), people: refs("contact refs actually met / called") }, type: "object" }, people: refs("contact refs the note is about"), title: s("string") }), ["ops"]),
  fn("propose_schedule", "Propose schedule items or private events for the confirmation card.", ops("one or more operations", { action: s("string", "create | update | delete"), all_day: s("boolean"), ends: s("string", "'YYYY-MM-DD HH:MM'"), kind: s("string", "schedule (default) | private_event"), location: s("string", "private events only"), occurrence_day: s("string", "YYYY-MM-DD, for one occurrence of a repeating item"), people: refs("contact refs (new schedule items only)"), ref: s("string", "the item's ref (not for create)"), scope: s("string", "this_occurrence | whole_series (repeating items)"), starts: s("string", "'YYYY-MM-DD HH:MM' (or YYYY-MM-DD with all_day)"), title: s("string") }), ["ops"]),
  fn("propose_contact", "Propose contact changes for the confirmation card.", ops("one or more operations", { action: s("string", "create | update | delete"), company: s("string"), email: s("string", "only when the user typed it"), name: s("string"), phone: s("string", "only when the user typed it"), ref: s("string", "the contact's ref (not for create)"), title: s("string", "job title"), user_said_new: s("boolean", "create only: true when the user's own words say this is a different / new person than a saved contact with the same name") }), ["ops"]),
  fn("propose_memory_or_rule", "Propose saving / changing / forgetting a memory entry, or pausing / resuming / cancelling a scheduled task, for the confirmation card.", ops("one or more operations", { action: s("string", "remember | change_memory | forget | pause_rule | resume_rule | cancel_rule"), applies_to: refs("all | event.recommend | contact.recommend | memo.summarize | todo.plan | schedule.plan"), category: s("string", "identity | goal | preference | constraint"), content: s("string"), ref: s("string", "memory: or rule: ref (not for remember)") }), ["ops"]),
  fn("propose_undo", "Propose undoing a confirmed card of this conversation (the last one by default), as a new confirmation card.", { card: s("string", "the card's request id from the conversation state (optional)") }),
] as ToolSpec[]).map(closed);

const QUESTION_OPTIONS = s("array", "2–5 options", { items: { properties: { id: s("string", "for a plain choice: the key a function gave for it (e.g. in held options), if any"), label: s("string"), ref: s("string", "a record ref returned this turn") }, required: ["label"], type: "object" } });

export const ASK_USER: ToolSpec = fn("ask_user", "Ask the user one short question and end the turn, when nothing can be answered or done without the answer (no card this turn). When part of the message can be answered or done now, use reply with ask instead. Options are records returned by a function this turn (give their ref) or plain choices.", { options: QUESTION_OPTIONS, question: s("string") }, ["question"]);

/**
 * v3 exit (R7): the model writes the answer and names the records it talks about; code lays it out (the lead sentence
 * first, the records as cards, web sources) — see buildReply in loop.ts.
 */
export const REPLY: ToolSpec = fn("reply", "Give the final answer and end the turn, in the user's language. Code lays it out: the first sentence of text as the conclusion, the records in refs as cards under it.", {
  text: s("string", "the answer in plain sentences: the first sentence answers the question directly; then short paragraphs, or lines starting with \"- \" for separate points. No refs, ids or Markdown."),
  refs: refs("refs of the records the answer talks about (returned by functions in this conversation), each once; they become cards — do not repeat their titles and times line by line in text"),
  language: s("string", "zh | ja | en — the language of the user's message"),
  ask: { anyOf: [s("string", "the question"), { properties: { kind: s("string", "clarify: the request has two or more readings or targets that lead to different answers or actions, and you ask which (one option per reading) | offer: more help the user did not ask for (said as a sentence, nothing waits)"), options: QUESTION_OPTIONS, question: s("string") }, required: ["question", "kind"], type: "object" }], description: "optional: ONE question about a part you could not settle (a choice the user must make), asked after the answer — not an offer of more help (write that in text). Items already proposed stay on the card; do not propose an item that depends on this question." },
}, ["language", "text"]);

type Handler = (turn: ToolTurn, args: Args) => Promise<unknown>;

export const HANDLERS: Record<string, Handler> = {
  about_person: aboutPerson, agenda, find_people: findPeople, get_account: getAccount, my_context: myContext, search_records: searchRecords,
  list_card_scans: listCardScans, list_contacts: listContacts, list_interactions: listInteractions, list_memories: listMemories,
  list_my_events: listMyEvents, list_notes: listNotes, list_plans: listPlans, people_summary: peopleSummary, list_rules: listRules, list_schedule: listSchedule,
  list_todos: listTodos, propose_contact: proposeContact, propose_memory_or_rule: proposeMemoryOrRule, propose_note: proposeNote,
  propose_schedule: proposeSchedule, propose_todo: proposeTodo, propose_undo: proposeUndo, read_inbox: readInbox, search_events: searchEvents,
  web_fetch: webFetch, web_search: webSearch,
  // v5b (arm B)
  event_brief: eventBrief, how_connected: howConnected, needs_and_offers: needsAndOffers, open_matters: openMatters, people_for_goal: peopleForGoal, relationship_review: relationshipReview,
};

/*
 * v2 core: no staged exposure. Every read, account and write function is offered from the first call and the list is
 * the same on every call of a turn (the tools + system prefix stays byte-stable, so prompt caching holds; a list that
 * changes mid-turn re-sends the whole prefix uncached). Writes are not staged either: opening them mid-turn would
 * change the list, and what kept writes safe is not their absence but the card (nothing written before the click)
 * and the write-stage holds. A turn with a single model call offers reply alone (decided before the first call).
 */
export const TURN_TOOLS: ToolSpec[] = [...READ_TOOLS, ...WRITE_TOOLS, ASK_USER, REPLY];

export const ALL_TOOLS: ToolSpec[] = TURN_TOOLS;
