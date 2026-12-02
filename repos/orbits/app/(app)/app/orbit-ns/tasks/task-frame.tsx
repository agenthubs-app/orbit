"use client";

import { NsCountSkeleton } from "../ns-count-skeleton";

// Task 二级页（NSW4-E · task-detail 稿）共用的外框：电脑 页头 HDR + 页签 TABS（四个页签共用，切页签时不跳）、右栏 次の一手 NEXT / あなたの判断待ち DEC；
// 手机 二级页顶部（‹ Task + 页名）。DOM 照抄 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/task-detail-new-style.html 的
// HDR / TABS / NEXT / DEC 与 ja-web-mobile_2026-11-30/task-detail-mobile.html 的 PAGE（非 To-do 页签）。样式全部来自 orbit-ns/kit。
import "../kit/ns-ext-task.css";
import "../kit/ns-mobile-ext-mwt2.css";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { taskCopy } from "../../orbit-2026/copy/task";
import { TodoDraftDrawer, type ManualTodoDraft } from "../../orbit-2026/todo/TodoDraftDrawer";
import { Orbit2026Scope } from "../../orbit-2026/ui";
import { tasksErrorMessage } from "../../tasks/tasks-client";
import { I as KitI, useNsText, type NsMsg, type NsText, type NsTextFn } from "../ns-ui";

/** task-detail 稿页内补的图标（设计稿 XI：kit 没有的 info / alert / undo / trash），其余同 kit ic()。 */
const XI: Record<string, string> = {
  trash: '<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 12.5h9l1-12.5M9.5 7V4.5h5V7"/>',
  alert: '<path d="M12 4 3 19.5h18Z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.3"/>',
  undo: '<path d="M9 7 4.5 11.5 9 16"/><path d="M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-3"/>',
};
export function I({ n, cls = "" }: { n: string; cls?: string }) {
  const own = XI[n];
  return own ? <svg className={`i ${cls}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: own }} /> : <KitI n={n} cls={cls} />;
}
import type { NsTaskChrome } from "./tasks-live";
import type { NsDecision, NsNextMove, NsTasksVM } from "./tasks-vm";

export type TaskTabKey = "calendar" | "todo" | "plan" | "memo";
export const TASK_RCOL = { "--rcol": "380px" } as CSSProperties;
/** 判断待ち 的一句：接口给的理由可能很长，最多两行（同 To-do 一级页）。 */
const CLAMP2: CSSProperties = { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" };

/** 可点的非按钮元素（设计稿用 span / div 画按钮）：Enter / 空格同点击。 */
export const go = (fn: () => void) => ({ role: "button" as const, tabIndex: 0, onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } } });

// ——— 文字（ja = 设计稿原文；zh / en = kit/i18n/task-detail-new-style.json · task-new-style-proposal.json）———
export const TF = {
  title: { ja: "Task", zh: "Task", en: "Task" },
  dueToday: { ja: "件 今日", zh: "项今天到期", en: "due today" },
  doneUp: { ja: "{n} 完了 今週", zh: "本周完成 {n}", en: "{n} done this week" },
  doneFlat: { ja: "完了 {n} 今週", zh: "本周完成 {n}", en: "{n} done this week" },
  due: { ja: "期限", zh: "期限", en: "Due" },
  overdueN: { ja: "{n} 件 期限超過", zh: "{n} 项已逾期", en: "{n} overdue" },
  todayRest: { ja: " · 今日中 {n} 件", zh: " · 今天到期 {n} 项", en: " · {n} due today" },
  noOverdue: { ja: "期限切れはありません", zh: "没有逾期", en: "Nothing overdue" },
  calendar: { ja: "カレンダー", zh: "日历", en: "Calendar" },
  todo: { ja: "To-do", zh: "To-do", en: "To-do" },
  plan: { ja: "プラン", zh: "计划", en: "Plan" },
  memo: { ja: "メモ", zh: "笔记", en: "Notes" },
  nextMove: { ja: "次の一手", zh: "下一步", en: "Next step" },
  openDraft: { ja: "下書きを開く", zh: "打开草稿", en: "Open draft" },
  later: { ja: "あとで", zh: "稍后", en: "Later" },
  done: { ja: "完了", zh: "完成", en: "Done" },
  decisions: { ja: "あなたの判断待ち", zh: "等你决定", en: "Needs your decision" },
  allN: { ja: "すべて {n}", zh: "全部 {n}", en: "All {n}" },
  less: { ja: "閉じる", zh: "收起", en: "Show less" },
  noDecisions: { ja: "判断待ちはありません", zh: "没有待决定的事项", en: "Nothing to decide" },
  completed: { ja: "完了にしました", zh: "已标记完成", en: "Marked done" },
  undo: { ja: "元に戻す", zh: "撤销", en: "Undo" },
  back: { ja: "Task", zh: "Task", en: "Task" },
} satisfies Record<string, NsText>;

const TAB_HREF: Record<TaskTabKey, string> = { calendar: "/app/tasks?tab=calendar", todo: "/app/tasks", plan: "/app/tasks?tab=plan", memo: "/app/tasks?tab=memo" };
const TAB_LABEL: Record<TaskTabKey, NsText> = { calendar: TF.calendar, todo: TF.todo, plan: TF.plan, memo: TF.memo };

type Head = NsTasksVM["head"];

/** 电脑 HDR + TABS：页头（今日 n 件 · 完了 今週 · 期限）与页签行（右侧 = 该页签的工具条）。 */
export function NsTaskHeadD({ tab, head, openTotal, tools, designOnly = false }: { tab: TaskTabKey; head: Head | null; openTotal: number | null; tools?: ReactNode; designOnly?: boolean }) {
  const t = useNsText();
  const router = useRouter();
  return (
    <>
      <div className="phd">
        <div className="r1"><h2>{t(TF.title)}</h2><span className="sp" /></div>
        <div className="r2"><div className="hm"><b className="num">{head ? head.today : "—"}</b><span className="u">{t(TF.dueToday)}</span>{!head ? <span className="pill flat"><NsCountSkeleton loading sample={t(TF.doneFlat, { n: 0 })} /></span> : head.doneWeek === null ? null : head.doneWeek > 0 ? <span className="pill up"><em className="ar">↑</em>{" "}{t(TF.doneUp, { n: head.doneWeek })}</span> : <span className="pill flat">{t(TF.doneFlat, { n: 0 })}</span>}</div>
          <div className="ctx"><span className="lb">{t(TF.due)}</span><span>{!head ? "—" : head.overdue > 0 ? <><em>{t(TF.overdueN, { n: head.overdue })}</em>{head.todayOnly > 0 || designOnly ? t(TF.todayRest, { n: head.todayOnly }) : null}</> : t(TF.noOverdue)}</span></div></div>
      </div>
      <div className="ptabs"><span className="seg3" role="tablist">{(["calendar", "todo", "plan", "memo"] as const).map((k) => (
        <span key={k} className={k === tab ? "on" : ""} role="tab" aria-selected={k === tab} {...(k === tab ? {} : go(() => router.push(TAB_HREF[k])))}>{t(TAB_LABEL[k])}{k === "todo" ? <>{" "}<i><NsCountSkeleton loading={openTotal === null}>{openTotal}</NsCountSkeleton></i></> : null}</span>
      ))}</span><span className="sp" />{tools ? <div className="tb">{tools}</div> : null}</div>
    </>
  );
}

/** 手机 二级页顶部：‹ Task + 页名（设计稿 PAGE 的非 To-do 分支）。 */
export function NsTaskTopM({ tab }: { tab: Exclude<TaskTabKey, "todo"> }) {
  const t = useNsText();
  const router = useRouter();
  return <><div className="mw-nav"><span className="bk" {...go(() => router.push("/app/tasks"))}><I n="left" />{t(TF.back)}</span></div><div className="mw-top"><h2>{t(TAB_LABEL[tab])}</h2></div></>;
}

interface Toast { text: NsMsg; undo?: () => void }

/**
 * 右栏两张卡的行为（同 To-do 一级页）：あとで = 下一条；主按钮 = 跳转或开草稿抽屉（旧 TodoDraftDrawer）；完了 = setCompleted + Toast「元に戻す」；判断 = todo-decision-client。
 * chrome = null（演示数据）时只画不写。
 */
export function useNsTaskSide(chrome: NsTaskChrome | null, side: Pick<NsTasksVM, "nextMoves" | "decisions" | "designOnly"> | null) {
  const router = useRouter();
  const t = useNsText();
  const lang = useOrbitLanguage().language as OrbitLanguage;
  const [moveIndex, setMoveIndex] = useState(0);
  const [decOpen, setDecOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [draftKey, setDraftKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<ManualTodoDraft>({ to: "", subject: "", body: "" });
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const showToast = useCallback((next: Toast) => {
    if (timer.current) window.clearTimeout(timer.current);
    setToast(next);
    timer.current = window.setTimeout(() => setToast(null), 5000);
  }, []);
  const moves = side?.nextMoves ?? [];
  const move = moves.length ? moves[moveIndex % moves.length]! : null;
  const reopen = async (id: string) => {
    if (!chrome) return;
    setToast(null);
    try { await chrome.client.setCompleted(id, false); } catch (error) { showToast({ text: tasksErrorMessage(error, lang) }); return; }
    chrome.refresh();
    showToast({ text: taskCopy.taskListReopenedToast });
  };
  const completeMove = async (m: NsNextMove) => {
    if (!chrome || busy || !m.taskId) return;
    const id = m.taskId;
    setBusy(true);
    try { await chrome.client.setCompleted(id, true); } catch (error) { setBusy(false); showToast({ text: tasksErrorMessage(error, lang) }); return; }
    setBusy(false);
    chrome.refresh();
    showToast({ text: TF.completed, undo: () => { void reopen(id); } });
  };
  const primary = (m: NsNextMove) => {
    if (!chrome) return;
    if (m.primary.kind === "link") { router.push(m.primary.href); return; }
    setDraft({ to: "", subject: t(m.title), body: "" });
    setDraftKey(m.key);
  };
  const decide = async (d: NsDecision, action: "accept" | "dismiss" | "snooze") => {
    if (!chrome || busy) return;
    setBusy(true);
    const ok = await chrome.decide(d.key, action);
    setBusy(false);
    showToast({ text: ok ? taskCopy.todoDecisionSaved : taskCopy.todoWriteFailed });
  };
  const decisionYes = (d: NsDecision) => { if (!chrome || !d.yes) return; if (d.yes.href) router.push(d.yes.href); else if (d.yes.action) void decide(d, d.yes.action); };
  const drawerMove = draftKey ? moves.find((m) => m.key === draftKey) : null;
  const drawer = drawerMove && chrome ? <Orbit2026Scope language={lang}><TodoDraftDrawer open title={t(drawerMove.title)} reason={drawerMove.reason ? t(drawerMove.reason) : undefined} value={draft} canHandoff onChange={setDraft} onClose={() => setDraftKey(null)} /></Orbit2026Scope> : null;
  return { move, moves, moveIndex, later: () => setMoveIndex((i) => i + 1), primary, completeMove, decide, decisionYes, decOpen, setDecOpen, toast, showToast, drawer, designOnly: side?.designOnly ?? false, decisions: side?.decisions ?? null };
}
export type NsTaskSide = ReturnType<typeof useNsTaskSide>;

/**
 * 次の一手（.card.nm2）。variant：short = 月 / 日视图（标题 + 依据 + 按钮）；full = 週视图（再加草稿预览与锁图标）；
 * 退回项（名刺をスキャン 等）照设计稿 NEXT('fresh')：没有 完了。
 */
export function NsNextCard({ s, variant, t }: { s: NsTaskSide; variant: "short" | "full"; t: NsTextFn }) {
  const { move, moves, moveIndex } = s;
  if (!move) return null;
  const full = variant === "full";
  return (
    <div className="card nm2">
      <div className="ch"><b>{t(TF.nextMove)}</b>{moves.length > 1 ? <><span className="sp" /><span className="pg2">{(moveIndex % moves.length) + 1} / {moves.length}<span className="ib3" role="button" tabIndex={0} aria-label="›" onClick={s.later}><I n="right" /></span></span></> : null}</div>
      <div className="tt">{t(move.title)}</div>
      {move.reason ? <div className="rsn"><I n={move.reasonIcon} />{t(move.reason)}</div> : null}
      {full && move.draft ? <div className="draft"><b>{move.draft.subject}</b>{move.draft.body}</div> : null}
      <div className="acts">
        {move.primary.kind === "draft" ? <span className="btnP" {...go(() => s.primary(move))}><I n="pen" />{t(TF.openDraft)}</span> : <span className="btnP" {...go(() => s.primary(move))}><I n={move.primary.icon} />{t(move.primary.label)}</span>}
        {moves.length > 1 || s.designOnly ? <span className="btnS" {...go(s.later)}>{t(TF.later)}</span> : null}
        {move.taskId ? <span className="btnS" {...go(() => void s.completeMove(move))}><I n="check" />{t(TF.done)}</span> : null}
      </div>
      {full && move.primary.kind === "draft" ? <div className="note" style={{ marginTop: 8 }}><I n="lock" /></div> : null}
    </div>
  );
}

/** あなたの判断待ち（.card + .dec）。 */
export function NsDecCard({ s, t }: { s: NsTaskSide; t: NsTextFn }) {
  const dec = s.decisions;
  if (!dec) return null;
  const shown = s.decOpen ? dec.items : dec.items.slice(0, 3);
  return (
    <div className="card">
      <div className="ch"><b>{t(TF.decisions)}</b>{dec.count ? <span className="cnt3">{dec.count}</span> : null}<span className="sp" />{dec.more ? <a role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => s.setDecOpen(!s.decOpen)}>{s.decOpen && !s.designOnly ? t(TF.less) : t(TF.allN, { n: dec.count })}<I n="right" /></a> : null}</div>
      {dec.count ? shown.map((d) => (
        <div key={d.key} className="dec"><span className="src"><I n={d.icon} />{t(d.src)}</span><b>{d.title}</b>{d.sub ? <p style={CLAMP2}>{d.sub}</p> : null}
          {d.yes || d.no ? <div className="acts">{d.yes ? <span className="btn3 p" {...go(() => s.decisionYes(d))}>{t(d.yes.label)}</span> : null}{d.no ? <span className="btn3" {...go(() => void s.decide(d, d.no!.action))}>{t(d.no.label)}</span> : null}</div> : null}</div>
      )) : <div className="none"><I n="check" />{t(TF.noDecisions)}</div>}
    </div>
  );
}

/** Toast（电脑 .tst；手机 .tst.mw-tst），按窗口 fixed（frame.css ns-fixed）。 */
export function NsTaskToast({ s, mobile, t }: { s: NsTaskSide; mobile: boolean; t: NsTextFn }) {
  if (!s.toast) return null;
  return <div className={`tst${mobile ? " mw-tst" : ""} ns-fixed`} role="status"><I n="check" /><span>{t(s.toast.text)}</span>{s.toast.undo ? <span className="ta2" {...go(s.toast.undo)}>{t(TF.undo)}</span> : null}</div>;
}

/**
 * 设计稿的搜索框 / 输入框是一段文字（.lsrch / .qadd）。产品要能输入：文字照样画出来（空 = 提示语，有值 = 输入的字），
 * 透明 input 盖在整个框上接收输入（product.css .ns-srch，同 To-do / 人脈）。
 */
export function NsInputOverlay({ as = "span", cls, value, placeholder, onChange, onEnter, onEscape, inputRef, lead, children, textCls }: { as?: "span" | "div"; cls: string; value: string; placeholder: string; onChange: (v: string) => void; onEnter?: () => void; onEscape?: () => void; inputRef?: React.Ref<HTMLInputElement>; lead?: ReactNode; children?: ReactNode; textCls?: string }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  const Tag = as;
  return (
    <Tag className={`${cls} ns-srch`} ref={box as never}>
      {lead}
      <span ref={text} className={textCls} style={value ? { color: "var(--ink)" } : undefined}>{value || placeholder}</span>
      {children}
      <input ref={inputRef} className="ns-srch-in" type="text" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") onEnter?.(); if (e.key === "Escape") onEscape?.(); }} />
    </Tag>
  );
}

// ——— 日期文字（11月26日（木）/ 11月26日（周四）/ 11/26 (Thu)）：浏览器本地日子 YYYY-MM-DD ———
const WEEKDAY: readonly NsText[] = [
  { ja: "日", zh: "日", en: "Sun" }, { ja: "月", zh: "一", en: "Mon" }, { ja: "火", zh: "二", en: "Tue" }, { ja: "水", zh: "三", en: "Wed" },
  { ja: "木", zh: "四", en: "Thu" }, { ja: "金", zh: "五", en: "Fri" }, { ja: "土", zh: "六", en: "Sat" },
];
const EN_MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DF = {
  day: { ja: "{m}月{d}日（{w}）", zh: "{m}月{d}日（周{w}）", en: "{m}/{d} ({w})" },
  month: { ja: "{y}年{m}月", zh: "{y}年{m}月", en: "{mn} {y}" },
  week: { ja: "{am}月{ad}日 – {bm}月{bd}日", zh: "{am}月{ad}日 – {bm}月{bd}日", en: "{am}/{ad} – {bm}/{bd}" },
  short: { ja: "{m}/{d}（{w}）", zh: "{m}/{d}（周{w}）", en: "{w} {m}/{d}" },
} satisfies Record<string, NsText>;
const dp = (date: string) => ({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)), d: Number(date.slice(8, 10)), w: new Date(`${date}T12:00:00Z`).getUTCDay() });
export const nsWeekday = (w: number): NsText => w === 4 ? { ja: "木", zh: "周四", en: "Thu" } : WEEKDAY[w]!;
export const nsDayTitle = (date: string, t: NsTextFn) => { const p = dp(date); return t(DF.day, { m: p.m, d: p.d, w: t(WEEKDAY[p.w]!) }); };
export const nsMonthTitle = (date: string, t: NsTextFn) => { const p = dp(date); return t(DF.month, { y: p.y, m: p.m, mn: EN_MONTH[p.m - 1]! }); };
export const nsWeekTitle = (first: string, last: string, t: NsTextFn) => { const a = dp(first), b = dp(last); return t(DF.week, { am: a.m, ad: a.d, bm: b.m, bd: b.d }); };
export const nsShortDay = (date: string, t: NsTextFn) => { const p = dp(date); return t(DF.short, { m: p.m, d: p.d, w: t(WEEKDAY[p.w]!) }); };
