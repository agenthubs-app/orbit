"use client";

// Task › メモ ·「メモを追加 / 編集」（NSW4-E part 3）。DOM 与类名逐段照抄设计稿：
//   电脑 task-detail-new-style.html #46「メモを追加（右側ドロワー · @ で関連）」（DRW 'w' + 種類 seg3 / タイトル / 本文 tarea + @ 候补 .pop / 関連 .tk2-lc / .sw2）
//   手机 task-detail-mobile.html 48「メモを追加（整页 · @ で関連）」（FULL + mw-form；@ 候补 = .mw-pop 直接出在本文下方）
// 逻辑沿用旧 MemoWorkspace 的编辑器（行为不变）：POST /api/notes（新建）/ PATCH /api/notes/<id>（带 expectedVersion，冲突报错）、idempotencyKey；
//   @ = memo-model 的 activeMemoMentionQuery / insertMemoMention / rebaseMemoMentions；候补 = POST /api/contacts/search + GET /api/events；
//   「プランの話せたに使う」只在 面談 + 连络先 1 人 时可开（memoRequest 同一校验）。
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { NoteMentionContract } from "../../../../../../shared/contract/notes";
import { memoCopy } from "../../../orbit-2026/copy/memo";
import { activeMemoMentionQuery, insertMemoMention, memoContactIds, memoPage, memoRequest, rebaseMemoMentions, type MemoMentionCandidate, type MemoRow } from "../../../orbit-2026/memo/memo-model";
import { initials } from "../../../orbit-2026/ui/Basics";
import { Av } from "../../ns-avatar";
import type { NsMsg, NsTextFn } from "../../ns-ui";
import type { NsLayers } from "../../overlays/ns-overlay";
import { I, go, nsDayTitle } from "../task-frame";
import { OV } from "./tk-copy";
import { TkDrawer, TkInp, TkTextArea, tkFullPage, tkOff, useTkPlace } from "./tk-ui";
import type { NsMemoAddVM, NsMemoCandidate } from "./overlays-vm";

type T = NsTextFn;
const key = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}:${Math.random().toString(36).slice(2)}`;
const asRec = (v: unknown) => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : null);
const dataOf = (v: unknown) => asRec(asRec(v)?.data);
const md = (iso: string) => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? `${d.getMonth() + 1}/${d.getDate()}` : ""; };

/** 正文（mirror）：@ 关联 = 主色字；正在打的 @ = 主色字 + .anc（候补贴在它下方）。 */
function bodyParts(body: string, mentions: readonly NoteMentionContract[], active: { start: number; end: number } | null, atCls: string): ReactNode[] {
  const marks = [...mentions.map((m) => ({ start: m.start, end: m.end, anc: false })), ...(active ? [{ ...active, anc: true }] : [])].sort((a, b) => a.start - b.start);
  const out: ReactNode[] = [];
  let at = 0;
  const text = (s: string, k: string) => s.split("\n").forEach((line, i) => { if (i) out.push(<br key={`${k}b${i}`} />); if (line) out.push(line); });
  marks.forEach((m, k) => {
    if (m.start < at || m.end > body.length) return;
    text(body.slice(at, m.start), `t${k}`);
    out.push(<span key={`m${k}`} className={m.anc ? `${atCls} anc` : atCls}>{body.slice(m.start, m.end)}</span>);
    at = m.end;
  });
  text(body.slice(at), "end");
  return out;
}

export interface NsMemoAddApi { layers: NsLayers; openAdd: () => void; openEdit: (id: string) => void; open: boolean }

/** 示例数据：门禁直接打开的抽屉（不读接口、不保存）。 */
export function useNsMemoAdd({ live, fixture, today, onSaved, toast, t }: { live: boolean; fixture?: NsMemoAddVM; today: string; onSaved: (id: string | null) => void; toast: (m: NsMsg) => void; t: T }): NsMemoAddApi {
  const [vm, setVm] = useState<NsMemoAddVM | null>(fixture ?? null);
  const [caret, setCaret] = useState(fixture?.caret ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idem, setIdem] = useState(key);
  const [people, setPeople] = useState<NsMemoCandidate[]>([]);
  const [events, setEvents] = useState<NsMemoCandidate[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const area = useRef<HTMLTextAreaElement>(null);
  const designFocus = Boolean(fixture);
  const active = vm ? activeMemoMentionQuery(vm.body, caret, vm.mentions) : null;
  const query = active?.query.trim() ?? "";

  // @ 候补：打开时读活动一次；人按输入搜（200ms）。示例数据直接给。
  useEffect(() => {
    if (!vm || !live) return;
    const c = new AbortController();
    void fetch("/api/events", { credentials: "same-origin", signal: c.signal }).then(async (r) => (r.ok ? dataOf(await r.json()) : null)).then((d) => {
      const list = Array.isArray(d?.events) ? d.events : [];
      setEvents(list.flatMap((raw): NsMemoCandidate[] => { const e = asRec(raw); return e && typeof e.id === "string" && typeof e.title === "string" && e.sample !== true ? [{ id: e.id, kind: "event", label: e.title, initial: "", sub: typeof e.startsAt === "string" ? md(e.startsAt) : "" }] : []; }));
    }).catch(() => undefined);
    return () => c.abort();
  }, [Boolean(vm), live]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!vm || !live || !active) return;
    const c = new AbortController();
    const timer = window.setTimeout(() => {
      void fetch("/api/contacts/search", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ query, limit: 20 }), signal: c.signal })
        .then(async (r) => (r.ok ? dataOf(await r.json()) : null)).then((d) => {
          const list = Array.isArray(d?.contacts) ? d.contacts : [];
          setPeople(list.flatMap((raw): NsMemoCandidate[] => { const p = asRec(raw); return p && typeof p.id === "string" && typeof p.displayName === "string" && p.sample !== true ? [{ id: p.id, kind: "contact", label: p.displayName, initial: initials(p.displayName) || "·", sub: typeof p.organization === "string" ? p.organization : "" }] : []; }));
        }).catch(() => undefined);
    }, 200);
    return () => { window.clearTimeout(timer); c.abort(); };
  }, [Boolean(vm), live, Boolean(active), query]); // eslint-disable-line react-hooks/exhaustive-deps

  const candidates = fixture?.candidates ?? [...people.slice(0, 5), ...events.filter((e) => !query || e.label.toLowerCase().includes(query.toLowerCase())).slice(0, 5)];
  const contactIds = vm ? memoContactIds(vm.contactIds, vm.mentions) : [];
  const links = vm ? fixture ? vm.links : [
    ...contactIds.map((id) => ({ id, kind: "contact" as const, initial: initials(names[id] ?? "") || "·", label: names[id] ?? "…" })),
    ...vm.eventIds.map((id) => ({ id, kind: "event" as const, initial: "", label: names[`e:${id}`] ?? events.find((e) => e.id === id)?.label ?? "…" })),
  ] : [];
  // 关联人的名字（mention 自带显示名；手动关联的读一次）。
  useEffect(() => {
    if (!vm || !live) return;
    const fromMentions: Record<string, string> = {};
    for (const m of vm.mentions) { if ((m.entityType ?? "contact") === "contact" && m.contactId) fromMentions[m.contactId] = m.displayText.replace(/^@/, ""); if (m.entityType === "event" && m.eventId) fromMentions[`e:${m.eventId}`] = m.displayText.replace(/^@/, ""); }
    setNames((n) => ({ ...n, ...fromMentions }));
    for (const id of vm.contactIds.filter((x) => !names[x] && !fromMentions[x]).slice(0, 10)) {
      void fetch(`/api/contacts/${encodeURIComponent(id)}`, { credentials: "same-origin" }).then(async (r) => (r.ok ? asRec(dataOf(await r.json())?.contact) : null)).then((c) => { if (c && typeof c.displayName === "string") setNames((n) => ({ ...n, [id]: c.displayName as string })); }).catch(() => undefined);
    }
  }, [vm?.mentions, vm?.contactIds, live]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (p: Partial<NsMemoAddVM>) => { if (vm) { setVm({ ...vm, ...p }); setIdem(key()); setError(null); } };
  const changeBody = (body: string, c: number) => {
    if (!vm) return;
    const mentions = rebaseMemoMentions(vm.body, body, vm.mentions);
    if (!mentions) { setError(t(memoCopy.tokenEdit)); return; }
    patch({ body, mentions }); setCaret(c);
  };
  const choose = (cand: NsMemoCandidate) => {
    if (!vm || !active || fixture) return;
    const option: MemoMentionCandidate = { id: cand.id, label: cand.label, kind: cand.kind };
    const next = insertMemoMention(vm.body, vm.mentions, active, option);
    patch({ body: next.body, mentions: next.mentions });
    const pos = active.start + `@${cand.label.trim()} `.length;
    setCaret(pos);
    requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(pos, pos); });
  };
  const unlink = (l: { id: string; kind: "contact" | "event" }) => {
    if (!vm || fixture) return;
    if (l.kind === "contact") patch({ contactIds: vm.contactIds.filter((x) => x !== l.id), mentions: vm.mentions.filter((m) => !((m.entityType ?? "contact") === "contact" && m.contactId === l.id)) });
    else patch({ eventIds: vm.eventIds.filter((x) => x !== l.id), mentions: vm.mentions.filter((m) => !(m.entityType === "event" && m.eventId === l.id)) });
  };
  const planOk = vm ? vm.kind === "meeting" && contactIds.length === 1 : false;
  const save = async () => {
    if (!vm || busy) return;
    if (!live) { setVm(null); return; }
    let payload: ReturnType<typeof memoRequest>;
    try { payload = memoRequest({ title: vm.title, body: vm.body, kind: vm.kind, contactIds: vm.contactIds, eventIds: vm.eventIds, mentions: vm.mentions, usedForPlan: vm.usedForPlan && planOk }); }
    catch { setError(t(memoCopy.saveFailed)); return; }
    setBusy(true);
    try {
      const r = await fetch(vm.id ? `/api/notes/${encodeURIComponent(vm.id)}` : "/api/notes", { method: vm.id ? "PATCH" : "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, ...(vm.id ? { expectedVersion: vm.version } : {}), idempotencyKey: idem }) });
      if (!r.ok) { setError(t(r.status === 409 ? memoCopy.conflict : memoCopy.saveFailed)); return; }
      const id = ((await r.json()) as { data?: { note?: { id?: string } } }).data?.note?.id ?? null;
      setVm(null); toast(memoCopy.saved); onSaved(id);
    } catch { setError(t(memoCopy.saveFailed)); }
    finally { setBusy(false); }
  };
  const close = () => { if (!busy) setVm(null); };
  const blank = (): NsMemoAddVM => ({ id: null, version: null, dateTitle: nsDayTitle(today, t), kind: "meeting", title: "", body: "", mentions: [], contactIds: [], eventIds: [], links: [], usedForPlan: false });
  const openAdd = () => { if (live) { setVm(blank()); setCaret(0); setIdem(key()); setError(null); } };
  const openEdit = (id: string) => {
    if (!live) return;
    void fetch(`/api/notes/${encodeURIComponent(id)}`, { credentials: "same-origin" }).then(async (r) => (r.ok ? dataOf(await r.json()) : null)).then((d) => {
      const row: MemoRow | undefined = memoPage({ notes: [d?.note], total: 1 })?.notes[0];
      if (!row) { toast(memoCopy.saveFailed); return; }
      setVm({ id: row.id, version: row.version, dateTitle: t({ ja: "{d} 更新", zh: "{d} 更新", en: "Updated {d}" }, { d: md(row.updatedAt) }), kind: row.noteKind === "meeting" ? "meeting" : "free", title: row.title, body: row.body,
        mentions: [...row.mentions], contactIds: [...row.manualContactIds], eventIds: [...row.eventIds], links: [], usedForPlan: row.usedForPlan === true });
      setCaret(0); setIdem(key()); setError(null);
    }).catch(() => toast(memoCopy.saveFailed));
  };

  if (!vm) return { layers: {}, openAdd, openEdit, open: false };
  const title = vm.id ? t(memoCopy.edit) : t(OV.memoAdd);
  const kinds = (style?: React.CSSProperties) => <span className="seg3" style={style}>{(["meeting", "free"] as const).map((k) => <span key={k} className={vm.kind === k ? "on" : ""} {...go(() => patch({ kind: k, usedForPlan: k === "meeting" && vm.usedForPlan }))}>{t(k === "meeting" ? OV.meeting : OV.free)}</span>)}</span>;
  const titleInp = <TkInp value={vm.title} onChange={(v) => patch({ title: v })} label={t(OV.title)} maxLength={200} />;
  const bodyArea = (mobile: boolean) => <TkTextArea textareaRef={area} cls={mobile ? "mid" : "tk2-tall"} focus={designFocus} value={vm.body} onChange={changeBody} onCaret={setCaret} label={t(OV.body)} render={(b) => bodyParts(b, vm.mentions, active ? { start: active.start, end: active.end } : null, mobile ? "mw-at" : "tk2-at")} />;
  const people2 = candidates.filter((c) => c.kind === "contact"), events2 = candidates.filter((c) => c.kind === "event");
  const showPop = Boolean(active) && candidates.length > 0;
  const sw = (on: boolean) => <span className={`sw${on ? " on" : ""}`} role="switch" aria-checked={on} aria-label={t(OV.planUse)} {...go(() => planOk && patch({ usedForPlan: !vm.usedForPlan }))} style={tkOff(!planOk && !fixture)}><i /></span>;
  const err = error ? <div className="bnr warn"><I n="alert" /><span>{error}</span></div> : null;
  const desktop = <>
    <TkDrawer wide title={title} sub={vm.dateTitle} onClose={close} busy={busy} after={showPop ? <AtPop people={people2} events={events2} onPick={choose} t={t} anchorDep={`${active?.start}:${vm.body.length}`} /> : null}
      foot={<><span className="sp" /><span className="btn3" {...go(close)} style={tkOff(busy)}>{t(OV.cancel)}</span><span className="btn3 p" {...go(() => void save())} style={tkOff(busy || !vm.title.trim() || !vm.body.trim())}>{t(OV.save)}</span></>}>
      {err}
      <div className="fld"><label>{t(OV.kind)}</label>{kinds({ justifySelf: "start" })}</div>
      <div className="fld"><label>{t(OV.title)}</label>{titleInp}</div>
      <div className="fld"><label>{t(OV.body)}</label>{bodyArea(false)}<div className="hint">{t(OV.atHint)}</div></div>
      {links.length ? <div className="fld"><label>{t(OV.related)}</label><div className="tk2-chips">{links.map((l) => <span key={`${l.kind}:${l.id}`} className="tk2-lc">{l.kind === "contact" ? <Av cls="avM" t={l.initial} seed={l.id} /> : <I n="ticket" />}{l.label}<span className="x" {...go(() => unlink(l))}><I n="x" /></span></span>)}</div></div> : null}
      <div className="tk2-memo"><div className="sw2"><div>{t(OV.planUse)}<span>{t(OV.planNeed)}</span></div>{sw(vm.usedForPlan)}</div></div>
    </TkDrawer>
  </>;
  const page = tkFullPage({
    back: t({ ja: "メモ", zh: "笔记", en: "Notes" }), title, sub: vm.dateTitle, onBack: close,
    body: <div className="card mw-form">
      {error ? <div className="bnr warn"><I n="alert" /><div className="t2"><b>{error}</b></div></div> : null}
      <div className="fld"><label>{t(OV.kind)}</label>{kinds()}</div>
      <div className="fld"><label>{t(OV.title)}</label>{titleInp}</div>
      <div className="fld"><label>{t(OV.body)}</label>{bodyArea(true)}
        {showPop ? <div className="mw-pop"><div className="mw-grp">{t(OV.atPick)}</div>
          {people2.length ? <><div className="mw-grp">{t(OV.people)}</div>{people2.map((c, k) => <div key={c.id} className={`mw-mi${k === 0 ? " on" : ""}`} {...go(() => choose(c))}><Av cls="avM" t={c.initial} seed={fixture ? null : c.id} /><span>{c.label}</span>{c.sub ? <em>{c.sub}</em> : null}</div>)}</> : null}
          {people2.length && events2.length ? <div className="mw-sep" /> : null}
          {events2.length ? <><div className="mw-grp">{t(OV.events)}</div>{events2.map((c) => <div key={c.id} className="mw-mi" {...go(() => choose(c))}><I n="ticket" /><span>{c.label}</span>{c.sub ? <em>{c.sub}</em> : null}</div>)}</> : null}
        </div> : null}
        <div className="hint">{t(OV.atHint)}</div></div>
      {links.length ? <div className="fld"><label>{t(OV.related)}</label><div className="mw-choice">{links.map((l) => <span key={`${l.kind}:${l.id}`} className="mw-chip" {...go(() => unlink(l))}>{l.kind === "contact" ? <Av cls="avM xs" t={l.initial} seed={l.id} /> : <I n="ticket" />}{l.label}<I n="x" /></span>)}</div></div> : null}
      <div className="mw-sw"><div className="m"><b>{t(OV.planUse)}</b><span>{t(OV.planNeed)}</span></div>{sw(vm.usedForPlan)}</div>
    </div>,
    rows: [<><span className="btnS" {...go(close)} style={tkOff(busy)}>{t(OV.cancel)}</span><span className="btnP" {...go(() => void save())} style={tkOff(busy || !vm.title.trim() || !vm.body.trim())}>{t(OV.save)}</span></>],
  });
  return { layers: { desktop, mobilePage: page }, openAdd, openEdit, open: true };
}

/** 电脑 @ 候补（.pop data-align=left，贴在正在打的 @ 下方）。 */
function AtPop({ people, events, onPick, t, anchorDep }: { people: NsMemoCandidate[]; events: NsMemoCandidate[]; onPick: (c: NsMemoCandidate) => void; t: T; anchorDep: string }) {
  const pop = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => { anchor.current = document.querySelector<HTMLElement>(".ns-d .tk2-at.anc"); });
  useTkPlace(true, anchor, pop, { align: "left" }, [anchorDep]);
  const fx = useMemo(() => people.some((p) => p.id.startsWith("ns-")), [people]);
  return (
    <div className="pop" ref={pop} style={{ width: 280 }} role="listbox">
      <div className="mlab">{t(OV.atPick)}</div>
      {people.length ? <><div className="mlab">{t(OV.people)}</div>{people.map((c, k) => <div key={c.id} className={`mi${k === 0 ? " on" : ""}`} role="option" aria-selected={k === 0} {...go(() => onPick(c))}><Av cls="avM" t={c.initial} seed={fx ? null : c.id} />{c.label}{c.sub ? <em>{c.sub}</em> : null}</div>)}</> : null}
      {people.length && events.length ? <div className="sep" /> : null}
      {events.length ? <><div className="mlab">{t(OV.events)}</div>{events.map((c) => <div key={c.id} className="mi" role="option" aria-selected={false} {...go(() => onPick(c))}><I n="ticket" />{c.label}{c.sub ? <em>{c.sub}</em> : null}</div>)}</> : null}
    </div>
  );
}
