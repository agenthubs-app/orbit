"use client";

// Task › メモ · 新风格（NSW4-E）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/task-detail-new-style.html 的 PG('memo') / TB.memo / MEMO_LIST / mrow / MEMO_VIEW / MEMO_USE / メモ · 空
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/task-detail-mobile.html 的 PAGE('memo') / TB.memo / MEMO_LIST / mrow / メモ · 詳細 / メモ · 空
// メモを追加 / 編集 = overlays/memo-add.tsx（NSW4-E part 3：电脑抽屉 560 / 手机整页；?new=1 / ?edit=1&memo=<id> 打开同一个）。
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

import { memoCopy } from "../../../orbit-2026/copy/memo";
import { useDismiss, usePlace } from "../../network/NsNetworkFilters";
import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { useNsText, type NsMsg, type NsText, type NsTextFn } from "../../ns-ui";
import { I, NsInputOverlay, NsTaskHeadD, NsTaskTopM, TASK_RCOL, go } from "../task-frame";
import { useNsMemoLive } from "./memo-live";
import { useNsMemoAdd } from "../overlays/memo-add";
import type { NsMemoAddVM } from "../overlays/overlays-vm";
import { nsTaskClock } from "../tasks-live";
import type { NsMemoDetail, NsMemoRow, NsMemoScope, NsMemoVM } from "./memo-vm";

type T = NsTextFn;
const PAGE = 10;

// ——— 文字（ja = 设计稿原文；zh / en = kit/i18n/task-detail-new-style.json · copy/memo.ts）———
const MX = {
  search: { ja: "メモを検索", zh: "搜索笔记", en: "Search notes" },
  kindIs: { ja: "種類：{v}", zh: "类型：{v}", en: "Type: {v}" },
  kind: { ja: "種類", zh: "类型", en: "Type" },
  all: { ja: "すべて", zh: "全部", en: "All" },
  meeting: { ja: "面談", zh: "会面", en: "Meeting" },
  free: { ja: "自由メモ", zh: "自由笔记", en: "Free notes" },
  voice: { ja: "音声由来", zh: "来自语音", en: "From voice" },
  byUpdated: { ja: "更新順", zh: "按更新时间", en: "By last updated" },
  colMemo: { ja: "メモ", zh: "笔记", en: "Notes" },
  colBody: { ja: "内容", zh: "内容", en: "Content" },
  colRel: { ja: "関連 · 更新", zh: "相关 · 更新", en: "Related · Updated" },
  add: { ja: "メモを追加", zh: "添加笔记", en: "Add note" },
  edit: { ja: "編集", zh: "编辑", en: "Edit" },
  week: { ja: "今週", zh: "本周", en: "This week" },
  last: { ja: "先週", zh: "上周", en: "Last week" },
  older: { ja: "それ以前", zh: "更早的", en: "Earlier" },
  ofN: { ja: " / {n} 件", zh: " / {n} 项", en: " of {n}" },
  show: { ja: "表示", zh: "每页", en: "Show" },
  nItems: { ja: "{n} 件", zh: "{n} 项", en: "{n}" },
  updated: { ja: "{k} · {d} 更新", zh: "{k} · {d} 更新", en: "{k} · Updated {d}" },
  planUse: { ja: "プランの話せたに使う", zh: "计入计划的「聊过」", en: "Count as a plan conversation" },
  fromMemo: { ja: "このメモから", zh: "从这条笔记", en: "From this note" },
  uses: { ja: "メモでできること", zh: "笔记能做什么", en: "What notes can do" },
  sample: { ja: "サンプル", zh: "示例", en: "Sample" },
  emptyNote: { ja: "会った人と話したこと、約束したことを書くと、タスクやプランの加点につながります。", zh: "写下见了谁、聊了什么、约定了什么，就能变成任务或计划加分。", en: "Write down who you met, what you discussed and what you promised. It feeds your tasks and plan points." },
  back: { ja: "メモ", zh: "笔记", en: "Notes" },
  close: { ja: "閉じる", zh: "关闭", en: "Close" },
} satisfies Record<string, NsText>;
const USES: [string, NsText, NsText][] = [
  ["users", MX.meeting, { ja: "会った人と話したこと、約束したことを書く", zh: "见完一个人，写下聊了什么、约了什么", en: "After meeting someone, write down what you talked about and agreed on" }],
  ["note", MX.free, { ja: "特定の人に限らないアイデアやリスト", zh: "不针对某个人的想法和清单", en: "Ideas and lists not tied to one person" }],
  ["link", { ja: "人とイベントをつなぐ", zh: "关联联系人和活动", en: "Link people and events" }, { ja: "本文で @ を入力して選ぶと、メモから直接開けます", zh: "在正文里输入 @ 选择，之后可从笔记直接打开", en: "Type @ in the body and pick one; it opens straight from the note" }],
  ["flag", { ja: "プランに数える", zh: "算进计划", en: "Count toward your plan" }, { ja: "連絡先が1人だけの面談は「話せた」として記録できます", zh: "只关联 1 位联系人的面谈，可以记为「聊过」", en: "A meeting linked to just one contact can count as a conversation" }],
];
// 空状态的淡色「サンプル」三行（设计稿示例，界面文字）
const SAMPLES: [NsText, NsText, NsText, "plain" | "goal", string][] = [
  [{ ja: "高橋さんとの面談", zh: "与高橋的面谈", en: "Meeting with Takahashi" }, { ja: "@高橋 美咲 · 約束したこと", zh: "@高橋 美咲 · 约定的事", en: "@Misaki Takahashi · What you promised" }, MX.meeting, "plain", "users"],
  [{ ja: "SaaS Summit で会った人", zh: "在 SaaS Summit 见到的人", en: "People met at SaaS Summit" }, { ja: "@SaaS Summit · 名前のリスト", zh: "@SaaS Summit · 名单", en: "@SaaS Summit · List of names" }, MX.free, "plain", "note"],
  [{ ja: "伊藤さんとの面談", zh: "与伊藤的面谈", en: "Meeting with Ito" }, MX.planUse, { ja: "プラン", zh: "计划", en: "Plan" }, "goal", "users"],
];
const SCOPES: [NsMemoScope, NsText, string][] = [["all", MX.all, "note"], ["meeting", MX.meeting, "users"], ["free", MX.free, "pen"]];
const kindLabel = (k: NsMemoDetail["kind"]) => (k === "meeting" ? MX.meeting : k === "voice" ? MX.voice : MX.free);

export function NsMemoScreen({ fixture, mobileDetail = false, initialSelectedId, addFixture, initialAdd = false, initialEditId }: { fixture?: NsMemoVM; mobileDetail?: boolean; initialSelectedId?: string; /** NSW4-E part 3：示例数据直接打开「メモを追加」。 */ addFixture?: NsMemoAddVM; /** ?new=1 / ?edit=1&memo=<id>：打开追加 / 編集 抽屉。 */ initialAdd?: boolean; initialEditId?: string }) {
  if (fixture) return <NsMemoView vm={fixture} live={null} scope="all" setScope={() => undefined} search="" setSearch={() => undefined} selectedId={fixture.selected?.id ?? null} setSelectedId={() => undefined} initialMobileDetail={mobileDetail} addFixture={addFixture} initialAdd={false} />;
  return <NsMemoLiveScreen initialSelectedId={initialSelectedId} initialAdd={initialAdd} initialEditId={initialEditId} />;
}

function NsMemoLiveScreen({ initialSelectedId, initialAdd, initialEditId }: { initialSelectedId?: string; initialAdd: boolean; initialEditId?: string }) {
  const [scope, setScope] = useState<NsMemoScope>("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId ?? null);
  useEffect(() => { const id = window.setTimeout(() => setQuery(search), 250); return () => window.clearTimeout(id); }, [search]);
  const live = useNsMemoLive(scope, query, selectedId);
  if (!live.vm) return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={<NsTaskHeadD tab="memo" head={live.chrome.side?.head ?? null} openTotal={live.chrome.side?.openTotal ?? null} />} mobile={<NsTaskTopM tab="memo" />} mobileTop={false} />;
  return <NsMemoView vm={live.vm} live={live} scope={scope} setScope={setScope} search={search} setSearch={setSearch} selectedId={selectedId} setSelectedId={setSelectedId} initialMobileDetail={false} initialAdd={initialAdd} initialEditId={initialEditId} />;
}

function NsMemoView({ vm, live, scope, setScope, search, setSearch, selectedId, setSelectedId, initialMobileDetail, addFixture, initialAdd, initialEditId }: { vm: NsMemoVM; live: ReturnType<typeof useNsMemoLive> | null; scope: NsMemoScope; setScope: (s: NsMemoScope) => void; search: string; setSearch: (s: string) => void; selectedId: string | null; setSelectedId: (id: string) => void; initialMobileDetail: boolean; addFixture?: NsMemoAddVM; initialAdd: boolean; initialEditId?: string }) {
  const t = useNsText();
  const router = useRouter();
  const [note, setNote] = useState<NsMsg | null>(null);
  useEffect(() => { if (!note) return; const id = window.setTimeout(() => setNote(null), 5000); return () => window.clearTimeout(id); }, [note]);
  // NSW4-E part 3：メモを追加 / 編集 抽屉（手机整页）。
  const memoAdd = useNsMemoAdd({ live: Boolean(live), fixture: addFixture, today: nsTaskClock().today, t, toast: setNote, onSaved: (id) => { if (id) setSelectedId(id); live?.retry(); } });
  const started = useRef(false);
  useEffect(() => { if (!live || started.current) return; started.current = true; if (initialEditId) memoAdd.openEdit(initialEditId); else if (initialAdd) memoAdd.openAdd(); }, [live, initialAdd, initialEditId, memoAdd]);
  const [page, setPage] = useState(1);
  const [kindMenu, setKindMenu] = useState(false);
  const [kindSheet, setKindSheet] = useState(false);
  const [mDetail, setMDetail] = useState(initialMobileDetail);
  const addRef = useRef(() => memoAdd.openAdd());
  addRef.current = () => memoAdd.openAdd();
  const kindBtn = useRef<HTMLSpanElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => { setPage(1); }, [scope, search]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || el?.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "/") { e.preventDefault(); searchInput.current?.focus(); }
      else if (e.key.toLowerCase() === "n" && live && window.matchMedia("(min-width: 1024px)").matches) { e.preventDefault(); addRef.current(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [live, router]);
  const need = page * PAGE;
  useEffect(() => { if (live && vm.rows.length < need && vm.more) live.loadMore(); }, [live, vm.rows.length, vm.more, need]);

  const add = () => { if (live) memoAdd.openAdd(); };
  const edit = (id: string) => { if (live) memoAdd.openEdit(id); };
  const select = (id: string) => {
    if (!live) return;
    setSelectedId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("memo", id);
    window.history.replaceState(window.history.state, "", url);
  };
  const openMobile = (id: string) => { if (!live) return; select(id); setMDetail(true); window.scrollTo(0, 0); };
  const sel = vm.selected;
  const filtered = scope !== "all" || Boolean(search.trim());

  // ——— 电脑 ———
  const pages = Math.max(1, Math.ceil(vm.total / PAGE));
  const shown = vm.rows.slice((page - 1) * PAGE, page * PAGE);
  const from = vm.total ? (page - 1) * PAGE + 1 : 0;
  const to = Math.min(vm.total, page * PAGE);
  const pageNumbers = (): (number | "gap")[] => {
    const keep = new Set([1, pages, page - 1, page, page + 1, ...(page <= 2 ? [2] : [])].filter((n) => n >= 1 && n <= pages));
    const out: (number | "gap")[] = [];
    [...keep].sort((a, b) => a - b).forEach((n, k, arr) => { if (k && n - arr[k - 1]! > 1) out.push("gap"); out.push(n); });
    return out;
  };
  // 分组件数：按更新新→旧读到的行里数；今週 / 先週 的行都读到了（读到更早的行或已读完）时数才准，「それ以前」= 总数 − 前两组。
  const count = (g: NsMemoRow["group"]) => vm.rows.filter((r) => r.group === g).length;
  const settled = (g: "week" | "last") => !vm.more || vm.rows.some((r) => (g === "week" ? r.group !== "week" : r.group === "older"));
  const groupN = (g: NsMemoRow["group"]): number | null => g === "older" ? (settled("last") && !filtered ? vm.total - count("week") - count("last") : vm.more ? null : count("older")) : settled(g) ? count(g) : null;
  const GL: Record<NsMemoRow["group"], NsText> = { week: MX.week, last: MX.last, older: MX.older };
  const meta = (r: NsMemoRow) => {
    const lead = r.rel.kind === "person" ? <Av cls="avM" t={r.rel.initial} seed={r.rel.seed} /> : <span className="lic"><I n={r.rel.icon} /></span>;
    return <div className="tc mcell"><span className="ld">{lead}</span><span className="tx"><span className="l1">{r.rel.kind === "person" ? r.rel.name : t(r.rel.label)}</span><em>{r.date}</em></span></div>;
  };
  const rowD = (r: NsMemoRow) => (
    <div className={`crow${sel?.id === r.id ? " on" : ""}`} {...go(() => select(r.id))} style={{ cursor: "pointer" }}>
      <div className="nm"><i className="nic"><I n={r.kind === "meeting" ? "users" : "note"} /></i><div style={{ minWidth: 0 }}><b>{r.title}</b><span>{t(r.kind === "meeting" ? MX.meeting : MX.free)}</span></div></div>
      <div className="pt">{r.tag ? <span className={`ptag ${r.tag.kind}`}>{t(r.tag.label)}</span> : null}<span className="mm">{r.excerpt}</span></div>
      {meta(r)}
      <span className="act"><span className="btn3 xs" {...go(() => edit(r.id))} onClick={(e) => { e.stopPropagation(); edit(r.id); }}>{t(MX.edit)}</span></span>
    </div>
  );
  const qaddD = <div className="qadd" {...go(add)} style={{ cursor: "pointer" }}><span className="ckslot"><i className="ck"><I n="plus" /></i></span><span className="ph">{t(MX.add)}</span><kbd>N</kbd></div>;
  const tools = <>
    <NsInputOverlay cls="lsrch" lead={<I n="search" />} value={search} onChange={setSearch} placeholder={t(MX.search)} inputRef={searchInput} onEscape={() => setSearch("")}><kbd>/</kbd></NsInputOverlay>
    <span className="srcs"><span ref={kindBtn} className={kindMenu ? "anc" : undefined} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={kindMenu} onClick={() => setKindMenu(!kindMenu)}>{t(MX.kindIs, { v: t(SCOPES.find(([k]) => k === scope)![1]) })}<I n="down" /></span></span>
    <span className="fbtn" style={{ cursor: "default" }}><I n="down" />{t(MX.byUpdated)}</span>
  </>;
  const body = (d: NsMemoDetail, atCls: string) => d.body.map((part, k) => ("text" in part ? <Fragment key={k}>{part.text}</Fragment> : part.href && live ? <a key={k} className={atCls} href={part.href}>{part.at}</a> : <span key={k} className={atCls}>{part.at}</span>));
  const viewD = sel ? (
    <div className="card"><div className="ch"><b>{sel.title}</b><span className="sp" /><span className="btn3 xs" {...go(() => edit(sel.id))}><I n="pen" />{t(MX.edit)}</span></div><div className="tk2-memo">
      <div className="hd"><span>{t(MX.updated, { k: t(kindLabel(sel.kind)), d: sel.updated })}</span></div>
      <p>{body(sel, "tk2-at")}</p>
      {sel.links.length ? <div className="lk">{sel.links.map((l) => l.kind === "person"
        ? <span key={`c:${l.id}`} className="tk2-lc" {...(live ? go(() => router.push(`/app/contacts/${encodeURIComponent(l.id)}`)) : {})}><Av cls="avM" t={l.initial} seed={l.id} />{l.name}</span>
        : <span key={`e:${l.id}`} className="tk2-lc" {...(live ? go(() => router.push(`/app/events/${encodeURIComponent(l.id)}`)) : {})}><I n="ticket" />{l.name}</span>)}</div> : null}
      {sel.plan ? <div className="sw2"><div>{t(MX.planUse)}<span>{t(sel.plan.sub)}</span></div><span className={`sw${sel.plan.on ? " on" : ""}`} aria-checked={sel.plan.on} role="switch" aria-readonly="true"><i /></span></div> : null}
    </div></div>
  ) : null;
  const fromD = vm.fromMemo?.length ? <div className="card"><div className="ch"><b>{t(MX.fromMemo)}</b></div>{vm.fromMemo.map((f) => <div key={f.title} className="tk2-pl"><i className="tk2-lt s"><I n={f.icon} /></i><b>{f.title}</b>{f.sub ? <span>{t(f.sub)}</span> : null}<span className="sp" /><em>{t(f.date)}</em></div>)}</div> : null;
  const usesD = <div className="card"><div className="ch"><b>{t(MX.uses)}</b></div><div className="tk2-use">{USES.map(([i, b, s]) => <div key={i} className="u"><I n={i} /><div className="m"><b>{t(b)}</b><span>{t(s)}</span></div></div>)}</div></div>;
  const listD = vm.empty ? (
    <div className="card listcard"><div className="lbody">{qaddD}
      {SAMPLES.map(([ti, f, g, k, ic]) => <div key={ti.ja} className="tk2-gh tk3-ghm"><I n={ic} /><div className="m"><b>{t(ti)}</b><span>{t(f)}</span></div><span className={`ptag ${k}`}>{t(g)}</span><span className="sm">{t(MX.sample)}</span></div>)}</div>
      <p className="tk2-ghn"><I n="info" />{t(MX.emptyNote)}</p></div>
  ) : (
    <div className="card listcard">
      <div className="thead"><span>{t(MX.colMemo)}</span><span>{t(MX.colBody)}</span><span>{t(MX.colRel)}</span><span /></div>
      <div className="lbody scroll">{qaddD}
        {shown.map((r, i) => {
          const prev = i === 0 ? null : shown[i - 1]!;
          const head = !prev || prev.group !== r.group;
          const n = head ? groupN(r.group) : null;
          return <Fragment key={r.id}>{head ? <div className="tk3-grp">{t(GL[r.group])}{n !== null ? <span>{n}</span> : null}</div> : null}{rowD(r)}</Fragment>;
        })}
        {vm.total === 0 ? <div className="none" style={{ padding: "14px 0" }}><I n="search" />{t(live?.failed ? memoCopy.retry : memoCopy.noResult)}</div> : null}
      </div>
      {vm.total > 0 ? <div className="pager"><span className="pcnt"><b className="num">{from}–{to}</b>{t(MX.ofN, { n: vm.total })}</span><span className="ppg">{t(MX.show)} <span className="sel">{t(MX.nItems, { n: PAGE })} <I n="down" /></span></span><span className="sp" />
        <span className="pg"><span className="nav" role="button" tabIndex={0} aria-label="‹" onClick={() => page > 1 && setPage(page - 1)}><I n="left" /></span>{pageNumbers().map((n, k) => n === "gap" ? <span key={`g${k}`} className="gap">…</span> : <span key={n} className={n === page ? "on" : ""} role="button" tabIndex={0} onClick={() => setPage(n)}>{n}</span>)}<span className="nav" role="button" tabIndex={0} aria-label="›" onClick={() => page < pages && setPage(page + 1)}><I n="right" /></span></span></div> : null}
    </div>
  );
  const desktop = (
    <>
      <NsTaskHeadD tab="memo" head={vm.side?.head ?? null} openTotal={vm.side?.openTotal ?? null} tools={tools} designOnly={vm.designOnly} />
      <div className="grid"><div className="col">{listD}</div><div className="col">{vm.empty ? usesD : <>{viewD}{fromD}</>}</div></div>
      <NsMemoKindMenu open={kindMenu} onClose={() => setKindMenu(false)} anchor={kindBtn} value={scope} onChange={(s) => { setScope(s); setKindMenu(false); }} t={t} />
    </>
  );

  // ——— 手机 ———
  const toolM = <div className="mw-tool"><NsInputOverlay cls="lsrch" lead={<I n="search" />} value={search} onChange={setSearch} placeholder={t(MX.search)} onEscape={() => setSearch("")} /><span className={`ib3${kindSheet ? " on" : ""}`} role="button" tabIndex={0} aria-label={t(MX.kind)} onClick={() => setKindSheet(true)}><I n="sliders" />{scope !== "all" ? <span className="n">1</span> : null}</span></div>;
  const qaddM = <div className="mw-row add" {...go(add)}><span className="ck"><I n="plus" /></span><div className="m"><span>{t(MX.add)}</span></div></div>;
  const rowsM = vm.rows.slice(0, vm.mobileShown ?? vm.rows.length);
  const rowM = (r: NsMemoRow) => (
    <div key={r.id} className="mw-row" {...go(() => openMobile(r.id))}>
      <span className="mw-ic sq"><I n={r.kind === "meeting" ? "users" : "note"} /></span>
      <div className="m"><b>{r.title}</b><div className="s">{r.tag ? <span className={`ptag ${r.tag.kind}`}>{t(r.tag.label)}</span> : null}<span>{r.excerpt}</span></div></div>
      <span className="r"><b>{r.date}</b><span>{r.rel.kind === "person" ? r.rel.name : t(r.rel.label)}</span></span>
    </div>
  );
  const listM = vm.empty ? (
    <>
      <div className="card mw-list">{qaddM}<div className="mw-smph"><span className="ptag">{t(MX.sample)}</span></div>
        <div className="mw-smp">{SAMPLES.map(([ti, f, g, k, ic]) => <div key={ti.ja} className="mw-row"><span className="mw-ic sq"><I n={ic} /></span><div className="m"><b>{t(ti)}</b><div className="s"><span className={`ptag ${k}`}>{t(g)}</span><span>{t(f)}</span></div></div><span /></div>)}</div>
        <div className="mw-ul s"><span><I n="info" /><span>{t(MX.emptyNote)}</span></span></div></div>
      <div className="card"><div className="ch"><b>{t(MX.uses)}</b></div><div className="mw-tiles c2">{USES.map(([i, b, s]) => <div key={i}><span className="ai"><I n={i} /></span><b>{t(b)}</b><span>{t(s)}</span></div>)}</div></div>
    </>
  ) : (
    <div className="card mw-list">{qaddM}{rowsM.map(rowM)}
      {vm.total === 0 ? <div className="mw-note"><span>{t(live?.failed ? memoCopy.retry : memoCopy.noResult)}</span></div> : null}
      {vm.more ? <MoreRow onVisible={() => live?.loadMore()} /> : null}
    </div>
  );
  const detailM = sel ? (
    <>
      <div className="mw-nav"><span className="bk" {...go(() => setMDetail(false))}><I n="left" />{t(MX.back)}</span><div className="t"><b>{sel.title}</b><span>{t(MX.updated, { k: t(kindLabel(sel.kind)), d: sel.updated })}</span></div><span className="btn3" {...go(() => edit(sel.id))}><I n="pen" />{t(MX.edit)}</span></div>
      <div className="card mw-stack"><p className="mw-p">{body(sel, "mw-at")}</p>
        {sel.links.length ? <div className="mw-choice">{sel.links.map((l) => l.kind === "person"
          ? <span key={`c:${l.id}`} className="mw-chip" {...(live ? go(() => router.push(`/app/contacts/${encodeURIComponent(l.id)}`)) : {})}><Av cls="avM xs" t={l.initial} seed={l.id} />{l.name}</span>
          : <span key={`e:${l.id}`} className="mw-chip" {...(live ? go(() => router.push(`/app/events/${encodeURIComponent(l.id)}`)) : {})}><I n="ticket" />{l.name}</span>)}</div> : null}
        {sel.plan ? <div className="mw-sw"><div className="m"><b>{t(MX.planUse)}</b><span>{t(sel.plan.sub)}</span></div><span className={`sw${sel.plan.on ? " on" : ""}`} role="switch" aria-checked={sel.plan.on} aria-readonly="true"><i /></span></div> : null}
      </div>
      {vm.fromMemo?.length ? <div className="card mw-list"><div className="ch"><b>{t(MX.fromMemo)}</b></div>{vm.fromMemo.map((f) => <div key={f.title} className="mw-row"><span className="mw-ic sq"><I n={f.icon} /></span><div className="m"><b>{f.title}</b><div className="s"><span>{t(f.mobileSub)}</span></div></div><span className="r"><span>{t(f.date)}</span></span></div>)}</div> : null}
    </>
  ) : null;
  const mobile = mDetail && detailM ? detailM : <><TopM t={t} />{toolM}{listM}</>;
  const kindSheetM = kindSheet ? <>
    <div className="mw-ovl" onClick={() => setKindSheet(false)} />
    <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={t(MX.kind)}><span className="gr" /><div className="sh"><b>{t(MX.kind)}</b><span className="sp" /><span className="ib3 xs" aria-label={t(MX.close)} {...go(() => setKindSheet(false))}><I n="x" /></span></div>
      <div className="mw-choice">{SCOPES.map(([k, l]) => <span key={k} className={`mw-chip${scope === k ? " on" : ""}`} role="radio" aria-checked={scope === k} tabIndex={0} onClick={() => { setScope(k); setKindSheet(false); }}>{t(l)}</span>)}</div></div>
  </> : null;
  const toastM = note ? <div className="tst mw-tst ns-fixed" role="status"><I n="check" /><span>{t(note)}</span></div> : null;
  return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={<>{desktop}{note ? <div className="tst ns-fixed" role="status"><I n="check" /><span>{t(note)}</span></div> : null}</>} mobile={mobile} mobileTop={false} mobileOverlay={<>{kindSheetM}{toastM}</>} layers={memoAdd.layers} />;
}

function TopM({ t }: { t: T }) {
  const router = useRouter();
  return <><div className="mw-nav"><span className="bk" {...go(() => router.push("/app/tasks"))}><I n="left" />Task</span></div><div className="mw-top"><h2>{t(MX.back)}</h2></div></>;
}

/** 手机名单最后的骨架行（设计稿 .mw-sk）：滑到这里自动读下一批。 */
function MoreRow({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onVisible);
  cb.current = onVisible;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) cb.current(); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div className="mw-sk" ref={ref}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>;
}

function NsMemoKindMenu({ open, onClose, anchor, value, onChange, t }: { open: boolean; onClose: () => void; anchor: React.RefObject<HTMLElement | null>; value: NsMemoScope; onChange: (v: NsMemoScope) => void; t: T }): ReactNode {
  const pop = useRef<HTMLDivElement>(null);
  usePlace(open, anchor, pop);
  useDismiss(open, onClose, [pop, anchor]);
  if (!open) return null;
  return <div className="pop" ref={pop} role="menu" style={{ width: 220 }}>{SCOPES.map(([k, l, icon]) => <div key={k} className={`mi${value === k ? " on" : ""}`} role="menuitemradio" aria-checked={value === k} tabIndex={0} onClick={() => onChange(k)}><I n={icon} />{t(l)}</div>)}</div>;
}
