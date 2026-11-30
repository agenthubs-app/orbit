"use client";

// 交流を記録（人脈一级页入口）。DOM 照抄 network-detail-new-style.html 画板「交流を記録 · 从人脈一级页」（B5 = mdl + logBody）：
// 顶部对象预览 .nw3-obj +「相手を変える」XS；方法 seg3 · 日付 · （イベントで 时）当天活动 chip · 話したこと（双方资料 chip / 无 chip 提示）
// · 補足 · 「記録される内容」预览；脚 キャンセル / 保存。
// 逻辑沿用现有 orbit-2026/network/ContactLogModal（contact-log-model 的分组、预览、保存 = PATCH /api/contacts/:id 的 memo）。
// 还没选人时（从人脈页进来）先在弹窗里选：搜索框 + 人脈前几位（对标 Linear 的指派人选择；画板只画了选好之后）。
import { useEffect, useMemo, useRef, useState } from "react";

import type { ProfilePayload } from "../../../../../features/profile/contract";
import { FRESH, answerFresh, lastAnswer, rememberAnswer } from "../../orbit-last-answer";
import { PROFILE_ANSWER_KEY } from "../../orbit-2026/account/profile-model";
import { drawerContactFrom, useNetworkT } from "../../orbit-2026/network/ContactDrawer";
import {
  CONTACT_LOG_CHANNELS, CONTACT_LOG_GROUP_VISIBLE, buildContactLogPatch, contactLogCanSave, contactLogEventsOn, contactLogGroups, tokyoToday,
  type ContactLogChannel, type ContactLogEventOption, type ContactLogGroupKey,
} from "../../orbit-2026/network/contact-log-model";
import { networkApi } from "../../orbit-2026/network/network-api";
import { initials } from "../../orbit-2026/ui/Basics";
import { I, useNsText } from "../ns-ui";
import { NS_EMPTY_FILTERS, nsNetworkQuery } from "./network-live";

const CHANNEL_KEY = { meeting: "logChannelMeeting", call: "logChannelCall", event: "logChannelEvent", other: "logChannelOther" } as const;
const GROUP_KEY = { theirIndustry: "logGroupIndustry", theirOffering: "logGroupOffering", theirSeeking: "logGroupSeeking", myOffering: "logGroupOffering", mySeeking: "logGroupSeeking", myTopics: "logGroupTopics" } as const;

type MyProfile = { offering: string[]; seeking: string[]; topics: string[] };
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const myProfileOf = (p: ProfilePayload | undefined): MyProfile | null => (p?.profile ? { offering: strings(p.profile.offering), seeking: strings(p.profile.seeking), topics: strings(p.profile.topics) } : null);
function useMyProfile(): MyProfile | null | undefined {
  const [profile, setProfile] = useState<MyProfile | null | undefined>(() => myProfileOf(lastAnswer<ProfilePayload>(PROFILE_ANSWER_KEY)) ?? undefined);
  useEffect(() => {
    if (profile && answerFresh(PROFILE_ANSWER_KEY, FRESH.slow)) return;
    let alive = true;
    void fetch("/api/profile", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((body: { success?: boolean; data?: ProfilePayload } | null) => {
      if (body?.success && body.data?.profile) rememberAnswer(PROFILE_ANSWER_KEY, body.data);
      if (alive) setProfile((cur) => myProfileOf(body?.data ?? undefined) ?? cur ?? null);
    }).catch(() => { if (alive) setProfile((cur) => cur ?? null); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return profile;
}

type Target = { id: string; name: string; sub: string; industry: string; offering: readonly string[]; seeking: readonly string[] };
type Candidate = { id: string; name: string; sub: string };

const fmtDate = (iso: string) => iso.replace(/-/gu, "/");

/** contact：从人物ページ进来时已知是谁（id / 名字 / 「会社 · 役職」）→ 跳过选人，直接是表单。 */
export function NsContactLogModal({ open, onClose, onSaved, contact }: { open: boolean; onClose: () => void; onSaved: () => void; contact?: { id: string; name: string; sub: string } }) {
  if (!open) return null;
  return <Session onClose={onClose} onSaved={onSaved} initial={contact} />;
}

function Session({ onClose, onSaved, initial }: { onClose: () => void; onSaved: () => void; initial?: Candidate }) {
  const t = useNetworkT();
  const d = useNsText();
  const me = useMyProfile();
  const [target, setTarget] = useState<Target | null>(null);
  const [picking, setPicking] = useState(!initial);
  const [q, setQ] = useState("");
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [channel, setChannel] = useState<ContactLogChannel>("meeting");
  const [today] = useState(() => tokyoToday());
  const [date, setDate] = useState(today);
  const [eventId, setEventId] = useState<string | null>(null);
  const [events, setEvents] = useState<ContactLogEventOption[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<ReadonlySet<ContactLogGroupKey>>(new Set());
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!picking) return;
    let alive = true;
    const timer = setTimeout(() => {
      void networkApi.page(nsNetworkQuery({ query: q, tab: "all", filters: NS_EMPTY_FILTERS, facets: null, limit: 6 })).then((r) => {
        if (alive) setCandidates(r.ok ? r.data.items.map((c) => ({ id: c.id, name: c.displayName, sub: [c.organization.trim(), c.role.trim()].filter(Boolean).join(" · ") })) : []);
      });
    }, q ? 200 : 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [q, picking]);
  useEffect(() => { if (picking) searchRef.current?.focus(); }, [picking]);
  useEffect(() => { if (initial) choose(initial); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (channel !== "event" || events !== null) return;
    let alive = true;
    void networkApi.memoEventOptions().then((r) => { if (alive) setEvents(r.ok ? r.data.options : []); });
    return () => { alive = false; };
  }, [channel, events]);
  useEffect(() => { setEventId(null); }, [date]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [busy, onClose]);

  const choose = (c: Candidate) => {
    setPicking(false); setPicked([]);
    setTarget({ id: c.id, name: c.name, sub: c.sub, industry: "", offering: [], seeking: [] });
    void networkApi.detail(c.id).then((r) => {
      const contact = r.ok ? drawerContactFrom(r.data) : null;
      if (!contact) return;
      setTarget((cur) => (cur?.id === c.id ? { ...cur, offering: contact.offering, seeking: contact.seeking, industry: [contact.primaryIndustryLabel, contact.secondaryIndustryLabel].filter(Boolean).join(" · ") || contact.profileIndustry || "" } : cur));
    });
  };

  const groups = useMemo(() => contactLogGroups({
    theirIndustry: target?.industry ? [target.industry] : [], theirOffering: target?.offering ?? [], theirSeeking: target?.seeking ?? [],
    myOffering: me?.offering ?? [], mySeeking: me?.seeking ?? [], myTopics: me?.topics ?? [],
  }), [target, me]);
  const noChips = me !== undefined && groups.length === 0;
  const dayEvents = channel === "event" ? contactLogEventsOn(events ?? [], date) : [];
  const patch = buildContactLogPatch({ channel, date, topics: picked, extra, eventId, copy: { bodyPrefix: t("logBodyPrefix"), joiner: t("logBodyJoiner") } });
  const canSave = Boolean(target) && !busy && contactLogCanSave({ topics: picked, extra, date });
  const toggle = (chip: string) => setPicked((cur) => (cur.includes(chip) ? cur.filter((x) => x !== chip) : [...cur, chip]));
  const save = async () => {
    if (!canSave || !target) return;
    setBusy(true); setFailed(false);
    const r = await networkApi.updateDetail(target.id, patch as unknown as Record<string, unknown>);
    setBusy(false);
    if (!r.ok) { setFailed(true); return; }
    onSaved();
  };

  const chip = (label: string, on: boolean, onClick: () => void, key: string) => <span key={key} className={`nw2-chip${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} title={label} onClick={onClick}>{on ? <I n="check" /> : null}{label}</span>;
  const group = (g: (typeof groups)[number]) => {
    const open = expanded.has(g.key);
    const shown = open ? g.chips : g.chips.filter((c, k) => k < CONTACT_LOG_GROUP_VISIBLE || picked.includes(c));
    const hidden = g.chips.length - shown.length;
    return <div key={g.key} className="nw2-grp"><span><b>{t(g.side === "them" ? "logWhoThem" : "logWhoMe")}</b>{t(GROUP_KEY[g.key])}</span><div className="nw2-chips">{shown.map((c) => chip(c, picked.includes(c), () => toggle(c), c))}{hidden > 0 ? <span className="nw2-chip more" role="button" tabIndex={0} onClick={() => setExpanded((cur) => new Set([...cur, g.key]))}>{t("logMore", { count: hidden })}</span> : null}</div></div>;
  };

  const pickerBody = (
    <>
      <span className="lsrch ns-srch" style={{ width: "100%" }}><I n="search" /><span style={q ? { color: "var(--ink)" } : undefined}>{q || d({ ja: "名前・会社・メモで検索", zh: "按姓名、公司、笔记搜索", en: "Search people" })}</span><input ref={searchRef} className="ns-srch-in" aria-label={d({ ja: "相手を選ぶ", zh: "选择对象", en: "Choose a person" })} value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 30 }} /></span>
      {(candidates ?? []).map((c) => (
        <div key={c.id} className="nw3-obj" role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => choose(c)}><span className="avM m">{initials(c.name)}</span><div className="t"><b>{c.name}</b><span>{c.sub}</span></div></div>
      ))}
    </>
  );

  const formBody = target ? (
    <>
      <div className="nw3-obj"><span className="avM m">{initials(target.name)}</span><div className="t"><b>{target.name}</b><span>{target.sub}</span></div><span className="btn3 xs" role="button" tabIndex={0} onClick={() => setPicking(true)}>{d({ ja: "相手を変える", zh: "换人", en: "Change person" })}</span></div>
      <div className="fld"><label>{t("logChannel")}</label><div><span className="seg3">{CONTACT_LOG_CHANNELS.map((k) => <span key={k} className={channel === k ? "on" : ""} role="radio" aria-checked={channel === k} tabIndex={0} onClick={() => setChannel(k)}>{t(CHANNEL_KEY[k])}</span>)}</span></div></div>
      <div className="fld"><label>{t("logDate")}</label><div className="inp ns-srch"><I n="calendar" /><span>{fmtDate(date)}</span><span className="nw2-s">{date === today ? t("logToday") : ""}</span><input className="ns-srch-in" type="date" onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* 旧浏览器：照常聚焦 */ } }} aria-label={t("logDate")} value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} /></div></div>
      {dayEvents.length ? <div className="fld"><label>{t("logEvent")}</label><div className="nw2-chips">{dayEvents.map((e) => chip(e.title, eventId === e.eventId, () => setEventId(eventId === e.eventId ? null : e.eventId), e.eventId))}</div></div> : null}
      {me === undefined ? null : noChips
        ? <div className="fld"><label>{t("logTopicsPlain")}</label><div className="nw2-note"><I n="note" /><span>{t("logEmpty")}<a className="nw2-go" href="/app/profile?edit=tags">{t("logCompleteProfile").replace(/\s*›$/u, "")}<I n="right" /></a></span></div></div>
        : <div className="fld"><label>{t("logTopics")}</label><div className="nw2-side">{(["them", "me"] as const).map((who) => groups.some((g) => g.side === who) ? <div key={who}>{groups.filter((g) => g.side === who).map(group)}</div> : null)}</div></div>}
      <div className="fld"><label>{t(noChips ? "logContent" : "logExtra")}</label><textarea className="tarea" style={{ width: "100%", font: "inherit", resize: "none", border: 0, outline: 0 }} value={extra} maxLength={2000} placeholder={t(noChips ? "logContentPlaceholder" : "logExtraPlaceholder")} onChange={(e) => { setExtra(e.target.value); if (failed) setFailed(false); }} /></div>
      {patch.note.body ? <div className="nw2-note"><I n="list" /><span>{t("logPreview")}<b>{t(CHANNEL_KEY[channel])}</b> · {patch.note.body.replace(/\n/gu, "　")}</span></div> : null}
      {failed ? <span className="emsg" role="alert">{t("logSaveFailed")}</span> : null}
    </>
  ) : null;

  return (
    <div className="ovl ns-x-network ns-fixed" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="mdl" role="dialog" aria-modal="true" aria-label={d({ ja: "交流を記録", zh: "记录往来", en: "Log interaction" })}>
        <div className="mh"><div className="t"><b>{d({ ja: "交流を記録", zh: "记录往来", en: "Log interaction" })}</b><span>{d({ ja: "会った・話したを、ひとことで残す", zh: "见过、聊过，一句话记下", en: "Note who you met or talked to in a line" })}</span></div><span className="ib3 xs" role="button" tabIndex={0} aria-label="×" onClick={() => !busy && onClose()}><I n="x" /></span></div>
        <div className="mb">{picking || !target ? pickerBody : formBody}</div>
        <div className="mf"><span className="sp" /><span className="btn3" role="button" tabIndex={0} onClick={() => !busy && onClose()}>{t("logCancel")}</span><span className="btn3 p" role="button" tabIndex={0} aria-disabled={!canSave} style={canSave ? undefined : { opacity: 0.5, pointerEvents: "none" }} onClick={() => void save()}>{t("logSave")}</span></div>
      </div>
    </div>
  );
}
