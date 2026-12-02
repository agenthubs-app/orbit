"use client";

// 交流を記録。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html「交流を記録 · 从人物ページ」（B4）/「从人脈一级页」（B5）= mdl + logBody：
//     顶部对象预览 .nw3-obj（右侧 最後のやりとり / 相手を変える）；方法 seg3 · 日付 · （イベントで 时）当天活动 chip · 話したこと（双方资料 chip / 无 chip 提示）
//     · 補足 · 「記録される内容」预览；脚 キャンセル / 保存。
//   手机 network-detail-mobile.html 同名两块 = 整页 full()：objP · 表单卡 .mw-form · 話したこと 卡 · 補足 卡 · 预览 .mw-note；底部操作条 キャンセル / 保存。
// 逻辑沿用 orbit-2026/network/ContactLogModal（contact-log-model 的分组、预览、保存 = PATCH /api/contacts/:id 的 memo）。
// 还没选人时（从人脈 / ホーム 进来）先选：搜索框 + 人脈前几位（对标 Linear 的指派人选择；画板只画了选好之后）。
// 状态放在 useNsContactLogSession（NsNetworkActions 持有），电脑弹窗 / 手机整页由 NsShell 放进对应画框。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ProfilePayload } from "../../../../../features/profile/contract";
import { FRESH, answerFresh, lastAnswer, rememberAnswer } from "../../orbit-last-answer";
import { PROFILE_ANSWER_KEY } from "../../orbit-2026/account/profile-model";
import { drawerContactFrom, useNetworkT } from "../../orbit-2026/network/ContactDrawer";
import {
  CONTACT_LOG_CHANNELS, CONTACT_LOG_GROUP_VISIBLE, buildContactLogPatch, contactLogCanSave, contactLogEventsOn, contactLogGroups, timelineWithSystemEntries, tokyoToday,
  type ContactLogChannel, type ContactLogEventOption, type ContactLogGroupKey,
} from "../../orbit-2026/network/contact-log-model";
import { networkApi } from "../../orbit-2026/network/network-api";
import { initials } from "../../orbit-2026/ui/Basics";
import { I, useNsText, type NsMsg } from "../ns-ui";
import { NsModal, NsMObjP, NsObj, NsTextArea, go, nsFullPage, off, type NsLayers } from "../overlays/ns-overlay";
import { OX } from "../overlays/overlay-copy";
import { NS_EMPTY_FILTERS, nsNetworkQuery } from "./network-live";
import { Av } from "../ns-avatar";

const CHANNEL_KEY = { meeting: "logChannelMeeting", call: "logChannelCall", event: "logChannelEvent", email: "logChannelEmail", message: "logChannelMessage", other: "logChannelOther" } as const;
const GROUP_KEY = { theirIndustry: "logGroupIndustry", theirOffering: "logGroupOffering", theirSeeking: "logGroupSeeking", myOffering: "logGroupOffering", mySeeking: "logGroupSeeking", myTopics: "logGroupTopics" } as const;

type MyProfile = { offering: string[]; seeking: string[]; topics: string[] };
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const myProfileOf = (p: ProfilePayload | undefined): MyProfile | null => (p?.profile ? { offering: strings(p.profile.offering), seeking: strings(p.profile.seeking), topics: strings(p.profile.topics) } : null);

/** 交流を記録 的对象：id / 名字 / 「会社 · 役職」；其余（業界 / 双方资料 / 最後のやりとり）打开后读。 */
export type NsLogContact = { id: string; name: string; sub: string };
type Target = NsLogContact & { industry: readonly string[]; offering: readonly string[]; seeking: readonly string[]; last: NsMsg | null };
type Candidate = NsLogContact;

/** 门禁 / 预览用：设计稿画板的完整状态（不读接口）。 */
export interface NsLogFixture {
  target: Target; me: MyProfile; today: string; date: string; channel: ContactLogChannel;
  events: ContactLogEventOption[]; eventId: string | null; picked: string[]; extra: string; /** 从人脈一级页进来（右侧「相手を変える」） */ changeable: boolean;
}

const fmtDate = (iso: string) => iso.replace(/-/gu, "/");
const md = (iso: string) => { const m = /^\d{4}-(\d{2})-(\d{2})/u.exec(iso); return m ? `${Number(m[1])}/${Number(m[2])}` : ""; };

/** 最後のやりとり：时间线最新一条的「月/日 方式」（方式未知时只写日期）。 */
function lastOf(payload: Record<string, unknown>, channelName: (c: ContactLogChannel) => string): NsMsg | null {
  const c = drawerContactFrom(payload);
  if (!c) return null;
  const [top] = timelineWithSystemEntries(c.notes, c.lastInteraction, c.generatedInteraction);
  if (!top) return null;
  const at = (top as { occurredAt?: string; createdAt?: string }).occurredAt || (top as { createdAt?: string }).createdAt || "";
  const ch = (top as { channel?: ContactLogChannel }).channel;
  const day = md(at);
  return day ? [day, ch ? channelName(ch) : ""].filter(Boolean).join(" ") : null;
}

export interface NsLogSession {
  /** contact 已知 = 跳过选人；changeable = 右侧「相手を変える」（从人脈 / ホーム 进来）。 */
  start: (input: { contact?: NsLogContact; onSaved?: () => void; fixture?: NsLogFixture }) => void;
  open: boolean;
  layers: (mobile: boolean) => NsLayers;
}

export function useNsContactLogSession(): NsLogSession {
  const t = useNetworkT();
  const d = useNsText();
  const [open, setOpen] = useState(false);
  const [fixture, setFixture] = useState(false);
  const [changeable, setChangeable] = useState(false);
  const [me, setMe] = useState<MyProfile | null | undefined>(undefined);
  const [target, setTarget] = useState<Target | null>(null);
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState("");
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [channel, setChannel] = useState<ContactLogChannel>("meeting");
  const [today, setToday] = useState(() => tokyoToday());
  const [date, setDate] = useState(today);
  const [eventId, setEventId] = useState<string | null>(null);
  const [events, setEvents] = useState<ContactLogEventOption[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<ReadonlySet<ContactLogGroupKey>>(new Set());
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const onSaved = useRef<(() => void) | undefined>(undefined);
  const searchRef = useRef<HTMLInputElement>(null);
  const channelName = useCallback((c: ContactLogChannel) => t(CHANNEL_KEY[c]), [t]);

  const choose = useCallback((c: Candidate) => {
    setPicking(false); setPicked([]); setExpanded(new Set());
    setTarget({ ...c, industry: [], offering: [], seeking: [], last: null });
    void networkApi.detail(c.id).then((r) => {
      const contact = r.ok ? drawerContactFrom(r.data) : null;
      if (!contact || !r.ok) return;
      const industry = [contact.primaryIndustryLabel, contact.secondaryIndustryLabel].filter(Boolean).join(" · ") || contact.profileIndustry || "";
      setTarget((cur) => (cur?.id === c.id ? { ...cur, offering: contact.offering, seeking: contact.seeking, industry: industry ? [industry] : [], last: lastOf(r.data, channelName) } : cur));
    });
  }, [channelName]);

  const start: NsLogSession["start"] = useCallback(({ contact, onSaved: saved, fixture: fx }) => {
    onSaved.current = saved;
    setBusy(false); setFailed(false); setQ(""); setCandidates(null); setExpanded(new Set());
    if (fx) {
      setFixture(true); setChangeable(fx.changeable); setMe(fx.me); setTarget(fx.target); setPicking(false);
      setChannel(fx.channel); setToday(fx.today); setDate(fx.date); setEvents(fx.events); setEventId(fx.eventId); setPicked(fx.picked); setExtra(fx.extra);
      setOpen(true);
      return;
    }
    const now = tokyoToday();
    setFixture(false); setChangeable(!contact); setChannel("meeting"); setToday(now); setDate(now); setEvents(null); setEventId(null); setPicked([]); setExtra("");
    setTarget(null); setPicking(!contact);
    setMe((cur) => cur ?? myProfileOf(lastAnswer<ProfilePayload>(PROFILE_ANSWER_KEY)) ?? undefined);
    if (contact) choose(contact);
    setOpen(true);
  }, [choose]);

  // 自己的资料（話したこと 的「自分」一侧）：先用上次的回答，过期再读。
  useEffect(() => {
    if (!open || fixture) return;
    if (me && answerFresh(PROFILE_ANSWER_KEY, FRESH.slow)) return;
    let alive = true;
    void fetch("/api/profile", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((body: { success?: boolean; data?: ProfilePayload } | null) => {
      if (body?.success && body.data?.profile) rememberAnswer(PROFILE_ANSWER_KEY, body.data);
      if (alive) setMe((cur) => myProfileOf(body?.data ?? undefined) ?? cur ?? null);
    }).catch(() => { if (alive) setMe((cur) => cur ?? null); });
    return () => { alive = false; };
  }, [open, fixture]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !picking || fixture) return;
    let alive = true;
    const timer = setTimeout(() => {
      void networkApi.page(nsNetworkQuery({ query: q, tab: "all", filters: NS_EMPTY_FILTERS, facets: null, limit: 6 })).then((r) => {
        if (alive) setCandidates(r.ok ? r.data.items.map((c) => ({ id: c.id, name: c.displayName, sub: [c.organization.trim(), c.role.trim()].filter(Boolean).join(" · ") })) : []);
      });
    }, q ? 200 : 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [q, picking, open, fixture]);
  useEffect(() => { if (open && picking) searchRef.current?.focus(); }, [open, picking]);
  useEffect(() => {
    if (!open || fixture || channel !== "event" || events !== null) return;
    let alive = true;
    void networkApi.memoEventOptions().then((r) => { if (alive) setEvents(r.ok ? r.data.options : []); });
    return () => { alive = false; };
  }, [open, fixture, channel, events]);

  const close = useCallback(() => { if (!busy) setOpen(false); }, [busy]);
  const groups = useMemo(() => contactLogGroups({
    theirIndustry: target?.industry ?? [], theirOffering: target?.offering ?? [], theirSeeking: target?.seeking ?? [],
    myOffering: me?.offering ?? [], mySeeking: me?.seeking ?? [], myTopics: me?.topics ?? [],
  }), [target, me]);
  const noChips = me !== undefined && groups.length === 0;
  const dayEvents = channel === "event" ? contactLogEventsOn(events ?? [], date) : [];
  const eventTitle = dayEvents.find((e) => e.eventId === eventId)?.title ?? "";
  const patch = buildContactLogPatch({ channel, date, topics: picked, extra, eventId, copy: { bodyPrefix: t("logBodyPrefix"), joiner: t("logBodyJoiner") } });
  const preview = [eventTitle, patch.note.body].filter(Boolean).join("\n").replace(/\n/gu, "　");
  const canSave = Boolean(target) && !busy && contactLogCanSave({ topics: picked, extra, date });
  const toggle = (chip: string) => setPicked((cur) => (cur.includes(chip) ? cur.filter((x) => x !== chip) : [...cur, chip]));
  const setDay = (v: string) => { setDate(v); setEventId(null); };
  const save = async () => {
    if (!canSave || !target) return;
    if (fixture) { setOpen(false); return; }
    setBusy(true); setFailed(false);
    const r = await networkApi.updateDetail(target.id, patch as unknown as Record<string, unknown>);
    setBusy(false);
    if (!r.ok) { setFailed(true); return; }
    setOpen(false);
    onSaved.current?.();
  };

  const layers = (mobile: boolean): NsLayers => {
    if (!open) return {};
    const groupChips = (g: (typeof groups)[number], cls: "nw2-chip" | "mw-chip") => {
      const opened = expanded.has(g.key);
      const shown = opened ? g.chips : g.chips.filter((c, k) => k < CONTACT_LOG_GROUP_VISIBLE || picked.includes(c));
      const hidden = g.chips.length - shown.length;
      return <>{shown.map((c) => { const on = picked.includes(c); return <span key={c} className={`${cls}${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} title={c} onClick={() => toggle(c)}>{on ? <I n="check" /> : null}{c}</span>; })}
        {hidden > 0 ? <span className={`${cls} more`} {...go(() => setExpanded((cur) => new Set([...cur, g.key])))}>{t("logMore", { count: hidden })}</span> : null}</>;
    };
    const groupLabel = (g: (typeof groups)[number]) => <><b>{t(g.side === "them" ? "logWhoThem" : "logWhoMe")}</b>{t(GROUP_KEY[g.key])}</>;
    // ALG-C: the approved NS segmented control has four slots. Email/message entry awaits the shared six-option design; the API and read labels already support them.
    const seg = <span className="seg3">{CONTACT_LOG_CHANNELS.filter((k) => k !== "email" && k !== "message").map((k) => <span key={k} className={channel === k ? "on" : ""} role="radio" aria-checked={channel === k} tabIndex={0} onClick={() => setChannel(k)}>{t(CHANNEL_KEY[k])}</span>)}</span>;
    const dateInput = <input className="ns-srch-in" type="date" onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* 旧浏览器：照常聚焦 */ } }} aria-label={t("logDate")} value={date} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} />;
    const textarea = <NsTextArea label={t(noChips ? "logContent" : "logExtra")} value={extra} maxLength={2000} placeholder={t(noChips ? "logContentPlaceholder" : "logExtraPlaceholder")} onChange={(v) => { setExtra(v); if (failed) setFailed(false); }} />;
    const profileLink = t("logCompleteProfile").replace(/\s*›$/u, "");
    const err = failed ? <span className="emsg" role="alert">{t("logSaveFailed")}</span> : null;
    const saveBtn = (cls: string) => <span className={cls} aria-disabled={!canSave} style={off(!canSave)} {...go(() => void save())}>{t("logSave")}</span>;
    const sub = target?.sub ?? "";

    const search = <span className="lsrch ns-srch" style={{ width: "100%" }}><I n="search" /><span style={q ? { color: "var(--ink)" } : undefined}>{q || d(OX.searchPeople)}</span><input ref={searchRef} className="ns-srch-in" aria-label={d(OX.pickPerson)} value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 30 }} /></span>;

    if (!mobile) {
      const right = target ? (changeable
        ? <>{target.last ? <span className="nw2-s">{d(target.last)}</span> : null}<span className="btn3 xs" {...go(() => setPicking(true))}>{d(OX.changePerson)}</span></>
        : target.last ? <span className="nw2-s">{d({ t: OX.logLast, p: { when: d(target.last) } })}</span> : null) : null;
      const body = picking || !target ? <>{search}{(candidates ?? []).map((c) => <div key={c.id} className="nw3-obj" style={{ cursor: "pointer" }} {...go(() => choose(c))}><Av cls="avM m" t={initials(c.name)} seed={c.id} /><div className="t"><b>{c.name}</b><span>{c.sub}</span></div></div>)}</> : (
        <>
          <NsObj initial={initials(target.name)} name={target.name} sub={sub} right={right} />
          <div className="fld"><label>{t("logChannel")}</label><div>{seg}</div></div>
          <div className="fld"><label>{t("logDate")}</label><div className="inp ns-srch"><I n="calendar" /><span>{fmtDate(date)}</span><span className="nw2-s">{date === today ? t("logToday") : ""}</span>{dateInput}</div></div>
          {dayEvents.length ? <div className="fld"><label>{t("logEvent")}</label><div className="nw2-chips">{dayEvents.map((e) => { const on = eventId === e.eventId; return <span key={e.eventId} className={`nw2-chip${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={() => setEventId(on ? null : e.eventId)}>{on ? <I n="check" /> : null}{e.title}</span>; })}</div></div> : null}
          {me === undefined ? null : noChips
            ? <div className="fld"><label>{t("logTopicsPlain")}</label><div className="nw2-note"><I n="note" /><span>{t("logEmpty")}<a className="nw2-go" href="/app/profile?edit=tags">{profileLink}<I n="right" /></a></span></div></div>
            : <div className="fld"><label>{t("logTopics")}</label><div className="nw2-side">{(["them", "me"] as const).map((who) => groups.some((g) => g.side === who) ? <div key={who}>{groups.filter((g) => g.side === who).map((g) => <div key={g.key} className="nw2-grp"><span>{groupLabel(g)}</span><div className="nw2-chips">{groupChips(g, "nw2-chip")}</div></div>)}</div> : null)}</div></div>}
          <div className="fld"><label>{t(noChips ? "logContent" : "logExtra")}</label>{textarea}</div>
          {preview ? <div className="nw2-note"><I n="list" /><span>{t("logPreview")}<b>{t(CHANNEL_KEY[channel])}</b> · {preview}</span></div> : null}
          {err}
        </>
      );
      return { desktop: <NsModal title={d(OX.logTitle)} sub={d(OX.logSub)} onClose={close} busy={busy} foot={<><span className="sp" /><span className="btn3" {...go(close, busy)}>{t("logCancel")}</span>{saveBtn("btn3 p")}</>}>{body}</NsModal> };
    }

    const mBody = picking || !target ? (
      <><div className="mw-tool">{search}</div><div className="card mw-list">{(candidates ?? []).map((c) => <div key={c.id} className="mw-row" {...go(() => choose(c))}><Av cls="avM m" t={initials(c.name)} seed={c.id} /><div className="m"><b>{c.name}</b><div className="s"><span>{c.sub}</span></div></div><span className="r" /></div>)}</div></>
    ) : (
      <>
        <NsMObjP initial={initials(target.name)} name={target.name} sub={changeable && target.last ? [sub, d(target.last)].filter(Boolean).join(" · ") : sub}
          right={changeable ? <span className="btn3 xs" {...go(() => setPicking(true))}>{d(OX.changePerson)}</span> : target.last ? d(target.last) : null} />
        <div className="card"><div className="mw-form">
          <div className="fld"><label>{t("logChannel")}</label><div>{seg}</div></div>
          <div className="fld"><label>{t("logDate")}</label><div className="inp ns-srch"><I n="calendar" /><span>{fmtDate(date)}</span><span className="mw-p s">{date === today ? t("logToday") : ""}</span>{dateInput}</div></div>
          {dayEvents.length ? <div className="fld"><label>{t("logEvent")}</label><div className="mw-choice">{dayEvents.map((e) => { const on = eventId === e.eventId; return <span key={e.eventId} className={`mw-chip${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={() => setEventId(on ? null : e.eventId)}>{on ? <I n="check" /> : null}{e.title}</span>; })}</div></div> : null}
        </div></div>
        {me === undefined ? null : noChips
          ? <div className="mw-note"><I n="note" /><span>{t("logTopicsPlain")}：{t("logEmpty")}<a href="/app/profile?edit=tags">{t("logCompleteProfile")}</a></span></div>
          : <div className="card"><div className="mw-form"><div className="mw-fsec"><b>{d(OX.logTalked)}</b><span>{d(OX.logMulti)}</span></div>
            {groups.map((g) => <div key={g.key} className="fld"><label>{groupLabel(g)}</label><div className="mw-choice">{groupChips(g, "mw-chip")}</div></div>)}</div></div>}
        <div className="card"><div className="fld"><label>{t(noChips ? "logContent" : "logExtra")}</label>{textarea}</div></div>
        {preview ? <div className="mw-note"><I n="list" /><span>{t("logPreview")}<b>{t(CHANNEL_KEY[channel])}</b> · {preview}</span></div> : null}
        {err}
      </>
    );
    return { mobilePage: nsFullPage({ title: d(OX.logTitle), sub: d(OX.logSub), body: mBody, onBack: close, backLabel: d(OX.back),
      btns: <><span className="btnS" {...go(close, busy)}>{t("logCancel")}</span>{saveBtn("btnP")}</> }) };
  };

  return { start, open, layers };
}
