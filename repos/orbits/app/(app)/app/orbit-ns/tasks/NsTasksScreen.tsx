"use client";

// Task 一级页 · To-do · 新风格（NSW3 P4）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/task-new-style-proposal.html 的 build(fresh) / trow2
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/task-mobile.html 的 page(fresh, o) / FILTER / ADD / TOAST
// カレンダー / プラン / メモ 是二级页（task-detail 稿，NSW4）：页签与手机入口块跳到旧页面（/app/tasks?tab=…，ns-routes nsKeepsOld）。
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { taskCopy } from "../../orbit-2026/copy/task";
import { tasksErrorMessage } from "../../tasks/tasks-client";
import { NsBone } from "../ns-loading";
import { NsCountSkeleton } from "../ns-count-skeleton";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg, type NsText, type NsTextFn } from "../ns-ui";
import { useDismiss, usePlace } from "../network/NsNetworkFilters";
import { NS_TASKS_PAGE_SIZE, nsTaskClock, nsTasksMatchCount, useNsTasksLive, type NsTasksLive } from "./tasks-live";
import type { NsDecision, NsNextMove, NsTaskRow, NsTaskScope, NsTasksVM } from "./tasks-vm";
import { Av } from "../ns-avatar";
import { useMobile } from "../overlays/ns-overlay";
import { useNsTodoOverlays, type NsTodoOverlayFixture } from "./overlays/todo-overlays-live";
import { NsNextNone, NsSentCardD, NsSentCardM, NsTodoEmptyD, NsTodoEmptyM, NsTodoFailedD, NsTodoFailedM } from "./overlays/todo-overlays";
import { OV } from "./overlays/tk-copy";

type T = NsTextFn;
const RCOL = { "--rcol": "380px" } as CSSProperties;
/** 判断待ち 的一句：设计稿是一行短句；接口给的理由可能很长（连絡先の下書き），最多两行。 */
const CLAMP2: CSSProperties = { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" };

// ——— 文字（ja = 设计稿原文；zh / en = kit/i18n/task-new-style-proposal.json · task-detail-new-style.json · copy/task.ts）———
const TX = {
  title: { ja: "タスク", zh: "任务", en: "Task" },
  dueToday: { ja: "件 今日", zh: "项今天到期", en: "due today" },
  doneUp: { ja: "{n} 完了 今週", zh: "本周完成 {n}", en: "{n} done this week" },
  doneFlat: { ja: "完了 {n} 今週", zh: "本周完成 {n}", en: "{n} done this week" },
  due: { ja: "期限", zh: "期限", en: "Due" },
  overdueN: { ja: "{n} 件 期限超過", zh: "{n} 项已逾期", en: "{n} overdue" },
  todayRest: { ja: " · 今日中 {n} 件", zh: " · 今天到期 {n} 项", en: " · {n} due today" },
  noOverdue: { ja: "期限切れはありません", zh: "没有逾期", en: "Nothing overdue" },
  calendar: { ja: "カレンダー", zh: "日历", en: "Calendar" },
  todo: { ja: "To-do", zh: "待办", en: "To-do" },
  plan: { ja: "プラン", zh: "计划", en: "Plan" },
  memo: { ja: "メモ", zh: "笔记", en: "Notes" },
  search: { ja: "タスクを検索", zh: "搜索任务", en: "Search tasks" },
  kindIs: { ja: "種類：{v}", zh: "类型：{v}", en: "Type: {v}" },
  all: { ja: "すべて", zh: "全部", en: "All" },
  follow: { ja: "人脈のフォロー", zh: "人脉跟进", en: "Network follow-up" },
  task: { ja: "タスク", zh: "任务", en: "Task" },
  byDue: { ja: "期限順", zh: "按期限", en: "By due date" },
  newest: { ja: "新しい順", zh: "最新在前", en: "Newest first" },
  filter: { ja: "絞り込み", zh: "筛选", en: "Filters" },
  colPoint: { ja: "ポイント", zh: "要点", en: "Key point" },
  colRel: { ja: "関連 · 期限", zh: "相关 · 期限", en: "Related · Due" },
  add: { ja: "タスクを追加", zh: "添加任务", en: "Add a task" },
  done: { ja: "完了", zh: "完成", en: "Done" },
  fewFoot: { ja: "名刺を交換したり、イベントで会ったりすると、お礼やフォローがここに自動で並びます。", zh: "交换名片或在活动上见面后，致谢和跟进会自动列在这里。", en: "After you swap cards or meet at events, thank-yous and follow-ups line up here automatically." },
  scan: { ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" },
  noMatch: { ja: "該当するタスクはありません", zh: "没有符合条件的任务", en: "No matching tasks" },
  ofN: { ja: " / {n} 件", zh: " / {n} 项", en: " of {n}" },
  show: { ja: "表示", zh: "每页", en: "Show" },
  nItems: { ja: "{n} 件", zh: "{n} 项", en: "{n}" },
  nextMove: { ja: "次の一手", zh: "下一步", en: "Next step" },
  openDraft: { ja: "下書きを開く", zh: "打开草稿", en: "Open draft" },
  later: { ja: "あとで", zh: "稍后", en: "Later" },
  decisions: { ja: "あなたの判断待ち", zh: "等你决定", en: "Needs your decision" },
  allN: { ja: "すべて {n}", zh: "全部 {n}", en: "All {n}" },
  less: { ja: "閉じる", zh: "收起", en: "Show less" },
  noDecisions: { ja: "判断待ちはありません", zh: "没有待决定的事项", en: "Nothing to decide" },
  none: { ja: "ありません", zh: "没有", en: "None" },
  nCount: { ja: "{n} 件", zh: "{n} 项", en: "{n}" },
  overdueTag: { ja: "期限切れ", zh: "已过期", en: "Expired" },
  clear: { ja: "クリア", zh: "清除", en: "Clear" },
  showN: { ja: "{n} 件を表示", zh: "显示 {n} 项", en: "Show {n}" },
  sortOrder: { ja: "並び順", zh: "排序", en: "Order" },
  kind: { ja: "種類", zh: "类型", en: "Type" },
  point: { ja: "要点", zh: "要点", en: "Highlights" },
  related: { ja: "関連", zh: "相关", en: "Related" },
  relOptional: { ja: "関連（任意）", zh: "关联（选填）", en: "Link (optional)" },
  relPick: { ja: "人・プラン・イベントを選ぶ", zh: "选择人・计划・活动", en: "Choose people, plans, events" },
  taskName: { ja: "タスク", zh: "任务", en: "Task" },
  taskPh: { ja: "やることを入力", zh: "输入要做的事", en: "What needs doing?" },
  today: { ja: "今日", zh: "今天", en: "Today" },
  tomorrow: { ja: "明日", zh: "明天", en: "Tomorrow" },
  thisWeek: { ja: "今週中", zh: "本周内", en: "This week" },
  pickDate: { ja: "日付を選ぶ", zh: "选日期", en: "Pick a date" },
  cancel: { ja: "キャンセル", zh: "取消", en: "Cancel" },
  addIt: { ja: "追加する", zh: "添加", en: "Add" },
  completed: { ja: "完了にしました", zh: "已标记完成", en: "Marked done" },
  undo: { ja: "元に戻す", zh: "撤销", en: "Undo" },
  close: { ja: "閉じる", zh: "关闭", en: "Close" },
  subToday: { ja: "今日 ", zh: "今天 ", en: "Today " },
  subUnit: { ja: " 件", zh: " 项", en: "" },
  subOverdue: { ja: "期限超過 {n} 件", zh: "逾期 {n} 项", en: "{n} overdue" },
  subDone: { ja: " · 今週の完了 {n}", zh: " · 本周完成 {n}", en: " · {n} done this week" },
  subPlain: { ja: "今日 {n} 件", zh: "今天 {n} 项", en: "Today {n}" },
} satisfies Record<string, NsText>;
const POINTS: NsText[] = [{ ja: "約束", zh: "约定", en: "Promise" }, { ja: "お礼", zh: "感谢", en: "Thanks" }, { ja: "プラン", zh: "计划", en: "Plan" }, { ja: "申込", zh: "报名", en: "Sign-up" }, { ja: "準備", zh: "准备", en: "Prep" }, { ja: "紹介", zh: "引荐", en: "Intro" }, { ja: "日程", zh: "日程", en: "Schedule" }];
const RELS: NsText[] = [{ ja: "人", zh: "人", en: "People" }, { ja: "プラン", zh: "计划", en: "Plan" }, { ja: "イベント", zh: "活动", en: "Events" }];
const SCOPES: readonly [NsTaskScope, NsText, string][] = [["all", TX.all, "task"], ["relationship", TX.follow, "users"], ["personal", TX.task, "check"]];
const scopeLabel = (s: NsTaskScope) => SCOPES.find(([k]) => k === s)![1];

const go = (fn: () => void) => ({ role: "button" as const, tabIndex: 0, onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") fn(); } });
const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };

/**
 * 设计稿的搜索框 / 输入框是一段文字。产品要能输入：文字照样画出来（空 = 提示语，有值 = 输入的字），
 * 一个透明的 input 盖在整个框上接收输入（只露光标）——同人脈 / イベント 页（product.css .ns-srch）。
 */
function Overlay({ as = "span", cls, value, placeholder, onChange, onEnter, onEscape, inputRef, type = "text", lead, children, textCls }: { as?: "span" | "div"; cls: string; value: string; placeholder: string; onChange: (v: string) => void; onEnter?: () => void; onEscape?: () => void; inputRef?: React.Ref<HTMLInputElement>; type?: string; lead?: ReactNode; children?: ReactNode; textCls?: string }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  const Tag = as;
  return (
    <Tag className={`${cls} ns-srch`} ref={box as never}>
      {lead}
      <span ref={text} className={textCls} style={value ? { color: "var(--ink)" } : undefined}>{value || placeholder}</span>
      {children}
      <input ref={inputRef} className="ns-srch-in" type={type} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") onEnter?.(); if (e.key === "Escape") onEscape?.(); }} />
    </Tag>
  );
}

/** 演示数据（门禁）传 fixture；否则读现有接口（tasks-live.ts）。 */
export function NsTasksScreen({ fixture, sheet, addDraft, doneId, initialAdd = false, overlay }: { fixture?: NsTasksVM; sheet?: "filter" | "add"; addDraft?: { title: string; due: AddDue }; doneId?: string; initialAdd?: boolean; /** NSW4-E part 3：示例数据直接打开的浮层。 */ overlay?: NsTodoOverlayFixture }) {
  if (fixture) return <NsTasksView vm={fixture} live={null} scope="all" setScope={() => undefined} search="" setSearch={() => undefined} initialSheet={sheet ?? null} addDraft={addDraft} fixtureDoneId={doneId} initialAdd={false} overlay={overlay} />;
  return <NsTasksLiveScreen initialAdd={initialAdd} />;
}

function NsTasksLiveScreen({ initialAdd }: { initialAdd: boolean }) {
  const [scope, setScope] = useState<NsTaskScope>("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { const id = window.setTimeout(() => setQuery(search), 250); return () => window.clearTimeout(id); }, [search]);
  const live = useNsTasksLive(scope, query);
  (require("../../../../rum/content-ready") as typeof import("../../../../rum/content-ready")).useContentReady("/app/tasks?tab=todo", live.vm && !live.vm.listFailed ? live.vm : null);
  return <NsTasksView vm={live.vm ?? PENDING_TASKS} loading={!live.vm} live={live} scope={scope} setScope={setScope} search={search} setSearch={setSearch} initialSheet={initialAdd ? "add" : null} initialAdd={initialAdd} />;
}

type AddDue = "today" | "tomorrow" | "week" | "date";
interface Toast { text: NsMsg; undo?: () => void }

function NsTasksView({ vm, live, loading = false, scope, setScope, search, setSearch, initialSheet, addDraft, fixtureDoneId, initialAdd, overlay }: { vm: NsTasksVM; live: NsTasksLive | null; loading?: boolean; scope: NsTaskScope; setScope: (s: NsTaskScope) => void; search: string; setSearch: (s: string) => void; initialSheet: "filter" | "add" | null; addDraft?: { title: string; due: AddDue }; fixtureDoneId?: string; initialAdd: boolean; overlay?: NsTodoOverlayFixture }) {
  const router = useRouter();
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const t = useNsText();
  const nav = (href: string) => () => router.push(href);
  const [page, setPage] = useState(1);
  const [moveIndex, setMoveIndex] = useState(0);
  const [decOpen, setDecOpen] = useState(false);
  const [sheet, setSheet] = useState<"filter" | "add" | null>(initialSheet);
  const [kindMenu, setKindMenu] = useState(false);
  const [toast, setToast] = useState<Toast | null>(overlay?.toast ? { text: overlay.toast, undo: () => undefined } : fixtureDoneId ? { text: TX.completed, undo: () => undefined } : null);
  const [doneRow, setDoneRow] = useState<{ row: NsTaskRow; index: number } | null>(() => {
    const i = vm.rows.findIndex((r) => r.id === fixtureDoneId);
    return i >= 0 ? { row: vm.rows[i]!, index: i } : null;
  });
  const [quick, setQuick] = useState("");
  const [busy, setBusy] = useState(false);
  const kindBtn = useRef<HTMLSpanElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const quickInput = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => { setPage(1); }, [scope, search]);
  useEffect(() => { if (initialAdd) quickInput.current?.focus(); }, [initialAdd]);
  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

  // 「/」= 搜索、「N」= 追加（设计稿 kbd）；输入框里不接管。
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || el?.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "/") { e.preventDefault(); searchInput.current?.focus(); }
      else if (e.key.toLowerCase() === "n" && window.matchMedia("(min-width: 1024px)").matches) { e.preventDefault(); quickInput.current?.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // 电脑翻页：要显示的页超出已读的行时，往下读。
  const need = page * NS_TASKS_PAGE_SIZE;
  useEffect(() => { if (live && vm.rows.length < need && vm.more) live.loadMore(); }, [live, vm.rows.length, vm.more, need]);

  const showToast = useCallback((next: Toast, after?: () => void) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(next);
    toastTimer.current = window.setTimeout(() => { setToast(null); after?.(); }, 5000);
  }, []);
  const fail = (error: unknown) => showToast({ text: tasksErrorMessage(error, lang) });
  // NSW4-E part 3：To-do 浮层（下書き / 送りましたか / ひとこと / まとめて明日へ / フォロー完了 / 日程提案）。
  const ov = useNsTodoOverlays({ live, fixture: overlay, rows: vm.rows, moves: vm.nextMoves, t, lang, toast: (text, undo) => showToast(undo ? { text, undo } : { text }) });
  const mobileView = useMobile();

  // ——— 写 ———
  const complete = async (row: NsTaskRow, index: number) => {
    if (!live || busy || loading) return;
    setBusy(true);
    const route = await ov.routeComplete(row);
    if (route === "handled") { setBusy(false); return; }
    setDoneRow({ row, index });
    try { await live.client.setCompleted(row.id, true); } catch (error) { setBusy(false); setDoneRow(null); fail(error); return; }
    setBusy(false);
    if (route === "note" && await ov.startNote(row)) { live.refresh(); return; }
    live.refresh();
    showToast({ text: TX.completed, undo: () => { void reopen(row.id); } }, () => setDoneRow(null));
  };
  const reopen = async (id: string) => {
    if (!live) return;
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(null);
    setDoneRow(null);
    try { await live.client.setCompleted(id, false); } catch (error) { fail(error); return; }
    live.refresh();
    showToast({ text: taskCopy.taskListReopenedToast });
  };
  const addTask = async (title: string, plannedDate: string): Promise<boolean> => {
    if (!live || busy || !title.trim()) return false;
    setBusy(true);
    try { await live.client.create(title, plannedDate); } catch (error) { setBusy(false); fail(error); return false; }
    setBusy(false);
    live.refresh();
    return true;
  };
  const decide = async (d: NsDecision, action: "accept" | "dismiss" | "snooze") => {
    if (!live || busy || loading) return;
    setBusy(true);
    const ok = await live.decide(d.key, action);
    setBusy(false);
    showToast({ text: ok ? taskCopy.todoDecisionSaved : taskCopy.todoWriteFailed });
  };
  const decisionYes = (d: NsDecision) => { if (!d.yes) return; if (d.yes.href) router.push(d.yes.href); else if (d.yes.action) void decide(d, d.yes.action); };
  const completeMove = async (m: NsNextMove) => {
    if (!live || busy || !m.taskId) return;
    const id = m.taskId;
    setBusy(true);
    try { await live.client.setCompleted(id, true); } catch (error) { setBusy(false); fail(error); return; }
    setBusy(false);
    live.refresh();
    showToast({ text: TX.completed, undo: () => { void reopen(id); } });
  };
  const moves = vm.nextMoves;
  const move = moves.length ? moves[moveIndex % moves.length]! : null;
  const primary = (m: NsNextMove) => {
    if (m.primary.kind === "link") { if (live) router.push(m.primary.href); return; }
    if (!live) return;
    void ov.openDraft(m);
  };
  const later = () => setMoveIndex((i) => i + 1);

  // ——— 名单 ———
  const deskRows = vm.rows.filter((r) => r.id !== doneRow?.row.id || !live || r.id === ov.noteRowId);
  const pages = Math.max(1, Math.ceil(vm.total / NS_TASKS_PAGE_SIZE));
  const shown = deskRows.slice((page - 1) * NS_TASKS_PAGE_SIZE, page * NS_TASKS_PAGE_SIZE);
  const from = vm.total ? (page - 1) * NS_TASKS_PAGE_SIZE + 1 : 0;
  const to = shown.length ? from + shown.length - 1 : Math.min(vm.total, page * NS_TASKS_PAGE_SIZE);
  const mobileRows = doneRow && live && !vm.rows.some((r) => r.id === doneRow.row.id) ? [...vm.rows.slice(0, doneRow.index), doneRow.row, ...vm.rows.slice(doneRow.index)] : vm.rows;
  const filtered = scope !== "all" || Boolean(search.trim());

  const meta = (r: NsTaskRow) => {
    if (loading) return <div className="tc mcell"><NsBone w={36} h={36} r="50%" /><span className="tx"><NsBone w={64} h={12} /></span></div>;
    const tone = r.overdue ? "warn" : "";
    const lead = r.rel.kind === "person" ? <Av cls={`avM ${r.rel.tone}`} t={r.rel.initial} seed={r.rel.seed} /> : <span className="lic"><I n={r.rel.icon} /></span>;
    const label = r.rel.kind === "person" ? r.rel.name : t(r.rel.label);
    return <div className="tc mcell"><span className="ld">{lead}</span><span className="tx"><span className={`l1 ${tone}`}>{label}</span><em className={tone}>{loading ? <NsBone w={32} h={12} /> : t(r.due)}</em></span></div>;
  };
  const trow2 = (r: NsTaskRow) => {
    const hv = r.id === ov.noteRowId;
    return (
      <div key={r.id} data-ns-row={r.id} className={`crow trow2${hv ? " on tk2-hv" : ""}`} {...go(nav(r.href))} style={{ cursor: "pointer" }}>
        <div className="nm"><span className="ckslot" role="checkbox" aria-checked={hv} aria-label={`${t(TX.done)} ${r.title}`} onClick={stop(() => { if (!hv) void complete(r, vm.rows.indexOf(r)); })}><i className={hv ? "ck dn" : "ck"}>{hv ? <I n="check" /> : null}</i></span><div style={{ minWidth: 0 }}><b>{loading ? <NsBone w="12em" h="1em" /> : r.title}</b><span>{loading ? <NsBone w="6em" h="1em" /> : t(r.kind)}</span></div></div>
        <div className="pt">{r.point ? <><span className={`ptag ${r.point.kind}`}>{t(r.point.tag)}</span><span className="mm">{r.point.memo}</span></> : null}</div>
        {meta(r)}
        <span className={hv ? "act anc" : "act"}><span className="btn3" role="button" tabIndex={0} onClick={stop(() => { if (!hv) void complete(r, vm.rows.indexOf(r)); })}>{t(TX.done)}</span></span>
      </div>
    );
  };
  const pageNumbers = (): (number | "gap")[] => {
    const keep = new Set([1, pages, page - 1, page, page + 1, ...(page <= 2 ? [2, 3] : [])].filter((n) => n >= 1 && n <= pages));
    const out: (number | "gap")[] = [];
    [...keep].sort((a, b) => a - b).forEach((n, k, arr) => { if (k && n - arr[k - 1]! > 1) out.push("gap"); out.push(n); });
    return out;
  };

  // ——— 电脑 ———
  const qaddD = <Overlay as="div" cls="qadd" lead={<span className="ckslot"><i className="ck"><I n="plus" /></i></span>} textCls="ph" value={quick} onChange={setQuick} placeholder={t(TX.add)} inputRef={quickInput}
    onEnter={() => { const v = quick; void addTask(v, nsTaskClock().today).then((ok) => { if (ok) setQuick(""); }); }} onEscape={() => { setQuick(""); quickInput.current?.blur(); }}><kbd>N</kbd></Overlay>;
  const pagerD = moves.length > 1 ? <><span className="sp" /><span className="pg2">{(moveIndex % moves.length) + 1} / {moves.length}<span className="ib3" role="button" tabIndex={0} aria-label="›" onClick={later}><I n="right" /></span></span></> : null;
  const head = vm.head;
  const moveN = vm.moveOverdue && !vm.headUnknown && head.overdue > 0 ? vm.rows.filter((r) => r.overdue).length : 0;
  const decisionsShown = decOpen ? vm.decisions.items : vm.decisions.items.slice(0, 3);
  const desktop = (
    <>
      <div className="phd">
        <div className="r1"><h2>{t(TX.title)}</h2><span className="sp" /></div>
        <div className="r2"><div className="hm"><b className="num" data-ns-loading-key="tasks-today" data-ns-loading-type="number">{loading ? <span style={{ position: "relative" }}><span aria-hidden="true" style={{ visibility: "hidden" }}>00</span><span style={{ position: "absolute", inset: 0, display: "flex" }}><NsBone w="100%" h="100%" r={3} /></span></span> : vm.headUnknown ? "–" : head.today}</b><span className="u">{t(TX.dueToday)}</span>{loading ? <span className="pill flat"><NsCountSkeleton loading sample={t(TX.doneFlat, { n: 0 })} /></span> : vm.headUnknown ? <span className="pill flat">{t(TX.doneFlat, { n: "–" })}</span> : head.doneWeek === null ? null : head.doneWeek > 0 ? <span className="pill up"><em className="ar">↑</em>{" "}{t(TX.doneUp, { n: head.doneWeek })}</span> : <span className="pill flat">{t(TX.doneFlat, { n: 0 })}</span>}</div>
          <div className="ctx"><span className="lb">{t(TX.due)}</span><span>{loading ? <NsBone w="12em" h="1em" /> : vm.headUnknown ? t(OV.countsPartial) : head.overdue > 0 ? <><em>{t(TX.overdueN, { n: head.overdue })}</em>{head.todayOnly > 0 || vm.designOnly ? t(TX.todayRest, { n: head.todayOnly }) : null}</> : <>{t(TX.noOverdue)}{head.todayOnly > 0 ? t(TX.todayRest, { n: head.todayOnly }) : null}</>}</span>{moveN > 0 ? <span className="btn3 xs" {...go(ov.openMove)}>{t(OV.moveBtn, { n: moveN })}</span> : null}</div></div>
      </div>
      <div className="ptabs"><span className="seg3" role="tablist"><span role="tab" aria-selected={false} {...go(nav("/app/tasks?tab=calendar"))}>{t(TX.calendar)}</span><span className="on" role="tab" aria-selected>{t(TX.todo)} <i><NsCountSkeleton loading={loading}>{vm.headUnknown ? "–" : vm.openTotal}</NsCountSkeleton></i></span><span role="tab" aria-selected={false} {...go(nav("/app/tasks?tab=plan"))}>{t(TX.plan)}</span><span role="tab" aria-selected={false} {...go(nav("/app/tasks?tab=memo"))}>{t(TX.memo)}</span></span><span className="sp" />
        <div className="tb">
          <Overlay cls="lsrch" lead={<I n="search" />} value={search} onChange={setSearch} placeholder={t(TX.search)} inputRef={searchInput} onEscape={() => setSearch("")}><kbd>/</kbd></Overlay><span className="sp" />
          <span className="srcs"><span ref={kindBtn} className={kindMenu ? "anc" : undefined} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={kindMenu} onClick={() => setKindMenu(!kindMenu)}>{t(TX.kindIs, { v: t(scopeLabel(scope)) })}<I n="down" /></span></span>
          <span className="fbtn" style={{ cursor: "default" }}><I n="down" />{t(TX.byDue)}</span>
          {vm.designOnly ? <span className="fbtn"><I n="sliders" />{t(TX.filter)}</span> : null}
        </div></div>
      <div className="grid wide-r">
        <div className="col">
          {vm.listFailed ? <NsTodoFailedD onRetry={() => live?.refresh()} t={t} /> : vm.empty ? <NsTodoEmptyD qadd={qaddD} t={t} /> : <div className="card listcard">
            <div className="thead"><span>{t(TX.task)}</span><span>{t(TX.colPoint)}</span><span>{t(TX.colRel)}</span><span /></div>
            <div className={`lbody ${vm.few ? "" : "scroll"}`}>
              {qaddD}
              {shown.map(trow2)}
              {filtered && vm.total === 0 ? <div className="none" style={{ padding: "14px 0" }}><I n="search" />{t(TX.noMatch)}</div> : null}
            </div>
            {vm.few ? <div className="fewfoot"><I n="card" /><span>{t(TX.fewFoot)}</span><span className="sp" /><Link className="btn3 p" href="/app/contacts/new/scan">{t(TX.scan)}</Link></div>
              : vm.total > 0 ? <div className="pager"><span className="pcnt"><b className="num">{from}–{to}</b>{t(TX.ofN, { n: vm.total })}</span><span className="ppg">{t(TX.show)} <span className="sel">{t(TX.nItems, { n: NS_TASKS_PAGE_SIZE })} <I n="down" /></span></span><span className="sp" />
                <span className="pg"><span className="nav" role="button" tabIndex={0} aria-label="‹" onClick={() => page > 1 && setPage(page - 1)}><I n="left" /></span>{pageNumbers().map((n, k) => n === "gap" ? <span key={`g${k}`} className="gap">…</span> : <span key={n} className={n === page ? "on" : ""} role="button" tabIndex={0} onClick={() => setPage(n)}>{n}</span>)}<span className="nav" role="button" tabIndex={0} aria-label="›" onClick={() => page < pages && setPage(page + 1)}><I n="right" /></span></span></div> : null}
          </div>}
        </div>
        <div className="col">
          {vm.nextFailed ? <NsNextNone mobile={false} t={t} /> : ov.sent ? <NsSentCardD vm={ov.sent} pager={pagerD} onYes={() => void ov.sentYes()} onNo={ov.sentNo} t={t} /> : move ? <div className="card nm2">
            <div className="ch"><b>{t(TX.nextMove)}</b><span className="sp" />{moves.length > 1 ? <span className="pg2">{(moveIndex % moves.length) + 1} / {moves.length}<span className="ib3" role="button" tabIndex={0} aria-label="›" onClick={later}><I n="right" /></span></span> : null}</div>
            <div className="tt">{t(move.title)}</div>
            {move.reason ? <div className="rsn"><I n={move.reasonIcon} />{t(move.reason)}</div> : null}
            {move.draft ? <div className="draft"><b>{move.draft.subject}</b>{move.draft.body}</div> : null}
            <div className="acts">
              {move.primary.kind === "draft" ? <span className="btnP" {...go(() => primary(move))}><I n="pen" />{t(TX.openDraft)}</span> : <span className="btnP" {...go(() => primary(move))}><I n={move.primary.icon} />{t(move.primary.label)}</span>}
              {moves.length > 1 || vm.designOnly ? <span className="btnS" {...go(later)}>{t(TX.later)}</span> : null}
              {move.taskId ? <span className="btnS" {...go(() => void completeMove(move))}><I n="check" />{t(TX.done)}</span> : null}
            </div>
            {move.primary.kind === "draft" ? <div className="note" style={{ marginTop: 8 }}><I n="lock" /></div> : null}
          </div> : null}
          <div className="card">
            <div className="ch"><b>{t(TX.decisions)}</b>{loading || vm.decisions.count > 0 ? <span className="cnt3"><NsCountSkeleton loading={loading}>{vm.decisions.count}</NsCountSkeleton></span> : null}<span className="sp" />{vm.decisions.more ? <a role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => setDecOpen(!decOpen)}>{decOpen && !vm.designOnly ? t(TX.less) : t(TX.allN, { n: vm.decisions.count })}<I n="right" /></a> : null}</div>
            {vm.decisions.count ? decisionsShown.map((d) => (
              <div key={d.key} className="dec"><span className="src"><I n={d.icon} />{t(d.src)}</span><b>{d.title}</b>{d.sub ? <p style={CLAMP2}>{d.sub}</p> : null}
                {d.yes || d.no ? <div className="acts">{d.yes ? <span className="btn3 p" {...go(() => decisionYes(d))}>{t(d.yes.label)}</span> : null}{d.no ? <span className="btn3" {...go(() => void decide(d, d.no!.action))}>{t(d.no.label)}</span> : null}</div> : null}</div>
            )) : <div className="none"><I n="check" />{t(TX.noDecisions)}</div>}
          </div>
        </div>
      </div>
      <NsKindMenu open={kindMenu} onClose={() => setKindMenu(false)} anchor={kindBtn} value={scope} onChange={(s) => { setScope(s); setKindMenu(false); }} t={t} />
      {toast ? <div className="tst ns-fixed" role="status"><I n="check" /><span>{t(toast.text)}</span>{toast.undo ? <span className="ta2" {...go(toast.undo)}>{t(TX.undo)}</span> : null}</div> : null}
    </>
  );

  // ——— 手机 ———
  const sub = vm.headUnknown ? <div className="mw-sub">{t(TX.subPlain, { n: "–" })}{t(TX.subDone, { n: "–" })}</div> : head.overdue > 0
    ? <div className="mw-sub">{t(TX.subToday)}<b>{head.today}</b>{t(TX.subUnit)} · <b>{t(TX.subOverdue, { n: head.overdue })}</b>{head.doneWeek === null ? null : t(TX.subDone, { n: head.doneWeek })}</div>
    : <div className="mw-sub">{t(TX.subPlain, { n: head.today })}{head.doneWeek === null ? null : t(TX.subDone, { n: head.doneWeek })}</div>;
  const mrow = (r: NsTaskRow, k: number) => {
    const done = r.id === doneRow?.row.id || r.id === ov.noteRowId;
    return (
      <div key={r.id} className={`mw-row t${done ? " done" : ""}`} {...go(nav(r.href))}>
        <span className={`ck${done ? " on" : ""}`} role="checkbox" aria-checked={done} aria-label={`${t(TX.done)} ${r.title}`} onClick={stop(() => { if (!done) void complete(r, k); })}>{done ? <I n="check" /> : null}</span>
        <div className="m"><b>{loading ? <NsBone w="12em" h="1em" /> : r.title}</b><div className="s">{r.point ? <><span className={`ptag ${r.point.mobileKind}`}>{t(r.point.tag)}</span><span>{r.point.memo}</span></> : <span>{loading ? <NsBone w="6em" h="1em" /> : t(r.kind)}</span>}</div></div>
        <span className="r one">{r.overdue ? <><span className="due">{loading ? <NsBone w={32} h={12} /> : t(r.due)}</span><em>{t(TX.overdueTag)}</em></> : <span>{loading ? <NsBone w={32} h={12} /> : t(r.due)}</span>}</span>
      </div>
    );
  };
  const dots = moves.length > 1 ? <span className="mw-dots">{moves.slice(0, 5).map((m, k) => <i key={m.key} className={k === moveIndex % moves.length ? "on" : undefined} />)}</span> : null;
  const mobileMove = vm.nextFailed ? <NsNextNone mobile t={t} /> : ov.sent ? <NsSentCardM vm={ov.sent} dots={dots} onYes={() => void ov.sentYes()} onNo={ov.sentNo} t={t} /> : !move ? null : move.fallback ? (
    <div className="card mw-nudge">
      <div className="ch"><b>{t(TX.nextMove)}</b>{dots ? <><span className="sp" />{dots}</> : null}</div>
      {move.ctx ? <div className="ctx"><span className="th mc"><i /></span><div className="m"><b>{t(move.ctx.title)}</b><span>{t(move.ctx.sub)}</span></div><span /></div> : null}
      <h4>{t(move.title)}</h4>
      {move.mobileReason ?? move.reason ? <div className="np"><I n={move.reasonIcon} /><span>{t((move.mobileReason ?? move.reason)!)}</span></div> : null}
      <div className="ft"><span className="sp" />{moves.length > 1 || vm.designOnly ? <span className="btn3 xs" {...go(later)}>{t(TX.later)}</span> : null}{move.primary.kind === "link" ? <span className="btn3 xs p" {...go(() => primary(move))}><I n={move.primary.icon} />{t(move.primary.label)}</span> : null}</div>
    </div>
  ) : (
    <div className="card mw-nudge">
      <div className="ch"><b>{t(TX.nextMove)}</b><span className="sp" />{dots}</div>
      <h4>{t(move.title)}</h4>
      {move.mobileReason ?? move.reason ? <p className="mw-p s">{t((move.mobileReason ?? move.reason)!)}</p> : null}
      {move.draft ? <div className="mw-draft s"><b>{move.draft.subject}</b>{move.draft.body}</div> : null}
      <div className="ft"><span className="sp" />{moves.length > 1 ? <span className="btn3 xs" {...go(later)}>{t(TX.later)}</span> : null}{move.taskId ? <span className="btn3 xs" {...go(() => void completeMove(move))}><I n="check" />{t(TX.done)}</span> : null}<span className="btn3 xs p" {...go(() => primary(move))}><I n="pen" />{t(TX.openDraft)}</span></div>
    </div>
  );
  const qaddM = <div className="mw-row add" {...go(() => setSheet("add"))}><span className="ck"><I n="plus" /></span><div className="m"><span>{t(TX.add)}</span></div></div>;
  const mobile = (
    <>
      <div className="mw-top"><h2>{t(TX.title)}</h2></div>
      {loading ? <div className="mw-sub"><NsBone w="12em" h="1em" /></div> : sub}
      <div className="mw-add raised c">{([["calendar", TX.calendar, "calendar"], ["target", TX.plan, "plan"], ["note", TX.memo, "memo"]] as const).map(([icon, label, tab]) => <div key={tab} {...go(nav(`/app/tasks?tab=${tab}`))} style={{ cursor: "pointer" }}><span className="ai"><I n={icon} /></span><b>{t(label)}</b></div>)}</div>
      {mobileMove}
      {vm.decisions.count ? <><div className="mw-sec"><b>{t(TX.decisions)}</b><span>{t(TX.nCount, { n: vm.decisions.count })}</span>{vm.decisions.more && !vm.designOnly ? <><span className="sp" /><a role="button" tabIndex={0} onClick={() => setDecOpen(!decOpen)}>{decOpen ? t(TX.less) : t(TX.allN, { n: vm.decisions.count })}<I n="right" /></a></> : null}</div>
        <div className="card mw-list mw-dec">{decisionsShown.map((d) => <div key={d.key} className="mw-row"><span className="mw-ic acc"><I n={d.mobileIcon} /></span><div className="m"><b>{d.title}</b><div className="s"><span>{d.mobileSub ? t(d.mobileSub) : d.sub ? `${t(d.src)} · ${d.sub}` : t(d.src)}</span></div></div><span className="r">{d.yes ? <span className="btn3 xs" {...go(() => decisionYes(d))}>{t(d.yes.label)}</span> : null}</span></div>)}</div></>
        : <div className="card mw-line"><b>{t(TX.decisions)}</b><span className="sp" /><span className="none"><I n="check" />{t(TX.none)}</span></div>}
      <div className="mw-tool"><Overlay cls="lsrch" lead={<I n="search" />} value={search} onChange={setSearch} placeholder={t(TX.search)} onEscape={() => setSearch("")} /><span className={`ib3${sheet === "filter" ? " on" : ""}`} role="button" tabIndex={0} aria-label={t(TX.filter)} onClick={() => setSheet("filter")}><I n="sliders" />{scope !== "all" ? <span className="n">1</span> : null}</span></div>
      {vm.listFailed ? <NsTodoFailedM onRetry={() => live?.refresh()} t={t} /> : vm.empty ? <NsTodoEmptyM qadd={qaddM} t={t} /> : <div className="card mw-list">
        {qaddM}
        {mobileRows.map(mrow)}
        {filtered && vm.total === 0 ? <div className="mw-note"><span>{t(TX.noMatch)}</span></div> : null}
        {vm.few ? <div className="mw-note fill acc"><I n="card" /><span>{t(TX.fewFoot)}</span></div> : vm.more ? <MoreRow onVisible={() => live?.loadMore()} /> : null}
      </div>}
    </>
  );

  const sheets = (
    <>
      {sheet === "filter" ? <NsTaskFilterSheet onClose={() => setSheet(null)} scope={scope} search={search} onApply={(s) => { setScope(s); setSheet(null); }} live={Boolean(live)} total={vm.total} designOnly={vm.designOnly} t={t} /> : null}
      {sheet === "add" ? <NsTaskAddSheet onClose={() => setSheet(null)} initial={addDraft} designOnly={vm.designOnly} busy={busy} onAdd={async (title, date) => { if (await addTask(title, date)) setSheet(null); }} t={t} /> : null}
      {toast ? <div className="tst mw-tst ns-fixed" role="status"><I n="check" /><span>{t(toast.text)}</span>{toast.undo ? <span className="ta2" {...go(toast.undo)}>{t(TX.undo)}</span> : null}</div> : null}
    </>
  );

  const ovl = ov.layers(mobileView);
  // task-detail 稿的 To-do 状态 / 浮层用 ns-ext-task 的类（tk2- / tk3-）：只在这些状态下挂作用域，平常的 To-do 一级页（task-new-style 稿）不变。
  const tk = vm.empty || vm.listFailed || Boolean(ov.sent) || Boolean(ov.noteRowId) || Boolean(ovl.desktop || ovl.mobilePage || ovl.mobileOverlay);
  return <NsShell active="task" mainStyle={RCOL} rootClass={tk ? "ns-x-task ns-x-mwt2" : undefined} main={desktop} mobile={mobile} mobileOverlay={sheets} layers={ovl} />;
}

/** 手机名单最后的骨架行（设计稿 .mw-sk）：滑到这里自动读下一批。 */
function MoreRow({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onVisible);
  cb.current = onVisible;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) cb.current(); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div className="mw-sk" ref={ref}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>;
}

/** 电脑 · 種類 下拉：.pop 菜单（global-overlays 稿的 .mi 行，选中 = .on）。 */
function NsKindMenu({ open, onClose, anchor, value, onChange, t }: { open: boolean; onClose: () => void; anchor: React.RefObject<HTMLElement | null>; value: NsTaskScope; onChange: (v: NsTaskScope) => void; t: T }) {
  const pop = useRef<HTMLDivElement>(null);
  usePlace(open, anchor, pop);
  useDismiss(open, onClose, [pop, anchor]);
  if (!open) return null;
  return (
    <div className="pop" ref={pop} role="menu" style={{ width: 220 }}>
      {SCOPES.map(([k, l, icon]) => <div key={k} className={`mi${value === k ? " on" : ""}`} role="menuitemradio" aria-checked={value === k} tabIndex={0} onClick={() => onChange(k)}><I n={icon} />{t(l)}</div>)}
    </div>
  );
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
}

const Sheet = ({ title, onClose, children, foot, t }: { title: NsText; onClose: () => void; children: ReactNode; foot: ReactNode; t: T }) => (
  <>
    <div className="mw-ovl" onClick={onClose} />
    <div className="mw-sheet" role="dialog" aria-label={t(title)}><span className="gr" /><div className="sh"><b>{t(title)}</b><span className="sp" /><span className="ib3 xs" role="button" tabIndex={0} aria-label={t(TX.close)} onClick={onClose}><I n="x" /></span></div>{children}<div className="mw-btns w">{foot}</div></div>
  </>
);
const chip = (label: ReactNode, on: boolean, onClick: () => void, key: string) => <span key={key} className={`mw-chip${on ? " on" : ""}`} role="radio" aria-checked={on} tabIndex={0} onClick={onClick}>{label}</span>;

/** 手机 · 絞り込み 底部面板（task-mobile 画板 3）：種類（+ 演示数据里的 並び順 / 要点 / 関連）；クリア + 「N 件を表示」（实时件数）。 */
function NsTaskFilterSheet({ onClose, scope, search, onApply, live, total, designOnly, t }: { onClose: () => void; scope: NsTaskScope; search: string; onApply: (s: NsTaskScope) => void; live: boolean; total: number; designOnly: boolean; t: T }) {
  const [draft, setDraft] = useState<NsTaskScope>(scope);
  const [count, setCount] = useState<number | null>(null);
  useEscape(onClose);
  useEffect(() => {
    if (!live) return;
    let alive = true;
    void nsTasksMatchCount(draft, search).then((n) => { if (alive) setCount(n); });
    return () => { alive = false; };
  }, [draft, search, live]);
  const n = live ? (count ?? (draft === scope ? total : null)) : total;
  return (
    <Sheet title={TX.filter} onClose={onClose} t={t} foot={<><span className="btnS" role="button" tabIndex={0} onClick={() => setDraft("all")}>{t(TX.clear)}</span><span className="btnP" role="button" tabIndex={0} onClick={() => onApply(draft)}>{n === null ? t(TX.filter) : t(TX.showN, { n })}</span></>}>
      <div className="mw-form">
        {designOnly ? <div className="fld"><label>{t(TX.sortOrder)}</label><div className="mw-choice">{chip(t(TX.byDue), true, () => undefined, "due")}{chip(t(TX.newest), false, () => undefined, "new")}</div></div> : null}
        <div className="fld"><label>{t(TX.kind)}</label><div className="mw-choice">{SCOPES.map(([k, l]) => chip(t(l), draft === k, () => setDraft(k), k))}</div></div>
        {designOnly ? <div className="fld"><label>{t(TX.point)}</label><div className="mw-choice">{POINTS.map((p, k) => chip(t(p), false, () => undefined, `p${k}`))}</div></div> : null}
        {designOnly ? <div className="fld"><label>{t(TX.related)}</label><div className="mw-choice">{RELS.map((p, k) => chip(t(p), false, () => undefined, `r${k}`))}</div></div> : null}
      </div>
    </Sheet>
  );
}

/** 手机 · タスクを追加 底部面板（task-mobile 画板 4）：任务名 → 期限（今日 / 明日 / 今週中 / 日付を選ぶ）；関連 只在演示数据里画（追加接口不收关联）。 */
function NsTaskAddSheet({ onClose, initial, designOnly, busy, onAdd, t }: { onClose: () => void; initial?: { title: string; due: AddDue }; designOnly: boolean; busy: boolean; onAdd: (title: string, plannedDate: string) => void; t: T }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [due, setDue] = useState<AddDue>(initial?.due ?? "today");
  const [date, setDate] = useState("");
  useEscape(onClose);
  const clock = nsTaskClock();
  const planned = due === "today" ? clock.today : due === "tomorrow" ? clock.tomorrow : due === "week" ? clock.weekEnd : date;
  const submit = () => { if (title.trim() && planned && !busy) onAdd(title, planned); };
  const pickLabel = date && due === "date" ? (() => { const [, m, d] = date.split("-"); return `${Number(m)}/${Number(d)}`; })() : t(TX.pickDate);
  return (
    <Sheet title={TX.add} onClose={onClose} t={t} foot={<><span className="btnS" role="button" tabIndex={0} onClick={onClose}>{t(TX.cancel)}</span><span className="btnP" role="button" tabIndex={0} aria-disabled={!title.trim() || !planned || busy} onClick={submit}>{t(TX.addIt)}</span></>}>
      <div className="mw-form">
        <div className="fld"><label>{t(TX.taskName)}</label><Overlay as="div" cls="inp" value={title} onChange={setTitle} placeholder={t(TX.taskPh)} onEnter={submit} /></div>
        <div className="fld"><label>{t(TX.due)}</label><div className="mw-choice">
          {chip(t(TX.today), due === "today", () => setDue("today"), "today")}
          {chip(t(TX.tomorrow), due === "tomorrow", () => setDue("tomorrow"), "tomorrow")}
          {chip(t(TX.thisWeek), due === "week", () => setDue("week"), "week")}
          <span className={`mw-chip ns-srch${due === "date" ? " on" : ""}`} role="radio" aria-checked={due === "date"} tabIndex={-1}><I n="calendar" />{pickLabel}<input className="ns-srch-in" type="date" aria-label={t(TX.pickDate)} min={clock.today} value={date} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* 旧浏览器：点开日期框本身 */ } }} onChange={(e) => { setDate(e.target.value); if (e.target.value) setDue("date"); }} /></span>
        </div></div>
        {designOnly ? <div className="fld"><label>{t(TX.relOptional)}</label><div className="sel ph"><I n="users" />{t(TX.relPick)}<span className="sp" style={{ flex: 1 }} /><I n="down" /></div></div> : null}
      </div>
    </Sheet>
  );
}

const PENDING_TASKS: NsTasksVM = {
  head: { today: 0, overdue: 0, todayOnly: 0, doneWeek: null }, openTotal: 0, total: 0,
  rows: Array.from({ length: NS_TASKS_PAGE_SIZE }, (_, i): NsTaskRow => ({ id: `ns-loading:${i}`, href: "/app/tasks", title: "", kind: "", point: null, rel: { kind: "icon", icon: "task", label: "" }, due: "", overdue: false })),
  more: false, few: false, nextMoves: [], decisions: { count: 0, items: [], more: false }, designOnly: false,
};
export function NsTasksLoading() {
  return <NsTasksView vm={PENDING_TASKS} loading live={null} scope="all" setScope={() => undefined} search="" setSearch={() => undefined} initialSheet={null} initialAdd={false} />;
}
