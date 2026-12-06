"use client";

// 人物ページ（新风格 P7）← 现有接口（与旧联系人抽屉 ContactDrawer 同一组读法，界面换新）：
//   GET /api/contacts/<id>（drawerContactFrom：名字 / 会社 / 役職 / 業界 / 力になれること / 求めていること / メール / 電話 / LINE / WeChat /
//     やりとり（notes + lastInteraction + generatedInteraction）/ 次の一手（nextAction）/ 以前の値（fieldHistory，来源标））·
//   GET /api/contacts/value-lines（なぜ〇〇さんか 一句 + 根拠，0 次模型调用）· GET /api/agent/plans/v2/contacts/<id>/fit（プランの確認待ち）·
//   GET /api/contacts/goal-related-ids（プラン 标签）· GET /api/contacts/page?query=<名字>（同一人的列表卡：出どころ / 関係の強さ / 加入日期 / 要点）·
//   GET /api/invite-codes/connections/<id>（只在出どころ = 本人入力 时读：招待コード / 共有 / 同期停止）· shared-contact-methods（只交换来的人）。
import { useCallback, useEffect, useMemo, useState } from "react";

import type { ContactCardDTO } from "../../../../../shared/contract/contact-card-page";
import type { ContactEventOrigin } from "../../../../../shared/contract/contact-event-origin";
import type { ContactGoalRelatedLinkDTO } from "../../../../../shared/contract/contact-goal-related";
import type { InviteConnectionView } from "../../../../../shared/contract/invite-codes";
import type { PlanContactFit } from "../../../../../shared/contract/plan-v2";
import { profileContactMethods, type ProfileContactMethods } from "../../../../../shared/compute/profile-contact-methods";
import { useOrbitLanguage } from "../../orbit-language-context";
import { useAreaChanges } from "../../orbit-change-watch";
import { drawerContactFrom, useNetworkT, type DrawerContact, type NetworkT } from "../../orbit-2026/network/ContactDrawer";
import { monthDayOf, timelineDay, timelineWithSystemEntries, type TimelineNote } from "../../orbit-2026/network/contact-log-model";
import { networkApi } from "../../orbit-2026/network/network-api";
import { tokyoMonthDay } from "../../orbit-2026/network/network-model";
import { initials } from "../../orbit-2026/ui/Basics";
import type { NsMsg } from "../ns-text";
import type { NsAvatarTone } from "../network/network-vm";
import { insightTextLanguage } from "../../../../../features/contacts/insights/text-language";
import { CX } from "./contact-copy";
import type { NsContactEntry, NsContactKv, NsContactMethod, NsContactTag, NsContactVM } from "./contact-vm";

const TONES: NsAvatarTone[] = ["mc1", "mc2", "mc3", "mc4", "mc5"];
const toneOf = (id: string): NsAvatarTone => TONES[[...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % TONES.length]!;

type ValueLine = { relation?: string | null; evidence?: string[] };
/** value-lines 认 zh / en / ja（ja 旧行没有日文时服务端回落 en）。 */
const valueLineLang = (language: string) => insightTextLanguage(language);

/** 东京日期 YYYY/M/D（つながり方）。 */
function tokyoYmd(iso: string | undefined): string {
  const ms = Date.parse(iso ?? "");
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + 9 * 3_600_000);
  return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

const CHANNEL_ICON = { meeting: "msg", call: "phone", event: "ticket", email: "mail", message: "msg", other: "note" } as const;
const CHANNEL_KEY = { meeting: "logChannelMeeting", call: "logChannelCall", event: "logChannelEvent", email: "logChannelEmail", message: "logChannelMessage", other: "logChannelOther" } as const;
const SOURCE_FACT: Record<string, [icon: string, key: Parameters<NetworkT>[0] | null]> = {
  meishi: ["card", "chipMeishi"], event: ["ticket", "chipEvent"], phone: ["phone", "chipPhone"], manual: ["pen", "chipManual"], linkedin: ["link", null],
};
const SOURCE_VIA: Record<string, Parameters<NetworkT>[0] | null> = {
  meishi: "touchSourceMeishi", self: "touchSourceSelf", event: "chipEvent", phone: "chipPhone", manual: "chipManual", linkedin: null,
};
const STRENGTH = { core: 3, active: 2, new: 1, dormant: 1 } as const;

function entry(note: TimelineNote, t: NetworkT): NsContactEntry {
  const date = note.occurredAt ? monthDayOf(timelineDay(note)) : tokyoMonthDay(note.createdAt);
  if (note.origin === "user") {
    const title = note.title || (note.channel ? t(CHANNEL_KEY[note.channel]) : t("touchNote"));
    return { id: note.id, icon: note.channel ? CHANNEL_ICON[note.channel] : "pen", title, body: note.body, date };
  }
  return { id: note.id, icon: note.origin === "card" ? "card" : "note", title: note.title || t(note.origin === "card" ? "logSourceCard" : "logSourceSystem"), body: note.body, date };
}

function basisOf(label: string): { icon: string; text: NsMsg } {
  if (label === "card") return { icon: "card", text: CX.basisCard };
  if (label === "entry") return { icon: "pen", text: CX.basisEntry };
  if (label.startsWith("memo:")) return { icon: "note", text: { t: CX.basisMemo, p: { title: label.slice(5) } } };
  if (label.startsWith("need:")) return { icon: "flag", text: { t: CX.basisNeed, p: { title: label.slice(5) } } };
  return { icon: "note", text: label };
}

interface Raw {
  contact: DrawerContact; payload: Record<string, unknown>; card: ContactCardDTO | null; link: ContactGoalRelatedLinkDTO | null; goalBasis?: "plan" | "profile" | "none";
  valueLine: ValueLine | null; fit: PlanContactFit | null; connection: InviteConnectionView | null; shared: ProfileContactMethods | null;
  origin?: ContactEventOrigin | null;
}

/** 出会ったイベント：活动名 + 日期；对方资料可见时带上当时的推荐理由 / 同桌 / 自己紹介 / 申込回答 / 自分だけのメモ。 */
export function metFromOrigin(origin: ContactEventOrigin | null | undefined): NsContactVM["met"] {
  if (!origin) return null;
  const a = origin.attendee;
  return {
    eventId: origin.eventId, title: origin.title, date: tokyoYmd(origin.startsAt),
    why: a?.why?.trim() || null, whyDetail: a?.whyDetail?.trim() || null,
    tables: a ? a.sharedRounds.map((r) => ({ round: r.round, table: r.table })) : [],
    intro: a?.intro?.trim() || null,
    answers: a ? a.answers.filter((x) => x.q.trim() && x.a.trim()) : [],
    memo: a?.memo?.trim() || null,
  };
}

function build(r: Raw, t: NetworkT): NsContactVM {
  const c = r.contact;
  const raw = (typeof r.payload.contact === "object" && r.payload.contact !== null ? r.payload.contact : r.payload) as Record<string, unknown>;
  const str = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string).trim() : "");
  const card = r.card;
  const conn = r.connection;
  const paused = new Set<string>(conn ? (conn.pausedFields as readonly string[]) : []);
  const selfOf = (field: string) => (conn && !paused.has(field) ? CX.srcSelf : null);
  const lastSource = (fields: string[]) => [...c.fieldHistory].reverse().find((h) => fields.includes(h.field))?.source ?? "";
  const orgSrc = selfOf("organization") ?? (lastSource(["organization", "role"]) === "manual" ? CX.srcEdit : card?.sourceChip === "meishi" ? CX.srcCard : null);
  const industry = [c.primaryIndustryLabel, c.secondaryIndustryLabel].filter(Boolean).join(" · ") || c.profileIndustry || "";
  const org = c.organization.trim(), role = c.role.trim();
  const offering = c.offering.join("、"), seeking = c.seeking.join("、");

  const facts: NsContactVM["facts"] = [];
  if (industry) facts.push({ icon: "building", text: industry });
  const sf = card?.sourceChip ? SOURCE_FACT[card.sourceChip] : undefined;
  if (sf && !conn) facts.push({ icon: sf[0], text: sf[1] ? t(sf[1]) : "LinkedIn" });
  if (conn) facts.push({ icon: "check", text: CX.selfFact, self: true });

  const tags: NsContactTag[] = [];
  if (r.link?.label) tags.push({ text: r.goalBasis === "profile" ? { ja: "求めている", zh: "在找", en: "Looking for" } : { t: CX.planTag, p: { label: r.link.label } }, kind: "goal" });
  if (card?.hasOpenPromise === true) tags.push({ text: { ja: "約束", zh: "约定", en: "Promise" }, kind: "todo" });
  if (card?.valueTypes?.includes("commercial_opportunity")) tags.push({ text: { ja: "提携", zh: "合作", en: "Partnership" }, kind: "offer" });
  if (card?.valueTypes?.includes("referral_path")) tags.push({ text: { ja: "紹介", zh: "引荐", en: "Intro" }, kind: "ask" });
  const relation = r.valueLine?.relation?.trim() ?? "";
  const surname = c.displayName.trim().split(/\s+/u)[0] ?? c.displayName;
  const why = relation || tags.length ? { title: { t: CX.why, p: { name: surname } }, tags, text: relation, basis: (r.valueLine?.evidence ?? []).map(basisOf) } : null;

  const candidate = r.fit?.fits.find((f) => f.status === "candidate") ?? null;
  const timeline = timelineWithSystemEntries(c.notes, c.lastInteraction, c.generatedInteraction).map((n) => entry(n, t));

  const viaText: NsMsg | null = conn
    ? { t: CX.inviteVia, p: { code: conn.via.code, date: tokyoYmd(conn.connectedAt) } }
    : card?.sourceChip && card.addedAt ? { t: CX.sourceVia, p: { how: SOURCE_VIA[card.sourceChip] ? t(SOURCE_VIA[card.sourceChip]!) : "LinkedIn", date: tokyoYmd(card.addedAt) } } : null;

  const kv = (label: NsContactKv["label"], icon: string, value: string, src: NsContactKv["src"]): NsContactKv => ({ label, icon, value: value || null, src: value ? src : null, own: Boolean(value) && src === CX.srcSelf });
  const profile: NsContactKv[] = [
    ...(offering ? [kv(CX.offering, "hand", offering, selfOf("offering"))] : []),
    kv(CX.seeking, "target", seeking, selfOf("seeking")),
    kv(CX.orgRole, "building", [org, role].filter(Boolean).join(" · "), orgSrc),
  ];
  const mobileProfile: NsContactKv[] = [
    ...(offering ? [kv(CX.offering, "hand", offering, selfOf("offering"))] : []),
    kv(CX.seeking, "target", seeking, selfOf("seeking")),
    ...(org && role ? [kv(CX.orgRole, "building", `${org} · ${role}`, orgSrc)] : [...(org ? [kv(CX.org, "building", org, orgSrc)] : []), kv(CX.role, "user", role, orgSrc)]),
    ...(industry ? [kv(CX.industry, "brief", industry, conn ? CX.srcSelf : null)] : []),
  ];
  // 手机资料卡把 つながり 放进键值（设计稿 KV('つながり', …)）；值是界面文字 + 数据，组件里按语言取。
  const methods: NsContactMethod[] = [];
  const email = c.primaryEmail.trim() || r.shared?.email || "";
  const phone = c.primaryPhone.trim() || r.shared?.phone || "";
  const line = str("lineId") || r.shared?.lineId || "";
  const wechat = str("wechatId") || r.shared?.wechatId || "";
  if (email) methods.push({ icon: "mail", value: email, mail: true, name: CX.emailName });
  if (phone) methods.push({ icon: "phone", value: phone, mail: false, name: CX.phoneName });
  if (line) methods.push({ icon: "lineapp", value: line, mail: false, name: CX.lineName });
  if (wechat) methods.push({ icon: "wechat", value: wechat, mail: false, name: CX.wechatName });

  const tier = card?.relationshipTierGroup;
  return {
    id: c.id, name: c.displayName, initial: initials(c.displayName) || "·", tone: toneOf(c.id), ...(card?.avatar ? { avatar: card.avatar } : {}),
    org: [org, role].filter(Boolean).join(" · "), orgShort: [org, role].filter(Boolean).join(" · "),
    strength: tier ? STRENGTH[tier] : null,
    facts, email, phone, linked: Boolean(conn), why,
    fit: candidate ? { label: candidate.shortLabel, basis: { j: [{ t: CX.basisNeed, p: { title: candidate.goal } }, ...(candidate.reason?.trim() ? [candidate.reason.trim()] : [])] }, planId: candidate.planId, itemId: candidate.itemId } : null,
    next: c.nextAction.trim() ? { title: c.nextAction.trim(), sub: null, cal: null } : null,
    timeline, interactions: timeline.length, mutual: null,
    profile, mobileProfile: viaText ? [...mobileProfile, { label: CX.link, icon: "link", value: "", via: viaText, src: null }] : mobileProfile,
    methods,
    via: viaText ? { text: viaText, mutual: null } : null,
    met: metFromOrigin(r.origin),
  };
}

export type NsContactLive = { vm: NsContactVM | null; state: "loading" | "ready" | "not_found" | "failed"; contact: DrawerContact | null; connection: InviteConnectionView | null; reload: () => void; dropFit: () => void };

/** 读这个人的全部数据（on=false：示例数据模式，不发请求）。 */
export function useNsContactLive(contactId: string, on: boolean): NsContactLive {
  const t = useNetworkT();
  const { language } = useOrbitLanguage();
  const [raw, setRaw] = useState<Raw | null>(null);
  const [state, setState] = useState<NsContactLive["state"]>("loading");
  const [tick, setTick] = useState(0);
  const [fitGone, setFitGone] = useState(false);
  useAreaChanges(["contacts"], () => setTick((v) => v + 1));
  const reload = useCallback(() => setTick((v) => v + 1), []);

  useEffect(() => {
    if (!on) return;
    let alive = true;
    void (async () => {
      const detail = await networkApi.detail(contactId);
      if (!alive) return;
      const contact = detail.ok ? drawerContactFrom(detail.data) : null;
      if (!detail.ok || !contact) { const reason = "reason" in detail ? detail.reason : null; setState(!reason || reason === "not_found" || reason === "invalid" ? "not_found" : "failed"); return; }
      // 同一个人的列表卡（出どころ / 関係の強さ / 加入日期 / 要点用）：按名字搜，取 id 相同的那张；搜不到就不显示这几项。
      const lang = valueLineLang(language);
      const [page, links, valueLine, fit, shared, origin] = await Promise.all([
        networkApi.page(new URLSearchParams({ query: contact.displayName.slice(0, 80), limit: "20" }).toString()),
        networkApi.goalRelated(),
        networkApi.valueLine(contactId, lang),
        networkApi.fit(contactId),
        networkApi.sharedMethods(contactId),
        networkApi.eventOrigin(contactId),
      ]);
      const card = page.ok ? page.data.items.find((item) => item.id === contactId) ?? null : null;
      // 招待コードでつながった人（出どころ = 本人入力）才读连接（普通联系人这个接口回 404）。
      const connection = card?.sourceChip === "self" ? await networkApi.connection(contactId) : null;
      if (!alive) return;
      setRaw({
        contact, payload: detail.data, card, goalBasis: links.ok ? links.data.basis : undefined,
        link: links.ok ? (links.data.links ?? []).find((l) => l.contactId === contactId) ?? null : null,
        valueLine: valueLine.ok ? valueLine.data.lines.find((l) => l.contactId === contactId) ?? null : null,
        fit: fit.ok && Array.isArray(fit.data?.fits) ? fit.data : null,
        connection: connection?.ok ? connection.data : null,
        shared: shared.ok && shared.data != null ? profileContactMethods(shared.data) : null,
        origin: origin.ok ? origin.data : null,
      });
      setState("ready");
    })();
    return () => { alive = false; };
  }, [contactId, on, language, tick]);

  const vm = useMemo(() => {
    if (!raw) return null;
    const v = build(raw, t);
    return fitGone ? { ...v, fit: null } : v;
  }, [raw, t, fitGone]);
  const dropFit = useCallback(() => setFitGone(true), []);
  return { vm, state: raw ? "ready" : state, contact: raw?.contact ?? null, connection: raw?.connection ?? null, reload, dropFit };
}
