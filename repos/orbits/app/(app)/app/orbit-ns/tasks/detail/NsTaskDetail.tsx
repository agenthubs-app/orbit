"use client";

// Task › タスクの詳細 · 新风格（NSW4-E）。DOM 与类名逐段照抄设计稿：
//   电脑 task-detail-new-style.html 的「タスクの詳細（右側ドロワー）」DRW('') / OBJ / tk2-kv / tl 与「削除の確認」MDL('s')（压在 To-do 一级页上）
//   手机 task-detail-mobile.html 的 DETAIL（整页：NAV + mw-form + 元になったメモ + 履歴 + 底部操作条）与「削除の確認」SHEET
// 数据（WEB-1TO1-PLAN §10 NSW4-E）：/api/tasks/<id>（任务 + relatedContactId）· /api/contacts/<id>（名字 / 会社）· tasks-client 的
//   loadReminders / loadRelatedEvent / loadSourceNote / loadActivities（旧タスク一覧同一套）。写：完了 = setCompleted；削除 = removeWithVersion（带版本）。
// 期限 / リマインダー 的「編集 / 設定する」与「編集する」暂时进旧タスク一覧（?view=all&task=<id>&edit=1），新的編集抽屉不在本批。
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { initials } from "../../../orbit-2026/ui/Basics";
import { createTasksClient, tasksErrorMessage } from "../../../tasks/tasks-client";
import { taskToView, type TaskView } from "../../../tasks/tasks-view-model";
import { Av } from "../../ns-avatar";
import { useNsText, type NsMsg, type NsText, type NsTextFn } from "../../ns-ui";
import { NsLayersProvider } from "../../overlays/ns-overlay";
import type { NsTagKind } from "../../home/home-vm";
import { I, go, nsDayTitle } from "../task-frame";

type T = NsTextFn;
const J = I;

const DX = {
  follow: { ja: "人脈のフォロー", zh: "人脉跟进", en: "Network follow-up" },
  task: { ja: "タスク", zh: "任务", en: "Task" },
  due: { ja: "期限", zh: "期限", en: "Due" },
  time: { ja: "時刻", zh: "时间", en: "Time" },
  none: { ja: "指定なし", zh: "未指定", en: "None" },
  reminder: { ja: "リマインダー", zh: "提醒", en: "Reminder" },
  notSet: { ja: "設定なし", zh: "未设置", en: "Not set" },
  setUp: { ja: "設定する", zh: "去设置", en: "Set up" },
  edit: { ja: "編集", zh: "编辑", en: "Edit" },
  event: { ja: "イベント", zh: "活动", en: "Events" },
  overdue: { ja: "期限超過", zh: "已逾期", en: "Overdue" },
  memo: { ja: "メモ", zh: "笔记", en: "Notes" },
  source: { ja: "元になったメモ", zh: "来源笔记", en: "Source note" },
  history: { ja: "履歴", zh: "记录", en: "History" },
  remove: { ja: "タスクを削除", zh: "删除任务", en: "Delete task" },
  editTask: { ja: "編集する", zh: "编辑", en: "Edit" },
  done: { ja: "完了", zh: "完成", en: "Done" },
  confirm: { ja: "このタスクを削除しますか？", zh: "删除这条任务？", en: "Delete this task?" },
  keep: { ja: "メモとやりとりは残ります。", zh: "笔记和往来记录会保留。", en: "Notes and interactions are kept." },
  doRemove: { ja: "削除する", zh: "删除", en: "Delete" },
  cancel: { ja: "キャンセル", zh: "取消", en: "Cancel" },
  close: { ja: "閉じる", zh: "关闭", en: "Close" },
  back: { ja: "Task", zh: "Task", en: "Task" },
  dueSub: { ja: "{k} · 期限 {d}", zh: "{k} · 期限 {d}", en: "{k} · Due {d}" },
  loadFailed: { ja: "タスクを読み込めませんでした", zh: "无法读取任务", en: "Could not load the task" },
  // 履歴
  created: { ja: "作成", zh: "创建", en: "Created" },
  rescheduled: { ja: "日付を変更", zh: "改日期", en: "Change date" },
  updated: { ja: "内容を変更", zh: "修改内容", en: "Edited" },
  completed: { ja: "完了", zh: "完成", en: "Done" },
  reopened: { ja: "未完了に戻す", zh: "恢复为未完成", en: "Reopened" },
} satisfies Record<string, NsText>;
export interface NsTaskDetailVM {
  id: string;
  title: string;
  kind: NsMsg;
  contact: { id: string | null; initial: string; name: string; sub: string | null } | null;
  /** 要点标签（現有接口没有 → 真实数据为 null，只在演示数据里）。 */
  tag: { label: NsMsg; kind: NsTagKind } | null;
  /** 期限：YYYY-MM-DD；null = 没有期限。 */
  dueDate: string | null;
  overdue: boolean;
  time: string | null;
  reminder: string | null;
  event: string | null;
  notes: string;
  source: { title: string; excerpt: string; date: string } | null;
  history: { icon: string; label: NsMsg; sub: NsMsg | null; date: string }[];
  /** 写用（真实数据）。 */
  task: TaskView | null;
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymdLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const md = (iso: string) => { const d = new Date(iso); return `${d.getMonth() + 1}/${pad(d.getDate())}`; };
const HIST: Record<string, [string, NsText]> = { created: ["plus", DX.created], rescheduled: ["clock", DX.rescheduled], updated: ["pen", DX.updated], completed: ["check", DX.completed], reopened: ["undo", DX.reopened] };

const dataOf = (value: unknown): Record<string, unknown> | null => (typeof value === "object" && value !== null && "data" in value ? ((value as { data: unknown }).data as Record<string, unknown> | null) : null);

/** 真实数据：读任务与关联（只读这一条要显示的）。 */
function useTaskDetail(id: string) {
  const client = useMemo(() => createTasksClient(), []);
  const [vm, setVm] = useState<NsTaskDetailVM | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setVm(null); setFailed(false);
    (async () => {
      const response = await fetch(`/api/tasks/${encodeURIComponent(id)}`, { credentials: "same-origin", cache: "no-store" });
      const raw = dataOf(await response.json().catch(() => null))?.task as Record<string, unknown> | undefined;
      if (!response.ok || !raw) throw new Error("load");
      const task = taskToView(raw);
      const contactId = typeof raw.relatedContactId === "string" ? raw.relatedContactId : null;
      const [contact, reminders, event, note, activities] = await Promise.all([
        contactId ? fetch(`/api/contacts/${encodeURIComponent(contactId)}`, { credentials: "same-origin" }).then(async (r) => (r.ok ? dataOf(await r.json())?.contact as { displayName?: string; organization?: string } | undefined : undefined)).catch(() => undefined) : Promise.resolve(undefined),
        client.loadReminders(task.id).catch(() => []),
        task.relatedEventId ? client.loadRelatedEvent(task.relatedEventId).catch(() => null) : Promise.resolve(null),
        task.sourceNoteId ? client.loadSourceNote(task.sourceNoteId).catch(() => null) : Promise.resolve(null),
        client.loadActivities(task.id).catch(() => []),
      ]);
      const today = ymdLocal(new Date());
      const dueDate = task.dueAt ? ymdLocal(new Date(task.dueAt)) : task.plannedDate ?? null;
      const due = task.dueAt ? new Date(task.dueAt) : null;
      const firstReminder = reminders[0] ? new Date(reminders[0].fireAt) : null;
      const name = contact?.displayName ?? null;
      return {
        id: task.id, title: task.title, kind: task.category === "relationship" || contactId ? DX.follow : DX.task,
        contact: name ? { id: contactId, initial: initials(name) || "·", name, sub: contact?.organization?.trim() || null } : null,
        tag: null, dueDate, overdue: Boolean(dueDate && dueDate < today),
        time: due ? `${pad(due.getHours())}:${pad(due.getMinutes())}` : null,
        reminder: firstReminder ? `${firstReminder.getMonth() + 1}/${firstReminder.getDate()} ${pad(firstReminder.getHours())}:${pad(firstReminder.getMinutes())}` : null,
        event: event?.title ?? null, notes: task.notes,
        source: note ? { title: note.title, excerpt: note.body.replace(/\s+/gu, " ").trim(), date: md(note.createdAt) } : null,
        history: activities.filter((a) => HIST[a.type]).map((a) => ({ icon: HIST[a.type]![0], label: HIST[a.type]![1], sub: null, date: md(a.occurredAt) })),
        task,
      } satisfies NsTaskDetailVM;
    })().then((v) => { if (alive) setVm(v); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [id, client]);
  return { vm, failed, client };
}

/**
 * To-do 一级页上叠「タスクの詳細」：children = To-do 一级页（NsTasksScreen）；浮层经 NsLayersProvider 交给 NsShell
 * （电脑抽屉 / 弹窗放进电脑画框；手机整页代替页面内容、底部面板压在上面）。
 */
export function NsTaskDetailLayer({ id, fixture, confirm: initialConfirm = false, children }: { id: string; fixture?: NsTaskDetailVM; confirm?: boolean; children: ReactNode }) {
  if (fixture) return <DetailLayers vm={fixture} failed={false} live={null} initialConfirm={initialConfirm}>{children}</DetailLayers>;
  return <LiveLayer id={id}>{children}</LiveLayer>;
}
function LiveLayer({ id, children }: { id: string; children: ReactNode }) {
  const { vm, failed, client } = useTaskDetail(id);
  return <DetailLayers vm={vm} failed={failed} live={client} initialConfirm={false}>{children}</DetailLayers>;
}

function DetailLayers({ vm, failed, live, initialConfirm, children }: { vm: NsTaskDetailVM | null; failed: boolean; live: ReturnType<typeof createTasksClient> | null; initialConfirm: boolean; children: ReactNode }) {
  const t = useNsText();
  const router = useRouter();
  const lang = useOrbitLanguage().language as OrbitLanguage;
  const [confirm, setConfirm] = useState(initialConfirm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => { if (live) router.push("/app/tasks"); }, [live, router]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key !== "Escape" || busy) return; if (confirm) setConfirm(false); else close(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [confirm, busy, close]);
  const editHref = vm ? `/app/tasks?${new URLSearchParams({ view: "all", task: vm.id, edit: "1" })}` : "/app/tasks";
  const edit = () => { if (live) router.push(editHref); };
  const complete = async () => {
    if (!live || !vm || busy) return;
    setBusy(true); setError(null);
    try { await live.setCompleted(vm.id, true); router.push("/app/tasks"); } catch (e) { setError(tasksErrorMessage(e, lang)); setBusy(false); }
  };
  const remove = async () => {
    if (!live || !vm?.task || busy) return;
    setBusy(true); setError(null);
    try { await live.removeWithVersion(vm.id, vm.task.updatedAt); router.push("/app/tasks"); } catch (e) { setError(tasksErrorMessage(e, lang)); setBusy(false); setConfirm(false); }
  };

  const dueText = vm?.dueDate ? nsDayTitle(vm.dueDate, t) : null;
  const tagEl = (_cls: string) => (vm?.tag ? <span className={`ptag ${vm.tag.kind}`}>{t(vm.tag.label)}</span> : null);

  // ——— 电脑 ———
  const objD = (title: string, sub: string | null, right: ReactNode) => <div className="tk3-obj">{vm?.contact ? <Av cls="avM m" t={vm.contact.initial} seed={vm.contact.id} /> : <span className="nic"><I n="task" /></span>}<div className="m"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div>{right ? <div className="r">{right}</div> : <span />}</div>;
  const kvD = (label: NsText, value: ReactNode, btn?: ReactNode) => <div className="tk2-kv"><span>{t(label)}</span><div>{value}</div>{btn ?? <span />}</div>;
  const tl = (key: string, icon: string, b: string, s: string, e: string) => <div key={key} className="tl2"><span className="nic s"><I n={icon} /></span><div><b>{b}</b><span>{s}</span></div><em>{e}</em></div>;
  const err = error ? <div className="bnr warn" style={{ marginBottom: 12 }}><I n="alert" /><span>{error}</span></div> : null;
  const drawerBody = vm ? <>
    {err}
    {vm.contact ? objD(vm.contact.name, vm.contact.sub, tagEl("")) : null}
    <div>
      {kvD(DX.due, dueText ? <>{dueText}{vm.overdue ? <em>{t(DX.overdue)}</em> : null}</> : t(DX.none), <span className="btn3 xs" {...go(edit)}>{t(DX.edit)}</span>)}
      {kvD(DX.time, vm.time ?? t(DX.none))}
      {kvD(DX.reminder, vm.reminder ?? t(DX.notSet), vm.reminder ? undefined : <span className="btn3 xs" {...go(edit)}>{t(DX.setUp)}</span>)}
      {vm.event ? kvD(DX.event, vm.event) : null}
    </div>
    {vm.notes ? <div className="fld"><label>{t(DX.memo)}</label><div className="tarea">{vm.notes}</div></div> : null}
    {vm.source ? <><div className="sect">{t(DX.source)}</div>{tl("src", "note", vm.source.title, vm.source.excerpt, vm.source.date)}</> : null}
    {vm.history.length ? <><div className="sect">{t(DX.history)}</div>{vm.history.map((h, k) => tl(`h${k}`, h.icon, t(h.label), h.sub ? t(h.sub) : "", h.date))}</> : null}
  </> : <div className="none"><I n="info" />{failed ? t(DX.loadFailed) : "…"}</div>;
  const drawer = (
    <div className="ovl right ns-x-task ns-fixed" onClick={(e) => { if (e.target === e.currentTarget && !busy) close(); }}>
      <div className="drw" role="dialog" aria-modal="true" aria-label={vm?.title ?? ""}>
        <div className="mh"><div className="t"><b>{vm?.title ?? ""}</b>{vm ? <span>{t(vm.kind)}</span> : null}</div><span className="ib3 xs" aria-label={t(DX.close)} {...go(close)}><I n="x" /></span></div>
        <div className="mb">{drawerBody}</div>
        <div className="mf">{vm ? <><span className="btn3" {...go(() => setConfirm(true))}><J n="trash" />{t(DX.remove)}</span><span className="sp" /><span className="btn3" {...go(edit)}>{t(DX.editTask)}</span><span className="btn3 p" {...go(() => void complete())}><I n="check" />{t(DX.done)}</span></> : null}</div>
      </div>
    </div>
  );
  const confirmSub = vm ? (vm.dueDate ? t(DX.dueSub, { k: t(vm.kind), d: `${Number(vm.dueDate.slice(5, 7))}/${Number(vm.dueDate.slice(8, 10))}` }) : t(vm.kind)) : "";
  const modal = vm ? (
    <div className="ovl ns-x-task ns-fixed" onClick={(e) => { if (e.target === e.currentTarget && !busy) setConfirm(false); }}>
      <div className="mdl s" role="dialog" aria-modal="true" aria-label={t(DX.confirm)}>
        <div className="mh"><div className="t"><b>{t(DX.confirm)}</b></div><span className="ib3 xs" aria-label={t(DX.close)} {...go(() => setConfirm(false))}><I n="x" /></span></div>
        <div className="mb">{objD(vm.title, confirmSub, tagEl(""))}<p className="tk2-p">{t(DX.keep)}</p></div>
        <div className="mf"><span className="sp" /><span className="btn3" {...go(() => setConfirm(false))}>{t(DX.cancel)}</span><span className="btn3 p dng" {...go(() => void remove())}>{t(DX.doRemove)}</span></div>
      </div>
    </div>
  ) : null;

  // ——— 手机 ———
  const objM = (title: string, sub: string | null) => <div className="mw-obj">{vm?.contact ? <Av cls="avM" t={vm.contact.initial} seed={vm.contact.id} /> : <span className="mw-ic sq"><I n="task" /></span>}<div className="m"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div>{vm?.tag ? <span className="r">{tagEl("")}</span> : <span />}</div>;
  const kvM = (label: NsText, value: ReactNode, btn?: ReactNode) => <div className="mw-kv"><span className="l">{t(label)}</span><div className="v">{value}</div>{btn}</div>;
  const pageBody = vm ? <>
    <div className="mw-nav"><span className="bk" {...go(close)}><I n="left" />{t(DX.back)}</span><div className="t"><b>{vm.title}</b><span>{t(vm.kind)}</span></div></div>
    {error ? <div className="bnr warn"><I n="alert" /><div className="t2"><b>{error}</b></div></div> : null}
    <div className="card mw-form">
      {vm.contact ? objM(vm.contact.name, vm.contact.sub) : null}
      <div>
        {kvM(DX.due, dueText ? <>{dueText}{vm.overdue ? <>{" "}<span className="mw-st k">{t(DX.overdue)}</span></> : null}</> : t(DX.none), <span className="btn3 xs" {...go(edit)}>{t(DX.edit)}</span>)}
        {kvM(DX.time, vm.time ?? t(DX.none))}
        {kvM(DX.reminder, vm.reminder ?? t(DX.notSet), vm.reminder ? undefined : <span className="btn3 xs" {...go(edit)}>{t(DX.setUp)}</span>)}
        {vm.event ? kvM(DX.event, vm.event) : null}
      </div>
      {vm.notes ? <div className="fld"><label>{t(DX.memo)}</label><div className="tarea">{vm.notes}</div></div> : null}
    </div>
    {vm.source ? <div className="card mw-list"><div className="ch"><b>{t(DX.source)}</b></div><div className="mw-row al"><span className="mw-ic sq"><I n="note" /></span><div className="m"><b>{vm.source.title}</b><div className="s"><span>{vm.source.excerpt}</span></div></div><span className="r"><span>{vm.source.date}</span></span></div></div> : null}
    {vm.history.length ? <div className="card"><div className="ch"><b>{t(DX.history)}</b></div><div className="mw-tl">{vm.history.map((h, k) => <div key={k}><span className="ic"><I n={h.icon} /></span><div className="m"><b>{t(h.label)}</b>{h.sub ? <span>{t(h.sub)}</span> : null}</div><time>{h.date}</time></div>)}</div></div> : null}
    <div className="mw-btns"><span className="btnS" {...go(() => setConfirm(true))}><J n="trash" />{t(DX.remove)}</span></div>
  </> : <><div className="mw-nav"><span className="bk" {...go(close)}><I n="left" />{t(DX.back)}</span><span className="sp" /></div><div className="mw-note"><span>{failed ? t(DX.loadFailed) : "…"}</span></div></>;
  const bar = vm ? <div className="mw-actbar"><div className="bts"><span className="btnS" {...go(edit)}>{t(DX.editTask)}</span><span className="btnP" {...go(() => void complete())}><I n="check" />{t(DX.done)}</span></div></div> : undefined;
  const sheet = confirm && vm ? <>
    <div className="mw-ovl" onClick={() => !busy && setConfirm(false)} />
    <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={t(DX.confirm)}><span className="gr" /><div className="sh"><b>{t(DX.confirm)}</b><span className="sp" /><span className="ib3 xs" aria-label={t(DX.close)} {...go(() => setConfirm(false))}><I n="x" /></span></div>
      {objM(vm.title, confirmSub)}<p className="mw-p">{t(DX.keep)}</p>
      <div className="ft"><span className="btnS" {...go(() => setConfirm(false))}>{t(DX.cancel)}</span><span className="btnP" {...go(() => void remove())}>{t(DX.doRemove)}</span></div></div>
  </> : null;

  return (
    <NsLayersProvider value={{ desktop: confirm ? modal : drawer, mobilePage: { body: pageBody, bar }, mobileOverlay: sheet }}>
      {children}
    </NsLayersProvider>
  );
}
