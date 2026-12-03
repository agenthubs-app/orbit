"use client";

// Task › カレンダー · 新风格（NSW4-E）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/task-detail-new-style.html 的 PG('calendar') / TB.cal / CALCARD / MONTH / AG / STRIP / tl / WK / 日视图
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/task-detail-mobile.html 的 PAGE('calendar') / TB.cal / CALCARD / MONTH / AG / STRIP / TL / WEEKCARD / DAYCARD
// 页头 / 页签 / 右栏（次の一手 · 判断待ち）= task-frame.tsx。改结构前先改设计稿；样式全部来自 orbit-ns/kit（ns-ext-task.css / ns-mobile-ext-mwt2.css）。
import { useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { taskCopy } from "../../../orbit-2026/copy/task";
import { shiftCalendarDate } from "../../../orbit-2026/calendar/calendar-range";
import { NsShell } from "../../NsShell";
import { useNsText, type NsMsg, type NsText, type NsTextFn } from "../../ns-ui";
import { I, nsDayTitle, nsMonthTitle, nsShortDay, nsWeekTitle, nsWeekday, NsDecCard, NsNextCard, NsTaskHeadD, NsTaskToast, NsTaskTopM, TASK_RCOL, go, useNsTaskSide } from "../task-frame";
import type { NsTaskChrome } from "../tasks-live";
import { useNsCalendarLive } from "./calendar-live";
import { useMobile } from "../../overlays/ns-overlay";
import { useNsCalendarOverlays, type NsCalOverlayFixture } from "../overlays/calendar-overlays";
import type { NsCalDay, NsCalEntry, NsCalKind, NsCalMode, NsCalendarVM } from "./calendar-vm";

type T = NsTextFn;
const GOOGLE_CONNECT = "/api/integrations/google_calendar/authorize?returnTo=calendar";

// ——— 文字（ja = 设计稿原文；zh / en = kit/i18n/task-detail-new-style.json · copy/task.ts）———
const CX = {
  today: { ja: "今日", zh: "今天", en: "Today" },
  month: { ja: "月", zh: "月", en: "Month" },
  week: { ja: "週", zh: "周", en: "Week" },
  day: { ja: "日", zh: "日", en: "Day" },
  meeting: { ja: "面談", zh: "会面", en: "Meeting" },
  event: { ja: "イベント", zh: "活动", en: "Events" },
  personal: { ja: "個人", zh: "个人", en: "Personal" },
  google: { ja: "Google", zh: "Google", en: "Google" },
  allDay: { ja: "終日", zh: "全天", en: "All day" },
  more: { ja: "ほか {n}件", zh: "另有 {n} 项", en: "+{n} more" },
  add: { ja: "予定を追加", zh: "添加日程", en: "Add to calendar" },
  nItems: { ja: "{n} 件", zh: "{n} 项", en: "{n} items" },
  weekCount: { ja: "今週の予定 {n}件", zh: "本周日程 {n} 项", en: "{n} events this week" },
  todayCount: { ja: "今日 · {n} 件", zh: "今天 · {n} 项", en: "Today · {n} items" },
  dayCount: { ja: "{n} 件", zh: "{n} 项", en: "{n} items" },
  todaySuffix: { ja: "· 今日", zh: "· 今天", en: "· today" },
  todayEm: { ja: "· 今日", zh: "· 今天", en: "· today" },
  none: { ja: "この期間に予定はありません", zh: "此时段没有日程", en: "No events in this period" },
  noneDay: { ja: "予定はありません", zh: "没有安排", en: "Nothing scheduled" },
  sample: { ja: "サンプル", zh: "示例", en: "Sample" },
  googleRo: { ja: "Google カレンダー · 読み取り専用", zh: "Google 日历 · 只读", en: "Google Calendar · Read-only" },
  googleCal: { ja: "Google カレンダー", zh: "Google 日历", en: "Google Cal" },
  personalOnly: { ja: "個人 · 自分だけに表示", zh: "个人 · 仅自己可见", en: "Personal · Only you can see" },
  going: { ja: "参加予定", zh: "将参加", en: "Going" },
  proposing: { ja: "日程の提案中", zh: "正在提议时间", en: "Time proposed" },
  cand: { ja: "候補", zh: "候选", en: "Option" },
  notConnected: { ja: "Google カレンダーは未連携です", zh: "尚未连接 Google 日历", en: "Google Calendar isn't connected" },
  notConnectedSub: { ja: "予定を読み取ります · 書き込むのは、あなたが確認した予定だけです", zh: "读取日程；仅在你确认后才会写入。", en: "Orbit reads your events. Only events you confirm are written." },
  notConnectedSubM: { ja: "予定を読み取ります", zh: "读取日程", en: "Read schedule" },
  connect: { ja: "連携する", zh: "连接", en: "Connect" },
  empty: { ja: "予定はまだありません", zh: "还没有日程", en: "No events yet" },
  emptySub: { ja: "いつものカレンダーをつなぐと、空き時間に「次の一手」を入れられます", zh: "连接常用的日历后，可以把「下一步」排进空闲时间", en: "Connect your calendar to fit your next step into free time" },
  addPersonal: { ja: "個人の予定を追加", zh: "添加个人日程", en: "Add a personal event" },
  connectGoogle: { ja: "Google と連携", zh: "连接 Google", en: "Connect Google" },
  reconnect: { ja: "Google カレンダーを再連携してください", zh: "请重新连接 Google 日历", en: "Reconnect Google Calendar" },
  partialSub: { ja: "読み取れない予定を除いて表示しています", zh: "未能读取的日程暂不显示", en: "Showing everything except events we couldn't read" },
  partialNote: { ja: "Google カレンダーの予定は、再連携すると表示されます", zh: "重新连接后会显示 Google 日历的日程", en: "Google Calendar events appear after you reconnect" },
  reload: { ja: "再読み込み", zh: "重新加载", en: "Reload" },
  // 空状态的淡色「サンプル」两行（设计稿示例，界面文字）
  smp1: { ja: "高橋さんと面談", zh: "与高橋面谈", en: "Meeting with Takahashi" },
  smp1s: { ja: "オンライン · 13:00–14:00", zh: "线上 · 13:00–14:00", en: "Online · 13:00–14:00" },
  smp2: { ja: "SaaS 交流会", zh: "SaaS 交流会", en: "SaaS meetup" },
  smp2s: { ja: "参加予定 · 渋谷", zh: "将参加 · 涩谷", en: "Going · Shibuya" },
} satisfies Record<string, NsText>;
const range = (e: NsCalEntry) => `${e.startText}–${e.endText}`;
const join = (...xs: (string | null | undefined)[]) => xs.filter(Boolean).join(" · ");
const agendaTitle = (e: NsCalEntry) => e.agendaTitle ?? e.title;
/** 一条予定的「地点 / 种类」短句（週・日 时间块与手机列表 = 「時刻 · これ」）。 */
function detail(e: NsCalEntry, t: T): string {
  switch (e.kind) {
    case "mt": return e.location ?? "";
    case "ev": return join(e.location, t(CX.going));
    case "pv": return t(CX.personal);
    case "gg": return t(CX.google);
    default: return t(CX.proposing);
  }
}
const ICON: Record<NsCalKind, string> = { gg: "refresh", mt: "users", pv: "pen", ev: "ticket", cand: "calendar" };

// 时间轴：日程条 9:00–21:00；週 8:00–21:00（1h 44px）；日 8:00–21:00（电脑 1h 48px、手机 40px）。
const STRIP_X = (minute: number) => Math.min(100, Math.max(0, ((minute - 540) / 720) * 100));
const AXIS = ["9:00", "12:00", "15:00", "18:00", "21:00"];
const H0 = 8 * 60;
const clampY = (minute: number, px: number, hours: number) => Math.min(hours * px, Math.max(0, ((minute - H0) / 60) * px));

export function NsCalendarScreen({ fixture, initialDate, overlay, actorId = null, initialAdd = false }: { fixture?: NsCalendarVM; initialDate?: string; /** NSW4-E part 3：示例数据直接打开的浮层。 */ overlay?: NsCalOverlayFixture; /** 个人予定写入用。 */ actorId?: string | null; /** ?new=1：打开「予定を追加」。 */ initialAdd?: boolean }) {
  if (fixture) return <NsCalendarView vm={fixture} chrome={null} onDate={() => undefined} onMode={() => undefined} onRetry={() => undefined} overlay={overlay} actorId={null} initialAdd={false} />;
  return <NsCalendarLiveScreen initialDate={initialDate} actorId={actorId} initialAdd={initialAdd} />;
}

function NsCalendarLiveScreen({ initialDate, actorId, initialAdd }: { initialDate?: string; actorId: string | null; initialAdd: boolean }) {
  const { language } = useOrbitLanguage();
  const [date, setDate] = useState(() => initialDate ?? todayLocal());
  const search = useSearchParams();
  const [mode, setMode] = useState<NsCalMode>(() => {
    const requested = search?.get("mode");
    return requested === "week" || requested === "day" ? requested : "month";
  });
  const live = useNsCalendarLive(date, mode, language as OrbitLanguage);
  return <NsCalendarView vm={live.vm} chrome={live.chrome} onDate={setDate} onMode={setMode} onRetry={live.refresh} actorId={actorId} initialAdd={initialAdd} />;
}
function todayLocal() { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`; }

function NsCalendarView({ vm, chrome, onDate, onMode, onRetry, overlay, actorId, initialAdd }: { vm: NsCalendarVM; chrome: NsTaskChrome | null; onDate: (d: string) => void; onMode: (m: NsCalMode) => void; onRetry: () => void; overlay?: NsCalOverlayFixture; actorId: string | null; initialAdd: boolean }) {
  const t = useNsText();
  const { language } = useOrbitLanguage();
  const s = useNsTaskSide(chrome, vm.side);
  const live = Boolean(chrome);
  const mobileView = useMobile();
  // NSW4-E part 3：予定の詳細（Popover / 底部面板）与 予定を追加（Modal / 整页）。
  const ov = useNsCalendarOverlays({ vm, live, actorId, fixture: overlay, refresh: onRetry, toast: (m) => s.showToast({ text: m }), t, lang: language as OrbitLanguage, mobile: mobileView });
  const added = useRef(false);
  useEffect(() => { if (initialAdd && live && !added.current) { added.current = true; ov.openAdd(vm.date); } }, [initialAdd, live, vm.date, ov]);
  const nav = (dir: -1 | 1) => { if (live) onDate(shiftCalendarDate(vm.date, vm.mode, dir)); };
  const addPersonal = () => { if (live) ov.openAdd(vm.date); };
  const dayOf = (e: NsCalEntry) => vm.days.find((d) => d.entries.some((x) => x.key === e.key))?.date ?? vm.date;
  const open = (e: NsCalEntry) => { if (live) void ov.open(e, dayOf(e)); };
  const canOpen = (e: NsCalEntry) => live && e.kind !== "cand" && (e.kind !== "ev" || Boolean(e.href));
  const clickable = (e: NsCalEntry) => (canOpen(e) ? { ...go(() => open(e)), style: { cursor: "pointer" } as CSSProperties } : {});
  const selectDay = (date: string) => ({ onClick: () => { if (live) onDate(date); }, onDoubleClick: () => { if (live) ov.openAdd(date); } });

  const selected = vm.days.find((d) => d.date === vm.date) ?? vm.days[0];
  const dayEntries = selected?.entries ?? [];
  const isToday = vm.date === vm.today;
  const selTitle = selected ? nsDayTitle(selected.date, t) + (isToday ? t(CX.todaySuffix) : "") : "";
  const timed = dayEntries.filter((e) => !e.allDay);
  const modes: [NsCalMode, NsText][] = [["month", CX.month], ["week", CX.week], ["day", CX.day]];
  const breakdown = (list: NsCalEntry[]) => {
    const n = (k: NsCalKind) => list.filter((e) => e.kind === k).length;
    return ([["mt", CX.meeting], ["ev", CX.event], ["pv", CX.personal], ["gg", CX.google]] as const).filter(([k]) => n(k) > 0).map(([k, l]) => `${t(l)} ${n(k)}`).join(" · ");
  };
  const kLine = (bold: ReactNode, span: ReactNode) => <>{bold}{span}</>;
  const countK = dayEntries.length ? kLine(<b>{t(CX.nItems, { n: dayEntries.length })}</b>, vm.complete ? <span>{breakdown(dayEntries)}</span> : null) : null;

  // ——— 电脑 ———
  const toolsD = <>
    <span className="fbtn" {...go(() => live && onDate(vm.today))}>{t(CX.today)}</span>
    <span className="ib3" aria-label="‹" {...go(() => nav(-1))}><I n="left" /></span>
    <span className="ib3" aria-label="›" {...go(() => nav(1))}><I n="right" /></span>
    <span className="seg3">{modes.map(([k, l]) => <span key={k} className={vm.mode === k ? "on" : ""} {...go(() => live && onMode(k))}>{t(l)}</span>)}</span>
  </>;
  const lgdD = <span className="tk2-lgd"><span className="tk2-ev tk2-mt">{t(CX.meeting)}</span><span className="tk2-ev tk2-evk">{t(CX.event)}</span><span className="tk2-ev">{t(CX.personal)}</span><span className="tk2-ev tk2-gg">{t(CX.google)}</span></span>;
  const evCls = (k: NsCalKind) => (k === "ev" ? "tk2-evk" : k === "cand" ? "tk2-mt" : `tk2-${k}`);
  const connectAct = { role: "button" as const, tabIndex: 0, onClick: () => { if (live) window.location.assign(GOOGLE_CONNECT); } };
  const bannerD = (() => {
    switch (vm.banner) {
      case "notConnected": return <div className="bnr" style={{ marginBottom: 12 }}><I n="calendar" /><span>{t(CX.notConnected)}</span><span className="sub">{t(CX.notConnectedSub)}</span><span className="sp" /><span className="btn3 xs p" {...connectAct}>{t(CX.connect)}</span></div>;
      case "empty": return <div className="bnr" style={{ marginBottom: 12 }}><I n="calendar" /><span>{t(CX.empty)}</span><span className="sub">{t(CX.emptySub)}</span><span className="sp" /><span className="btn3 xs" {...go(addPersonal)}>{t(CX.addPersonal)}</span>{vm.canConnect ? <span className="btn3 xs p" {...connectAct}>{t(CX.connectGoogle)}</span> : null}</div>;
      case "reconnect": return <div className="bnr warn" style={{ marginBottom: 12 }}><I n="alert" /><span>{t(CX.reconnect)}</span><span className="sub">{t(CX.partialSub)}</span><span className="sp" /><span className="btn3 xs p" {...connectAct}>{t(CX.connect)}</span></div>;
      case "googleFailed": return <div className="bnr warn" style={{ marginBottom: 12 }}><I n="alert" /><span>{t(taskCopy.calendarGoogleUnavailable)}</span><span className="sub">{t(CX.partialSub)}</span><span className="sp" /><span className="btn3 xs" {...go(onRetry)}>{t(CX.reload)}</span></div>;
      case "failed": return <div className="bnr warn" style={{ marginBottom: 12 }}><I n="alert" /><span>{t(taskCopy.calendarReadFailed)}</span><span className="sp" /><span className="btn3 xs p" {...go(onRetry)}>{t(CX.reload)}</span></div>;
      default: return null;
    }
  })();
  const monthD = (
    <div className="tk2-cal">
      <div className="tk2-wk">{[0, 1, 2, 3, 4, 5, 6].map((w) => <span key={w}>{t(nsWeekday(w))}</span>)}</div>
      <div className="tk2-mg">{vm.days.map((d) => {
        const list = d.entries;
        const show = list.length > 3 ? list.slice(0, 2) : list;
        return (
          <div key={d.date} className={`tk2-dc${d.out ? " out" : ""}${d.date === vm.date ? " tk2-sl" : ""}`} {...selectDay(d.date)} style={live ? { cursor: "pointer" } : undefined}>
            <span className={`tk2-dn${d.date === vm.today ? " td" : ""}`}>{d.dayNumber === 1 ? `${d.month}/1` : d.dayNumber}</span>
            {show.map((e) => <span key={e.key} data-ns-ev={e.key} className={`tk2-ev ${evCls(e.kind)}${ov.activeKey === e.key ? " on anc" : ""}`} {...(canOpen(e) ? { role: "button", tabIndex: 0, onClick: (ev: React.MouseEvent) => { ev.stopPropagation(); open(e); } } : {})}><em>{e.allDay ? t(CX.allDay) : e.startText}</em>{e.title}</span>)}
            {list.length > 3 ? <span className="tk2-more">{t(CX.more, { n: list.length - 2 })}</span> : null}
          </div>
        );
      })}</div>
    </div>
  );
  const stripD = (list: NsCalEntry[]) => <>
    <div className="tk3-strip">{list.filter((e) => !e.allDay).map((e) => <i key={e.key} className={e.kind === "cand" ? "mt" : e.kind} style={{ left: `${STRIP_X(e.start).toFixed(2)}%`, width: `${(STRIP_X(e.end) - STRIP_X(e.start)).toFixed(2)}%` }} />)}{isToday ? <u style={{ left: `${STRIP_X(vm.nowMinute).toFixed(2)}%` }} /> : null}</div>
    <div className="tk3-ax">{AXIS.map((a) => <span key={a}>{a}</span>)}</div>
  </>;
  const tl = (key: string, icon: string, b: string, sub: string, em: string, extra?: object) => <div key={key} className="tl2" data-ns-ev={key} {...extra}><span className="nic s"><I n={icon} /></span><div><b>{b}</b><span>{sub}</span></div><em>{em}</em></div>;
  const tlSub = (e: NsCalEntry) => e.kind === "gg" ? t(CX.googleRo) : e.kind === "pv" ? t(CX.personalOnly) : e.kind === "ev" ? join(t(CX.going), e.location) : e.kind === "mt" ? join(e.location, e.allDay ? null : range(e)) : t(CX.proposing);
  const agendaD = (
    <div className="card">
      <div className="ch"><b>{selTitle}</b><span className="sp" /><span className="btn3 xs" {...go(addPersonal)}><I n="plus" />{t(CX.add)}</span></div>
      <div className="tk3-ag">{countK ? <div className="k">{countK}</div> : null}{stripD(dayEntries)}</div>
      {dayEntries.map((e) => tl(e.key, ICON[e.kind], agendaTitle(e), tlSub(e), e.allDay ? t(CX.allDay) : e.startText, clickable(e)))}
      {!dayEntries.length && !vm.loading ? <><div className="none"><I n="info" />{t(CX.none)}</div>
        {vm.monthEmpty ? <div className="tk3-smp"><span className="tg">{t(CX.sample)}</span>{tl("s1", "users", t(CX.smp1), t(CX.smp1s), "13:00")}{tl("s2", "ticket", t(CX.smp2), t(CX.smp2s), "19:00")}</div> : null}</> : null}
      {vm.banner === "reconnect" || vm.banner === "googleFailed" ? <div className="tk2-s" style={{ paddingTop: 8, borderTop: "1px solid var(--line)" }}>{t(CX.partialNote)}</div> : null}
    </div>
  );

  const first = vm.days[0]?.date ?? vm.date;
  const last = vm.days[vm.days.length - 1]?.date ?? vm.date;
  const weekCount = vm.days.reduce((n, d) => n + d.entries.filter((e) => e.kind !== "cand").length, 0);
  const PXW = 44, HW = 14;
  const blockW = (e: NsCalEntry, side: string) => {
    const top = clampY(e.start, PXW, HW), h = clampY(Math.max(e.end, e.start + 15), PXW, HW) - top;
    const one = h < 40;
    const cls = e.kind === "pv" ? "pr" : e.kind;
    return <div key={e.key} className={`tk2w-b ${cls}${side ? ` ${side}` : ""}${one ? " one" : ""}`} style={{ top, height: h - 2, ...(e.href && live ? { cursor: "pointer" } : {}) }} {...(e.href && live ? go(() => open(e)) : {})}>
      {one ? <b><em>{e.startText}</em>{e.title}</b> : <><b>{e.title}</b><span>{range(e)}{h > 60 && detail(e, t) ? ` · ${detail(e, t)}` : ""}</span></>}
    </div>;
  };
  const sides = (list: NsCalEntry[]) => {
    // 重叠的两条左右并排（设计稿 l / r）：与前一条时间重叠时，前一条 l、这一条 r。
    const sorted = [...list].sort((a, b) => a.start - b.start);
    const out = new Map<string, string>();
    sorted.forEach((e, i) => { const p = sorted[i - 1]; if (p && e.start < Math.max(p.end, p.start + 15) && !out.get(p.key)) { out.set(p.key, "l"); out.set(e.key, "r"); } });
    return out;
  };
  const weekD = (
    <div className="card tk2w">
      <div className="ch"><b>{nsWeekTitle(first, last, t)}</b><span>{t(CX.weekCount, { n: weekCount })}</span><span className="sp" />{lgdD}</div>
      <div className="tk2w-hd"><span />{vm.days.map((d) => <div key={d.date} className={`${d.date === vm.today ? "td" : ""}${d.weekday === 0 || d.weekday === 6 ? " we" : ""}`}><span>{t(nsWeekday(d.weekday))}</span><b className="num">{d.dayNumber}</b></div>)}</div>
      <div className="tk2w-ad"><span>{t(CX.allDay)}</span>{vm.days.map((d) => <div key={d.date}>{d.entries.filter((e) => e.allDay).map((e) => <span key={e.key} className={`tk2-ev ${evCls(e.kind)}`}>{e.title}</span>)}</div>)}</div>
      <div className="tk2w-g"><div className="hrs">{Array.from({ length: HW }, (_, i) => <span key={i} style={{ top: i * PXW }}>{i + 8}:00</span>)}</div>
        {vm.days.map((d) => { const timedD = d.entries.filter((e) => !e.allDay); const sd = sides(timedD); return (
          <div key={d.date} className={`col${d.date === vm.today ? " td" : ""}${d.weekday === 0 || d.weekday === 6 ? " we" : ""}`}>{timedD.map((e) => blockW(e, sd.get(e.key) ?? ""))}{d.date === vm.today ? <i className="now" style={{ top: clampY(vm.nowMinute, PXW, HW) }} /> : null}</div>
        ); })}</div>
    </div>
  );
  const PXD = 48, HD = 13;
  const sdD = sides(timed);
  const dayD = (
    <div className="card">
      <div className="ch"><b>{selected ? nsDayTitle(selected.date, t) : ""}</b><span className="sp" />{lgdD}</div>
      <div className="tk2-dh"><span>{t(CX.allDay)}</span><div>{dayEntries.filter((e) => e.allDay).map((e) => <span key={e.key} className={`tk2-ev ${evCls(e.kind)}`}>{e.title}</span>)}</div></div>
      <div className="tk2-day"><div className="tk2-hrs">{Array.from({ length: HD }, (_, i) => <span key={i}>{i + 8}:00</span>)}</div><div className="tk2-col" style={{ height: HD * PXD }}>
        {timed.map((e) => {
          const top = clampY(e.start, PXD, HD), h = clampY(Math.max(e.end, e.start + 15), PXD, HD) - top;
          const cls = e.kind === "pv" ? "" : evCls(e.kind);
          const sd = sdD.get(e.key);
          return <div key={e.key} className={`tk2-blk${cls ? ` ${cls}` : ""}${sd ? ` ${sd}` : ""}`} style={{ top, height: h, ...(e.href && live ? { cursor: "pointer" } : {}) }} {...(e.href && live ? go(() => open(e)) : {})}>
            {e.end - e.start <= 30 ? <b>{e.startText} {e.title}</b> : <><b>{e.title}</b><span>{join(range(e), detail(e, t))}</span></>}
          </div>;
        })}
      </div></div>
    </div>
  );

  const right = vm.mode === "month" ? <>{agendaD}<NsNextCard s={s} variant="short" t={t} /></> : vm.mode === "week" ? <><NsNextCard s={s} variant="full" t={t} /><NsDecCard s={s} t={t} /></> : <><NsNextCard s={s} variant="short" t={t} /><NsDecCard s={s} t={t} /></>;
  const desktop = (
    <>
      <NsTaskHeadD tab="calendar" head={vm.side?.head ?? null} openTotal={vm.side?.openTotal ?? null} tools={toolsD} designOnly={vm.designOnly} />
      <div className="grid">
        <div className="col">{vm.mode === "month" ? <div className="card"><div className="ch"><b>{nsMonthTitle(vm.date, t)}</b><span className="sp" />{lgdD}</div>{bannerD}{monthD}</div> : vm.mode === "week" ? <>{bannerD ? <div className="card">{bannerD}</div> : null}{weekD}</> : <>{bannerD ? <div className="card">{bannerD}</div> : null}{dayD}</>}</div>
        <div className="col">{right}</div>
      </div>
      <NsTaskToast s={s} mobile={false} t={t} />
    </>
  );

  // ——— 手机 ———
  const toolsM = (
    <div className="mw-tool s">
      <span className="btn3" {...go(() => live && onDate(vm.today))}>{t(CX.today)}</span>
      <span className="ib3" aria-label="‹" {...go(() => nav(-1))}><I n="left" /></span>
      <span className="ib3" aria-label="›" {...go(() => nav(1))}><I n="right" /></span>
      <span className="sp" />
      <span className="seg3">{modes.map(([k, l]) => <span key={k} className={vm.mode === k ? "on" : ""} {...go(() => live && onMode(k))}>{t(l)}</span>)}</span>
    </div>
  );
  const lgdM = <div className="mw-lg"><span style={{ "--c": "var(--acc)" } as CSSProperties}>{t(CX.meeting)}</span><span style={{ "--c": "var(--acc-2)" } as CSSProperties}>{t(CX.event)}</span><span style={{ "--c": "var(--ink-3)" } as CSSProperties}>{t(CX.personal)}</span><span className="e">{t(CX.google)}</span></div>;
  const xs = (label: NsMsg, p: boolean, act: object) => <span className={`btn3 xs${p ? " p" : ""}`} {...act}>{t(label)}</span>;
  const bnrM = (icon: string, title: NsMsg, sub: NsMsg | null, btns: ReactNode, cls = "") => <div className={`bnr ${cls}`}><I n={icon} /><div className="t2"><b>{t(title)}</b>{sub ? <span>{t(sub)}</span> : null}</div>{btns}</div>;
  const bannerM = (() => {
    switch (vm.banner) {
      case "notConnected": return bnrM("calendar", CX.notConnected, CX.notConnectedSubM, xs(CX.connect, true, connectAct));
      case "empty": return <>{bnrM("calendar", CX.empty, CX.emptySub, null)}<div className="mw-btns">{xs(CX.addPersonal, false, go(addPersonal))}{vm.canConnect ? xs(CX.connectGoogle, true, connectAct) : null}</div></>;
      case "reconnect": return bnrM("alert", CX.reconnect, CX.partialSub, xs(CX.connect, true, connectAct), "warn");
      case "googleFailed": return bnrM("alert", taskCopy.calendarGoogleUnavailable, CX.partialSub, xs(CX.reload, false, go(onRetry)), "warn");
      case "failed": return bnrM("alert", taskCopy.calendarReadFailed, null, xs(CX.reload, true, go(onRetry)), "warn");
      default: return null;
    }
  })();
  const dotCls = (k: NsCalKind) => (k === "cand" ? "cd" : k);
  const monthM = (
    <div className="mwt2-cal">
      <div className="wk">{[0, 1, 2, 3, 4, 5, 6].map((w) => <span key={w}>{t(nsWeekday(w))}</span>)}</div>
      <div className="mg">{vm.days.map((d) => (
        <div key={d.date} className={`dc${d.out ? " out" : ""}${d.date === vm.date ? " sl" : ""}`} onClick={() => { if (live) onDate(d.date); }}>
          <span className={`dn${d.date === vm.today ? " td" : ""}`}>{d.dayNumber}</span>
          <span className="mwt2-ds">{d.entries.slice(0, 3).map((e) => <i key={e.key} className={dotCls(e.kind)} />)}</span>
        </div>
      ))}</div>
    </div>
  );
  const stripM = (list: NsCalEntry[], now: boolean) => <>
    <div className="mwt2-strip">{list.filter((e) => !e.allDay).map((e) => <i key={e.key} className={e.kind === "cand" ? "mt" : e.kind} style={{ left: `${STRIP_X(e.start).toFixed(2)}%`, width: `${(STRIP_X(e.end) - STRIP_X(e.start)).toFixed(2)}%` }} />)}{now ? <u style={{ left: `${STRIP_X(vm.nowMinute).toFixed(2)}%` }} /> : null}</div>
    <div className="mw-axis">{AXIS.map((a) => <span key={a}>{a}</span>)}</div>
  </>;
  const tlCls = (k: NsCalKind) => (k === "cand" ? "cd" : k === "pv" ? "gy" : k);
  const TL = (key: string, k: NsCalKind, time: string, b: string, sub: string, extra?: object) => <div key={key} className={ov.activeKey === key ? "on" : undefined} {...extra}><time>{time}</time><i className={tlCls(k)} /><div><b>{b}</b><span>{sub}</span></div>{k === "cand" ? <em>{t(CX.cand)}</em> : null}</div>;
  const tlSubM = (e: NsCalEntry) => e.kind === "gg" ? t(CX.googleCal) : e.kind === "pv" ? t(CX.personal) : e.kind === "ev" ? join(t(CX.going), e.location) : e.kind === "mt" ? join(e.location, e.allDay ? null : range(e)) : t(CX.proposing);
  const agendaM = (
    <div className="card mw-list">
      <div className="ch"><b>{selTitle}</b><span className="sp" /><span className="btn3 xs" {...go(addPersonal)}><I n="plus" />{t(CX.add)}</span></div>
      {countK ? <div className="mw-line">{countK}</div> : null}
      {stripM(dayEntries, isToday)}
      {dayEntries.length ? <div className="mw-ag">{dayEntries.map((e) => TL(e.key, e.kind, e.allDay ? t(CX.allDay) : e.startText, agendaTitle(e), tlSubM(e), clickable(e)))}</div> : null}
      {!dayEntries.length && !vm.loading ? <><div className="none"><I n="info" />{t(CX.none)}</div>
        {vm.monthEmpty ? <><div className="mw-smph"><span className="ptag">{t(CX.sample)}</span></div><div className="mw-smp"><div className="mw-ag">{TL("s1", "mt", "13:00", t(CX.smp1), t(CX.smp1s))}{TL("s2", "ev", "19:00", t(CX.smp2), t(CX.smp2s))}</div></div></> : null}</> : null}
      {vm.banner === "reconnect" || vm.banner === "googleFailed" ? <div className="mw-p s">{t(CX.partialNote)}</div> : null}
    </div>
  );
  const allDayNote = (d: NsCalDay) => d.entries.filter((e) => e.allDay).map((e) => <div key={e.key} className="mw-note fill"><I n="ticket" /><span>{e.title} · {t(CX.allDay)}</span></div>);
  const weekM = (
    <div className="card mw-list">
      <div className="ch"><b>{nsWeekTitle(first, last, t)}</b><span className="sp" /><span>{t(CX.weekCount, { n: weekCount })}</span></div>
      <div className="mw-wk">{vm.days.map((d) => <div key={d.date} className={`${d.date === vm.today ? "td" : ""}${d.weekday === 0 || d.weekday === 6 ? " we" : ""}`} onClick={() => { if (live) { onDate(d.date); onMode("day"); } }}><span>{t(nsWeekday(d.weekday))}</span><b>{d.dayNumber}</b><span className="mwt2-ds">{d.entries.filter((e) => !e.allDay).slice(0, 3).map((e) => <i key={e.key} className={dotCls(e.kind)} />)}</span></div>)}</div>
      {vm.days.map((d) => {
        const list = d.entries.filter((e) => !e.allDay);
        return <Fragment key={d.date}>
          <div className={`mw-grp${d.date === vm.today ? " hot" : ""}`}>{nsShortDay(d.date, t)}{d.date === vm.today ? <em>{t(CX.todayEm)}</em> : null}</div>
          {allDayNote(d)}
          {list.length ? <div className="mw-ag">{list.map((e) => TL(e.key, e.kind, e.startText, e.title, join(range(e), detail(e, t)), clickable(e)))}</div> : <div className="none"><I n="info" />{t(CX.noneDay)}</div>}
        </Fragment>;
      })}
      {lgdM}
    </div>
  );
  const PXM = 40;
  const dayM = (
    <div className="card">
      <div className="ch"><b>{selected ? nsDayTitle(selected.date, t) : ""}</b><span className="sp" /><span>{isToday ? t(CX.todayCount, { n: timed.length }) : t(CX.dayCount, { n: timed.length })}</span></div>
      {selected ? allDayNote(selected) : null}
      <div className="mwt2-day"><div className="hrs">{Array.from({ length: HD }, (_, i) => <span key={i} style={{ top: i * PXM }}>{i + 8}:00</span>)}</div><div className="col" style={{ height: HD * PXM }}>
        {timed.map((e) => {
          const top = clampY(e.start, PXM, HD), h = clampY(Math.max(e.end, e.start + 15), PXM, HD) - top;
          const one = e.end - e.start <= 30;
          const sd = sdD.get(e.key);
          return <div key={e.key} className={`b ${e.kind === "cand" ? "mt" : e.kind}${sd ? ` ${sd}` : ""}${one ? " o" : ""}`} style={{ top, height: h - 2 }} {...(e.href && live ? go(() => open(e)) : {})}>
            {one ? <b>{e.startText} {e.title}</b> : <><b>{e.title}</b><span>{join(range(e), detail(e, t))}</span></>}
          </div>;
        })}
        {isToday ? <i className="now" style={{ top: clampY(vm.nowMinute, PXM, HD) }} /> : null}
      </div></div>
      {lgdM}
    </div>
  );
  const mobile = (
    <>
      <NsTaskTopM tab="calendar" />
      {toolsM}
      {vm.mode === "month" ? <><div className="card"><div className="ch"><b>{nsMonthTitle(vm.date, t)}</b><span className="sp" /></div>{bannerM ? <div className="mw-stack">{bannerM}{monthM}</div> : monthM}{lgdM}</div>{agendaM}</>
        : <>{bannerM ? <div className="card">{bannerM}</div> : null}{vm.mode === "week" ? weekM : dayM}</>}
    </>
  );

  return (
    <>
      <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={desktop} mobile={mobile} mobileTop={false} mobileOverlay={<NsTaskToast s={s} mobile t={t} />} layers={ov.layers} />
      {s.drawer}{ov.legacy}
    </>
  );
}
