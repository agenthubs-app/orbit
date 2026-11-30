"use client";

// 手入力で追加（/app/contacts/new?add=manual）+ 統合 · 新风格 NSW4-C。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html D7「手入力で追加 · 抽屉（同じ人かも）」（.ovl.right > .drw）/ D8「統合 · 弹窗」（.ovl > .mdl）
//   手机 network-detail-mobile.html D7 整页（full() + .mw-actbar）/ D8 底部面板（SHEET()）
// 规则与旧 ManualContactDrawer 相同（manual-model / manual-api）：名前だけで保存；输入名字即查重（400ms）；統合 只列不同的项；
// 署名を貼り付け 按规则拆字段（不调模型）；保存 = POST /api/contacts/manual（幂等键随内容变）；新建后 Toast「元に戻す」= undo 接口。
// 浮层通过 NsLayers 交给 NsShell（电脑放进电脑画框、手机整页 / 面板放进手机画框），状态在这里。
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { IngestContactCandidateContract } from "../../../../../shared/contract/business-card-batch";
import type { ManualContactFieldChoice, ManualContactMergeField } from "../../../../../shared/contract/manual-contact";
import { splitSignature } from "../../../../../shared/compute/signature-split";
import { checkManualDuplicates, readEvents, saveManualContact, suggestOrganizations, undoManualContact } from "../../orbit-2026/add/manual-api";
import { EMPTY_MANUAL_FORM, applySignature, createBody, defaultChoices, differingFields, duplicateCheckBody, eventChips, formDensity, formFingerprint, monthDay, type EventChip, type ManualDecision, type ManualForm } from "../../orbit-2026/add/manual-model";
import { I, useNsText, type NsMsg, type NsText } from "../ns-ui";
import { go, off, J, NsDrawer, NsInput, NsModal, NsMObj, NsObj, NsSheet, NsTextArea, nsFullPage, type NsLayers } from "../overlays/ns-overlay";
import { AD } from "./add-copy";
import { DotsD, DotsM } from "./add-parts";

const DUP_DEBOUNCE = 400;
const ORG_DEBOUNCE = 250;
const LABEL: Record<ManualContactMergeField, NsText> = { displayName: AD.name, organization: AD.company, role: AD.role, email: AD.email, phone: AD.phone };
const FIELDS: readonly ManualContactMergeField[] = ["displayName", "organization", "role", "email", "phone"];
const norm = (v: string) => v.normalize("NFKC").replace(/\s+/g, "").toLowerCase();

/** 门禁 / 预览：设计稿画的表单状态（不读接口、不保存）。 */
export interface NsManualFixture {
  form: ManualForm;
  candidate: IngestContactCandidateContract;
  /** 对象预览右侧「やりとり n件」（真实数据没有这个数 → 不显示）。 */
  interactions?: number;
  events: EventChip[];
  org: { name: string; contactCount: number } | null;
  density?: 1 | 2 | 3;
  /** merge = 打开即在 統合 弹窗。 */
  stage: "form" | "merge";
  choices?: Partial<Record<ManualContactMergeField, ManualContactFieldChoice>>;
}

function newKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `manual-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** 保存结果：新建（可「元に戻す」）/ 统合。 */
export type NsManualDone = { created: boolean; name: string };
const ADDED_KEY = "orbit.ns.manualAdded";
/** 保存后跳到人物ページ：那一页的 NsNetworkActions 读到这条就出 Toast（本标签页，一次）。 */
export function stashNsManualDone(contactId: string, done: NsManualDone) {
  try { window.sessionStorage.setItem(ADDED_KEY, JSON.stringify({ contactId, ...done })); } catch { /* 存不了就不提示 */ }
}
export function takeNsManualDone(): (NsManualDone & { contactId: string }) | null {
  try {
    const raw = window.sessionStorage.getItem(ADDED_KEY);
    window.sessionStorage.removeItem(ADDED_KEY);
    const v = raw ? (JSON.parse(raw) as { contactId?: unknown; created?: unknown; name?: unknown }) : null;
    return v && typeof v.contactId === "string" && typeof v.name === "string" ? { contactId: v.contactId, created: v.created === true, name: v.name } : null;
  } catch { return null; }
}
/** Toast：新建 =「{name}さんを人脈に追加しました · 元に戻す」（undo 接口），统合 =「{name}さんに統合しました」。 */
export function sayNsManualDone(say: (m: NsMsg, undo?: { label: string; run: () => void }) => void, done: NsManualDone & { contactId: string }, undoLabel: string, onUndone?: () => void) {
  if (!done.created) { say({ t: AD.mergedToast, p: { name: done.name } }); return; }
  say({ t: AD.addedToast, p: { name: done.name } }, { label: undoLabel, run: () => void undoManualContact(done.contactId).then((u) => { say(u.ok ? AD.undone : u.ok === false && u.reason === "UNDO_EXPIRED" ? AD.undoExpired : AD.undoFailed); if (u.ok) onUndone?.(); }) });
}

export interface NsManualSession {
  open: boolean;
  start: (fixture?: NsManualFixture) => void;
  layers: (mobile: boolean) => NsLayers;
}

/**
 * onSaved(contactId, done)：保存后（打开那个人，在那一页出 Toast）；onClose：关闭（回人脈）。
 */
export function useNsManualSession({ onSaved, onClose }: { onSaved: (contactId: string, done: NsManualDone) => void; onClose: () => void }): NsManualSession {
  const t = useNsText();
  const [open, setOpen] = useState(false);
  const [fixture, setFixture] = useState<NsManualFixture | null>(null);
  const [stage, setStage] = useState<"form" | "merge">("form");
  const [form, setForm] = useState<ManualForm>(EMPTY_MANUAL_FORM);
  const [candidates, setCandidates] = useState<readonly IngestContactCandidateContract[]>([]);
  const [decision, setDecision] = useState<ManualDecision>({ kind: "none" });
  const [nameError, setNameError] = useState(false);
  const [reviewNeeded, setReviewNeeded] = useState(false);
  const [failure, setFailure] = useState<NsMsg | null>(null);
  const [saving, setSaving] = useState(false);
  const [events, setEvents] = useState<EventChip[]>([]);
  const [org, setOrg] = useState<{ name: string; contactCount: number } | null>(null);
  const [paste, setPaste] = useState<string | null>(null);
  const key = useRef<{ fingerprint: string; value: string } | null>(null);
  const update = (patch: Partial<ManualForm>) => setForm((c) => ({ ...c, ...patch }));
  const live = open && !fixture;

  const start = useCallback((fx?: NsManualFixture) => {
    setOpen(true); setFixture(fx ?? null); setStage(fx?.stage ?? "form"); setFailure(null); setNameError(false); setReviewNeeded(false); setPaste(null);
    setForm(fx?.form ?? EMPTY_MANUAL_FORM); setCandidates(fx ? [fx.candidate] : []); setEvents(fx?.events ?? []); setOrg(fx?.org ?? null);
    setDecision(fx?.stage === "merge" ? { kind: "merge", contactId: fx.candidate.contactId, choices: fx.choices ?? {} } : { kind: "none" });
  }, []);
  const close = useCallback(() => { setOpen(false); setFixture(null); onClose(); }, [onClose]);

  // 出会った場所：最近 30 天参加过的活动。
  useEffect(() => {
    if (!live) return;
    const c = new AbortController();
    void readEvents(c.signal).then((list) => { if (!c.signal.aborted) setEvents(eventChips(list, new Date())); });
    return () => c.abort();
  }, [live]);
  // 输入名字即查重。
  const checkBody = useMemo(() => duplicateCheckBody(form), [form.displayName, form.organization, form.email, form.phone]); // eslint-disable-line react-hooks/exhaustive-deps
  const checkKey = JSON.stringify(checkBody);
  useEffect(() => {
    if (!live) return;
    if (!checkBody) { setCandidates([]); return; }
    const c = new AbortController();
    const id = window.setTimeout(() => { void checkManualDuplicates(checkBody, c.signal).then((r) => { if (!c.signal.aborted && r.ok) setCandidates(r.data.candidates.slice(0, 3)); }); }, DUP_DEBOUNCE);
    return () => { c.abort(); window.clearTimeout(id); };
  }, [checkKey, live]); // eslint-disable-line react-hooks/exhaustive-deps
  const candidateIds = candidates.map((c) => c.contactId).join("|");
  useEffect(() => { setDecision((d) => (d.kind === "merge" && !candidates.some((c) => c.contactId === d.contactId) ? { kind: "none" } : d)); if (stage === "merge" && !fixture && !candidates.length) setStage("form"); }, [candidateIds]); // eslint-disable-line react-hooks/exhaustive-deps
  // 会社：人脈里已有的公司名（一条提示：「青葉ベンチャーズ · 人脈に 3人」，点了填入）。
  useEffect(() => {
    if (!live) return;
    const q = form.organization.trim();
    if (!q) { setOrg(null); return; }
    const c = new AbortController();
    const id = window.setTimeout(() => { void suggestOrganizations(q, c.signal).then((r) => { if (!c.signal.aborted && r.ok) setOrg(r.data.organizations[0] ?? null); }); }, ORG_DEBOUNCE);
    return () => { c.abort(); window.clearTimeout(id); };
  }, [form.organization, live]);

  const target = candidates[0] ?? null;
  const mergeTarget = decision.kind === "merge" ? candidates.find((c) => c.contactId === decision.contactId) ?? null : null;
  const diff = mergeTarget ? differingFields(mergeTarget, form) : [];
  const startMerge = (c: IngestContactCandidateContract) => { setReviewNeeded(false); setDecision({ kind: "merge", contactId: c.contactId, choices: defaultChoices(differingFields(c, form)) }); setStage("merge"); };
  const choose = (f: ManualContactMergeField, v: ManualContactFieldChoice) => setDecision((d) => (d.kind === "merge" ? { ...d, choices: { ...d.choices, [f]: v } } : d));

  const save = async () => {
    if (saving || fixture) return;
    if (!form.displayName.trim()) { setNameError(true); setStage("form"); return; }
    setSaving(true); setFailure(null);
    const sent: ManualDecision = decision.kind === "merge" ? { ...decision, choices: Object.fromEntries(diff.map((f) => [f, decision.choices[f] ?? "incoming"])) } : decision;
    const fp = formFingerprint(form, sent);
    if (key.current?.fingerprint !== fp) key.current = { fingerprint: fp, value: newKey() };
    const r = await saveManualContact(createBody(form, sent, key.current.value));
    setSaving(false);
    if (r.ok === false) { setFailure(r.reason === "SAMPLE_READ_ONLY" ? AD.sampleBlocked : AD.saveFailed); return; }
    const { outcome, contactId, candidates: found } = r.data;
    if (outcome === "duplicate_review" || !contactId) { setCandidates((found ?? []).slice(0, 3)); setDecision({ kind: "none" }); setReviewNeeded(true); setStage("form"); return; }
    setOpen(false);
    onSaved(contactId, { created: outcome === "created", name: outcome === "created" ? form.displayName.trim() : mergeTarget?.displayName ?? form.displayName.trim() });
  };
  // ⌘↵ 保存。
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.isComposing) { e.preventDefault(); void saveRef.current(); } };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open]);

  const layers = (mobile: boolean): NsLayers => {
    if (!open) return {};
    const level = fixture?.density ?? formDensity(form);
    const metOf = (kind: "intro" | "other") => form.met?.kind === kind;
    const toggleMet = (kind: "intro" | "other") => update({ met: metOf(kind) ? null : { kind } });
    const chip = (label: string, on: boolean, fn: () => void, m: boolean) => <span key={label} className={`${m ? "mw-chip" : "nw2-chip"}${on ? " on" : ""}`} {...go(fn)}>{on ? <I n="check" /> : null}{label}</span>;
    const chips = (m: boolean) => [
      ...events.map((e) => chip(`${e.title}（${monthDay(e.startsAt)}）`, form.met?.kind === "event" && form.met.eventId === e.eventId, () => update({ met: form.met?.eventId === e.eventId ? null : { kind: "event", eventId: e.eventId, label: e.title } }), m)),
      chip(t(AD.metIntro), metOf("intro"), () => toggleMet("intro"), m),
      chip(t(AD.metOther), metOf("other"), () => toggleMet("other"), m),
    ];
    const metLabel = form.met && form.met.kind !== "event" ? <NsInput value={form.met.label ?? ""} onChange={(v) => update({ met: { kind: form.met!.kind, label: v } })} label={t(form.met.kind === "intro" ? AD.metIntroLabel : AD.metOtherLabel)} placeholder={t(form.met.kind === "intro" ? AD.metIntroLabel : AD.metOtherLabel)} /> : null;
    const fld = (label: ReactNode, inner: ReactNode, after?: ReactNode) => <div className="fld"><label>{label}</label>{inner}{after}</div>;
    const input = (f: keyof Omit<ManualForm, "note" | "met">, label: NsText, opts: { focus?: boolean; ph?: boolean; type?: string } = {}) =>
      <NsInput value={form[f]} onChange={(v) => { update({ [f]: v } as Partial<ManualForm>); if (f === "displayName") setNameError(false); }} label={t(label)} placeholder={opts.ph ? t(label) : undefined} autoFocus={opts.focus} type={opts.type} />;
    const nameLabel = <>{t(AD.name)} <span className="req">{t(AD.required)}</span></>;
    const nameErr = nameError && !form.displayName.trim() ? <span className="hint" role="alert">{t(AD.nameMissing)}</span> : null;
    const hint = org ? <span className="hint" {...(fixture ? {} : go(() => { update({ organization: org.name }); setOrg(null); }))}>{t(AD.orgHint, { name: org.name, n: org.contactCount })}</span> : null;
    const sep = () => { setReviewNeeded(false); setDecision({ kind: "separate" }); };
    const dupD = decision.kind === "separate"
      ? <div className="bnr"><I n="users" /><span>{t(AD.separated)}</span><span className="sp" /><span className="btn3 xs" {...go(() => setDecision({ kind: "none" }))}>{t(AD.undoSeparate)}</span></div>
      : target && decision.kind === "none" ? <div className="bnr warn" role={reviewNeeded ? "alert" : undefined}><I n="users" /><span>{t(AD.maybeSame, { name: target.displayName })} <span className="sub">· {t(reviewNeeded ? AD.reviewNeeded : AD.maybeSameSub)}</span></span><span className="sp" /><span className="btn3 xs" {...go(sep)}>{t(AD.separate)}</span><span className="btn3 xs p" {...go(() => startMerge(target))}>{t(AD.merge)}</span></div> : null;
    const dupM = decision.kind === "separate"
      ? <div><div className="bnr"><I n="users" /><div className="t2"><b>{t(AD.separated)}</b></div></div><div className="mw-btns"><span className="btn3 xs" {...go(() => setDecision({ kind: "none" }))}>{t(AD.undoSeparate)}</span></div></div>
      : target && decision.kind === "none" ? <div><div className="bnr warn"><I n="users" /><div className="t2"><b>{t(AD.maybeSame, { name: target.displayName })}</b><span>{t(reviewNeeded ? AD.reviewNeeded : AD.maybeSameSub)}</span></div></div><div className="mw-btns"><span className="btn3 xs" {...go(sep)}>{t(AD.separate)}</span><span className="btn3 xs p" {...go(() => startMerge(target))}>{t(AD.merge)}</span></div></div> : null;
    const spans = paste?.trim() ? splitSignature(paste) : [];
    const applyPaste = () => { if (!paste) return; setForm((c) => applySignature(c, spans)); setPaste(null); };
    const pasteBox = (m: boolean) => (paste === null ? null : <div style={{ display: "grid", gap: 8 }}><NsTextArea value={paste} onChange={setPaste} label={t(AD.paste)} placeholder={t(AD.pastePlaceholder)} />{paste.trim() && !spans.length ? <span className={m ? "mw-p s" : "nw2-s"}>{t(AD.pasteNone)}</span> : null}<div className={m ? "mw-btns" : "nw2-row"}><span className={m ? "btnS" : "btn3"} {...go(applyPaste, !spans.length)} style={off(!spans.length)}>{t(AD.pasteApply)}</span></div></div>);
    const pasteBtn = (m: boolean) => <span className={m ? "btnS" : "btn3"} {...go(() => setPaste((p) => (p === null ? "" : null)))}><J n="copy" />{t(AD.paste)}</span>;
    const err = failure ? <p className="nw2-s" role="alert">{t(failure)}</p> : null;
    const saveLabel = t(decision.kind === "merge" ? AD.mergeSave : AD.save);

    // 統合（電脑弹窗 / 手机底部面板）。
    if (stage === "merge" && mergeTarget) {
      const choices = decision.kind === "merge" ? decision.choices : {};
      const rows = FIELDS.filter((f) => { const a = (mergeTarget[f] ?? "").trim(); const b = form[f].trim(); return (a || b) && !(a && b && norm(a) === norm(b)); });
      const fill = rows.find((f) => !(mergeTarget[f] ?? "").trim() && form[f].trim());
      const sub = mergeTarget.organization ? t(AD.mergeInNetwork, { org: mergeTarget.organization }) : t(AD.mergeInNetworkOnly);
      const count = fixture?.interactions;
      const back = () => { setDecision({ kind: "none" }); setStage("form"); };
      const rd = (on: boolean, v: string, fn: () => void) => <span className={`opt rd${on ? " on" : ""}`} {...go(fn)}><i />{v}</span>;
      if (!mobile) {
        const cells = rows.flatMap((f) => {
          const a = (mergeTarget[f] ?? "").trim();
          const b = form[f].trim();
          const ch = choices[f] ?? "incoming";
          if (a && b) return [<span key={`${f}k`} className="k">{t(LABEL[f])}</span>, <span key={`${f}a`}>{rd(ch === "existing", a, () => choose(f, "existing"))}</span>, <span key={`${f}b`}>{rd(ch === "incoming", b, () => choose(f, "incoming"))}</span>];
          return [<span key={`${f}k`} className="k">{t(LABEL[f])}</span>, a ? <span key={`${f}a`}>{a}</span> : <span key={`${f}a`} className="mt">—</span>, b ? <span key={`${f}b`} className="df">{b}<em>{t(AD.fills)}</em></span> : <span key={`${f}b`} className="mt">—</span>];
        });
        return { desktop: <NsModal title={t(AD.mergeTitle)} sub={t(AD.mergeSub)} onClose={back} busy={saving} foot={<><span className="sp" /><span className="btn3" {...go(back, saving)}>{t(AD.mergeStop)}</span><span className="btn3 p" {...go(() => void save(), saving)} style={off(saving)}>{t(AD.mergeSave)}</span></>}>
          <NsObj initial={mergeTarget.displayName.trim()[0] ?? "?"} seed={mergeTarget.contactId} name={mergeTarget.displayName} sub={sub} right={count ? <span className="nw2-s">{t(AD.interactions, { n: count })}</span> : undefined} />
          {rows.length ? <div className="nw2-cmp"><span className="hd">{t(AD.field)}</span><span className="hd">{t(AD.inNetwork)}</span><span className="hd">{t(AD.typing)}</span>{cells}</div> : null}
          <p className="nw2-s">{t(rows.length ? AD.mergeNote : AD.mergeNoDiff)}</p>{err}
        </NsModal> };
      }
      const groups = rows.filter((f) => (mergeTarget[f] ?? "").trim() && form[f].trim());
      return { mobileOverlay: <NsSheet title={t(AD.mergeTitle)} sub={t(AD.mergeSub)} onClose={back} busy={saving} btns={<><span className="btnS" {...go(back, saving)}>{t(AD.mergeStop)}</span><span className="btnP" {...go(() => void save(), saving)} style={off(saving)}>{t(AD.mergeSave)}</span></>}>
        <NsMObj initial={mergeTarget.displayName.trim()[0] ?? "?"} seed={mergeTarget.contactId} name={mergeTarget.displayName} sub={sub} right={count ? t(AD.interactions, { n: count }) : undefined} />
        {groups.map((f) => { const ch = choices[f] ?? "incoming"; return <div key={f} className="mw-mg"><div className="mw-grp t">{t(LABEL[f])}</div>{([["existing", (mergeTarget[f] ?? "").trim(), AD.inNetwork], ["incoming", form[f].trim(), AD.typing]] as const).map(([k, v, src]) => <div key={k} className={`mw-pick${ch === k ? " on" : ""}`} {...go(() => choose(f, k))}><span className={`opt rd${ch === k ? " on" : ""}`}><i /></span><div className="m"><span>{v}</span></div><span className="v">{t(src)}</span></div>)}</div>; })}
        <div className="mw-note fill"><I n="plus" /><span>{fill ? t(AD.mergeFillM, { f: t(LABEL[fill]), v: form[fill].trim() }) : t(rows.length ? AD.mergeNote : AD.mergeNoDiff)}</span></div>
        {failure ? <p className="mw-p s" role="alert">{t(failure)}</p> : null}
      </NsSheet> };
    }

    if (!mobile) {
      return { desktop: <NsDrawer title={t(AD.manualTitle)} sub={t(AD.manualSub)} onClose={close} busy={saving} foot={<><span className="nt">{t(AD.savedAs)} <DotsD n={level} /> {t(AD.savedSource)}</span><span className="sp" /><span className="btn3" {...go(close, saving)}>{t(AD.cancel)}</span><span className="btn3 p" {...go(() => void save(), saving)} style={off(saving)} data-manual-save="">{saveLabel}</span></>}>
        <div className="nw2-row">{pasteBtn(false)}<span className="nw2-s">{t(AD.pasteNote)}</span></div>
        {pasteBox(false)}
        <div className="nw3-sh"><b>{t(AD.secBasic)}</b><span>{t(AD.secBasicSub)}</span></div>
        {fld(nameLabel, input("displayName", AD.name, { focus: true }), nameErr)}
        {dupD}
        <div className="frow">{fld(t(AD.company), input("organization", AD.company, { ph: true }), hint)}{fld(t(AD.role), input("role", AD.role, { ph: true }))}</div>
        <div className="nw3-sh"><b>{t(AD.secMet)}</b><span>{t(AD.secMetSub)}</span></div>
        {fld(t(AD.met), <div className="nw2-chips">{chips(false)}</div>, metLabel)}
        {fld(t(AD.memo), <NsTextArea value={form.note} onChange={(v) => update({ note: v })} label={t(AD.memo)} placeholder={t(AD.memo)} cls={form.note ? "" : "ph"} />)}
        <div className="nw3-sh"><b>{t(AD.secContact)}</b><span>{t(AD.secContactSub)}</span></div>
        <div className="frow">{fld(t(AD.email), input("email", AD.email, { ph: true, type: "email" }))}{fld(t(AD.phone), input("phone", AD.phone, { ph: true, type: "tel" }))}</div>
        {err}
      </NsDrawer> };
    }
    const sec = (title: NsText, sub: NsText, inner: ReactNode) => <div className="card"><div className="mw-form"><div className="mw-fsec"><b>{t(title)}</b><span>{t(sub)}</span></div>{inner}</div></div>;
    const page = nsFullPage({
      title: t(AD.manualTitle), sub: t(AD.manualSub), onBack: close, backLabel: t(AD.close),
      body: <>
        <div className="card"><p className="mw-p s">{t(AD.pasteNote)}</p><div className="mw-btns">{pasteBtn(true)}</div>{pasteBox(true)}</div>
        {sec(AD.secBasic, AD.secBasicSub, <>{fld(nameLabel, input("displayName", AD.name, { focus: true }), nameErr)}{dupM}{fld(t(AD.company), input("organization", AD.company, { ph: true }), hint)}{fld(t(AD.role), input("role", AD.role, { ph: true }))}</>)}
        {sec(AD.secMet, AD.secMetSub, <>{fld(t(AD.met), <div className="mw-choice">{chips(true)}</div>, metLabel)}{fld(t(AD.memo), <NsTextArea value={form.note} onChange={(v) => update({ note: v })} label={t(AD.memo)} placeholder={t(AD.memo)} cls={form.note ? "" : "ph"} />)}</>)}
        {sec(AD.secContact, AD.secContactSub, <>{fld(t(AD.email), input("email", AD.email, { ph: true, type: "email" }))}{fld(t(AD.phone), input("phone", AD.phone, { ph: true, type: "tel" }))}</>)}
        {failure ? <p className="mw-p s" role="alert">{t(failure)}</p> : null}
      </>,
      note: <>{t(AD.savedAs)} <DotsM n={level} /> {t(AD.savedSource)}</>,
      btns: <><span className="btnS" {...go(close, saving)}>{t(AD.cancel)}</span><span className="btnP" {...go(() => void save(), saving)} style={off(saving)}>{saveLabel}</span></>,
    });
    return { mobilePage: page };
  };
  return { open, start, layers };
}
