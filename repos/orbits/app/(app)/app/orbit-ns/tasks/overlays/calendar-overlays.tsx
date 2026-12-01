"use client";

// Task › カレンダー 的浮层（NSW4-E part 3）。DOM 与类名逐段照抄设计稿：
//   电脑 task-detail-new-style.html #6「予定の詳細（Popover）」（.pop data-align=left data-side=top + .tk2-pd / .tk3-pdh + .mi 菜单）、
//        #7「予定を追加（重複あり）」（MDL '' + 日程条对象预览 + 重複横幅 + 表单）
//   手机 task-detail-mobile.html 7「予定の詳細（底部面板）」（SHEET head = .mw-obj 日期方块 + KV + .mw-ml 菜单）、8「予定を追加（整页）」（FULL + BAR）
// 逻辑沿用旧 CalendarWorkspace / CalendarPersonalEditor（行为不变）：面談 = meeting-proposal-client get / cancel，面談を動かす = 旧 MeetingProposalModal（再提案，旧样式）；
//   個人 = personal-schedule-client get / save / remove（buildPersonalScheduleChange；重叠时主按钮「このまま保存」一次保存）；Google 只读；参加予定のイベント 点开 = イベント詳細（同前）。
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { PersonalScheduleContract } from "../../../../../../shared/contract/tasks";
import { MeetingProposalModal } from "../../../orbit-2026/calendar/MeetingProposalModal";
import { createMeetingProposalClient, type MeetingProposalTarget } from "../../../orbit-2026/calendar/meeting-proposal-client";
import { taskCopy } from "../../../orbit-2026/copy/task";
import { Orbit2026Scope } from "../../../orbit-2026/ui";
import { initials } from "../../../orbit-2026/ui/Basics";
import { createPersonalScheduleClient } from "../../../tasks/personal-schedule-client";
import { buildPersonalScheduleChange, personalScheduleDraft, type PersonalScheduleDraft } from "../../../tasks/personal-schedule-editor-model";
import { Av } from "../../ns-avatar";
import type { NsMsg, NsText, NsTextFn } from "../../ns-ui";
import type { NsLayers } from "../../overlays/ns-overlay";
import { I, go, nsDayTitle } from "../task-frame";
import type { NsCalEntry, NsCalendarVM } from "../calendar/calendar-vm";
import { OV } from "./tk-copy";
import { TkCalD, TkCalM, TkFn, TkInp, TkKv, TkModal, TkSheet, TkStrip, tkFullPage, tkOff, useTkDismiss, useTkPlace, type TkStripItem } from "./tk-ui";
import type { NsAddScheduleVM, NsEventDetailVM } from "./overlays-vm";

type T = NsTextFn;
const CX = {
  with: { ja: "相手", zh: "对方", en: "Them: " },
  online: { ja: "オンライン", zh: "线上", en: "Online" },
  linkYes: { ja: "会議リンクあり", zh: "有会议链接", en: "Meeting link added" },
  phone: { ja: "電話", zh: "电话", en: "Phone" },
  cancelQ: { ja: "この面談をキャンセルしますか？", zh: "取消这次会面？", en: "Cancel this meeting?" },
  keep: { ja: "やめる", zh: "不取消", en: "Keep" },
} satisfies Record<string, NsText>;
const MONTH: Record<OrbitLanguage, (m: number) => string> = { ja: (m) => `${m}月`, zh: (m) => `${m}月`, en: (m) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]! };
const WDP: Record<OrbitLanguage, string[]> = { ja: ["（日）", "（月）", "（火）", "（水）", "（木）", "（金）", "（土）"], zh: ["（周日）", "（周一）", "（周二）", "（周三）", "（周四）", "（周五）", "（周六）"], en: ["Sun ", "Mon ", "Tue ", "Wed ", "Thu ", "Fri ", "Sat "] };
const pad = (n: number) => String(n).padStart(2, "0");
const hmOf = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const minOf = (hm: string) => { const [h, m] = hm.split(":").map(Number); return (h ?? 0) * 60 + (m ?? 0); };

const MENU: Record<NsEventDetailVM["actions"][number], [string, NsText, boolean]> = {
  open: ["calendar", OV.openDetail, false], move: ["refresh", OV.moveMeeting, false], inbox: ["msg", OV.inbox, false], cancel: ["x", OV.cancelMeeting, true],
  edit: ["pen", OV.editEvent, false], delete: ["trash", OV.deleteEvent, true],
};
/** 菜单分组：危险动作前加分隔线（设计稿：…受信箱で開く · 分隔 · 面談をキャンセル）。 */
function menuItems(actions: NsEventDetailVM["actions"], onAction: (a: NsEventDetailVM["actions"][number]) => void, t: T, mobile: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  actions.forEach((a, k) => {
    const [icon, label, danger] = MENU[a];
    if (danger) out.push(<div key={`s${k}`} className={mobile ? "mw-sep" : "sep"} />);
    out.push(mobile
      ? <div key={a} className="mw-mi" {...go(() => onAction(a))}><I n={icon} /><span>{t(label)}</span>{a === "open" ? <em><I n="right" /></em> : null}</div>
      : <div key={a} className={`mi${danger ? " dng" : ""}`} {...go(() => onAction(a))}><I n={icon} />{t(label)}</div>);
  });
  return out;
}

/** 电脑：贴在那一条予定上方的 Popover。anchor = 被点的那一条（月格 .tk2-ev.on.anc）。 */
export function NsEventPop({ vm, anchorKey, onAction, onClose, t }: { vm: NsEventDetailVM; anchorKey: string; onAction: (a: NsEventDetailVM["actions"][number]) => void; onClose: () => void; t: T }) {
  const pop = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => { anchor.current = document.querySelector<HTMLElement>(`.ns-d [data-ns-ev="${CSS.escape(anchorKey)}"]`) ?? document.querySelector<HTMLElement>(`[data-ns-ev="${CSS.escape(anchorKey)}"]`); });
  useTkPlace(true, anchor, pop, { align: "left", side: "top" }, [anchorKey, vm.title]);
  useTkDismiss(true, onClose, [pop, anchor]);
  return (
    <div className="pop" ref={pop} style={{ width: 300 }} role="dialog" aria-label={vm.title}>
      <div className="tk2-pd">
        <div className="tk3-pdh"><TkCalD m={vm.month} d={vm.day} /><div><b>{vm.title}</b><span>{vm.when}</span></div></div>
        {vm.medium ? <span><I n={vm.mediumIcon} />{vm.medium}</span> : null}
        {vm.person ? <span><Av cls="avM" t={vm.person.initial} seed={vm.person.seed} />{vm.person.text}</span> : null}
        {vm.note ? <div className="tk2-s">{t(OV.meetingNote)}</div> : null}
      </div>
      {vm.actions.length ? <><div className="sep" />{menuItems(vm.actions, onAction, t, false)}</> : null}
    </div>
  );
}
/** 手机：底部面板（面板头 = 日期方块 + 名 + 时刻）。 */
export function NsEventSheet({ vm, onAction, onClose, t }: { vm: NsEventDetailVM; onAction: (a: NsEventDetailVM["actions"][number]) => void; onClose: () => void; t: T }) {
  const rows: [string, ReactNode][] = [];
  if (vm.medium) rows.push([t(OV.format), <><I n={vm.mediumIcon} />{vm.medium}</>]);
  if (vm.person) rows.push([t(CX.with), <><Av cls="avM" t={vm.person.initial} seed={vm.person.seed} />{vm.person.text}</>]);
  return (
    <TkSheet onClose={onClose} title={vm.title} head={<div className="mw-obj"><TkCalM m={vm.month} d={vm.day} /><div className="m"><b>{vm.title}</b><span>{vm.when}</span></div><span className="ib3 xs" {...go(onClose)}><I n="x" /></span></div>}>
      {rows.length ? <TkKv rows={rows} /> : null}
      {vm.note ? <div className="mw-p s">{t(OV.meetingNote)}</div> : null}
      {vm.actions.length ? <div className="mw-ml"><div className="mw-sep" />{menuItems(vm.actions, onAction, t, true)}</div> : null}
    </TkSheet>
  );
}

// ———————————————————————— 予定を追加 ————————————————————————
const REMINDERS = [null, 0, 5, 15, 30, 60, 1440] as const;
const REPEATS = ["", "daily", "weekly", "monthly"] as const;
const reminderText = (v: number | null, t: T) => v === null ? t(taskCopy.calendarReminderNone) : v === 0 ? t(taskCopy.calendarReminderAt) : v === 1440 ? t(taskCopy.calendarDayBefore) : t(taskCopy.calendarMinutesBefore).replace("{minutes}", String(v));
const repeatText = (v: string, t: T) => t(v === "daily" ? taskCopy.calendarRepeatDaily : v === "weekly" ? taskCopy.calendarRepeatWeekly : v === "monthly" ? taskCopy.calendarRepeatMonthly : taskCopy.calendarRepeatNone);

/** 设计稿 sel：.sel（图标 + 字 + ▾），透明原生控件盖在上面（日期 / 时刻 = input，提醒 / 重复 = select）。 */
function Sel({ lead, text, children }: { lead?: ReactNode; text: string; children: ReactNode }) {
  return <div className="sel ns-sel">{children}{lead}{text}<I n="down" /></div>;
}
const pick = (e: React.MouseEvent<HTMLInputElement>) => { try { e.currentTarget.showPicker(); } catch { /* 旧浏览器 */ } };
const native: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", margin: 0, opacity: 0, cursor: "pointer", font: "inherit" };

export interface AddHandlers { onChange: (vm: NsAddScheduleVM) => void; onClose: () => void; onSave: () => void; busy: boolean; error: string | null; editing: boolean }
export function addLayers(vm: NsAddScheduleVM, day: { entries: NsCalEntry[]; complete: boolean }, h: AddHandlers, t: T, lang: OrbitLanguage): NsLayers {
  const edit = (p: Partial<NsAddScheduleVM>) => h.onChange({ ...vm, ...p });
  const s = minOf(vm.startTime), e = minOf(vm.endTime);
  const sameDay = day.entries.filter((x) => !x.allDay);
  const overlaps = vm.startTime && vm.endTime && e > s ? sameDay.filter((x) => x.start < e && x.end > s) : [];
  const strip: TkStripItem[] = [...sameDay.map((x) => ({ key: x.key, kind: (x.kind === "cand" ? "mt" : x.kind) as TkStripItem["kind"], start: x.start, end: x.end })), ...(vm.startTime && vm.endTime && e > s ? [{ key: "new", kind: "nw" as const, start: s, end: e }] : [])];
  const [m, d] = [Number(vm.startDate.slice(5, 7)), Number(vm.startDate.slice(8, 10))];
  const dateText = (date: string) => (date ? nsDayTitle(date, t) : "—");
  const dateSel = (value: string, set: (v: string) => void, label: string, icon: boolean) => <Sel lead={icon ? <I n="calendar" /> : null} text={dateText(value)}><input type="date" aria-label={label} value={value} style={native} onClick={pick} onChange={(ev) => set(ev.target.value)} /></Sel>;
  const timeSel = (value: string, set: (v: string) => void, label: string, icon: boolean) => <Sel lead={icon ? <I n="clock" /> : null} text={value || "—"}><input type="time" aria-label={label} value={value} style={native} onClick={pick} onChange={(ev) => set(ev.target.value)} /></Sel>;
  const remSel = <Sel text={reminderText(vm.reminder === "" ? null : Number(vm.reminder), t)}><select aria-label={t(OV.reminder)} value={vm.reminder} style={native} onChange={(ev) => edit({ reminder: ev.target.value })}>{REMINDERS.map((r) => <option key={String(r)} value={r === null ? "" : String(r)}>{reminderText(r, t)}</option>)}</select></Sel>;
  const repSel = <Sel text={repeatText(vm.repeat, t)}><select aria-label={t(OV.repeat)} value={vm.repeat} style={native} onChange={(ev) => edit({ repeat: ev.target.value })}>{REPEATS.map((r) => <option key={r} value={r}>{repeatText(r, t)}</option>)}</select></Sel>;
  const overlapSub = overlaps.map((x) => `${x.startText}–${x.endText} ${x.agendaTitle ?? x.title}`).join(" · ");
  const save = overlaps.length ? t(OV.saveAnyway) : t(OV.save);
  const title = h.editing ? t(OV.editEvent) : t(OV.addTitle);
  const err = h.error ? <div className="bnr warn"><I n="alert" /><span>{h.error}</span></div> : null;
  const loc = <TkInp value={vm.location} onChange={(v) => edit({ location: v })} label={t(OV.place)} placeholder={t(OV.placePh)} lead={<I n="pin" />} maxLength={500} />;
  const ttl = <TkInp value={vm.title} onChange={(v) => edit({ title: v })} label={t(OV.evTitle)} focus={vm.focusTitle} maxLength={300} onEnter={h.onSave} />;
  const desktop = (
    <TkModal title={title} sub={t(OV.addSub)} onClose={h.onClose} busy={h.busy}
      foot={<><TkFn icon="lock" text={t(OV.noWrite)} /><span className="btn3" {...go(h.onClose)} style={tkOff(h.busy)}>{t(OV.cancel)}</span><span className="btn3 p" {...go(h.onSave)} style={tkOff(h.busy || !vm.title.trim())}>{save}</span></>}>
      <div className="tk3-obj"><TkCalD m={MONTH[lang](m)} d={d} /><div className="m tk3-ag"><div className="k"><b>{t(OV.thisDay)}</b><span>{t(OV.dashed)}</span></div><TkStrip items={strip} /></div><span /></div>
      {err}
      {overlaps.length ? <div className="bnr warn"><I n="alert" /><span>{t(OV.overlap)}</span><span className="sub">{overlapSub}</span></div> : null}
      <div className="fld"><label>{t(OV.evTitle)}</label>{ttl}</div>
      <div className="frow"><div className="fld"><label>{t(OV.startDate)}</label>{dateSel(vm.startDate, (v) => edit({ startDate: v, endDate: vm.endDate < v ? v : vm.endDate }), t(OV.startDate), true)}</div><div className="fld"><label>{t(OV.startTime)}</label>{timeSel(vm.startTime, (v) => edit({ startTime: v }), t(OV.startTime), true)}</div></div>
      <div className="frow"><div className="fld"><label>{t(OV.endDate)}</label>{dateSel(vm.endDate, (v) => edit({ endDate: v }), t(OV.endDate), true)}</div><div className="fld"><label>{t(OV.endTime)}</label>{timeSel(vm.endTime, (v) => edit({ endTime: v }), t(OV.endTime), true)}</div></div>
      <div className="fld"><label>{t(OV.place)}</label>{loc}</div>
      <div className="frow"><div className="fld"><label>{t(OV.reminder)}</label>{remSel}</div><div className="fld"><label>{t(OV.repeat)}</label>{repSel}</div></div>
      {!day.complete ? <div className="tk2-s">{t(OV.unknown)}</div> : null}
    </TkModal>
  );
  const page = tkFullPage({
    back: t({ ja: "カレンダー", zh: "日历", en: "Calendar" }), title, sub: t(OV.addSubM), onBack: h.onClose, note: <I n="lock" />,
    body: <div className="card mw-form">
      <div className="mw-obj"><TkCalM m={MONTH[lang](m)} d={d} /><div className="m"><b>{t(OV.thisDay)}</b><span>{t(OV.dashed)}</span><TkStrip items={strip} mobile /></div><span /></div>
      {h.error ? <div className="bnr warn"><I n="alert" /><div className="t2"><b>{h.error}</b></div></div> : null}
      {overlaps.length ? <div className="bnr warn"><I n="alert" /><div className="t2"><b>{t(OV.overlap)}</b><span>{overlapSub}</span></div></div> : null}
      <div className="fld"><label>{t(OV.evTitle)}</label>{ttl}</div>
      <div className="frow lw"><div className="fld"><label>{t(OV.startDate)}</label>{dateSel(vm.startDate, (v) => edit({ startDate: v, endDate: vm.endDate < v ? v : vm.endDate }), t(OV.startDate), false)}</div><div className="fld"><label>{t(OV.startTime)}</label>{timeSel(vm.startTime, (v) => edit({ startTime: v }), t(OV.startTime), false)}</div></div>
      <div className="frow lw"><div className="fld"><label>{t(OV.endDate)}</label>{dateSel(vm.endDate, (v) => edit({ endDate: v }), t(OV.endDate), false)}</div><div className="fld"><label>{t(OV.endTime)}</label>{timeSel(vm.endTime, (v) => edit({ endTime: v }), t(OV.endTime), false)}</div></div>
      <div className="fld"><label>{t(OV.place)}</label>{loc}</div>
      <div className="frow"><div className="fld"><label>{t(OV.reminder)}</label>{remSel}</div><div className="fld"><label>{t(OV.repeat)}</label>{repSel}</div></div>
      <div className="mw-p s" />
    </div>,
    rows: [<><span className="btnS" {...go(h.onClose)} style={tkOff(h.busy)}>{t(OV.cancel)}</span><span className="btnP" {...go(h.onSave)} style={tkOff(h.busy || !vm.title.trim())}>{save}</span></>],
  });
  return { desktop, mobilePage: page };
}

/** 删除 / 取消 的确认（设计稿未画；照 To-do「削除の確認」MDL 's' / 手机 SHEET 的写法）。 */
function confirmLayers(title: string, sub: string, okLabel: string, h: { onClose: () => void; onOk: () => void; busy: boolean }, t: T, keepLabel: string): NsLayers {
  return {
    desktop: <TkModal size="s" title={title} onClose={h.onClose} busy={h.busy} foot={<><span className="sp" /><span className="btn3" {...go(h.onClose)}>{keepLabel}</span><span className="btn3 p dng" {...go(h.onOk)} style={tkOff(h.busy)}>{okLabel}</span></>}><p className="tk2-p">{sub}</p></TkModal>,
    mobileOverlay: <TkSheet title={title} onClose={h.onClose} busy={h.busy} ft={<><span className="btnS" {...go(h.onClose)}>{keepLabel}</span><span className="btnP" {...go(h.onOk)} style={tkOff(h.busy)}>{okLabel}</span></>}><p className="mw-p">{sub}</p></TkSheet>,
  };
}

/** 示例数据：要打开的浮层。 */
export interface NsCalOverlayFixture { key: "detail" | "add"; detail?: NsEventDetailVM; anchorKey?: string; add?: NsAddScheduleVM; addDay?: { entries: NsCalEntry[]; complete: boolean } }

/** カレンダー 浮层的状态与写入。actorId = 个人予定写入用（服务端 page.tsx 给）。 */
export function useNsCalendarOverlays({ vm, live, actorId, fixture, refresh, toast, t, lang, mobile }: { vm: NsCalendarVM; live: boolean; actorId: string | null; fixture?: NsCalOverlayFixture; refresh: () => void; toast: (m: NsMsg) => void; t: T; lang: OrbitLanguage; mobile: boolean }) {
  const [detail, setDetail] = useState<{ vm: NsEventDetailVM; anchorKey: string; entry: NsCalEntry | null; meeting: MeetingProposalTarget | null; item: PersonalScheduleContract | null } | null>(fixture?.key === "detail" && fixture.detail ? { vm: fixture.detail, anchorKey: fixture.anchorKey ?? "", entry: null, meeting: null, item: null } : null);
  const [add, setAdd] = useState<{ vm: NsAddScheduleVM; item: PersonalScheduleContract | null; busy: boolean; error: string | null } | null>(fixture?.key === "add" && fixture.add ? { vm: fixture.add, item: null, busy: false, error: null } : null);
  const [confirm, setConfirm] = useState<{ kind: "cancel" | "delete"; busy: boolean } | null>(null);
  const [reschedule, setReschedule] = useState<{ appointmentId: string; contactId: string } | null>(null);
  const meetingClient = useMemo(() => createMeetingProposalClient(), []);
  const personal = useMemo(() => (actorId ? createPersonalScheduleClient(actorId) : null), [actorId]);
  const zone = useMemo(() => { try { return new Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Tokyo"; } catch { return "Asia/Tokyo"; } }, []);
  const when = (date: string, s: string, e: string) => `${WDP[lang][new Date(`${date}T12:00:00Z`).getUTCDay()]}${s}${e ? `–${e}` : ""}`.trim();

  /** 点一条予定：面談 / 個人 = 浮层（读详情）；参加予定のイベント = 去イベント詳細（同前）；Google = 只读浮层。 */
  const open = useCallback(async (entry: NsCalEntry, date: string) => {
    if (!live) return;
    if (entry.kind === "ev") { if (entry.href) window.location.assign(entry.href); return; }
    if (entry.kind === "cand") return;
    const base: NsEventDetailVM = { key: entry.key, kind: entry.kind, month: MONTH[lang](Number(date.slice(5, 7))), day: String(Number(date.slice(8, 10))), title: entry.agendaTitle ?? entry.title,
      when: entry.allDay ? t({ ja: "終日", zh: "全天", en: "All day" }) : when(date, entry.startText, entry.endText), medium: entry.location, mediumIcon: "pin", person: null, note: false, actions: [] };
    setDetail({ vm: base, anchorKey: entry.key, entry, meeting: null, item: null });
    if (entry.kind === "mt" && entry.source) {
      try {
        const meeting = await meetingClient.get(entry.source.sourceId);
        const md = meeting.confirmed?.medium;
        const medium = md?.kind === "video" ? `${t(CX.online)}${md.joinUrl ? ` · ${t(CX.linkYes)}` : ""}` : md?.kind === "in_person" ? md.location : md?.kind === "phone" ? t(CX.phone) : entry.location;
        let person: NsEventDetailVM["person"] = null;
        if (meeting.contactId) {
          const r = await fetch(`/api/contacts/${encodeURIComponent(meeting.contactId)}`, { credentials: "same-origin" }).catch(() => null);
          const c = r?.ok ? ((await r.json()) as { data?: { contact?: { displayName?: string; organization?: string } } }).data?.contact : null;
          if (c?.displayName) person = { initial: initials(c.displayName) || "·", seed: meeting.contactId, text: [c.displayName, c.organization?.trim()].filter(Boolean).join(" · ") };
        }
        const canMove = meeting.visibility === "participants" && Boolean(meeting.confirmed) && meeting.status === "confirmed";
        const actions: NsEventDetailVM["actions"] = [...(meeting.contactId ? ["open" as const] : []), ...(canMove ? ["move" as const] : []), "inbox", ...(canMove ? ["cancel" as const] : [])];
        setDetail((d) => (d && d.anchorKey === entry.key ? { ...d, meeting, vm: { ...d.vm, medium, mediumIcon: md?.kind === "video" ? "video" : md?.kind === "phone" ? "phone" : "pin", person, note: canMove, actions } } : d));
      } catch { /* 读不到：只显示日历上的字 */ }
    } else if (entry.kind === "pv" && entry.source && personal) {
      try {
        const item = await personal.get(entry.source.id);
        setDetail((d) => (d && d.anchorKey === entry.key ? { ...d, item, vm: { ...d.vm, actions: ["edit", "delete"] } } : d));
      } catch { /* 同上 */ }
    }
  }, [live, lang, t, meetingClient, personal]); // eslint-disable-line react-hooks/exhaustive-deps

  const newVm = (date: string): NsAddScheduleVM => ({ title: "", startDate: date, startTime: "09:00", endDate: date, endTime: "10:00", location: "", reminder: "", repeat: "" });
  const openAdd = useCallback((date: string) => { if (live) { setDetail(null); setAdd({ vm: newVm(date), item: null, busy: false, error: null }); } }, [live]);
  const editItem = (item: PersonalScheduleContract) => {
    const d = personalScheduleDraft(item, item.timeZone ?? zone);
    setDetail(null);
    setAdd({ vm: { title: d.title, startDate: d.startDate, startTime: d.startTime, endDate: d.endDate, endTime: d.endTime, location: d.location, reminder: d.reminderMinutes == null ? "" : String(d.reminderMinutes), repeat: d.recurrence?.frequency ?? "" }, item, busy: false, error: null });
  };
  const saveAdd = async () => {
    if (!add || add.busy) return;
    if (!live || !personal) { setAdd(null); return; }
    const z = add.item?.timeZone ?? zone;
    const base = add.item ? personalScheduleDraft(add.item, z) : personalScheduleDraft(null, z);
    const draft: PersonalScheduleDraft = { ...base, title: add.vm.title, startDate: add.vm.startDate, startTime: add.vm.startTime, endDate: add.vm.endDate, endTime: add.vm.endTime, location: add.vm.location, allDay: false,
      reminderMinutes: add.vm.reminder === "" ? null : Number(add.vm.reminder) as PersonalScheduleContract["reminderMinutes"], recurrence: add.vm.repeat ? { frequency: add.vm.repeat as "daily" | "weekly" | "monthly", ...(base.recurrence?.until ? { until: base.recurrence.until } : {}) } : null };
    const change = buildPersonalScheduleChange(add.item, draft, z);
    if (change.kind === "invalid") { setAdd({ ...add, error: t(taskCopy.calendarInvalidDraft) }); return; }
    if (change.kind === "unchanged") { setAdd(null); return; }
    setAdd({ ...add, busy: true, error: null });
    try { await personal.save(add.item, change.fields, add.item?.recurrence || add.item?.seriesId ? "occurrence" : undefined); }
    catch { setAdd((a) => (a ? { ...a, busy: false, error: t(taskCopy.todoWriteFailed) } : a)); return; }
    setAdd(null); refresh(); toast(taskCopy.calendarSaved);
  };
  const doConfirm = async () => {
    if (!confirm || !detail || confirm.busy) return;
    setConfirm({ ...confirm, busy: true });
    try {
      if (confirm.kind === "cancel" && detail.meeting) await meetingClient.cancel(detail.meeting);
      else if (confirm.kind === "delete" && detail.item && personal) await personal.remove(detail.item, detail.item.recurrence || detail.item.seriesId ? "occurrence" : undefined);
    } catch { setConfirm(null); toast(taskCopy.todoWriteFailed); return; }
    setConfirm(null); setDetail(null); refresh(); toast(confirm.kind === "cancel" ? taskCopy.calendarMeetingCancelled : taskCopy.calendarDeleted);
  };
  const onAction = (a: NsEventDetailVM["actions"][number]) => {
    if (!live || !detail) return;
    const m = detail.meeting;
    if (a === "open" && m?.contactId) window.location.assign(`/app/contacts/${encodeURIComponent(m.contactId)}?${new URLSearchParams({ appointmentId: m.appointmentId })}`);
    else if (a === "inbox") window.location.assign("/app/inbox");
    else if (a === "move" && m?.contactId) { setReschedule({ appointmentId: m.appointmentId, contactId: m.contactId }); setDetail(null); }
    else if (a === "cancel" || a === "delete") setConfirm({ kind: a, busy: false });
    else if (a === "edit" && detail.item) editItem(detail.item);
  };

  const selectedDay = vm.days.find((x) => x.date === (add?.vm.startDate ?? vm.date));
  const layers: NsLayers = confirm && detail
    ? confirmLayers(t(confirm.kind === "cancel" ? CX.cancelQ : taskCopy.calendarDeleteQuestion), detail.vm.title, t(confirm.kind === "cancel" ? OV.cancelMeeting : taskCopy.calendarDeleteConfirm), { onClose: () => setConfirm(null), onOk: () => void doConfirm(), busy: confirm.busy }, t, t(confirm.kind === "cancel" ? CX.keep : OV.cancel))
    : add
      ? addLayers(add.vm, fixture?.addDay ?? { entries: selectedDay?.entries ?? [], complete: vm.complete }, { onChange: (v) => setAdd({ ...add, vm: v, error: null }), onClose: () => { if (!add.busy) setAdd(null); }, onSave: () => void saveAdd(), busy: add.busy, error: add.error, editing: Boolean(add.item) }, t, lang)
      : detail
        ? mobile ? { mobileOverlay: <NsEventSheet vm={detail.vm} onAction={onAction} onClose={() => setDetail(null)} t={t} /> } : { desktop: <NsEventPop vm={detail.vm} anchorKey={detail.anchorKey} onAction={onAction} onClose={() => setDetail(null)} t={t} /> }
        : {};
  const legacy = reschedule ? <Orbit2026Scope language={lang}><MeetingProposalModal open appointmentId={reschedule.appointmentId} contactId={reschedule.contactId} onClose={() => setReschedule(null)} onSent={() => { setReschedule(null); toast(taskCopy.proposalSaved); refresh(); }} /></Orbit2026Scope> : null;
  return { layers, legacy, open, openAdd, activeKey: detail?.anchorKey ?? null };
}
export { hmOf };
