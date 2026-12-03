"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import "../../kit/ns-ext-settings.css";
import "../../kit/ns-mobile-ext-mwg.css";
import { calendarDate, localParts } from "../../../../../../features/tasks/local-date-time";
import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { I, useNsText } from "../../ns-ui";
import { go, NsModal, NsSheet, useMobile } from "../../overlays/ns-overlay";
import { useTkDismiss, useTkPlace } from "../../tasks/overlays/tk-ui";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { getSharedReadAccount } from "../../../orbit-shared-read";
import { MeetingProposalError, type MeetingCandidate } from "../../../orbit-2026/calendar/meeting-proposal-client";
import { ST_G1G_MEETING as C } from "../settings-copy";
import { N4 } from "../misc/n4-copy";
import { useSettingsAnswer } from "../misc/use-settings-answer";
import { createSettingsMeetingClient, freeMeetingSlots, meetingLocalDate } from "./meeting-live";

export function NsMeetingLive({ appointmentId }: { appointmentId: string }) {
  const t = useNsText(), { language } = useOrbitLanguage(), mobile = useMobile(), router = useRouter();
  const client = useMemo(() => createSettingsMeetingClient(), [appointmentId]);
  const resource = useSettingsAnswer(`settings:meeting:${appointmentId}`, () => client.read(appointmentId));
  const [panel, setPanel] = useState<"detail" | "move" | "cancel">("detail");
  const [chosen, setChosen] = useState<MeetingCandidate[]>([]), [pickedDate, setPickedDate] = useState(""), [calendarMonth, setCalendarMonth] = useState("");
  const [notice, setNotice] = useState<{ owner: string | null; text: string; draft?: string } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null), pop = useRef<HTMLDivElement>(null);
  const mutation = useRef<AbortController | null>(null);
  useEffect(() => () => mutation.current?.abort(), [resource.account, appointmentId]);
  useEffect(() => { setPanel("detail"); setChosen([]); setPickedDate(""); setCalendarMonth(""); setNotice(null); }, [resource.account, appointmentId]);
  const close = () => setPanel("detail");
  useTkPlace(panel === "move" && !mobile, anchor, pop);
  useTkDismiss(panel === "move" && !mobile && !resource.busy, close, [anchor, pop]);
  const meeting = resource.answer;
  const format = (value: string, timeOnly = false) => new Intl.DateTimeFormat(language, { timeZone: meeting?.confirmed?.timezone ?? "UTC", ...(timeOnly ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" as const } : { month: "short", day: "numeric", weekday: "short" as const }) }).format(new Date(value));
  if (!meeting) {
    const body = <div className="card"><div className="st2-empty"><p role={resource.failed ? "alert" : "status"}>{t(resource.failed ? N4.unavailable : N4.loading)}</p>{resource.failed ? <button className="btn3" onClick={() => void resource.refresh()}>{t(N4.retry)}</button> : null}</div></div>;
    return <NsShell active="task" rootClass="ns-x-settings ns-x-mwg" main={body} mobile={body} mobileBare/>;
  }
  const confirmed = meeting.confirmed, date = pickedDate || meetingLocalDate(meeting) || "";
  const duration = confirmed?.durationMinutes ?? 0, schedule = meeting.scheduleContext;
  const time = confirmed ? `${format(confirmed.startsAtUtc, true)}–${format(new Date(Date.parse(confirmed.startsAtUtc) + duration * 60_000).toISOString(), true)}` : "—";
  const canCancel = Boolean(confirmed && ["confirmed", "reschedule_pending"].includes(meeting.status));
  const canMove = Boolean(confirmed && meeting.status === "confirmed");
  const status = meeting.status === "confirmed" ? C.m2 : meeting.status === "cancelled" ? N4.cancelled : meeting.status === "completed" ? N4.completed : meeting.status === "draft" ? N4.draftStatus : N4.awaiting;
  const draft = t(N4.draft, { date: confirmed ? `${format(confirmed.startsAtUtc)} ${time}` : t(N4.noTime) });
  const message = notice?.owner === resource.account ? notice : null;
  const slots = freeMeetingSlots(schedule, date, duration, Date.now());
  const mutate = (kind: "cancel" | "propose", withDraft = false) => {
    const owner = getSharedReadAccount();
    if (resource.busy || mutation.current) return;
    const controller = new AbortController(); mutation.current = controller;
    void resource.mutate(async () => {
      try {
        if (kind === "cancel") await client.cancel(meeting, controller.signal); else await client.propose(meeting, chosen, controller.signal);
        if (owner === getSharedReadAccount()) { setNotice({ owner, text: t(kind === "cancel" ? N4.cancelled : N4.pending), ...(withDraft ? { draft } : {}) }); if (!withDraft) close(); setChosen([]); }
      } catch (error) {
        if (owner === getSharedReadAccount()) setNotice({ owner, text: t(error instanceof MeetingProposalError && error.code === "conflict" ? N4.conflict : N4.unavailable) });
      } finally { if (mutation.current === controller) mutation.current = null; }
    });
  };
  const toggle = (slot: MeetingCandidate) => setChosen(current => current.some(item => item.startsAt === slot.startsAt) ? current.filter(item => item.startsAt !== slot.startsAt)
    : current.length >= 5 || current.some(item => Date.parse(item.startsAt) < Date.parse(slot.endsAt) && Date.parse(item.endsAt) > Date.parse(slot.startsAt)) ? current : [...current, slot]);
  const button = (copy: typeof C.m3, action: () => void, primary = false, disabled = false) => <span className={`btn3${primary ? " p" : ""}`} {...go(action, disabled || resource.busy)}>{t(copy)}</span>;
  const summary = (m: boolean) => <div className={m ? "mw-obj" : "st4-obj"}><Av cls="avM" t="·" seed={meeting.contactId}/><div className="m"><b>{meeting.title}</b><span>{confirmed ? `${format(confirmed.startsAtUtc)} ${time}` : t(N4.noTime)}</span></div>{m ? <span/> : null}</div>;
  const head = (m: boolean) => <div className={m ? "card mw-hd c" : "card st4-hd"}>{!m ? <div className="lead"><Av cls="avM l" t="·" seed={meeting.contactId}/></div> : null}<div className="id"><div className="t">{m ? <h3>{meeting.title}</h3> : <h2>{meeting.title}</h2>}<span className={m ? "ptag goal" : "st4-tag"}>{t(status)}</span></div><span>{meeting.source ? t(meeting.source.kind === "event" ? N4.sourceEvent : N4.sourceContact) : "—"}</span></div>{!m ? <div className="st2-hr"><span className="btnS" {...go(() => setPanel("cancel"), !canCancel || resource.busy)}>{t(C.m3)}</span>{meeting.contactId ? <Link className="btnS" prefetch href={`/app/contacts/${encodeURIComponent(meeting.contactId)}?${new URLSearchParams({ appointmentId })}`}><I n="pen"/>{t(C.m4)}</Link> : null}</div> : null}<div className={m ? "mw-nums" : "nums"} style={m ? { "--n": "2" } as CSSProperties : undefined}><div><span>{t(C.m5)}</span><b>{confirmed ? format(confirmed.startsAtUtc) : "—"}</b></div><div><span>{t(C.m6)}</span><b>{time}<small>{duration ? t(N4.minutes, { n: duration }) : ""}</small></b></div><div><span>{t(C.m7)}</span><b>{confirmed?.medium.kind === "in_person" ? confirmed.medium.location : confirmed?.medium.kind === "video" ? t(C.m8) : confirmed?.medium.kind === "phone" ? confirmed.medium.phoneHint ?? "—" : "—"}</b></div><div><span>{t(C.m9)}</span><b>{confirmed ? Math.max(0, Math.ceil((Date.parse(confirmed.startsAtUtc) - Date.now()) / 86400000)) : "—"}<small>{t(N4.days)}</small></b></div></div></div>;
  const banners = (m: boolean) => <>{message ? <div className="bnr" role="status">{message.text}</div> : null}{resource.failed ? <div className="bnr" role="alert">{t(N4.unavailable)}{button(N4.retry, () => void resource.refresh())}</div> : null}{schedule?.conflicts.map((item, i) => {
    const moves = <><span className="btn3 xs" {...go(close, resource.busy)}>{t(C.m12)}</span><span ref={!m && i === 0 ? anchor : undefined} className="btn3 xs p" {...go(() => { setChosen([]); setPanel("move"); }, !canMove || resource.busy)}>{t(C.m13)}</span></>;
    const source = item.source === "google_calendar" ? "Google Calendar" : "Orbit";
    return m ? <div className="bnr" key={i}><I n="calendar"/><div className="t2"><b>{t(N4.overlap, { n: item.overlapMinutes })}</b><span>{source}</span><div className="mw-btns">{moves}</div></div></div> : <div className="bnr warn" key={i}><I n="calendar"/>{t(N4.overlap, { n: item.overlapMinutes })}<span className="sub">{source}</span><span className="sp"/>{moves}</div>;
  })}</>;
  const day = (m: boolean) => {
    const medium = confirmed?.medium;
    const focus = schedule?.dayWindow, lower = Date.parse(focus?.from ?? ""), upper = Date.parse(focus?.to ?? "");
    let chart: ReactNode = null;
    if (confirmed && focus && schedule?.coverage === "complete" && schedule.items && upper - lower === 4 * 3600000
      && Date.parse(confirmed.startsAtUtc) >= lower && Date.parse(confirmed.startsAtUtc) + duration * 60000 <= upper) {
      const rows = [{ title: t(C.m15), startsAt: confirmed.startsAtUtc, endsAt: new Date(Date.parse(confirmed.startsAtUtc) + duration * 60000).toISOString(), self: true },
        ...schedule.items.map(item => ({ ...item, self: false }))];
      chart = <div className={m ? "mwg-day" : "st4-day"}>{rows.map((item, i) => {
        const start = Math.max(lower, Date.parse(item.startsAt)), end = Math.min(upper, Date.parse(item.endsAt));
        const sameDay = localParts(item.startsAt, confirmed.timezone).date === localParts(item.endsAt, confirmed.timezone).date;
        return <div className="ln" key={i}><i className={item.self ? "me" : "ot"} style={{ left: `${(start - lower) / (upper - lower) * 100}%`, width: `${Math.max(0, end - start) / (upper - lower) * 100}%` }}>{item.title}{!item.self && sameDay ? ` ${format(item.startsAt, true)}–${format(item.endsAt, true)}` : ""}</i></div>;
      })}<div className="ax">{["9:00", "10:00", "11:00", "12:00", "13:00"].map(time => <span key={time}>{time}</span>)}</div></div>;
    }
    const copy = <span className="btn3 xs" {...go(() => { if (medium?.kind === "video" && medium.joinUrl) void navigator.clipboard.writeText(medium.joinUrl); })}>{t(C.m16)}</span>;
    const join = medium?.kind === "video" && medium.joinUrl ? <Link className="btn3 xs p" href={medium.joinUrl} target="_blank" rel="noopener noreferrer">{t(C.m17)}</Link> : null;
    const label = medium?.kind === "video" && medium.provider === "google_meet" ? "Google Meet" : t(C.m8);
    return <div className="card"><div className="ch"><b>{t(C.m14)}</b><span className="sp"/><span>{chart ? "9:00–13:00" : confirmed ? time : "—"}</span></div>{chart}{schedule?.coverage !== "complete" ? <p className={m ? "mw-p" : "st2-p"}>{t(N4.scheduleUnknown)}</p> : null}{medium?.kind === "video" && medium.joinUrl ? m ? <div className="mw-row"><span className="mw-ic sq"><I n="video"/></span><div className="m"><b>{label}</b><div className="s"><span>{medium.joinUrl}</span></div></div><span className="r"><span className="mw-line">{copy}{join}</span></span></div> : <div className="st2-row"><span className="lic2"><I n="video"/></span><div className="t"><span>{label}</span><em>{medium.joinUrl}</em></div><div className="acts">{copy}{join}</div></div> : null}</div>;
  };
  const topics = (m: boolean) => {
    const entries = meeting.talkingPoints?.map((point, i) => <div className={m ? undefined : "st2-talk"} key={i}><i>{i + 1}</i><div><b>{point.text}</b><span>{t(N4.proposalBasis, { revision: point.basis.revision, date: format(point.basis.recordedAt) })}</span></div></div>);
    return <div className="card"><div className="ch"><b>{t(C.m18)}</b><span className="sp"/><span>{t(N4.sourceNote)}</span></div>{entries?.length ? m ? <div className="mw-ul n">{entries}</div> : entries : <p className={m ? "mw-p" : "st2-p"}>{t(N4.noTopics)}</p>}</div>;
  };
  const event = (m: boolean) => meeting.source?.eventId ? <div className={m ? "card mw-list" : "card"}><div className="ch"><b>{t(C.m23)}</b><span className="sp"/></div><Link className={m ? "mw-row" : "st2-row"} prefetch href={`/app/events/${encodeURIComponent(meeting.source.eventId)}`}><span className={m ? "mw-ic sq" : "lic2"}><I n="ticket"/></span><div className={m ? "m" : "t"}>{m ? <b>{meeting.source.eventId}</b> : <span>{meeting.source.eventId}</span>}</div>{m ? <span className="r"/> : null}</Link></div> : null;
  const back = <div className="back" {...go(() => router.push("/app/tasks?tab=calendar"))}><I n="left"/>{t(C.m1)}</div>;
  const main = <>{back}<div className="st2-main">{head(false)}{banners(false)}<div className="st2-cols"><div className="st2-col">{day(false)}{topics(false)}</div><div className="st2-col">{event(false)}</div></div></div></>;
  const mobileBody = <><div className="mw-nav"><Link className="bk" prefetch href="/app/tasks?tab=calendar"><I n="left"/>{t(C.m1)}</Link><span className="sp"/></div>{head(true)}{banners(true)}{day(true)}{topics(true)}{event(true)}</>;
  const monthKey = calendarMonth || date.slice(0, 7), month = calendarDate(monthKey + "-01");
  const adjacentMonth = (offset: number) => month ? new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + offset, 1)).toISOString().slice(0, 7) : "";
  const withinRead = (key: string) => Boolean(schedule && key >= localParts(schedule.from, schedule.timezone).date.slice(0, 7) && key <= localParts(new Date(Date.parse(schedule.to) - 1), schedule.timezone).date.slice(0, 7));
  const weekdays = [C.m10, C.m40, C.m41, C.m42, C.m43, C.m44, C.m45];
  const calendar = month ? <div className="mw-dp"><div className="hd"><b>{new Intl.DateTimeFormat(language, { timeZone: "UTC", year: "numeric", month: "long" }).format(month)}</b><span className="sp"/>{([-1, 1] as const).map(offset => <span key={offset} className="ib3 xs" {...go(() => setCalendarMonth(adjacentMonth(offset)), !withinRead(adjacentMonth(offset)) || resource.busy)}><I n={offset < 0 ? "left" : "right"}/></span>)}</div><div className="cal">{weekdays.map((label, i) => <span className="w" key={`w${i}`}>{t(label)}</span>)}{Array.from({ length: month.getUTCDay() }, (_, i) => <span key={`p${i}`}/>)}{Array.from({ length: new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate() }, (_, i) => {
    const day = `${monthKey}-${String(i + 1).padStart(2, "0")}`;
    const available = freeMeetingSlots(schedule, day, duration, Date.now()).length > 0;
    const has = chosen.some(slot => localParts(slot.startsAt, confirmed?.timezone ?? "UTC").date === day);
    return <span key={day} className={`${date === day ? "pk " : ""}${available ? "free" : "off"}${has ? " has" : ""}`} {...go(() => setPickedDate(day), !available || resource.busy)}>{i + 1}</span>;
  })}</div><div className="mw-grp t">{date}</div><div className="tm">{slots.map(slot => <span key={slot.startsAt} className={chosen.some(item => item.startsAt === slot.startsAt) ? "on" : ""} {...go(() => toggle(slot), resource.busy)}>{format(slot.startsAt, true)}</span>)}</div></div> : null;
  const candidates = <>{!slots.length ? <p className="st2-s12">{t(schedule?.coverage === "complete" ? N4.noFree : N4.scheduleUnknown)}</p> : null}{mobile ? <><div className="mw-grp t">{t(N4.selectedSlots, { n: chosen.length })}</div><div className="mw-choice">{chosen.map(slot => <span className="mw-chip on" key={slot.startsAt} {...go(() => toggle(slot), resource.busy)}>{format(slot.startsAt)} {format(slot.startsAt, true)}<I n="x"/></span>)}</div></> : slots.map(slot => {
    const on = chosen.some(item => item.startsAt === slot.startsAt);
    return <div className="st2-pick" key={slot.startsAt}><div className={`opt cb${on ? " on" : ""}`} {...go(() => toggle(slot), resource.busy)}><i>{on ? <I n="check"/> : null}</i><div className="t"><b>{format(slot.startsAt)} {format(slot.startsAt, true)}–{format(slot.endsAt, true)}</b></div></div></div>;
  })}</>;
  const proposeDisabled = chosen.length < 3 || chosen.length > 5 || !canMove || resource.busy;
  const moveBody = <>{summary(mobile)}<p className="st2-s12">{t(N4.privateCalendar)}</p>{mobile ? calendar : null}{candidates}{mobile ? null : <div className="st2-foot"><span className="nt">{t(N4.selectedSlots, { n: chosen.length })}</span></div>}{mobile ? <div className="mw-btns w"><span className="btnS" {...go(close, resource.busy)}>{t(C.m32)}</span><span className="btnP" {...go(() => mutate("propose"), proposeDisabled)}>{t(C.m33)}</span></div> : <div className="st2-foot"><span className="sp"/>{button(C.m32, close)}{button(C.m33, () => mutate("propose"), true, proposeDisabled)}</div>}</>;
  const effects = [["x", N4.cancelEffect], ["mail", C.m35], ["check", C.m36]] as const;
  const cancelBody = (m: boolean) => <>{summary(m)}<div className={m ? "mw-ul s" : "st2-eff"}>{effects.map(([icon, copy]) => <div key={icon}><I n={icon}/>{m ? <span>{t(copy)}</span> : t(copy)}</div>)}</div><div className={m ? "mw-draft s" : "st2-draft"}>{message?.draft ?? draft}</div><p className={m ? "mw-p s" : "st2-s12"}>{t(N4.draftOnly)}</p></>;
  const cancelFoot = <><span className="nt"><I n="lock"/></span><span className="sp"/>{button(C.m37, close)}{button(C.m38, () => mutate("cancel"), false, !canCancel)}{button(C.m39, () => mutate("cancel", true), true, !canCancel)}</>;
  const desktopOver = panel === "move" ? <div ref={pop} className="pop" style={{ width: "440px" }}><div className="st2-popb"><b>{t(C.m24)}</b>{moveBody}</div></div> : panel === "cancel" ? <NsModal scope="ns-x-settings" bodyCls="st2-form" title={t(C.m48)} onClose={() => { if (!resource.busy) close(); }} foot={cancelFoot}>{cancelBody(false)}</NsModal> : null;
  const mobileOver = panel === "move" ? <NsSheet title={t(C.m46)} sub={t(C.m47)} onClose={() => { if (!resource.busy) close(); }}>{moveBody}</NsSheet> : panel === "cancel" ? <NsSheet title={t(C.m48)} onClose={() => { if (!resource.busy) close(); }}>{cancelBody(true)}<div className="mw-btns w"><span className="btnS" {...go(close, resource.busy)}>{t(C.m37)}</span><span className="btnS" {...go(() => mutate("cancel"), !canCancel || resource.busy)}>{t(C.m38)}</span></div><div className="mw-btns w"><span className="btnP" {...go(() => mutate("cancel", true), !canCancel || resource.busy)}>{t(C.m39)}</span></div></NsSheet> : null;
  return <NsShell active="task" rootClass="ns-x-settings ns-x-mwg" main={main} mobile={mobileBody} mobileBare mobileOverlay={<>{mobileOver}<div className="mw-actbar"><div className="bts"><span className="btnS" {...go(() => setPanel("cancel"), !canCancel || resource.busy)}>{t(C.m3)}</span>{meeting.contactId ? <Link className="btnS" prefetch href={`/app/contacts/${encodeURIComponent(meeting.contactId)}?${new URLSearchParams({ appointmentId })}`}><I n="pen"/>{t(C.m4)}</Link> : null}</div></div></>} layers={{ desktop: desktopOver }}/>;
}
