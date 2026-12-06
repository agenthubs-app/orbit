// 人物ページ（NS 新风格 · contact-mobile.html）的视图数据：把原来详情页读到的数据（本机镜像 / GET /api/contacts/:id 的详情、同一人的名单卡、
// value-lines、plan fit、招待连接、对方共享的联系方式、计划关联）拼成画板上每一处文字 / 数字。口径与 Web NS 同页一致
// （repos/orbits/app/(app)/app/orbit-ns/contact/contact-live.ts build()）：
//   头卡 = 名字 · 会社 · 役職；三格 = やりとり（时间线条数）/ 共通の知人（接口没有 → 不画这一格）/ 関係の強さ（名单卡 relationshipTierGroup：core 3 · active 2 · new / dormant 1，没有 → 不画）；
//   提醒卡 = 次の一手（nextAction）+ なぜ（value-lines 一句）+ 依据标签（计划关联 / 约束 / 提携 / 紹介）；日期块与「面談で約束 · あと n 日」接口没有 → 图标块、不写副行；
//   プランの確認待ち = plan fit 的第一个候选（有它时代替提醒卡）；时间线 = 记录 + 系统条目（同旧页）；资料卡 = 力になれること / 求めていること / 会社 · 役職 / 業界 / つながり；
//   连絡先 = 详情的邮件 / 电话 + LINE / WeChat（详情或对方共享）。
import type { ContactCardDTO } from "../../../api/contract/contact-card-page";
import type { InviteConnectionView } from "../../../api/contract/invite-codes";
import type { PlanContactFit } from "../../../api/contract/plan-v2";
import { profileContactMethods, type ProfileContactMethods } from "../../../api/compute/profile-contact-methods";
import { tokyoMonthDay, type DetailContact } from "../../../screens/network/contact-detail-model";
import { monthDayOf, sortTimeline, timelineDay, type ContactLogChannel } from "../../../screens/network/contact-log-model";
import { nsContactAvatarChoice } from "../../avatar-model";
import type { NsTagTone } from "../../components";
import type { NsContactIconName, NsKvRow, NsTimelineEntry } from "../../contact-components";
import type { NsAvatarChoice } from "../../human";

export type ContactT = (key: string, values?: Record<string, string | number>) => string;

export type NsMethodKind = "email" | "phone" | "lineId" | "wechatId";
export interface NsContactMethod { kind: NsMethodKind; value: string }

export interface NsContactNudge {
  cal: { month: string; day: string } | null;
  icon: NsContactIconName;
  title: string;
  sub: string | null;
  headline: string | null;
  text: string | null;
  tags: { label: string; tone: NsTagTone }[];
}

export interface NsContactData {
  id: string;
  name: string;
  initial: string;
  /** 人像头像的 seed（联系人 ID）；门禁示例数据不给 = 按设计稿规则挑。 */
  seed?: string | undefined;
  avatar: NsAvatarChoice | null;
  /** 头卡第二行「会社 · 役職」 */
  org: string;
  /** その他の操作 面板对象预览的一行 */
  orgShort: string;
  interactions: number;
  /** 共通の知人；null = 接口没有，不画这一格 */
  mutual: number | null;
  /** 関係の強さ 1–3；null = 没有档位，不画这一格 */
  strength: 1 | 2 | 3 | null;
  email: string;
  phone: string;
  /** 招待コードでつながった人（その他の操作 才有 共有する項目 / つながりを解除） */
  linked: boolean;
  fit: { question: string; basis: string; planId: string; itemId: string } | null;
  nudge: NsContactNudge | null;
  timeline: NsTimelineEntry[];
  profile: NsKvRow[];
  methods: NsContactMethod[];
  /** 12-06 出会ったイベント：会場の記録で見ていた情報（推荐理由 / 同席 / 自己紹介 / 申込回答 / 自分だけのメモ）；不是在活动上认识的人 = 空，不画。 */
  met?: NsKvRow[];
}

/** GET /api/contacts/:id/event-origin 的 data（Web shared/contract/contact-event-origin.ts）；null = 不是在活动上认识的人。 */
export interface NsContactEventOrigin {
  eventId: string; title: string; startsAt: string; endsAt: string | null;
  attendee: { attendeeId: string; recommended: boolean; why: string | null; whyDetail: string | null; sharedRounds: readonly { round: number; table: string }[]; intro: string | null; answers: readonly { q: string; a: string }[]; memo: string | null } | null;
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** 出会ったイベント 的行（宽进：字段缺失 / 类型不对的行丢掉，不报错）。 */
export function nsMetRows(origin: unknown, t: ContactT): NsKvRow[] {
  if (typeof origin !== "object" || origin === null) return [];
  const o = origin as Record<string, unknown>;
  const title = text(o.title);
  if (!title) return [];
  const a = (typeof o.attendee === "object" && o.attendee !== null ? o.attendee : null) as Record<string, unknown> | null;
  const date = tokyoYmd(text(o.startsAt));
  const rows: NsKvRow[] = [{ key: "met-event", icon: "ticket", label: t("network.person.met"), value: title, small: date || null }];
  if (!a) return rows;
  const why = text(a.why);
  if (why) rows.push({ key: "met-why", icon: "target", label: t("network.person.metReason"), value: why, small: text(a.whyDetail) || null });
  (Array.isArray(a.sharedRounds) ? a.sharedRounds : []).forEach((r, i) => {
    const round = (r as { round?: unknown }).round, table = text((r as { table?: unknown }).table);
    if (typeof round === "number" && table) rows.push({ key: `met-table-${i}`, icon: "users", label: t("network.person.metTable"), value: t("network.person.metTableRow", { round, table }) });
  });
  const intro = text(a.intro);
  if (intro) rows.push({ key: "met-intro", icon: "user", label: t("network.person.metIntro"), value: intro });
  (Array.isArray(a.answers) ? a.answers : []).forEach((x, i) => {
    const q = text((x as { q?: unknown }).q), v = text((x as { a?: unknown }).a);
    if (q && v) rows.push({ key: `met-answer-${i}`, icon: "flag", label: q, value: v });
  });
  const memo = text(a.memo);
  if (memo) rows.push({ key: "met-memo", icon: "note", label: t("network.person.metMemo"), value: memo });
  return rows;
}

export type TimelineEntryNote = DetailContact["notes"][number];

/**
 * 往来 = 记录 + 系统条目，按交流日期排序（同 Web timelineWithSystemEntries）：
 * 「上次互动」摘要与某条记录是同一件事时不重复；系统背景说明一直保留。（原在 NetworkContactScreen）
 */
export function withSystemEntries(notes: readonly TimelineEntryNote[], lastInteraction: { occurredAt: string; summary: string } | null, generatedInteraction: { occurredAt: string; summary: string } | null): TimelineEntryNote[] {
  const entries: TimelineEntryNote[] = [...notes];
  const candidates: [string, { occurredAt: string; summary: string } | null][] = [["system:last-interaction", lastInteraction], ["system:generated", generatedInteraction]];
  for (const [id, item] of candidates) {
    if (!item || !item.summary.trim() || entries.some((entry) => sameLine(entry.body, item.summary))) continue;
    entries.push({ id, body: item.summary, title: "", kind: "", createdAt: item.occurredAt, origin: "system" });
  }
  return sortTimeline(entries);
}

/** 「上次互动」的摘要是某条记录正文（或其第一行）时不再单列一行。 */
function sameLine(body: string, summary: string): boolean {
  const first = body.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? "";
  return body === summary || (summary.trim() !== "" && first.startsWith(summary.trim()));
}

/**
 * 时间线要画的条目（同旧详情页）：去掉服务端的「live-contact-detail」占位；名刺原文按界面语言写「出会い」；
 * 没有任何交流记录时，服务端用关系背景 / 生成的占位填的「上次互动」不是交流，不画；刚记下、镜像还没带回来的交流先画上（按正文去重）。
 */
export function nsTimelineNotes(contact: DetailContact, justLogged: readonly TimelineEntryNote[], localize: (body: string) => string): TimelineEntryNote[] {
  const hasEvidence = contact.notes.some((note) => note.id.startsWith("note:relationship-evidence:"));
  const recordNotes = contact.notes.filter((note) => !note.id.startsWith("note:live-contact-detail:"))
    .map((note) => (note.id.startsWith("note:business-card-notes:") ? { ...note, body: localize(note.body) } : note));
  const merged = sortTimeline([...recordNotes, ...justLogged.filter((pending) => !recordNotes.some((note) => note.origin === "user" && note.body === pending.body))]);
  return withSystemEntries(merged, hasEvidence ? contact.lastInteraction : null, hasEvidence ? contact.generatedInteraction : null);
}

const CHANNEL_ICON: Record<ContactLogChannel, NsContactIconName> = { meeting: "msg", call: "phone", event: "ticket", other: "note" };
const CHANNEL_KEY: Record<ContactLogChannel, string> = { meeting: "network.log.channelMeeting", call: "network.log.channelCall", event: "network.log.channelEvent", other: "network.log.channelOther" };
const STRENGTH = { core: 3, active: 2, new: 1, dormant: 1 } as const;
/** つながり 行「名刺交換 · 2026/9/12」的方式（同 Web SOURCE_VIA）。 */
const SOURCE_VIA: Record<string, string> = {
  meishi: "network.person.viaMeishi", self: "network.person.viaSelf", event: "network.chipEvent", phone: "network.chipPhone", manual: "network.chipManual", linkedin: "network.person.viaLinkedin",
};

/** 时间线一条（同 Web entry()）：自己记的 = 方式图标 + 标题（没有标题用方式名）；名刺原文 / 系统说明 = 名刺 / 备忘图标 + 来源名。 */
export function nsTimelineEntry(note: TimelineEntryNote, t: ContactT): NsTimelineEntry {
  const date = note.occurredAt ? monthDayOf(timelineDay(note)) : tokyoMonthDay(note.createdAt);
  if (note.origin === "user") {
    const title = note.title || (note.channel ? t(CHANNEL_KEY[note.channel]) : t("network.person.touchNote"));
    return { id: note.id, icon: note.channel ? CHANNEL_ICON[note.channel] : "pen", title, body: note.body, date };
  }
  return { id: note.id, icon: note.origin === "card" ? "card" : "note", title: note.title || t(note.origin === "card" ? "network.log.sourceCard" : "network.log.sourceSystem"), body: note.body, date };
}

/** 东京日期 YYYY/M/D（つながり 行）。 */
export function tokyoYmd(iso: string | undefined): string {
  const ms = Date.parse(iso ?? "");
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + 9 * 3_600_000);
  return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

const initialOf = (name: string) => Array.from(name.trim())[0]?.toUpperCase() ?? "·";

export interface NsContactInput {
  contact: DetailContact;
  /** 详情原始 payload（LINE / WeChat 不在 DetailContact 里）。 */
  payload: Record<string, unknown> | null;
  /** 同一人的名单卡（本机镜像；读不到 = null，出どころ / 関係の強さ / 加入日期 / 头像 不画）。 */
  card: ContactCardDTO | null;
  timeline: readonly TimelineEntryNote[];
  connection: InviteConnectionView | null;
  shared: ProfileContactMethods | null;
  goalLabel: string | null;
  relation: string | null;
  fit: PlanContactFit["fits"][number] | null;
  /** 出会ったイベント（读不到 / 不是在活动上认识 = null）。 */
  origin?: unknown;
}

export function nsContactData(input: NsContactInput, t: ContactT): NsContactData {
  const { contact: c, card, connection: conn } = input;
  const rawPayload = input.payload ?? {};
  const raw = (typeof rawPayload.contact === "object" && rawPayload.contact !== null ? rawPayload.contact : rawPayload) as Record<string, unknown>;
  const str = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string).trim() : "");
  const paused = new Set<string>(conn ? (conn.pausedFields as readonly string[]) : []);
  const self = t("network.person.srcSelf");
  const selfOf = (field: string) => (conn && !paused.has(field) ? self : null);
  const lastSource = (fields: string[]) => [...c.fieldHistory].reverse().find((h) => fields.includes(h.field))?.source ?? "";
  const orgSrc = selfOf("organization") ?? (lastSource(["organization", "role"]) === "manual" ? t("network.person.srcEdit") : card?.sourceChip === "meishi" ? t("network.person.srcCard") : null);
  const industry = [c.primaryIndustryLabel, c.secondaryIndustryLabel].filter(Boolean).join(" · ") || c.profileIndustry || "";
  const org = c.organization.trim(), role = c.role.trim();
  const offering = c.offering.join("、"), seeking = c.seeking.join("、");

  const tags: NsContactNudge["tags"] = [];
  if (input.goalLabel) tags.push({ label: t("network.person.planTag", { label: input.goalLabel }), tone: "goal" });
  if (card?.status === "needs_follow_up" && c.nextAction.trim()) tags.push({ label: t("network.person.tagPromise"), tone: "todo" });
  if (card?.valueTypes?.includes("commercial_opportunity")) tags.push({ label: t("network.person.tagPartner"), tone: "plain" });
  if (card?.valueTypes?.includes("referral_path")) tags.push({ label: t("network.person.tagReferral"), tone: "plain" });
  const relation = input.relation?.trim() ?? "";
  const surname = c.displayName.trim().split(/\s+/u)[0] ?? c.displayName;
  const why = relation || tags.length ? { title: t("network.person.why", { name: surname }), tags, text: relation } : null;
  const next = c.nextAction.trim();
  const nudge: NsContactNudge | null = next || why
    ? { cal: null, icon: next ? "flag" : "target", title: next ? t("network.person.next") : why!.title, sub: null, headline: next || null, text: why?.text || null, tags: why?.tags ?? [] }
    : null;

  const candidate = input.fit;
  const fit = candidate
    ? { question: t("network.person.fitAsk", { label: candidate.shortLabel }), basis: [t("network.person.fitBasis", { title: candidate.goal }), candidate.reason?.trim() ?? ""].filter(Boolean).join(" · "), planId: candidate.planId, itemId: candidate.itemId }
    : null;

  const timeline = input.timeline.map((note) => nsTimelineEntry(note, t));

  const viaText = conn
    ? t("network.person.inviteVia", { code: conn.via.code, date: tokyoYmd(conn.connectedAt) })
    : card?.sourceChip && card.addedAt && SOURCE_VIA[card.sourceChip] ? t("network.person.sourceVia", { how: t(SOURCE_VIA[card.sourceChip]!), date: tokyoYmd(card.addedAt) }) : null;
  const kv = (key: string, label: string, icon: NsContactIconName, value: string, src: string | null): NsKvRow => ({ key, label, icon, value: value || null, src: value ? src : null });
  const profile: NsKvRow[] = [
    ...(offering ? [kv("offering", t("network.detail.offering"), "hand", offering, selfOf("offering"))] : []),
    kv("seeking", t("network.detail.seeking"), "target", seeking, selfOf("seeking")),
    ...(org && role ? [kv("orgRole", t("network.person.orgRole"), "building", `${org} · ${role}`, orgSrc)]
      : [...(org ? [kv("org", t("network.detail.fieldCompany"), "building", org, orgSrc)] : []), kv("role", t("network.detail.fieldRole"), "user", role, orgSrc)]),
    ...(industry ? [kv("industry", t("network.person.industry"), "brief", industry, conn ? self : null)] : []),
    ...(viaText ? [{ key: "link", label: t("network.person.link"), icon: "link" as const, value: viaText, src: null }] : []),
  ];

  const shared = input.shared ? profileContactMethods(input.shared) : {};
  const email = c.primaryEmail.trim() || shared.email || "";
  const phone = c.primaryPhone.trim() || shared.phone || "";
  const line = str("lineId") || shared.lineId || "";
  const wechat = str("wechatId") || shared.wechatId || "";
  const methods: NsContactMethod[] = [
    ...(email ? [{ kind: "email" as const, value: email }] : []),
    ...(phone ? [{ kind: "phone" as const, value: phone }] : []),
    ...(line ? [{ kind: "lineId" as const, value: line }] : []),
    ...(wechat ? [{ kind: "wechatId" as const, value: wechat }] : []),
  ];

  const tier = card?.relationshipTierGroup;
  const orgLine = [org, role].filter(Boolean).join(" · ");
  return {
    id: c.id, name: c.displayName, initial: initialOf(c.displayName), seed: c.id, avatar: nsContactAvatarChoice(card),
    org: orgLine, orgShort: orgLine, interactions: timeline.length, mutual: null, strength: tier ? STRENGTH[tier] : null,
    email, phone, linked: Boolean(conn), fit, nudge: fit ? null : nudge, timeline, profile, methods,
    met: nsMetRows(input.origin, t),
  };
}

/** 门禁 / 测试：连絡先一行的图标与 Toast 用的名字。 */
export const NS_METHOD_ICON: Record<NsMethodKind, NsContactIconName> = { email: "mail", phone: "phone", lineId: "lineapp", wechatId: "wechat" };
export const NS_METHOD_NAME_KEY: Record<NsMethodKind, string> = {
  email: "network.person.emailName", phone: "network.person.phoneName", lineId: "network.person.lineName", wechatId: "network.person.wechatName",
};
