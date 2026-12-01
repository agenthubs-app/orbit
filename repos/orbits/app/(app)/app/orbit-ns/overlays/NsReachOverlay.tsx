"use client";

// 連絡する + 候補の時間を選ぶ（NSW4-A）。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html B6「連絡する · メッセージ」/ B8「連絡する · メールの下書き」（mdl + obj3 + fld …）/ B7「候補の時間を選ぶ · 弹窗 L」（.nw2-wk 一周格子）
//   手机 network-detail-mobile.html 同名三块 = 整页 full()（objP + 卡片 + .mw-actbar）；候補の時間 = 月历 .mw-dp + 当天时间 + 已选候補
// 逻辑沿用现有组件（功能不变）：orbit-2026/network/ContactReachModal（eligibility 决定走站内信 / 邮件草稿；模板草稿 0 次模型调用；
//   站内信 = 一次 POST …/messages（带候选时间 = 日程提案），同一内容重试用同一 Idempotency-Key；邮件只复制 / mailto，Orbit 不发邮件；
//   未发送的字按 账号 + 人 + 路径 存在本标签页 contact-reach-draft）与 orbit-2026/calendar/MeetingSlotPicker（空き時間 30 分格子、
//   点一格 = 一段会面长度、按住拖 = 涂一段、站内信切成 ≤5 个候选且至少 3 个、邮件写成时间段文字；打开时预选直近 3 件）。
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import type { OrbitLanguage } from "../../../../../shared/contract/language";
import type { SchedulingAvailabilitySettings } from "../../../../../shared/contract/scheduling-availability";
import {
  addLocalDays, availabilityGrid, cellsInRanges, formatMeetingRangesText, isCellPaintable, localDateOf, localWeekday, paintRect, paintTap, paintedRanges,
  replaceMeetingSlotsText, seedMeetingSlots, sliceMeetingCandidates, type MeetingBusyAvailability, type MeetingSlot,
} from "../../../../../shared/compute/meeting-slots";
import { useOrbitLanguage } from "../../orbit-language-context";
import { useSharedReadAccount } from "../../orbit-shared-read-account";
import { createMeetingAvailabilityClient } from "../../orbit-2026/calendar/meeting-availability";
import { mediumOf, type MeetingFormat, type MeetingSlotSelection } from "../../orbit-2026/calendar/MeetingSlotPicker";
import { dayLabel, mediumLabel, rulesSummary, slotLabel } from "../../orbit-2026/calendar/meeting-slot-text";
import { effectiveTimeZone, schedulingRulesFor } from "../../orbit-2026/calendar/scheduling-availability-client";
import { taskCopy } from "../../orbit-2026/copy/task";
import { pickCopy } from "../../orbit-2026/copy/types";
import { mailtoHref, reachPathOf } from "../../orbit-2026/network/ContactReachModal";
import { clearReachDraft, readReachDraft, saveReachDraft, type ReachPath } from "../../orbit-2026/network/contact-reach-draft";
import { drawerContactFrom } from "../../orbit-2026/network/ContactDrawer";
import { networkApi, type ReachEligibility } from "../../orbit-2026/network/network-api";
import { fillCopy } from "../../orbit-2026/ui";
import { initials } from "../../orbit-2026/ui/Basics";
import { NsAppointmentCard } from "../inbox/NsAppointmentCard";
import { I, useNsText, type NsMsg } from "../ns-ui";
import { J, NsInput, NsModal, NsMObjP, NsObj, NsTextArea, go, nsCopy, nsFullPage, off, type NsLayers } from "./ns-overlay";
import { OX } from "./overlay-copy";

const MAX = 5;
const CELL = 30;
const HORIZON_DAYS = 14;
const MINUTE = 60_000;
const DURATIONS = [30, 45, 60] as const;
const FORMATS: readonly [MeetingFormat, keyof typeof OX][] = [["video", "online"], ["in_person", "inPerson"], ["phone", "call"]];
const EMAIL = /^[^\s@?&#/]+@[^\s@?&#/]+\.[^\s@?&#/]+$/;
const spanOf = (slot: MeetingSlot) => Date.parse(slot.endsAt) - Date.parse(slot.startsAt);
const newId = () => { try { return crypto.randomUUID(); } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}`; } };

/** 空き時間的来源：设置（规则）+ 时区 + 忙碌时间 + 现在（门禁示例数据直接给）。 */
export interface NsSlotEnv { rules: SchedulingAvailabilitySettings; zone: string; availability: MeetingBusyAvailability | null; now: number; /** 只示例数据：忙碌格里的字（键 =「YYYY-MM-DD HH:mm」；真实日历不读标题） */ busyLabels?: Record<string, string>; /** 只示例数据：副标题（设计稿写的规则与画出来的格子行数不同） */ rulesText?: string }

/** 门禁 / 预览：设计稿画板的完整状态（不读接口、不发送）。 */
export interface NsReachFixture {
  contactId: string; name: string; org: string; path: ReachPath; email: string; subject: string; body: string;
  proposal: MeetingSlotSelection | null; env: NsSlotEnv; /** 邮件：正文里已插入的时间段（「時間を選び直す」只替换这一段） */ insertedBlock?: string;
  /** 打开即在「候補の時間を選ぶ」（B7）：painted = 涂好的时间段；seeded = 预选的提示 */
  picker?: { ranges: MeetingSlot[]; seeded: boolean; mobileDay: string };
}

type ReachError = "reachSendFailed" | "reachOffline" | "reachStale" | "reachMeetingUnavailable";
const ERROR_TEXT: Record<ReachError, NsMsg> = {
  reachSendFailed: { ja: "送信できませんでした。内容はそのまま残っています。", zh: "没能发送，内容已保留。", en: "Couldn't send. Your text is still here." },
  reachOffline: { ja: "オフラインのため送信できません。内容はそのまま残っています。", zh: "离线，无法发送。内容已保留。", en: "You're offline, so this can't be sent. Your text is kept." },
  reachStale: { ja: "相手とのつながりが変わりました。閉じて開き直してください。", zh: "和对方的关系有变化，请关闭后重新打开。", en: "Your connection changed. Close and open this again." },
  reachMeetingUnavailable: { ja: "この相手には日程を提案できません。時間を外して送信してください。", zh: "无法向这位联系人提议日程，请移除时间后发送。", en: "You can't propose times to this person. Remove the times and send." },
};

type Session = {
  contactId: string; name: string; org: string; email: string; path: ReachPath; eligibility: ReachEligibility | null; fixture: boolean;
};
type Drag = { anchor: [number, number]; current: [number, number]; erase: boolean; moved: boolean; pointerId: number };

export interface NsReachSession {
  /** 先读 eligibility（能不能站内发）与名刺上的邮箱 / 公司，再打开（约 1–3 秒，与旧弹窗相同）。 */
  start: (contactId: string, name: string) => void;
  startFixture: (fx: NsReachFixture) => void;
  open: boolean;
  layers: (mobile: boolean) => NsLayers;
}

export function useNsReachSession(say: (m: NsMsg) => void): NsReachSession {
  const t = useNsText();
  const language = useOrbitLanguage().language as OrbitLanguage;
  const { account } = useSharedReadAccount();
  const tk = useCallback((key: keyof typeof taskCopy, values?: Record<string, string | number>) => fillCopy(pickCopy(taskCopy[key], language), values ?? {}), [language]);
  const [s, setS] = useState<Session | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [proposal, setProposal] = useState<MeetingSlotSelection | null>(null);
  const [picked, setPicked] = useState<MeetingSlotSelection | null>(null);
  const [insertedBlock, setInsertedBlock] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeUnknown, setActiveUnknown] = useState(false);
  const [canPropose, setCanPropose] = useState(false);
  const [conversation, setConversation] = useState<{ id: string; version: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ReachError | null>(null);
  const composeId = useRef(newId());
  const attempt = useRef<{ fingerprint: string; revision: number } | null>(null);

  // 候補の時間を選ぶ
  const [pickOpen, setPickOpen] = useState(false);
  const [env, setEnv] = useState<NsSlotEnv | null | undefined>(undefined);
  const [painted, setPainted] = useState<Set<string> | null>(null);
  const [startRanges, setStartRanges] = useState<MeetingSlot[] | null>(null);
  const [duration, setDuration] = useState<number>(60);
  const [format, setFormat] = useState<MeetingFormat>("video");
  const [place, setPlace] = useState("");
  const [week, setWeek] = useState(0);
  const [seeded, setSeeded] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [mDay, setMDay] = useState<string | null>(null);
  const [mMonth, setMMonth] = useState(0);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const reader = useMemo(() => createMeetingAvailabilityClient(), []);

  const reset = () => {
    setError(null); setSending(false); setActiveUnknown(false); setPickOpen(false); setEnv(undefined); setPainted(null); setStartRanges(null);
    setWeek(0); setSeeded(false); setDrag(null); setMDay(null); setMMonth(0); setPlace("");
    composeId.current = newId(); attempt.current = null;
  };

  const start = useCallback((contactId: string, name: string) => {
    void Promise.all([networkApi.eligibility(contactId), networkApi.detail(contactId)]).then(([eligibility, detail]) => {
      const c = detail.ok ? drawerContactFrom(detail.data) : null;
      const el = eligibility.ok ? eligibility.data : null;
      const path = reachPathOf(el);
      const saved = readReachDraft(account, contactId, path);
      reset();
      setS({ contactId, name, org: c?.organization.trim() ?? "", email: c?.primaryEmail ?? "", path, eligibility: el, fixture: false });
      setBody(saved?.body ?? null); setSubject(saved?.subject ?? "");
      setProposal(path === "orbit" ? saved?.proposal ?? null : null);
      setPicked(path === "email" ? saved?.picked ?? null : null);
      setInsertedBlock(path === "email" ? saved?.insertedBlock ?? null : null);
      setActiveId(el?.activeAppointmentId ?? null); setCanPropose(Boolean(el?.canProposeMeeting));
      setConversation(el?.conversationId && el.qualificationVersion ? { id: el.conversationId, version: el.qualificationVersion } : null);
      if (!saved) {
        void networkApi.reconnectDraft(contactId, language).then((r) => {
          setBody((cur) => cur ?? (r.ok ? r.data.draft.body : ""));
          if (r.ok) setSubject((cur) => cur || r.data.draft.subject);
        });
      }
    });
  }, [account, language]); // eslint-disable-line react-hooks/exhaustive-deps

  const startFixture = useCallback((fx: NsReachFixture) => {
    reset();
    setS({ contactId: fx.contactId, name: fx.name, org: fx.org, email: fx.email, path: fx.path, eligibility: null, fixture: true });
    setBody(fx.body); setSubject(fx.subject); setProposal(fx.proposal); setPicked(null); setInsertedBlock(fx.insertedBlock ?? null);
    setActiveId(null); setCanPropose(true); setConversation(null);
    if (fx.picker) {
      setEnv(fx.env); setDuration(fx.env.rules.durationMinutes); setFormat("video"); setStartRanges(fx.picker.ranges); setSeeded(fx.picker.seeded); setMDay(fx.picker.mobileDay); setPickOpen(true);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 未发送的字留在本标签页（示例数据不存）。
  useEffect(() => {
    if (!s || s.fixture || body === null) return;
    saveReachDraft(account, s.contactId, s.path, s.path === "orbit" ? { body, proposal } : { body, subject, picked, insertedBlock });
  }, [account, s, body, subject, proposal, picked, insertedBlock]);

  const close = useCallback(() => { if (!sending) { setS(null); setPickOpen(false); } }, [sending]);
  const email = s?.path === "email";
  const minimum = email ? 1 : 3;

  /* ——— 候補の時間を選ぶ：打开时读一次规则与空き時間 ——— */
  const openPicker = () => {
    const initial = email ? picked : proposal;
    setPickOpen(true); setEnv(undefined); setPainted(null); setWeek(0); setDrag(null); setMDay(null); setMMonth(0);
    setStartRanges(initial ? (initial.ranges ?? initial.slots).map((x) => ({ ...x })) : null);
    setDuration(initial?.durationMinutes ?? 60); setFormat(initial?.format ?? "video"); setPlace(initial?.place ?? ""); setSeeded(false);
    if (s?.fixture) return;
    const controller = new AbortController();
    void (async () => {
      const rules = await schedulingRulesFor(controller.signal);
      const zone = initial?.timeZone ?? effectiveTimeZone(rules) ?? "UTC";
      const now = Date.now();
      let read: MeetingBusyAvailability | null = null;
      try { const r = await reader.load(zone, now, controller.signal, { firstDay: 0 }); read = r.orbitOnly && !r.complete ? { ...r, complete: true } : r; } catch { read = null; }
      if (!initial) {
        setDuration(rules.durationMinutes);
        const seed = read ? seedMeetingSlots(rules, { timeZone: zone, now, availability: read, durationMinutes: rules.durationMinutes }) : [];
        setStartRanges(seed); setSeeded(seed.length > 0);
      }
      setEnv({ rules, zone, availability: read, now });
    })();
  };

  const today = env ? localDateOf(env.now, env.zone) : null;
  const firstMonday = useMemo(() => {
    if (!today) return null;
    const order = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
    const wd = localWeekday(today);
    return addLocalDays(today, -(wd ? order.indexOf(wd) : 0));
  }, [today]);
  const lastDay = today ? addLocalDays(today, HORIZON_DAYS) : null;
  const allDays = useMemo(() => {
    if (!firstMonday || !env || !lastDay) return [];
    const weekdays = new Set(env.rules.weekdays);
    const days: string[] = [];
    for (let date: string | null = firstMonday; date && date <= lastDay; date = addLocalDays(date, 1)) if (weekdays.has(localWeekday(date)!)) days.push(date);
    return days;
  }, [firstMonday, env, lastDay]);
  const grid = useMemo(() => (env ? availabilityGrid(env.rules, { timeZone: env.zone, now: env.now, days: allDays, availability: env.availability, durationMinutes: CELL }) : null), [env, allDays]);
  useEffect(() => { if (grid && startRanges && !painted) setPainted(cellsInRanges(grid.days, startRanges)); }, [grid, startRanges, painted]);

  const shownMonday = firstMonday ? addLocalDays(firstMonday, week * 7) : null;
  const weekEnd = shownMonday ? addLocalDays(shownMonday, 6) : null;
  const weekDays = useMemo(() => (grid && shownMonday && weekEnd ? grid.days.filter((day) => day.date >= shownMonday && day.date <= weekEnd) : []), [grid, shownMonday, weekEnd]);
  const perMeeting = Math.max(1, Math.round(duration / CELL));
  const current = useMemo(() => painted ?? new Set<string>(), [painted]);
  const ranges = useMemo(() => (grid ? paintedRanges(grid.days, current) : []), [grid, current]);
  const slices = useMemo(() => sliceMeetingCandidates(ranges, duration, MAX), [ranges, duration]);
  const longRanges = ranges.filter((r) => spanOf(r) >= duration * MINUTE);
  const marks = useMemo(() => {
    const number = new Map<string, number>();
    const short = grid ? cellsInRanges(grid.days, slices.short) : new Set<string>();
    if (!email) [...slices.sent, ...slices.extra].forEach((slot, k) => number.set(slot.startsAt, k + 1));
    else longRanges.forEach((slot, k) => number.set(slot.startsAt, k + 1));
    return { number, short };
  }, [grid, slices, email, longRanges]);
  const preview = useMemo(() => {
    if (!drag) return null;
    const cells = drag.moved ? paintRect(weekDays, drag.anchor, drag.current) : [weekDays[drag.anchor[0]]?.cells[drag.anchor[1]]?.startsAt ?? ""];
    return { cells: new Set(cells), erase: drag.erase };
  }, [drag, weekDays]);
  const medium = mediumOf(format, place);
  const placeMissing = format === "in_person" && !email && !place.trim();
  const count = email ? longRanges.length : slices.sent.length;
  const canInsert = Boolean(grid && painted && env && count >= minimum && medium && !placeMissing);
  const update = (next: Set<string>) => { setSeeded(false); setPainted(next); };
  const insert = () => {
    if (!canInsert || !env || !medium) return;
    const selection: MeetingSlotSelection = { slots: slices.sent, ranges, durationMinutes: duration, format, place: place.trim(), medium, timeZone: env.zone };
    setPickOpen(false); setError(null);
    if (!email) { setProposal(selection); return; }
    const lineKey = selection.format === "in_person" ? "reachLinePlace" : selection.format === "video" ? "reachLineLink" : "reachLinePhone";
    const paragraph = formatMeetingRangesText(selection.ranges ?? selection.slots, { language, timeZone: selection.timeZone, durationMinutes: selection.durationMinutes, medium: selection.format });
    const lines: Record<string, NsMsg> = { reachLinePlace: { ja: "場所：{value}", zh: "地点：{value}", en: "Place: {value}" }, reachLineLink: { ja: "会議リンク：{value}", zh: "会议链接：{value}", en: "Meeting link: {value}" }, reachLinePhone: { ja: "電話：{value}", zh: "电话：{value}", en: "Phone: {value}" } };
    const block = paragraph && selection.place ? `${paragraph}\n${t(lines[lineKey]!, { value: selection.place })}` : paragraph;
    setBody((cur) => replaceMeetingSlotsText(cur ?? "", block, { previous: insertedBlock }));
    setInsertedBlock(block || null); setPicked(selection);
  };

  const cellAt = (x: number, y: number): [number, number] | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-cell-day]");
    if (!el || !gridRef.current?.contains(el)) return null;
    return [Number(el.dataset.cellDay), Number(el.dataset.cellRow)];
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || drag) return;
    const at = cellAt(e.clientX, e.clientY);
    const cell = at ? weekDays[at[0]]?.cells[at[1]] : undefined;
    if (!at || !cell || !isCellPaintable(cell)) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 可选 */ }
    setDrag({ anchor: at, current: at, erase: current.has(cell.startsAt!), moved: false, pointerId: e.pointerId });
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const at = cellAt(e.clientX, e.clientY);
    if (!at || (at[0] === drag.current[0] && at[1] === drag.current[1])) return;
    setDrag({ ...drag, current: at, moved: true });
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    setDrag(null);
    if (!drag.moved) { update(paintTap(weekDays, current, drag.anchor[0], drag.anchor[1], perMeeting)); return; }
    const next = new Set(current);
    for (const key of paintRect(weekDays, drag.anchor, drag.current)) { if (drag.erase) next.delete(key); else next.add(key); }
    update(next);
  };

  /* ——— 发送（站内信）/ 复制（邮件） ——— */
  const send = async () => {
    if (!s || s.path !== "orbit" || sending || body === null || !body.trim()) return;
    if (s.fixture) { close(); return; }
    setError(null);
    if (typeof navigator !== "undefined" && navigator.onLine === false) { setError("reachOffline"); return; }
    setSending(true);
    try {
      let target = conversation;
      if (!target) {
        const started = await networkApi.startConversation(s.contactId);
        if ("reason" in started) { setError(started.reason === "not_found" || started.reason === "invalid" ? "reachStale" : "reachSendFailed"); return; }
        if (!started.data.conversationId || !started.data.qualificationVersion) { setError("reachStale"); return; }
        target = { id: started.data.conversationId, version: started.data.qualificationVersion };
        setConversation(target);
      }
      const request = {
        body: body.trim(), qualificationVersion: target.version,
        ...(proposal ? { proposal: { candidateTimes: proposal.slots.map((slot) => ({ startsAtUtc: new Date(slot.startsAt).toISOString() })), durationMinutes: proposal.durationMinutes, medium: proposal.medium, note: "", timezone: proposal.timeZone } } : {}),
      };
      const fingerprint = JSON.stringify([target.id, request]);
      if (!attempt.current || attempt.current.fingerprint !== fingerprint) attempt.current = { fingerprint, revision: (attempt.current?.revision ?? -1) + 1 };
      const result = await networkApi.sendMessage(target.id, request, `reach:${composeId.current}:${attempt.current.revision}`);
      if (!("reason" in result)) {
        clearReachDraft(account, s.contactId, "orbit");
        setSending(false); setS(null);
        say({ ja: "送信しました", zh: "已发送", en: "Sent" });
        return;
      }
      if (result.reason === "active") { setProposal(null); setActiveId(result.appointmentId); setActiveUnknown(!result.appointmentId); return; }
      if (result.reason === "meeting_unavailable") { setCanPropose(false); setError("reachMeetingUnavailable"); return; }
      setError(result.reason === "stale" ? "reachStale" : "reachSendFailed");
    } finally { setSending(false); }
  };
  const copyDraft = async () => { say((await nsCopy(subject ? `${subject}\n\n${body ?? ""}` : body ?? "")) ? OX.copied : OX.copyFailed); };

  const layers = (mobile: boolean): NsLayers => {
    if (!s) return {};
    const initial = initials(s.name) || "·";
    if (pickOpen) return pickerLayers(mobile, initial);
    const orbit = s.path === "orbit";
    const tag = <span className={`ptag ${orbit ? "goal" : "plain"}`}>{t(orbit ? OX.reachTagMsg : OX.reachTagMail)}</span>;
    const objSub = [s.org, t(orbit ? OX.reachUsing : OX.reachCard)].filter(Boolean).join(" · ");
    const loading = body === null;
    const mailto = !orbit ? mailtoHref(s.email, subject, body ?? "") : null;
    const toValid = EMAIL.test(s.email.trim());
    const err = error ? <span className="emsg" role="alert" data-reach-error={error}>{t(ERROR_TEXT[error])}</span> : null;
    const active = orbit && canPropose && (activeId || activeUnknown) ? <div className="fld" data-reach-active=""><label>{t(OX.reachActive)}</label>{activeId ? <NsAppointmentCard appointmentId={activeId} mobile={mobile} /> : null}</div> : null;
    const propHead = proposal ? t(OX.reachPropHead, { minutes: proposal.durationMinutes, medium: mediumLabel(proposal.format, language) }) : "";
    const insertBtn = (label: NsMsg, cls: string) => <span className={cls} aria-disabled={loading} style={off(loading)} {...go(openPicker, loading)}><I n="calendar" />{t(label)}</span>;
    const textarea = (cls: string, minHeight: number | undefined) => <NsTextArea cls={cls} style={minHeight ? { minHeight } : undefined} label={t(orbit ? OX.reachMessage : OX.reachBody)} value={body ?? ""} disabled={loading} onChange={(v) => { setBody(v); setError(null); }} />;
    const canSend = !sending && !loading && Boolean(body?.trim());

    if (!mobile) {
      const bodyNodes = orbit ? (
        <>
          <NsObj initial={initial} seed={s.contactId} name={s.name} sub={objSub} right={tag} />
          <div className="fld"><label>{t(OX.reachMessage)}</label>{textarea("nw2-pre", 150)}</div>
          {active ?? (!canPropose ? null : proposal ? (
            <div className="nw2-prop" data-reach-proposal=""><div className="pr-h"><I n="calendar" /><span>{propHead}</span><span className="sp" /><span className="btn3 xs" {...go(openPicker)}>{t(OX.reachFix)}</span><span className="btn3 xs" {...go(() => setProposal(null))}>{t(OX.reachDrop)}</span></div>
              {proposal.slots.map((slot, k) => <div key={slot.startsAt} className="pr-s"><span className="no">{k + 1}</span>{slotLabel(slot, proposal.timeZone, language)}</div>)}</div>
          ) : <div className="nw2-row">{insertBtn(OX.reachInsert, "btn3")}</div>)}
          {err}
        </>
      ) : (
        <>
          <NsObj initial={initial} seed={s.contactId} name={s.name} sub={objSub} right={tag} />
          <div className="fld"><label>{t(OX.reachTo)}</label><div className="nw2-ro">{toValid ? <>{s.email.trim()} <em>· {t(OX.reachToSource)}</em></> : <em>{t(OX.reachToNone)}</em>}</div></div>
          <div className="fld"><label>{t(OX.reachSubject)}</label><NsInput label={t(OX.reachSubject)} value={subject} onChange={(v) => setSubject(v)} /></div>
          <div className="fld"><label>{t(OX.reachBody)}</label>{textarea("nw2-pre", 196)}</div>
          <div className="nw2-row">{insertBtn(insertedBlock ? OX.reachRepick : OX.reachInsert, "btn3")}</div>
          {err}
        </>
      );
      const foot = orbit
        ? <>{proposal ? <span className="nt"><I n="calendar" />{t(OX.reachConfirmNote)}</span> : null}<span className="sp" /><span className="btn3" {...go(close, sending)}>{t(OX.cancel)}</span><span className="btn3 p" aria-disabled={!canSend} style={off(!canSend)} {...go(() => void send())} data-reach-send=""><I n="send" />{t(sending ? OX.reachSending : OX.reachSend)}</span></>
        : <><span className="nt" title={t(OX.reachNoSend)}><I n="lock" /></span><span className="sp" /><span className="btn3" aria-disabled={loading} style={off(loading)} {...go(() => void copyDraft(), loading)}><J n="copy" />{t(OX.reachCopy)}</span>
          {mailto ? <a className="btn3 p" href={mailto} data-reach-mailto=""><J n="open" />{t(OX.reachOpenMail)}</a> : <span className="btn3 p" aria-disabled style={off(true)}><J n="open" />{t(OX.reachOpenMail)}</span>}</>;
      return { desktop: <NsModal title={t(OX.reach)} sub={orbit ? t(OX.reachOrbitSub) : undefined} onClose={close} busy={sending} foot={foot}>{bodyNodes}</NsModal> };
    }

    const mBody = orbit ? (
      <>
        <NsMObjP initial={initial} seed={s.contactId} name={s.name} sub={objSub} right={tag} />
        <div className="card"><div className="fld"><label>{t(OX.reachMessage)}</label>{textarea("", undefined)}</div></div>
        {active ?? (!canPropose ? null : proposal ? (
          <div className="card mw-stack" data-reach-proposal=""><div className="mw-line"><span className="mw-ctx"><I n="calendar" /><span>{propHead}</span></span><span className="sp" /><span className="btn3 xs" {...go(openPicker)}>{t(OX.reachFix)}</span><span className="btn3 xs" {...go(() => setProposal(null))}>{t(OX.reachDrop)}</span></div>
            <div className="mw-ul n">{proposal.slots.map((slot, k) => <div key={slot.startsAt}><i>{k + 1}</i><div className="num">{slotLabel(slot, proposal.timeZone, language)}</div></div>)}</div></div>
        ) : <div className="mw-btns">{insertBtn(OX.reachInsert, "btnS")}</div>)}
        {err}
      </>
    ) : (
      <>
        <NsMObjP initial={initial} seed={s.contactId} name={s.name} sub={objSub} right={tag} />
        <div className="card"><div className="mw-form">
          <div className="fld"><label>{t(OX.reachTo)}</label><div className="mw-p">{toValid ? <>{s.email.trim()} <span className="mw-src">· {t(OX.reachToSource)}</span></> : <span className="mw-src">{t(OX.reachToNone)}</span>}</div></div>
          <div className="fld"><label>{t(OX.reachSubject)}</label><NsInput label={t(OX.reachSubject)} value={subject} onChange={(v) => setSubject(v)} /></div>
          <div className="fld"><label>{t(OX.reachBody)}</label>{textarea("", undefined)}</div>
        </div><div className="mw-btns">{insertBtn(insertedBlock ? OX.reachRepick : OX.reachInsert, "btnS")}</div></div>
        {err}
      </>
    );
    return { mobilePage: orbit
      ? nsFullPage({ title: t(OX.reach), sub: t(OX.reachOrbitSub), body: mBody, onBack: close, backLabel: t(OX.back),
        note: proposal ? <><I n="calendar" />{t(OX.reachConfirmNote)}</> : undefined,
        btns: <><span className="btnS" {...go(close, sending)}>{t(OX.cancel)}</span><span className="btnP" aria-disabled={!canSend} style={off(!canSend)} {...go(() => void send())}><I n="send" />{t(sending ? OX.reachSending : OX.reachSend)}</span></> })
      : nsFullPage({ title: t(OX.reach), body: mBody, onBack: close, backLabel: t(OX.back), fit: true,
        btns: <><span className="btnS" aria-disabled={loading} style={off(loading)} {...go(() => void copyDraft(), loading)}><J n="copy" />{t(OX.reachCopy)}</span>
          {mailto ? <a className="btnP" href={mailto}><J n="open" />{t(OX.reachOpenMail)}</a> : <span className="btnP" aria-disabled style={off(true)}><J n="open" />{t(OX.reachOpenMail)}</span>}</> }) };
  };

  function pickerLayers(mobile: boolean, initial: string): NsLayers {
    if (!s) return {};
    const back = () => setPickOpen(false);
    const ready = Boolean(grid && painted);
    const summary = env?.rulesText ? env.rulesText : env ? (() => { const r = rulesSummary(env.rules, language); return tk("pickRules", { days: r.days, start: r.start, end: r.end, notice: r.notice }); })() : "";
    const sub = [s.org].filter(Boolean).join("");
    const objSub = t(email ? OX.pickForMail : OX.pickFor, { org: sub ? `${sub} · ` : "" });
    const durations = [...new Set<number>([...DURATIONS, ...(env ? [env.rules.durationMinutes] : [])])].sort((a, b) => a - b);
    const segDur = <span className="seg3">{durations.map((n) => <span key={n} className={duration === n ? "on" : ""} role="radio" aria-checked={duration === n} tabIndex={0} onClick={() => { setDuration(n); setSeeded(false); }}>{t(OX.minutes, { n })}</span>)}</span>;
    const segFmt = <span className="seg3">{FORMATS.map(([k, label]) => <span key={k} className={format === k ? "on" : ""} role="radio" aria-checked={format === k} tabIndex={0} onClick={() => { setFormat(k); setPlace(""); }}>{t(OX[label] as NsMsg)}</span>)}</span>;
    const placeField = format === "in_person" && !email ? <div className="fld"><label>{t(OX.place)}</label><NsInput label={t(OX.place)} value={place} maxLength={500} onChange={(v) => setPlace(v)} />{placeMissing ? <span className="hint">{t(OX.placeNeed)}</span> : null}</div> : null;
    const note = !ready ? "" : seeded ? t(OX.seeded, { n: count }) : !env?.availability || !env.availability.complete ? t(OX.unverified) : count < minimum ? t(OX.needThree, { n: minimum }) : "";
    const insertLabel = t(OX.insertN, { n: count });
    const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

    if (!mobile) {
      const cols = Math.max(weekDays.length, 1);
      const cellsNode = grid && painted ? (
        <div className="nw2-wk" ref={gridRef} role="grid" aria-label={t(OX.legendGesture)} style={cols === 5 ? undefined : { gridTemplateColumns: `52px repeat(${cols}, minmax(0, 1fr))` }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDrag(null)} data-slot-grid="">
          <span />{weekDays.map((day) => <span key={day.date}>{dayLabel(day.date, language)}</span>)}
          {grid.rows.map((time, row) => (
            <FragmentRow key={time} time={time} half={row % 2 === 1}>
              {weekDays.map((day, di) => {
                const cell = day.cells[row];
                if (!cell) return <i key={day.date} />;
                const key = cell.startsAt ?? "";
                const paintable = isCellPaintable(cell);
                const pv = preview && key && preview.cells.has(key) ? (preview.erase ? "erase" : "paint") : null;
                const on = paintable && (pv === "paint" || (current.has(key) && pv !== "erase"));
                const n = on ? marks.number.get(key) : undefined;
                const cls = on ? `pick${marks.short.has(key) ? " short" : ""}` : cell.state === "busy" ? "busy" : cell.state === "off" ? "off" : "";
                const label = on ? (n !== undefined ? t(OX.candidate, { n }) : "") : cell.state === "busy" ? env?.busyLabels?.[`${day.date} ${cell.time}`] ?? "" : "";
                return <i key={day.date} className={cls || undefined} role="gridcell" aria-disabled={!paintable} aria-pressed={on} tabIndex={paintable ? 0 : -1}
                  aria-label={`${dayLabel(day.date, language)} ${cell.time}`} data-cell-day={di} data-cell-row={row}
                  onKeyDown={(e) => { if (paintable && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); update(paintTap(weekDays, current, di, row, perMeeting)); } }}>{label}</i>;
              })}
            </FragmentRow>
          ))}
        </div>
      ) : <div className="nw2-wk" aria-busy="true" style={{ minHeight: 300 }} />;
      const lastIdx = weekDays.length - 1;
      const range = weekDays.length ? `${md(weekDays[0]!.date)} – ${md(weekDays[lastIdx]!.date)}` : "";
      const body = (
        <>
          <NsObj initial={initial} seed={s.contactId} name={s.name} sub={objSub} />
          <div className="nw2-row"><span className="nw2-s">{t(OX.duration)}</span>{segDur}<span className="nw2-s" style={{ marginLeft: 12 }}>{t(OX.format)}</span>{segFmt}<span className="sp" />
            <span className="ib3 xs" aria-label={t(OX.prevWeek)} style={off(week === 0)} {...go(() => setWeek((w) => w - 1), week === 0)}><I n="left" /></span><span className="nw2-s num">{range}</span>
            <span className="ib3 xs" aria-label={t(OX.nextWeek)} style={off(!weekEnd || !lastDay || weekEnd >= lastDay)} {...go(() => setWeek((w) => w + 1), !weekEnd || !lastDay || weekEnd >= lastDay)}><I n="right" /></span></div>
          {placeField}
          {cellsNode}
          <div className="nw2-lg"><span><i className="pick" />{t(OX.legendPick)}</span><span><i className="busy" />{t(OX.legendBusy)}</span><span><i className="off" />{t(OX.legendOff)}</span><span className="sp" /><span>{t(OX.legendGesture)}</span></div>
        </>
      );
      const foot = <>{note ? <span className="nt">{seeded ? <I n="check" /> : null}{note}</span> : null}<span className="sp" /><span className="btn3" {...go(back)}>{t(OX.cancel)}</span><span className="btn3 p" aria-disabled={!canInsert} style={off(!canInsert)} {...go(insert, !canInsert)} data-slot-insert="">{insertLabel}</span></>;
      return { desktop: <NsModal size="l" title={t(OX.pickTitle, { max: MAX })} sub={summary} onClose={back} foot={foot}>{body}</NsModal> };
    }

    // 手机：月历（有空的日子黑字、没有的灰字；有候補的日子带点）→ 当天的空き時間（点一下 = 一段会面长度，再点取消）→ 選んだ候補。
    const days = grid?.days ?? [];
    const dayWithFree = new Set(days.filter((d) => d.cells.some(isCellPaintable)).map((d) => d.date));
    const firstFree = days.find((d) => dayWithFree.has(d.date))?.date ?? today ?? null;
    const selDay = mDay ?? firstFree;
    const monthOf = (date: string) => date.slice(0, 7);
    const baseMonth = selDay ? monthOf(selDay) : today ? monthOf(today) : null;
    const shownMonth = baseMonth ? (() => { const [y, m] = baseMonth.split("-").map(Number); const d = new Date(Date.UTC(y!, m! - 1 + mMonth, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; })() : null;
    const months = new Set(days.map((d) => monthOf(d.date)));
    const candidateDays = new Set((email ? longRanges : [...slices.sent, ...slices.extra]).map((r) => env ? localDateOf(Date.parse(r.startsAt), env.zone) : null).filter(Boolean) as string[]);
    const cal = shownMonth ? (() => {
      const [y, m] = shownMonth.split("-").map(Number);
      const lead = new Date(Date.UTC(y!, m! - 1, 1)).getUTCDay();
      const count = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
      return <>{t(OX.wd).split(",").map((w, k) => <span key={`w${k}`} className="w">{w}</span>)}{Array.from({ length: lead }, (_, k) => <span key={`b${k}`} />)}
        {Array.from({ length: count }, (_, k) => { const date = `${shownMonth}-${String(k + 1).padStart(2, "0")}`; const free = dayWithFree.has(date);
          return <span key={date} className={[date === selDay ? "pk" : "", free ? "free" : "off", candidateDays.has(date) ? "has" : ""].join(" ")} {...(free ? go(() => setMDay(date)) : {})}>{k + 1}</span>; })}</>;
    })() : null;
    const dayIdx = days.findIndex((d) => d.date === selDay);
    const day = dayIdx >= 0 ? days[dayIdx]! : null;
    const times = day ? day.cells.map((cell, row) => ({ cell, row })).filter(({ cell }) => isCellPaintable(cell)) : [];
    const chosen = email ? longRanges : slices.sent;
    const ym = shownMonth ? shownMonth.split("-").map(Number) : null;
    const monthKey = (offset: number) => { if (!baseMonth) return null; const [y, m] = baseMonth.split("-").map(Number); const d = new Date(Date.UTC(y!, m! - 1 + offset, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
    const prevOk = Boolean(monthKey(mMonth - 1) && months.has(monthKey(mMonth - 1)!));
    const nextOk = Boolean(monthKey(mMonth + 1) && months.has(monthKey(mMonth + 1)!));
    const tap = (row: number) => { if (day) update(paintTap([day], current, 0, row, perMeeting)); };
    const removeSlot = (slot: MeetingSlot) => { if (!grid) return; const cells = cellsInRanges(grid.days, [slot]); const next = new Set(current); for (const c of cells) next.delete(c); update(next); };
    const startLabel = (slot: MeetingSlot) => { if (!env) return ""; const d = localDateOf(Date.parse(slot.startsAt), env.zone); const label = slotLabel(slot, env.zone, language); return d ? label.replace(/\s*–.*$/u, "") : label; };
    const mBody = (
      <>
        <NsMObjP initial={initial} seed={s.contactId} name={s.name} sub={objSub} />
        <div className="card"><div className="mw-form">
          <div className="mw-kv"><span className="l">{t(OX.duration)}</span><div className="v">{segDur}</div></div>
          <div className="mw-kv"><span className="l">{t(OX.format)}</span><div className="v">{segFmt}</div></div>
          {placeField}
        </div></div>
        <div className="card">{ready && ym ? (
          <div className="mw-dp">
            <div className="hd"><b>{t(OX.monthTitle, { y: ym[0]!, m: ym[1]!, mon: new Date(Date.UTC(ym[0]!, ym[1]! - 1, 1)).toLocaleString("en", { month: "long", timeZone: "UTC" }) })}</b><span className="sp" />
              <span className="ib3 xs" aria-label="‹" style={off(!prevOk)} {...go(() => setMMonth((x) => x - 1), !prevOk)}><I n="left" /></span><span className="ib3 xs" aria-label="›" style={off(!nextOk)} {...go(() => setMMonth((x) => x + 1), !nextOk)}><I n="right" /></span></div>
            <div className="cal">{cal}</div>
            {day ? <><div className="mw-grp t">{t(OX.dayFree, { day: dayLabel(day.date, language) })}</div>
              {times.length ? <div className="tm">{times.map(({ cell, row }) => { const on = current.has(cell.startsAt!) && marks.number.has(cell.startsAt!); return <span key={cell.time} className={on ? "on" : ""} role="checkbox" aria-checked={on} tabIndex={0} onClick={() => tap(row)}>{cell.time}</span>; })}</div>
                : <span className="mw-p s">{t(OX.noFree)}</span>}</> : null}
            <div className="mw-grp t">{t(OX.chosen, { n: chosen.length })}</div>
            {chosen.length ? <div className="mw-choice">{chosen.map((slot) => <span key={slot.startsAt} className="mw-chip on" {...go(() => removeSlot(slot))}>{startLabel(slot)}<I n="x" /></span>)}</div> : null}
          </div>
        ) : <div className="mw-dp" aria-busy="true" style={{ minHeight: 280 }} />}</div>
      </>
    );
    return { mobilePage: nsFullPage({ title: t(OX.pickTitle, { max: MAX }), sub: summary, body: mBody, onBack: back, backLabel: t(OX.back),
      note: note ? <>{seeded ? <I n="check" /> : null}{note}</> : undefined,
      btns: <><span className="btnS" {...go(back)}>{t(OX.cancel)}</span><span className="btnP" aria-disabled={!canInsert} style={off(!canInsert)} {...go(insert, !canInsert)}>{insertLabel}</span></> }) };
  }

  return { start, startFixture, open: Boolean(s), layers };
}

/** 一行：时间（半点的字透明，设计稿 em.h）+ 各天的格子。 */
function FragmentRow({ time, half, children }: { time: string; half: boolean; children: React.ReactNode }) {
  return <><em className={half ? "h" : undefined}>{time.replace(/^0(?=\d:)/u, "")}</em>{children}</>;
}
