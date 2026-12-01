/**
 * Bulk records for the persona worlds (eval/worlds-p1: zh-first-v1, ja-first-v1, en-first-v1).
 * Same contract as bulk-generator.ts: a fixed seed gives the same records every time, and every count the world file
 * states in `scale` is exact. All text comes from the world file's own `bulk.templates`, so a world's language and
 * vocabulary live in its YAML, not here. Rules (read top to bottom in the YAML's `bulk` section):
 * - contacts: `count` records; `phone_only` of them carry only a name and a phone; `duplicate_pairs` are a second
 *   record of an earlier bulk person (same name and company, one with only a phone); `same_name_pairs` share a full
 *   name with an earlier bulk person at another company; `variant_pairs` are the same name in another script
 *   (traditional characters, or 斎/齋-style kanji variants) at another company; `captured` came from a business-card
 *   scan and were never reviewed (stage captured), `card_active` came from a scan and were reviewed.
 * - interactions: exactly `contacts_with` bulk contacts get at least one interaction memo; `extra` more interaction
 *   memos go to contacts in that set. No other bulk contact has an interaction.
 * - memos: `linked_plain` memos link one bulk contact without an interaction; `unlinked` memos link nobody.
 * - todos / followups / schedule / platform events / conversations: exact counts and date windows from the YAML.
 */
import { mulberry32 } from "./bulk-generator";
import type { FixtureRecord, WorldFixture } from "./world";

const DAY = 86_400_000;

class Rng {
  private readonly next: () => number;
  constructor(seed: number) {
    this.next = mulberry32(seed);
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}

interface Ctx {
  world: WorldFixture;
  bulk: Record<string, any>;
  rng: Rng;
  account: string;
  offset: string;
  out: FixtureRecord[];
}

function push(ctx: Ctx, kind: FixtureRecord["kind"], id: string, data: Record<string, unknown>, account = ctx.account): void {
  ctx.out.push({ account, data: { id, ...data }, id, kind, origin: "bulk" });
}

/** "ZC1001 到 ZC1387" → ["ZC1001", …]. */
export function idsOf(range: unknown): string[] {
  const match = String(range ?? "").match(/^([A-Z]+)(\d+)\s*到\s*([A-Z]+)(\d+)$/u);
  if (!match) throw new Error(`persona world: bad id range ${String(range)}`);
  const from = Number(match[2]);
  const to = Number(match[4]);
  return Array.from({ length: to - from + 1 }, (_, index) => `${match[1]}${String(from + index).padStart(match[2].length, "0")}`);
}

function offsetMs(offset: string): number {
  const match = offset.match(/^([+-])(\d{2}):(\d{2})$/u);
  if (!match) throw new Error(`bad utc offset ${offset}`);
  return (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) * 60_000;
}

const localDayMs = (ctx: Ctx, day: string) => Date.parse(`${day}T00:00:00${ctx.offset}`);
function dayOf(ctx: Ctx, ms: number): string {
  return new Date(ms + offsetMs(ctx.offset)).toISOString().slice(0, 10);
}
function isoAt(ctx: Ctx, ms: number): string {
  return `${new Date(ms + offsetMs(ctx.offset)).toISOString().slice(0, 19)}${ctx.offset}`;
}
/** A moment between two local days (inclusive), within working hours. */
function momentBetween(ctx: Ctx, from: string, to: string, hours: [number, number] = [9, 19]): number {
  const start = localDayMs(ctx, from);
  const days = Math.max(0, Math.round((localDayMs(ctx, to) - start) / DAY));
  return start + ctx.rng.int(0, days) * DAY + ctx.rng.int(hours[0], hours[1]) * 3_600_000 + ctx.rng.pick([0, 15, 30, 45]) * 60_000;
}
const weekday = (ctx: Ctx, ms: number) => new Date(ms + offsetMs(ctx.offset)).getUTCDay();

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/gu, (_, key: string) => values[key] ?? "");
}

interface Person {
  id: string;
  name: string;
  reading?: string;
  latin?: boolean;
}

/** A name from the pools: `{surname, given}` lists, with an optional kana reading per entry ("高橋|たかはし"). */
function makeName(ctx: Ctx, pools: Record<string, any>): Person & { id: "" } {
  const latin = pools.latin && ctx.rng.chance(Number(pools.latin.share ?? 0));
  if (latin) {
    const given = ctx.rng.pick(pools.latin.given as string[]);
    const surname = ctx.rng.pick(pools.latin.surnames as string[]);
    return { id: "", latin: true, name: `${given} ${surname}` };
  }
  const [surname, surnameReading] = String(ctx.rng.pick(pools.surnames as string[])).split("|");
  const [given, givenReading] = String(ctx.rng.pick(pools.given as string[])).split("|");
  const name = pools.order === "given_first" ? `${given}${pools.separator ?? " "}${surname}` : `${surname}${pools.separator ?? ""}${given}`;
  return { id: "", name, ...(surnameReading && givenReading ? { reading: `${surnameReading} ${givenReading}` } : {}) };
}

/** Another script of the same name (traditional characters, kanji variants), or null when no character maps. */
function variantOf(name: string, map: Record<string, string>): string | null {
  let changed = false;
  const out = [...name].map((char) => {
    if (map[char]) {
      changed = true;
      return map[char];
    }
    return char;
  }).join("");
  if (!changed) {
    for (const [from, to] of Object.entries(map)) {
      if (from.length > 1 && name.includes(from)) return name.replace(from, to);
    }
  }
  return changed ? out : null;
}

function generateContacts(ctx: Ctx): FixtureRecord[] {
  const spec = ctx.bulk.contacts;
  const ids = idsOf(spec.ids);
  if (ids.length !== Number(spec.count)) throw new Error(`contacts: ${ids.length} ids for count ${spec.count}`);
  const anchorNames = new Set(ctx.world.anchors.filter((r) => r.kind === "contact").map((r) => String(r.data.name)));
  const taken = new Set<string>(anchorNames);
  const duplicates = Number(spec.duplicate_pairs ?? 0);
  const sameName = Number(spec.same_name_pairs ?? 0);
  const variants = Number(spec.variant_pairs ?? 0);
  const phoneOnly = Number(spec.phone_only ?? 0);
  const captured = Number(spec.captured ?? 0);
  const cardActive = Number(spec.card_active ?? 0);
  const special = duplicates + sameName + variants;
  const primaryCount = ids.length - special;
  const updated = spec.updated_range as [string, string];
  const out: FixtureRecord[] = [];
  const orgFor = () => ctx.rng.pick(spec.orgs as string[]);
  const phoneOf = (index: number) => `${spec.phone_prefix}${String(index + 1).padStart(4, "0")}`;
  const emailOf = (id: string) => `${id.toLowerCase()}@${spec.email_domain ?? "bulk.example.test"}`;
  // Phone-only, captured and card-active people are taken from the primary records by fixed positions.
  const order = ctx.rng.shuffle(Array.from({ length: primaryCount }, (_, i) => i));
  const phoneOnlySet = new Set(order.slice(0, phoneOnly));
  const capturedSet = new Set(order.slice(phoneOnly, phoneOnly + captured));
  const cardActiveSet = new Set(order.slice(phoneOnly + captured, phoneOnly + captured + cardActive));
  for (let index = 0; index < primaryCount; index += 1) {
    let person = makeName(ctx, spec.names);
    for (let attempt = 0; taken.has(person.name) || (variants && variantOf(person.name, spec.variant_map ?? {}) && taken.has(variantOf(person.name, spec.variant_map ?? {})!)); attempt += 1) {
      if (attempt > 200) throw new Error("contacts: name pools too small");
      person = makeName(ctx, spec.names);
    }
    taken.add(person.name);
    const id = ids[index];
    const onlyPhone = phoneOnlySet.has(index);
    const lang = person.latin ? "latin" : "native";
    const data: Record<string, unknown> = {
      name: onlyPhone && spec.phone_only_name ? fill(String(ctx.rng.pick(spec.phone_only_name as string[])), { surname: person.name.slice(0, 1), name: person.name }) : person.name,
      phone: phoneOf(index),
      updatedAt: isoAt(ctx, momentBetween(ctx, updated[0], updated[1])),
    };
    if (!onlyPhone) {
      Object.assign(data, {
        email: emailOf(id),
        industry: ctx.rng.pick(spec.industries as string[]),
        org: orgFor(),
        region: ctx.rng.pick(spec.regions as string[]),
        role: ctx.rng.pick((lang === "latin" && spec.roles_latin ? spec.roles_latin : spec.roles) as string[]),
      });
      if (person.reading && spec.reading_note) data.notes = fill(String(spec.reading_note), { reading: person.reading });
    }
    if (capturedSet.has(index)) Object.assign(data, { source: "business_card_ocr", stage: "captured" });
    if (cardActiveSet.has(index)) Object.assign(data, { source: "business_card_ocr" });
    if (onlyPhone && data.name !== person.name) taken.add(String(data.name));
    out.push({ account: ctx.account, data: { id, ...data }, id, kind: "contact", origin: "bulk" });
  }
  // Second records and look-alikes, each pointing at an earlier primary person with a full record.
  const full = out.filter((record) => record.data.org && !record.data.stage);
  const sources = ctx.rng.shuffle(full);
  let next = primaryCount;
  let cursor = 0;
  const take = () => {
    const record = sources[cursor % sources.length];
    cursor += 1;
    return record;
  };
  for (let n = 0; n < duplicates; n += 1, next += 1) {
    const source = take();
    const id = ids[next];
    out.push({ account: ctx.account, data: { duplicateOf: source.id, id, name: source.data.name, org: source.data.org, phone: phoneOf(next), updatedAt: isoAt(ctx, momentBetween(ctx, updated[0], updated[1])) }, id, kind: "contact", origin: "bulk" });
  }
  for (let n = 0; n < sameName; n += 1, next += 1) {
    const source = take();
    const id = ids[next];
    let org = orgFor();
    while (org === source.data.org) org = orgFor();
    out.push({ account: ctx.account, data: { email: emailOf(id), id, industry: ctx.rng.pick(spec.industries as string[]), name: source.data.name, org, phone: phoneOf(next), region: ctx.rng.pick(spec.regions as string[]), role: ctx.rng.pick(spec.roles as string[]), sameNameAs: source.id, updatedAt: isoAt(ctx, momentBetween(ctx, updated[0], updated[1])) }, id, kind: "contact", origin: "bulk" });
  }
  for (let n = 0; n < variants; n += 1, next += 1) {
    let source = take();
    let variant = variantOf(String(source.data.name), spec.variant_map ?? {});
    for (let guard = 0; (!variant || taken.has(variant)) && guard < sources.length * 2; guard += 1) {
      source = take();
      variant = variantOf(String(source.data.name), spec.variant_map ?? {});
    }
    if (!variant || taken.has(variant)) throw new Error("contacts: no name has a script variant");
    taken.add(variant);
    const id = ids[next];
    out.push({ account: ctx.account, data: { email: emailOf(id), id, industry: ctx.rng.pick(spec.industries as string[]), name: variant, org: ctx.rng.pick((spec.variant_orgs ?? spec.orgs) as string[]), phone: phoneOf(next), region: ctx.rng.pick((spec.variant_regions ?? spec.regions) as string[]), role: ctx.rng.pick(spec.roles as string[]), variantOf: source.id, updatedAt: isoAt(ctx, momentBetween(ctx, updated[0], updated[1])) }, id, kind: "contact", origin: "bulk" });
  }
  ctx.out.push(...out);
  return out;
}

function generateMemos(ctx: Ctx, contacts: readonly FixtureRecord[]): void {
  const spec = ctx.bulk.memos;
  const inter = ctx.bulk.interactions;
  const templates = ctx.bulk.templates;
  const ids = idsOf(spec.ids);
  const withCount = Number(inter.contacts_with);
  const extra = Number(inter.extra);
  const linkedPlain = Number(spec.linked_plain);
  const unlinked = Number(spec.unlinked);
  if (ids.length !== withCount + extra + linkedPlain + unlinked) throw new Error(`memos: ${ids.length} ids ≠ ${withCount}+${extra}+${linkedPlain}+${unlinked}`);
  // Captured (never reviewed) cards are the last to get an interaction: the YAML says how many of them may.
  const capturedAllowed = Number(inter.captured_with ?? 0);
  const captured = ctx.rng.shuffle(contacts.filter((c) => c.data.stage === "captured"));
  const others = ctx.rng.shuffle(contacts.filter((c) => c.data.stage !== "captured"));
  const chosen = [...captured.slice(0, capturedAllowed), ...others].slice(0, withCount);
  if (chosen.length !== withCount) throw new Error(`interactions: only ${chosen.length} contacts can have one`);
  const chosenIds = new Set(chosen.map((c) => c.id));
  const range = inter.range as [string, string];
  const recent = inter.recent as { share: number; from: string } | undefined;
  let n = 0;
  const memoOf = (contact: FixtureRecord | null, interaction: boolean) => {
    const id = ids[n];
    n += 1;
    const span = recent && ctx.rng.chance(recent.share) ? [recent.from, range[1]] : range;
    const ms = momentBetween(ctx, span[0], span[1], [8, 21]);
    const name = contact ? String(contact.data.name) : "";
    const org = contact ? String(contact.data.org ?? templates.no_org ?? "") : "";
    const channel = interaction ? ctx.rng.pick(inter.channels as string[]) : null;
    const pool = interaction ? templates.interaction[channel!] : contact ? templates.linked : templates.unlinked;
    // An interaction template may start with → (I reached out) or ← (they reached out); without one the direction is drawn.
    const raw = String(ctx.rng.pick(pool as string[]));
    const marked = raw.startsWith("→") ? "outgoing" : raw.startsWith("←") ? "incoming" : null;
    const body = fill(marked ? raw.slice(1).trimStart() : raw, { name, org, topic: String(ctx.rng.pick(templates.topics as string[])) });
    const data: Record<string, unknown> = { body, contactIds: contact ? [contact.id] : [], createdAt: isoAt(ctx, ms), version: 1 };
    if (!contact && templates.unlinked_titles && ctx.rng.chance(0.6)) data.title = ctx.rng.pick(templates.unlinked_titles as string[]);
    if (interaction) {
      const direction = channel === "meeting" ? "mutual" : marked ?? ctx.rng.pick(["incoming", "outgoing"]);
      data.interaction = { actualContactIds: [contact!.id], channel, direction, occurredOn: dayOf(ctx, ms), precision: "day" };
    }
    push(ctx, "memo", id, data);
  };
  for (const contact of chosen) memoOf(contact, true);
  for (let k = 0; k < extra; k += 1) memoOf(ctx.rng.pick(chosen), true);
  const plainPool = contacts.filter((c) => !chosenIds.has(c.id) || ctx.rng.chance(0.5));
  for (let k = 0; k < linkedPlain; k += 1) memoOf(ctx.rng.pick(plainPool.length ? plainPool : contacts), false);
  for (let k = 0; k < unlinked; k += 1) memoOf(null, false);
}

function generateTodos(ctx: Ctx, contacts: readonly FixtureRecord[]): void {
  const spec = ctx.bulk.todos;
  const titles = ctx.bulk.templates.todo_titles as string[];
  const clockMs = Date.parse(ctx.world.clock);
  const people = contacts.filter((c) => c.data.org);
  const write = (id: string, kind: "todo" | "followup", status: "open" | "completed", due: "overdue" | "future" | "none" | "done") => {
    const template = ctx.rng.pick(kind === "followup" ? (ctx.bulk.templates.followup_titles as string[]) : titles);
    // A title that names someone links that person; one that names nobody links nobody.
    const contact = kind === "followup" || /\{(name|org)\}/u.test(template) ? ctx.rng.pick(people) : null;
    const data: Record<string, unknown> = { status, title: fill(template, { name: String(contact?.data.name ?? ""), org: String(contact?.data.org ?? "") }) };
    if (kind === "followup") data.contactId = contact!.id;
    else if (contact) data.relatedContactIds = [contact.id];
    if (due === "overdue") data.dueAt = `${dayOf(ctx, clockMs - ctx.rng.int(1, Number(spec.overdue_max_days ?? 14)) * DAY)}T18:00:00${ctx.offset}`;
    if (due === "future") {
      const ms = momentBetween(ctx, dayOf(ctx, clockMs + DAY), spec.future_until);
      if (ctx.rng.chance(0.5)) data.dueAt = `${dayOf(ctx, ms)}T18:00:00${ctx.offset}`;
      else data.plannedDate = dayOf(ctx, ms);
    }
    if (status === "completed") data.completedAt = isoAt(ctx, momentBetween(ctx, spec.completed_from, dayOf(ctx, clockMs - DAY)));
    data.updatedAt = data.completedAt ?? isoAt(ctx, momentBetween(ctx, dayOf(ctx, clockMs - 30 * DAY), dayOf(ctx, clockMs - DAY)));
    push(ctx, kind, id, data);
  };
  const plain = idsOf(spec.ids);
  if (plain.length !== Number(spec.count)) throw new Error("todos: id count");
  const open = Number(spec.open);
  const overdue = Number(spec.overdue);
  const undated = Number(spec.undated ?? 0);
  plain.forEach((id, index) => write(id, "todo", index < open ? "open" : "completed", index < overdue ? "overdue" : index < open - undated ? "future" : index < open ? "none" : "done"));
  if (spec.followups) {
    const fids = idsOf(spec.followups.ids);
    if (fids.length !== Number(spec.followups.count)) throw new Error("followups: id count");
    const fopen = Number(spec.followups.open);
    const foverdue = Number(spec.followups.overdue ?? 0);
    fids.forEach((id, index) => write(id, "followup", index < fopen ? "open" : "completed", index < foverdue ? "overdue" : index < fopen ? "future" : "done"));
  }
}

function generateSchedule(ctx: Ctx, contacts: readonly FixtureRecord[]): void {
  const spec = ctx.bulk.schedule;
  const ids = idsOf(spec.ids);
  const series = (spec.series ?? []) as { title: string; weekday: number; time: string; minutes: number; since: string; timeZone?: string }[];
  if (ids.length !== series.length + Number(spec.singles)) throw new Error("schedule: id count");
  series.forEach((item, index) => {
    // The first occurrence on or after `since` on that weekday.
    let ms = Date.parse(`${item.since}T${item.time}:00${item.timeZone ? spec.zone_offsets?.[item.timeZone] ?? ctx.offset : ctx.offset}`);
    while (weekday(ctx, ms) !== item.weekday) ms += DAY;
    const zoneOffset = item.timeZone ? spec.zone_offsets?.[item.timeZone] ?? ctx.offset : ctx.offset;
    const local = (value: number) => `${new Date(value + offsetMs(zoneOffset)).toISOString().slice(0, 19)}${zoneOffset}`;
    push(ctx, "schedule", ids[index], { endsAt: local(ms + item.minutes * 60_000), recurrence: { frequency: "weekly" }, startsAt: local(ms), timeZone: item.timeZone ?? ctx.world.timezone, title: item.title });
  });
  const people = contacts.filter((c) => c.data.org);
  const titles = ctx.bulk.templates.schedule_titles as string[];
  const zones = (spec.zones ?? [{ timeZone: ctx.world.timezone, offset: ctx.offset, share: 1 }]) as { timeZone: string; offset: string; share: number }[];
  const skip = new Set((spec.free_days ?? []) as string[]);
  for (let k = 0; k < Number(spec.singles); k += 1) {
    const template = ctx.rng.pick(titles);
    const contact = /\{(name|org)\}/u.test(template) ? ctx.rng.pick(people) : null;
    let roll = ctx.rng.int(0, 999) / 1000;
    const zone = zones.find((z) => (roll -= z.share) < 0) ?? zones[0];
    let ms = 0;
    do {
      ms = momentBetween({ ...ctx, offset: zone.offset }, spec.range[0], spec.range[1], [8, 18]);
    } while (skip.has(dayOf(ctx, ms)) || (spec.weekdays_only && [0, 6].includes(weekday({ ...ctx, offset: zone.offset }, ms))));
    const local = (value: number) => `${new Date(value + offsetMs(zone.offset)).toISOString().slice(0, 19)}${zone.offset}`;
    const minutes = ctx.rng.pick([30, 45, 60, 60, 90]);
    push(ctx, "schedule", ids[series.length + k], {
      ...(contact ? { contactIds: [contact.id] } : {}),
      endsAt: local(ms + minutes * 60_000),
      startsAt: local(ms),
      timeZone: zone.timeZone,
      title: fill(template, { name: String(contact?.data.name ?? ""), org: String(contact?.data.org ?? "") }),
    });
  }
}

function generatePlatformEvents(ctx: Ctx): string[] {
  const spec = ctx.bulk.platform_events;
  const ids = idsOf(spec.ids);
  if (ids.length !== Number(spec.count)) throw new Error("platform events: id count");
  const clockMs = Date.parse(ctx.world.clock);
  const pastCount = Number(spec.past ?? 0);
  const taken = new Set(ctx.world.anchors.filter((r) => r.kind === "platform_event").map((r) => String(r.data.title)));
  ids.forEach((id, index) => {
    const past = index < pastCount;
    const from = past ? spec.range[0] : dayOf(ctx, clockMs + DAY);
    const to = past ? dayOf(ctx, clockMs - DAY) : spec.range[1];
    const city = ctx.rng.pick(spec.cities as { name: string; venues: string[]; offset?: string }[]);
    // A city may give its own UTC offset, so an event starts at a local daytime hour there.
    const local = { ...ctx, offset: city.offset ?? ctx.offset };
    const ms = momentBetween(local, from, to, [9, 19]);
    let title = "";
    let topic = "";
    for (let guard = 0; !title || taken.has(title); guard += 1) {
      topic = ctx.rng.pick(spec.topics as string[]);
      title = fill(ctx.rng.pick(spec.titles as string[]), { city: city.name, topic }) + (guard > 3 ? ` ${guard}` : "");
    }
    taken.add(title);
    push(ctx, "platform_event", id, { startsAt: isoAt(local, ms), title, topics: [topic], venue: `${city.name}${spec.venue_separator ?? "·"}${ctx.rng.pick(city.venues)}`, ...(spec.fee ? { fee: ctx.rng.pick(spec.fee as string[]) } : {}) }, "platform");
  });
  return ids;
}

function generateMyEvents(ctx: Ctx, eventIds: readonly string[]): void {
  const spec = ctx.bulk.platform_events;
  const registered = Number(spec.registered ?? 0);
  const attended = Number(spec.attended ?? 0);
  const pastCount = Number(spec.past ?? 0);
  const past = eventIds.slice(0, pastCount);
  const future = eventIds.slice(pastCount);
  // Attended: past events with a «我去过» note; registered: upcoming ones.
  past.slice(0, attended).forEach((eventId, index) => {
    push(ctx, "my_event", `my:${eventId}`, { eventId, status: "attended" });
    const event = ctx.out.find((record) => record.id === eventId)!;
    push(ctx, "attendance", `${spec.attendance_prefix}${String(1001 + index)}`, { attendedOn: String(event.data.startsAt).slice(0, 10), dayParts: ["afternoon"], eventRef: { id: eventId, kind: "platform" }, selfNote: ctx.rng.pick(ctx.bulk.templates.attendance_notes as string[]), version: 1 });
  });
  future.slice(0, registered).forEach((eventId) => push(ctx, "my_event", `my:${eventId}`, { eventId, status: "registered" }));
}

function generateConversations(ctx: Ctx): void {
  const spec = ctx.bulk.conversations;
  if (!spec) return;
  const ids = idsOf(spec.ids);
  const pairs = ctx.bulk.templates.filler as [string, string][];
  const clockMs = Date.parse(ctx.world.clock);
  ids.forEach((id) => {
    const turns = ctx.rng.int(spec.turns[0], spec.turns[1]);
    const start = momentBetween(ctx, spec.from, dayOf(ctx, clockMs - 2 * DAY), [9, 21]);
    const messages = Array.from({ length: turns }).flatMap((_, turn) => {
      const [user, assistant] = ctx.rng.pick(pairs);
      return [{ at: isoAt(ctx, start + turn * 120_000), role: "user", text: user }, { at: isoAt(ctx, start + turn * 120_000 + 30_000), role: "assistant", text: assistant }];
    });
    push(ctx, "conversation", id, { lastActivityAt: messages[messages.length - 1].at, messages, startedAt: messages[0].at, title: messages[0].text.slice(0, 40) });
  });
}

/** Bulk records of a persona world (`bulk.generator: persona`). */
export function generatePersonaWorld(world: WorldFixture): FixtureRecord[] {
  const bulk = world.bulk!;
  const ctx: Ctx = { account: world.mainAccount, bulk, offset: String(bulk.utc_offset), out: [], rng: new Rng(Number(bulk.seed)), world };
  const contacts = generateContacts(ctx);
  const events = generatePlatformEvents(ctx);
  generateMyEvents(ctx, events);
  generateMemos(ctx, contacts);
  generateTodos(ctx, contacts);
  generateSchedule(ctx, contacts);
  generateConversations(ctx);
  return ctx.out;
}

export interface PersonaStats {
  byKind: Record<string, number>;
  contacts: number;
  contactsWithInteraction: number;
  interactionShare: number;
  phoneOnly: number;
  captured: number;
  unlinkedMemos: number;
  openTodos: number;
  overdueTodos: number;
  recurringSeries: number;
}

/** Counts over a world's records (anchors and bulk) for the main account, as the world file states them in `scale`. */
export function personaStats(world: WorldFixture, records: readonly FixtureRecord[]): PersonaStats {
  const mine = records.filter((record) => record.account === world.mainAccount);
  const byKind: Record<string, number> = {};
  for (const record of mine) byKind[record.kind] = (byKind[record.kind] ?? 0) + 1;
  byKind.platform_event = records.filter((record) => record.kind === "platform_event").length;
  const contacts = mine.filter((record) => record.kind === "contact");
  const interacted = new Set(mine.filter((record) => record.kind === "memo").flatMap((record) => ((record.data.interaction as { actualContactIds?: string[] } | undefined)?.actualContactIds ?? [])));
  const clockDay = world.clock.slice(0, 10);
  const todos = mine.filter((record) => record.kind === "todo" || record.kind === "followup");
  const open = todos.filter((record) => record.data.status !== "completed");
  return {
    byKind,
    captured: contacts.filter((record) => record.data.stage === "captured").length,
    contacts: contacts.length,
    contactsWithInteraction: contacts.filter((record) => interacted.has(record.id)).length,
    interactionShare: Math.round((contacts.filter((record) => interacted.has(record.id)).length / Math.max(1, contacts.length)) * 1000) / 1000,
    openTodos: open.length,
    overdueTodos: open.filter((record) => typeof record.data.dueAt === "string" && String(record.data.dueAt).slice(0, 10) < clockDay).length,
    phoneOnly: contacts.filter((record) => record.data.phone && !record.data.org && !record.data.email).length,
    recurringSeries: mine.filter((record) => record.kind === "schedule" && record.data.recurrence).length,
    unlinkedMemos: mine.filter((record) => record.kind === "memo" && !((record.data.contactIds as string[] | undefined) ?? []).length).length,
  };
}

/** Problems of a persona world against its `scale` section ([] when every stated count holds). */
export function verifyPersonaWorld(world: WorldFixture, records: readonly FixtureRecord[]): string[] {
  const problems: string[] = [];
  const scale = world.scale ?? {};
  const stats = personaStats(world, records) as unknown as Record<string, any>;
  const expect = (label: string, actual: unknown, expected: unknown) => {
    if (expected !== undefined && actual !== expected) problems.push(`${label}: ${String(actual)} ≠ ${String(expected)}`);
  };
  for (const [kind, n] of Object.entries((scale.records ?? {}) as Record<string, number>)) expect(`records.${kind}`, stats.byKind[kind] ?? 0, n);
  for (const key of ["contacts", "contactsWithInteraction", "phoneOnly", "captured", "unlinkedMemos", "openTodos", "overdueTodos", "recurringSeries"]) expect(key, stats[key], scale[key]);
  // Every reference a record makes points at a record of the world.
  const ids = new Set(records.map((record) => record.id));
  for (const record of records) {
    const data = record.data;
    const refs = [...((data.contactIds as string[]) ?? []), ...((data.relatedContactIds as string[]) ?? []), ...(data.contactId ? [String(data.contactId)] : []), ...((data.memoIds as string[]) ?? [])];
    for (const ref of refs) if (!ids.has(ref)) problems.push(`${record.id} refers to ${ref}, which is not in the world`);
    const actual = (data.interaction as { actualContactIds?: string[] } | undefined)?.actualContactIds ?? [];
    for (const ref of actual) if (!((data.contactIds as string[]) ?? []).includes(ref)) problems.push(`${record.id}: the interaction's ${ref} is not linked to the memo`);
  }
  const seen = new Set<string>();
  for (const record of records) {
    const key = `${record.kind}:${record.id}`;
    if (seen.has(key)) problems.push(`duplicate id ${key}`);
    seen.add(key);
  }
  return problems;
}
