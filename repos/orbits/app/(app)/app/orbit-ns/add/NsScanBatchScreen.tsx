"use client";

// 名刺の読み取り（/app/contacts/new/scan/<批次>）· 新风格 NSW4-C。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html D3「名刺の読み取り · 3 / 48」/ D4「名刺を確認 · 1 / 8」/ D5「完了」/ D6「期限切れ」
//   手机 network-detail-mobile.html 同名画板（流程页：不画壳层与胶囊；D4 / D5 底部操作条）。
// 数据与动作与旧页 ScanBatchScreen 相同：ScanBatchView（contacts/new/_add/scan-batch-view.ts，由共用状态机 useCardBatch 映射）+
// ScanBatchActions（确认 / 统合 / 跳过 / 重新识别 / 替换照片 / 会った場所），确认队列与键盘（↵ 确定 · J 下一张 · S 跳过）照旧。
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { planTaskSegmentHref } from "../../../../../shared/compute/plan-href";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { INDUSTRY_CATALOG, isIndustryIdCode, listSecondaryIndustries } from "../../../../../shared/domain/industries";
import { seniorityLevelLabel } from "../../../../../shared/domain/seniority";
import { appendWebGuideReturnTo, type WebGuideReturnTo } from "../../../../../features/guide/return-to";
import { INGEST_V2_API_BASE } from "../../contacts/ingest-v2/ingest-v2-client";
import { IngestV2PrivateImage } from "../../contacts/ingest-v2/ingest-v2-private-image";
import { INGEST_V2_FIELDS, industryCandidates, seniorityCandidates, setDraftIndustry, setDraftRegion, setDraftSeniority, setManualDraftField, setManualDraftNotes, type IngestV2CardDraft, type IngestV2Field } from "../../contacts/ingest-v2/ingest-v2-route-view-model";
import type { ScanBatchActions, ScanBatchView, ScanCardView, ScanIssueGroup, ScanSettleResult } from "../../orbit-2026/add/scan-types";
import { addBatchCopy } from "../../orbit-2026/copy/add";
import { useOrbitLanguage } from "../../orbit-language-context";
import { SearchBox } from "../network/NsNetworkScreen";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg, type NsText, type NsTextFn } from "../ns-ui";
import { go, off, J, NsInput, NsSelect, NsTextArea } from "../overlays/ns-overlay";
import { AD } from "./add-copy";
import { Back, BackM, Hd3, HdM, Hb, H, Mc, Nx, PagerS, Ph, Sbars, TopM, md, type Num } from "./add-parts";
import { Av } from "../ns-avatar";

const PAGE = 20;
type St = "add" | "ok" | "dup" | "gs" | "rd" | "q" | "up" | "ng" | "skip";
const ST: Record<St, [string, NsText]> = {
  add: ["offer", AD.stAdded], ok: ["plain", AD.stOk], dup: ["ask", AD.stDup], gs: ["ask", AD.stGuess], rd: ["goal", AD.stReading],
  q: ["plain", AD.stQueued], up: ["plain", AD.stUploading], ng: ["todo", AD.stFailed], skip: ["plain", AD.stSkipped],
};
const GROUP: Record<ScanIssueGroup, NsText> = { name: AD.gName, orgSuffix: AD.gOrgSuffix, misread: AD.gMisread, sides: AD.gSides, enrichment: AD.gEnrichment, format: AD.gFormat, other: AD.gOther };
const MATCH: Record<string, NsText> = { email: addBatchCopy.matchedEmail, phone: addBatchCopy.matchedPhone, name_organization: addBatchCopy.matchedNameOrg, name: addBatchCopy.matchedName };
const FIELD: Record<IngestV2Field, NsText> = { displayName: AD.name, organization: AD.company, role: AD.role, email: AD.email, phone: AD.phone, address: addBatchCopy.fieldAddress };
const COMPARE: readonly IngestV2Field[] = ["displayName", "organization", "role", "email", "phone"];
const DIFF: Partial<Record<IngestV2Field, NsText>> = { displayName: addBatchCopy.diffName, organization: addBatchCopy.diffOrganization, role: addBatchCopy.diffRole };

function stOf(card: ScanCardView): St {
  switch (card.kind) {
    case "added": return "add";
    case "ready": return "ok";
    case "duplicate": return "dup";
    case "guess": return "gs";
    case "reading": return "rd";
    case "queued": return "q";
    case "uploading": return "up";
    case "failed": return "ng";
    default: return "skip";
  }
}
const seqOf = (card: ScanCardView, k: number) => Math.min(...card.card.items.map((i) => i.seq).filter((n) => Number.isFinite(n))) || k + 1;
const norm = (v: string) => v.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
const asks = (c: ScanCardView): c is ScanCardView & { section: "duplicate" | "review" | "failed" } => c.section === "duplicate" || c.section === "review" || c.section === "failed";

/** 门禁 / 预览：时钟（终わるまで 的估算用）与 次にやるといいこと 的人数（真实数据没有这个数 → 不显示）。 */
export interface NsScanBatchFixture { nowMs: number; planCount?: number }

export function NsScanBatchScreen({ view, actions, returnTo = null, fixture }: { view: ScanBatchView; actions: ScanBatchActions; returnTo?: WebGuideReturnTo | null; fixture?: NsScanBatchFixture }) {
  const t = useNsText();
  const { preserveHref } = useOrbitLanguage();
  const router = useRouter();
  const nav = (href: string) => router.push(preserveHref(href.startsWith("/app/contacts/new/scan") ? appendWebGuideReturnTo(href, returnTo) : href));
  const [mode, setMode] = useState<"list" | "check" | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const back = returnTo ?? "/app/contacts";
  const shell = (main: ReactNode, mobile: ReactNode, bar?: ReactNode, rcol = 340) =>
    <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mainStyle={{ "--rcol": `${rcol}px` } as CSSProperties} mobileBare main={main} mobile={mobile} mobileOverlay={bar} />;

  if (view.phase === "loading") return shell(<Back href={back} label={t(AD.network)} />, <BackM href={back} label={t(AD.network)} />);
  if (view.phase === "missing" || view.phase === "expired" || view.phase === "cancelled") {
    const [title, body] = view.phase === "expired" ? [AD.expiredTitle, AD.expiredBody] : view.phase === "missing" ? [AD.missingTitle, AD.missingBody] : [AD.cancelledTitle, AD.cancelledBody];
    const again = () => nav("/app/contacts/new/scan");
    return shell(
      <><Back href={back} label={t(AD.network)} /><H title={t(AD.readTitle)} /><div className="nw2-grid one"><div className="card nw2-empty" role="alert"><div className="none2"><I n="clock" /><b>{t(title)}</b><span>{t(body)}</span><span className="btn3 p" {...go(again)}><I n="scan" />{t(AD.scanCards)}</span></div></div></div></>,
      <><BackM href={back} label={t(AD.network)} /><TopM title={t(AD.readTitle)} /><div className="card mw-empty" role="alert"><span className="mw-ic"><I n="clock" /></span><b>{t(title)}</b><span>{t(body)}</span><span className="btnP" {...go(again)}><I n="scan" />{t(AD.scanCards)}</span></div></>,
    );
  }
  if (view.phase === "done") return <DonePanel view={view} t={t} nav={nav} back={back} shell={shell} fixture={fixture} />;
  const current = mode ?? (view.phase === "review" ? "check" : "list");
  if (current === "check" && view.cards.some(asks)) return <ReviewPanel view={view} actions={actions} t={t} nav={nav} focus={focus} setFocus={setFocus} onList={() => setMode("list")} onLater={() => nav(back)} shell={shell} fixture={Boolean(fixture)} />;
  return <ReadingPanel view={view} actions={actions} t={t} back={back} shell={shell} nowMs={fixture?.nowMs} fixture={Boolean(fixture)} onCheck={(id) => { setFocus(id); setMode("check"); }} />;
}

type Shell = (main: ReactNode, mobile: ReactNode, bar?: ReactNode, rcol?: number) => ReactNode;

function ReadingPanel({ view, actions, t, back, shell, nowMs, fixture, onCheck }: { view: ScanBatchView; actions: ScanBatchActions; t: NsTextFn; back: string; shell: Shell; nowMs?: number; fixture: boolean; onCheck: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | St>("all");
  const [page, setPage] = useState(1);
  const [mobileN, setMobileN] = useState(8);
  const reattach = useRef<HTMLInputElement | null>(null);
  const [clock, setClock] = useState(() => nowMs ?? Date.now());
  useEffect(() => { if (nowMs) return; const id = window.setInterval(() => setClock(Date.now()), 15000); return () => window.clearInterval(id); }, [nowMs]);
  const rows = view.cards.map((c, k) => ({ c, k, st: stOf(c) }));
  const total = rows.length;
  const pending = (s: St) => s === "q" || s === "up" || s === "rd";
  const read = rows.filter((r) => !pending(r.st)).length;
  const need = rows.filter((r) => r.st === "dup" || r.st === "gs" || r.st === "ng").length;
  const waiting = rows.filter((r) => r.st === "q" || r.st === "up").length;
  const started = view.createdAt ? Date.parse(view.createdAt) : NaN;
  const left = total - read;
  // 终わるまで：用这一批已经读完的速度估算剩下的（读完 0 张时不估）。
  const minutes = read > 0 && left > 0 && Number.isFinite(started) ? Math.max(1, Math.ceil((clock - started) / read * left / 60000)) : null;
  const nameOf = (r: (typeof rows)[number]) => r.st === "rd" ? t(AD.readingNth, { n: seqOf(r.c, r.k) }) : r.st === "q" || r.st === "up" ? t(AD.nth, { n: seqOf(r.c, r.k) }) : r.c.name || (r.st === "ng" ? t(AD.nth, { n: seqOf(r.c, r.k) }) : t(addBatchCopy.noName));
  const subOf = (r: (typeof rows)[number]) => r.st === "q" ? t(AD.uploadedWaiting) : r.st === "up" ? t(AD.stUploading) : r.st === "rd" ? t(AD.readingName) : [r.c.organization, r.c.role].filter(Boolean).join(" · ") || r.c.fileName;
  const q = norm(query);
  const shown = rows.filter((r) => (status === "all" || r.st === status) && (!q || norm(`${r.c.name}${r.c.organization}${r.c.role}`).includes(q)));
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const pg = Math.min(page, pages);
  const slice = shown.slice((pg - 1) * PAGE, pg * PAGE);
  const states = [...new Set(rows.map((r) => r.st))];
  const canCheck = (r: (typeof rows)[number]) => (r.st === "dup" || r.st === "gs" || r.st === "ng") && asks(r.c);
  const sides = (c: ScanCardView) => t(c.twoSided ? AD.frontBack : AD.front);
  const sub = [view.createdAt ? t(AD.readStarted, { date: md(view.createdAt) }) : "", t(AD.readKeep), t(AD.readOnlyExceptions)].filter(Boolean).join(" · ");
  const pct = total ? Math.round(read / total * 100) : 0;
  const nums = (m: boolean): Num[] => [
    { label: t(AD.readDone), value: String(read), unit: t(AD.ofCards, { n: total }), extra: m ? <span className="mw-pb w t" style={{ "--p": `${pct}%` } as CSSProperties}><i /></span> : <span className="nw3-pb"><i style={{ width: `${pct}%` }} /></span> },
    { label: t(AD.needCheck), value: String(need), unit: t(AD.cardsUnit) },
    { label: t(AD.waiting), value: String(waiting), unit: t(AD.cardsUnit) },
    { label: t(AD.timeLeft), value: minutes ? t(AD.about, { n: minutes }) : "—", unit: minutes ? t(AD.minUnit) : undefined },
  ];
  const tag = <span className="ptag goal">{t(view.phase === "importing" ? AD.stAdded : AD.reading)}</span>;
  const cell = (r: (typeof rows)[number], m: boolean) => r.st === "add" || r.st === "ok" ? "a" : r.st === "dup" || r.st === "gs" || r.st === "ng" ? "k" : r.st === "rd" ? (m ? "p" : "r") : "";
  const statusSel = fixture ? <div className="sel">{t(AD.statusAll)}<I n="down" /></div>
    : <NsSelect text={status === "all" ? t(AD.statusAll) : t(AD.statusIs, { s: t(ST[status][1]) })} value={status} onChange={(v) => { setStatus(v as "all" | St); setPage(1); }} label={t(AD.status)}><option value="all">{t(AD.statusAll)}</option>{states.map((s) => <option key={s} value={s}>{t(ST[s][1])}</option>)}</NsSelect>;
  const thumb = (st: St, m: boolean) => (pending(st)
    ? (m ? (st === "rd" ? <span className="mwn2-mc miss rd" /> : <span className="mwn2-mc miss"><J n="file" /></span>) : <div className="nw2-ph xs miss">{st === "rd" ? <i className="spin s" /> : <J n="file" />}</div>)
    : (m ? <Mc /> : <Ph cls="xs" />));
  const notices = (m: boolean) => <>
    {view.uploadFailed ? <div className="bnr warn" role="alert"><I n="alert" />{m ? <div className="t2"><b>{t(AD.uploadFailed)}</b></div> : <span>{t(AD.uploadFailed)}</span>}{m ? null : <span className="sp" />}<span className="btn3 xs" {...go(actions.retryUpload)}>{t(AD.retryUpload)}</span></div> : null}
    {view.missingFiles > 0 ? <div className="bnr warn"><I n="alert" />{m ? <div className="t2"><b>{t(AD.missingFiles, { n: view.missingFiles })}</b></div> : <span>{t(AD.missingFiles, { n: view.missingFiles })}</span>}{m ? null : <span className="sp" />}<span className="btn3 xs" {...go(() => reattach.current?.click())}>{t(AD.reselect)}</span></div> : null}
  </>;
  const reInput = <input ref={reattach} className="ns-sr" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" tabIndex={-1} aria-hidden onChange={(e) => { actions.reattach(e.target.files); e.target.value = ""; }} />;
  const legend = (m: boolean) => (m
    ? <div className="mw-lg"><span style={{ "--c": "var(--acc)" } as CSSProperties}>{t(AD.stAdded)}</span><span className="k">{t(AD.needCheck)}</span><span style={{ "--c": "var(--acc-2)" } as CSSProperties}>{t(AD.reading)}</span><span className="e">{t(AD.waiting)}</span></div>
    : <div className="nw3-lg"><span style={{ "--c": "var(--acc)" } as CSSProperties}>{t(AD.stAdded)}</span><span style={{ "--c": "var(--ink)" } as CSSProperties}>{t(AD.needCheck)}</span><span style={{ "--c": "var(--acc-2)" } as CSSProperties}>{t(AD.reading)}</span><span className="e">{t(AD.waiting)}</span></div>);

  const main = <>
    <Back href={back} label={t(AD.network)} />
    <Hd3 title={t(AD.readTitle)} tag={tag} sub={sub} nums={nums(false)} />
    {notices(false)}
    <div className="nw2-grid">
      <div className="col"><div className="card">
        <div className="nw2-tb"><SearchBox value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder={t(AD.search)} />{statusSel}</div>
        <div className="thead nw2-pr"><span>{t(AD.colCard)}</span><span>{t(AD.status)}</span><span>{t(AD.colSides)}</span><span /></div>
        <div className="lbody nw2-h3">{slice.length ? slice.map((r) => (
          <div key={r.c.cardId} className="crow nw2-pr" data-scan-card={r.c.cardId}><div className="nm">{thumb(r.st, false)}<div style={{ minWidth: 0 }}><b>{nameOf(r)}</b><span>{subOf(r)}</span></div></div>
            <span className="nw2-st"><span className={`ptag ${ST[r.st][0]}`}>{t(ST[r.st][1])}</span></span><span className="nw2-sd">{sides(r.c)}</span>
            <span className={`act${canCheck(r) ? " on" : ""}`}>{canCheck(r) ? <span className="btn3 xs" {...go(() => onCheck(r.c.cardId))}>{t(AD.check)}</span> : null}</span></div>
        )) : <p className="nw2-s" style={{ padding: "12px 0" }}>{t(AD.noRows)}</p>}</div>
        <PagerS from={shown.length ? (pg - 1) * PAGE + 1 : 0} to={Math.min(pg * PAGE, shown.length)} total={shown.length} unit={t(AD.cardsUnit)} pages={pages} page={pg} onPage={fixture ? undefined : setPage} />
      </div></div>
      <div className="col">
        <div className="card"><div className="ch"><b>{t(AD.cellsTitle)}</b><span className="sp" /><span>{t(AD.cellsNote)}</span></div>
          <div className="nw3-cells">{rows.map((r) => <u key={r.c.cardId} className={cell(r, false)} />)}</div>{legend(false)}</div>
        <div className="nw2-note"><I n="clock" /><span>{t(AD.inboxNote)}</span></div>
      </div>
    </div>{reInput}
  </>;
  const mrows = shown.slice(0, mobileN);
  const mobile = <>
    <BackM href={back} label={t(AD.network)} />
    <HdM title={t(AD.readTitle)} tag={tag} when={view.createdAt ? t(AD.readStarted, { date: md(view.createdAt) }) : undefined} sub={[t(AD.readKeep), t(AD.readOnlyExceptions)].join(" · ")} nums={nums(true)} />
    {notices(true)}
    <div className="card"><div className="ch"><b>{t(AD.cellsTitle)}</b><span className="sp" /><span>{t(AD.cellsNote)}</span></div>
      <div className="mw-seats" style={{ "--c": 12 } as CSSProperties}>{rows.map((r) => <u key={r.c.cardId} className={cell(r, true)} />)}</div>{legend(true)}</div>
    <div className="mw-tool"><SearchBox value={query} onChange={setQuery} placeholder={t(AD.search)} /><span className={`ib3${status !== "all" ? " on" : ""}`} aria-label={t(AD.needCheck)} {...go(() => setStatus(status === "all" ? "dup" : "all"))}><I n="sliders" /></span></div>
    <div className="card mw-list" style={{ paddingTop: 6, paddingBottom: 10 }}>
      {mrows.map((r) => (
        <div key={r.c.cardId} className="mw-row">{thumb(r.st, true)}<div className="m"><b>{nameOf(r)}</b><div className="s"><span className={`ptag ${ST[r.st][0]}`}>{t(ST[r.st][1])}</span><span>{subOf(r)}</span></div></div>
          <span className="r"><span>{sides(r.c)}</span>{canCheck(r) ? <span className="btn3 xs" {...go(() => onCheck(r.c.cardId))}>{t(AD.check)}</span> : null}</span></div>
      ))}
      {shown.length > mobileN ? <><div className="mw-sk" {...go(() => setMobileN((n) => n + 20))}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div><div className="mw-sk"><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div></> : null}
    </div>
    <div className="mw-note"><I n="clock" /><span>{t(AD.inboxNote)}</span></div>{reInput}
  </>;
  return shell(main, mobile);
}

type Settled = "added" | "merged" | "skipped";

function ReviewPanel({ view, actions, t, nav, focus, setFocus, onList, onLater, shell, fixture }: { view: ScanBatchView; actions: ScanBatchActions; t: NsTextFn; nav: (href: string) => void; focus: string | null; setFocus: (id: string | null) => void; onList: () => void; onLater: () => void; shell: Shell; fixture: boolean }) {
  const { language } = useOrbitLanguage();
  const [choices, setChoices] = useState<Record<string, "merge" | "separate">>({});
  const [problems, setProblems] = useState<Record<string, ScanSettleResult>>({});
  const [settled, setSettled] = useState<Record<string, Settled>>({});
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [side, setSide] = useState<"front" | "back">("front");
  const [replaceFailed, setReplaceFailed] = useState(false);
  const file = useRef<HTMLInputElement | null>(null);
  const asked = useRef(new Set<string>());
  for (const c of view.cards) if (asks(c)) asked.current.add(c.cardId);
  const queue = view.cards.filter((c) => asked.current.has(c.cardId));
  const open = queue.filter(asks).filter((c) => !settled[c.cardId]);
  const held = view.cards.filter((c) => c.section === "ready" && !settled[c.cardId]);
  const cur = open.find((c) => c.cardId === focus) ?? open[0] ?? null;
  useEffect(() => { setEditing(false); setSide("front"); setReplaceFailed(false); }, [cur?.cardId]);

  const record = (card: ScanCardView, result: ScanSettleResult, kind: "confirm" | "merge" | "skip") => {
    setProblems((now) => { const n = { ...now }; if (result === "created" || result === "merged" || result === "skipped") delete n[card.cardId]; else n[card.cardId] = result; return n; });
    if (result === "created" || result === "merged" || result === "skipped") setSettled((now) => ({ ...now, [card.cardId]: kind === "skip" || result === "skipped" ? "skipped" : result === "merged" ? "merged" : "added" }));
  };
  const run = async (work: () => Promise<void>) => { if (busy || fixture) return; setBusy(true); try { await work(); } finally { await actions.refresh(); setBusy(false); } };
  const confirmOne = (c: ScanCardView) => run(async () => { const kind = c.section === "duplicate" && (choices[c.cardId] ?? "merge") === "merge" ? "merge" : "confirm"; record(c, await actions.settle(c.cardId, kind), kind); });
  const skipOne = (c: ScanCardView) => run(async () => { record(c, await actions.settle(c.cardId, "skip"), "skip"); });
  const addHeld = () => run(async () => { for (const c of held) record(c, await actions.settle(c.cardId, "confirm"), "confirm"); });

  // ↵ 確定 · J 次の名刺 · S スキップ（设计稿的键；旧页的 → 也保留）。
  const keys = useRef({ cur, open, confirmOne, skipOne });
  keys.current = { cur, open, confirmOne, skipOne };
  useEffect(() => {
    const typingIn = (el: unknown) => ["INPUT", "TEXTAREA", "SELECT"].includes(((el as { tagName?: string } | null)?.tagName ?? "").toUpperCase());
    const onKey = (e: KeyboardEvent) => {
      const { cur: c, open: list } = keys.current;
      if (!c || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      if (e.key === "Enter" && !typingIn(e.target) && !["BUTTON", "A"].includes(((e.target as HTMLElement)?.tagName ?? "").toUpperCase()) && (e.target as HTMLElement)?.getAttribute?.("role") !== "button") {
        if (c.section === "failed") return;
        e.preventDefault(); void keys.current.confirmOne(c);
      } else if ((e.key === "j" || e.key === "J" || e.key === "ArrowRight") && !typingIn(e.target)) {
        e.preventDefault(); const i = list.findIndex((x) => x.cardId === c.cardId); const n = list[(i + 1) % list.length]; if (n) setFocus(n.cardId);
      } else if ((e.key === "s" || e.key === "S") && !typingIn(e.target)) { e.preventDefault(); void keys.current.skipOne(c); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setFocus]);

  const total = queue.length;
  const doneN = queue.filter((c) => settled[c.cardId]).length;
  const date = view.createdAt ? md(view.createdAt) : "";
  const asIs = view.counts.asIs;
  const nums = (m: boolean): Num[] => [
    { label: t(AD.cards), value: String(view.cards.length), unit: t(AD.cardsUnit) },
    { label: t(AD.asIs), value: String(asIs), unit: t(AD.peopleUnit) },
    { label: t(AD.checked), value: String(doneN), unit: t(AD.ofN, { n: total }), extra: m ? <span className="mw-pips w">{queue.map((c) => <i key={c.cardId} className={settled[c.cardId] ? "on" : ""} />)}</span> : <span className="nw3-pips">{queue.map((c) => <i key={c.cardId} className={settled[c.cardId] ? "on" : ""} />)}</span> },
  ];
  const tag = <span className="ptag todo">{t(AD.confirming)}</span>;
  const whyOf = (c: ScanCardView): NsMsg => c.section === "failed" ? (c.failure === "busy" ? AD.gBusy : AD.gImage) : c.section === "duplicate" ? (MATCH[c.candidate?.matchedOn?.[0] ?? ""] ?? addBatchCopy.matchedNameOrg) : GROUP[c.issueGroup ?? "other"];
  const tagOf = (c: ScanCardView): [string, NsText] => c.section === "failed" ? ["todo", AD.stFailed] : c.section === "duplicate" ? ["ask", AD.stDup] : ["ask", AD.tCheck];
  const initial = (c: ScanCardView) => (c.section === "failed" && !c.name ? "—" : (c.name.trim()[0] ?? "?"));
  const nameOf = (c: ScanCardView, k: number) => c.name || (c.section === "failed" ? t(AD.nth, { n: seqOf(c, k) }) : t(addBatchCopy.noName));

  const queueRows = (m: boolean) => queue.map((c, k) => {
    const s = settled[c.cardId];
    const [kind, label] = s ? ["offer", s === "skipped" ? AD.stSkipped : s === "merged" ? AD.merged : AD.stAdded] as [string, NsText] : tagOf(c);
    const on = cur?.cardId === c.cardId;
    const pick = s ? undefined : () => setFocus(c.cardId);
    return m
      ? <div key={c.cardId} className={`mw-row${on ? " on" : ""}`} {...(pick ? go(pick) : {})}><Av cls="avM m" t={initial(c)} seed={c.cardId} /><div className="m"><b>{nameOf(c, k)}</b><div className="s"><span className={`ptag ${kind}`}>{t(label)}</span><span>{t(whyOf(c))}</span></div></div><span /></div>
      : <div key={c.cardId} className={`crow cmp nw2-one${on ? " on" : ""}`} style={s ? { opacity: 0.5 } : undefined} {...(pick ? go(pick) : {})}><div className="nm"><Av cls="avM" t={initial(c)} seed={c.cardId} /><div style={{ minWidth: 0 }}><b>{nameOf(c, k)}</b><div className="sub2"><span className={`ptag ${kind}`}>{t(label)}</span><span className="mm">{t(whyOf(c))}</span></div></div></div></div>;
  });
  const metChips = view.events.length ? <div className="card"><div className="ch"><b>{t(AD.metTitle)}</b><span className="sp" /></div><div className="nw2-chips">{[...view.events.map((e) => [e.eventId, `${e.title}（${md(e.startsAt)}）`] as const), [null, t(AD.metNone)] as const].map(([id, label]) => { const on = view.selectedEventId === id; return <span key={id ?? "none"} className={`nw2-chip${on ? " on" : ""}`} {...go(() => actions.chooseEvent(id))}>{on ? <I n="check" /> : null}{label}</span>; })}</div></div> : null;

  // 一张卡：重複 = 对照表 + 同じ人 / 別の人；要確認 = 读到的内容（可改）；読み取れず = 撮り直す / 手入力。
  let body: { d: ReactNode; m: ReactNode; acts: { d: ReactNode; m: ReactNode }; primary: ReactNode | null; primaryM: ReactNode | null; head: string } | null = null;
  if (cur) {
    const k = queue.findIndex((c) => c.cardId === cur.cardId);
    const name = nameOf(cur, k);
    const choice = choices[cur.cardId] ?? "merge";
    const cand = cur.candidate;
    const draft = cur.draft?.fields;
    const problem = problems[cur.cardId];
    const err = problem === "blocked" || problem === "failed" ? t(problem === "failed" ? AD.saveFailed : cur.draft?.conflictedFields.length ? addBatchCopy.blockedSides : !draft?.displayName.trim() ? addBatchCopy.blockedName : addBatchCopy.blockedStale) : replaceFailed ? t(addBatchCopy.replaceFailed) : "";
    const head = cur.section === "duplicate" ? t(AD.possibleDup, { name }) : cur.section === "failed" ? t(AD.unreadableHead, { name }) : t(AD.needsLook, { name });
    const item = (side === "back" ? cur.card.back : cur.card.front) ?? cur.card.items[0] ?? null;
    const photo = !fixture && item?.derivativeObjectKey && item.imageDigest
      ? <div className="ns-ph-img"><IngestV2PrivateImage key={`${item.id}:${item.version}`} alt={item.sourceFileName} src={`${INGEST_V2_API_BASE}/${encodeURIComponent(view.batchId)}/items/${encodeURIComponent(item.id)}/image`} loadingLabel={t(addBatchCopy.photoLoading)} expiredLabel={t(addBatchCopy.photoExpired)} errorLabel={t(addBatchCopy.photoError)} /></div> : null;
    const sideSeg = (m: boolean) => (cur.card.isTwoSided || fixture ? <span className={`seg3${m ? " xs" : ""}`}>{(["front", "back"] as const).map((s) => <span key={s} className={side === s ? "on" : ""} {...go(() => setSide(s))}>{t(s === "front" ? AD.front : AD.back)}</span>)}</span> : null);
    const reason = cur.section === "duplicate" ? [AD.maybeInNetwork, whyOf(cur)] as const : [whyOf(cur), cur.section === "failed" ? (cur.failure === "busy" ? addBatchCopy.reasonBusySub : addBatchCopy.reasonFailedSub) : null] as const;
    const bnr = (m: boolean) => m
      ? <div className="bnr warn"><I n={cur.section === "duplicate" ? "users" : "alert"} /><div className="t2"><b>{t(reason[0])}</b>{reason[1] ? <span>{t(reason[1])}</span> : null}</div></div>
      : <div className="bnr warn"><I n={cur.section === "duplicate" ? "users" : "alert"} /><span>{t(reason[0])} {reason[1] ? <span className="sub">· {t(reason[1])}</span> : null}</span></div>;
    const compare = (m: boolean) => {
      if (cur.section !== "duplicate" || !cand) return null;
      const cells = COMPARE.flatMap((f) => {
        const had = (cand[f] ?? "").trim();
        const read = (draft?.[f] ?? "").trim();
        const diff = Boolean(had && read && norm(had) !== norm(read));
        const v = (s: string) => (m && s.includes("@") ? <>{s.split("@")[0]}@<wbr />{s.split("@").slice(1).join("@")}</> : s);
        return [<span key={`${f}k`} className="k">{t(FIELD[f])}</span>, <span key={`${f}a`} className={had ? undefined : "mt"}>{had ? v(had) : "—"}</span>, <span key={`${f}b`} className={diff ? "df" : read ? undefined : "mt"}>{read ? v(read) : "—"}{diff && DIFF[f] ? <em>{t(DIFF[f]!)}</em> : null}</span>];
      });
      return <div className={m ? "mwn2-cmp" : "nw2-cmp"}><span className="hd" /><span className="hd">{t(AD.inNetwork)}</span><span className="hd">{t(AD.thisCard)}</span>{cells}</div>;
    };
    const picks = (m: boolean) => (cur.section === "duplicate" && cand ? (m
      ? <div>{(["merge", "separate"] as const).map((v) => <div key={v} className={`mw-pick${choice === v ? " on" : ""}`} {...go(() => setChoices((n) => ({ ...n, [cur.cardId]: v })))}><span className={`opt rd${choice === v ? " on" : ""}`}><i /></span><div className="m"><b>{t(v === "merge" ? AD.same : AD.other)}</b><span>{t(v === "merge" ? AD.sameSub : AD.otherSub)}</span></div><span /></div>)}</div>
      : <div className="nw2-och">{(["merge", "separate"] as const).map((v) => <div key={v} className={`ocard${choice === v ? " on" : ""}`} {...go(() => setChoices((n) => ({ ...n, [cur.cardId]: v })))}><span className={`opt rd${choice === v ? " on" : ""}`}><i /></span><div><b>{t(v === "merge" ? AD.same : AD.other)}</b><span>{t(v === "merge" ? AD.sameSub : AD.otherSub)}</span></div></div>)}</div>) : null);
    const editor = (m: boolean) => (cur.draft && (editing || cur.section === "review") ? <FieldEditor card={cur} actions={actions} t={t} language={language} m={m} /> : null);
    const failedNote = (m: boolean) => (cur.section === "failed" ? <p className={m ? "mw-p s" : "nw2-s"}>{t(cur.name || cur.organization ? AD.failedPartial : AD.nothingRead)}</p> : null);
    const replaceInput = <input ref={file} className="ns-sr" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void actions.replace(cur.cardId, f).then((ok) => setReplaceFailed(!ok)); }} />;
    const typeIn = () => nav("/app/contacts/new?add=manual");
    const primaryLabel = cur.section === "duplicate" ? (choice === "merge" && cand ? t(AD.mergeNext, { name: cand.displayName }) : t(addBatchCopy.actSeparate)) : cur.section === "failed" ? null : t(AD.addNext);
    const seeFix = cur.draft && cur.section === "duplicate" ? <span className="btn3" {...go(() => setEditing((v) => !v))}><I n="pen" />{t(editing ? AD.hideFix : AD.seeFix)}</span> : null;
    const failedBtns = (m: boolean) => (cur.section === "failed" ? <>
      {cur.failure === "busy" ? <span className={m ? "btnS" : "btn3"} {...go(() => void actions.retryRecognition(cur.cardId), busy)}><I n="refresh" />{t(AD.retry)}</span> : null}
      <span className={m ? "btnS" : "btn3"} {...go(() => file.current?.click(), busy)}><I n="scan" />{t(AD.retake)}</span>
      <span className={m ? "btnS" : "btn3"} {...go(typeIn)}><I n="pen" />{t(AD.typeIn)}</span>
    </> : null);
    const leave = (m: boolean) => <span className={m ? "btnS" : "btn3"} {...go(() => void skipOne(cur), busy)} data-review-skip={cur.cardId}>{t(AD.leaveOut)}</span>;
    body = {
      head,
      d: <div className="nw2-iv" style={{ gridTemplateColumns: "300px minmax(0,1fr)" }}>
        <div style={{ display: "grid", gap: 8, justifyItems: "start" }}><Ph cls="l" lb={t(side === "back" ? AD.back : AD.front)}>{photo}</Ph>{sideSeg(false)}</div>
        <div style={{ display: "grid", gap: 12 }}>{bnr(false)}{compare(false)}{picks(false)}{failedNote(false)}{editor(false)}{err ? <p className="nw2-s" role="alert">{err}</p> : null}</div>
      </div>,
      m: <div className="mw-stack"><p className="mw-p s">{t(AD.compareHint)}</p><Mc cls="l" lb={t(side === "back" ? AD.back : AD.front)}>{photo}</Mc>{sideSeg(true) ? <div>{sideSeg(true)}</div> : null}{bnr(true)}{compare(true)}{picks(true)}{failedNote(true)}{editor(true)}{err ? <p className="mw-p s" role="alert">{err}</p> : null}</div>,
      acts: {
        d: <div className="nw2-acts">{seeFix}{failedBtns(false)}<span className="sp" />{leave(false)}{primaryLabel ? <span className="btn3 p" {...go(() => void confirmOne(cur), busy)} style={off(busy)} data-review-confirm={cur.cardId}>{primaryLabel}</span> : null}{replaceInput}</div>,
        m: <div className="mw-btns" style={{ flexWrap: "wrap" }}>{seeFix ? <span className="btnS" {...go(() => setEditing((v) => !v))}><I n="pen" />{t(editing ? AD.hideFix : AD.seeFix)}</span> : null}{failedBtns(true)}{leave(true)}</div>,
      },
      primary: primaryLabel,
      primaryM: primaryLabel ? <span className="btnP" {...go(() => void confirmOne(cur), busy)} style={off(busy)}>{primaryLabel}</span> : null,
    };
  }
  const doneCard = (m: boolean) => (m
    ? <div className="card mw-empty"><span className="mw-ic"><I n="check" /></span><b>{t(AD.queueDone)}</b>{held.length ? <><span>{t(AD.heldBody, { n: held.length })}</span><span className="btnP" {...go(() => void addHeld(), busy)}>{t(AD.heldAdd, { n: held.length })}</span></> : null}</div>
    : <div className="card nw2-empty"><div className="none2"><I n="check" /><b>{t(AD.queueDone)}</b>{held.length ? <><span>{t(AD.heldBody, { n: held.length })}</span><span className="btn3 p" {...go(() => void addHeld(), busy)}>{t(AD.heldAdd, { n: held.length })}</span></> : null}</div></div>);
  const k = cur ? queue.findIndex((c) => c.cardId === cur.cardId) : 0;
  const nth = <span className="num">{t(AD.nth, { n: k + 1 })}</span>;
  const main = <>
    <Back label={t(AD.readTitle)} onClick={onList} />
    <Hd3 title={t(AD.confirmTitle)} tag={tag} sub={[date ? t(AD.batchOf, { date }) : "", t(AD.savesNow)].filter(Boolean).join(" · ")} btns={<span className="btnS" {...go(onLater)} data-review-later="">{t(AD.stopHere)}</span>} nums={nums(false)} />
    <div className="nw2-grid">
      <div className="col">{body ? <div className="card"><div className="ch"><b>{body.head}</b>{nth}<span className="sp" /><span>{t(AD.compareHint)}</span></div>{body.d}{body.acts.d}</div> : doneCard(false)}</div>
      <div className="col">
        <div className="card"><div className="ch"><b>{t(AD.queueTitle)}</b><span className="sp" /><span>{t(AD.topDown)}</span></div><div className="lbody">{queueRows(false)}</div></div>
        {metChips}
        <div className="card"><div className="ch"><b>{t(AD.addedAsIs)}</b><span className="sp" /><a {...go(() => nav("/app/contacts"))}>{t(AD.viewNetwork)}<I n="right" /></a></div>
          <p className="nw2-s">{t(AD.stopAnytime)}</p>
          <div className="nw2-keys"><span><kbd>Enter</kbd>{t(AD.keyConfirm)}</span><span><kbd>J</kbd>{t(AD.keyNext)}</span><span><kbd>S</kbd>{t(AD.keySkip)}</span></div></div>
      </div>
    </div>
  </>;
  const mobile = <>
    <BackM label={t(AD.readTitle)} onClick={onList} />
    <HdM title={t(AD.confirmTitle)} tag={tag} when={date ? t(AD.batchOf, { date }) : undefined} sub={t(AD.savesNow)} nums={nums(true)} />
    {body ? <div className="card"><div className="ch"><b>{body.head}</b><span className="sp" />{nth}</div>{body.m}{body.acts.m}</div> : doneCard(true)}
    <div className="card mw-list"><div className="ch"><b>{t(AD.queueTitle)}</b><span className="sp" /><span>{t(AD.topDown)}</span></div>{queueRows(true)}</div>
    {metChips}
    <div className="card"><div className="ch"><b>{t(AD.addedAsIs)}</b><span className="sp" /><a {...go(() => nav("/app/contacts"))}>{t(AD.viewNetwork)}<I n="right" /></a></div><p className="mw-p s">{t(AD.stopAnytime)}</p></div>
  </>;
  const bar = <div className="mw-actbar"><div className="bts auto"><span className="btnS" {...go(onLater)}>{t(AD.stopHere)}</span>{body?.primaryM ?? null}</div></div>;
  return shell(main, mobile, bar);
}

/** 読み取った内容を見る・直す：同旧页 FieldEditor 的规则（setManualDraftField 等）；地域不在这里问（用户 11-29：不出现「地域」）。 */
function FieldEditor({ card, actions, t, language, m }: { card: ScanCardView; actions: ScanBatchActions; t: NsTextFn; language: OrbitLanguage; m: boolean }) {
  const draft = card.draft!;
  const set = (next: IngestV2CardDraft) => actions.setDraft(card.cardId, next);
  // 正反面的地区互相冲突时不再问：清空这个推测（保存时不写地区）。
  useEffect(() => { if (draft.region?.conflicted) set(setDraftRegion(draft, { countryCode: null, city: null })); }, [draft.region?.conflicted]); // eslint-disable-line react-hooks/exhaustive-deps
  const flagged = new Set(card.flagged);
  const fld = (f: IngestV2Field) => <div key={f} className="fld"><label>{t(FIELD[f])}{flagged.has(f) ? <span className="req">{t(AD.stGuess)}</span> : null}</label><NsInput value={draft.fields[f]} onChange={(v) => set(setManualDraftField(draft, f, v))} label={t(FIELD[f])} /></div>;
  const choice = (label: NsText, options: { key: string; label: string; pick: () => void }[], clear: () => void) => (
    <div className="fld"><label>{t(label)}<span className="req">{t(AD.pickOne)}</span></label><div className={m ? "mw-choice" : "nw2-chips"}>{options.map((o) => <span key={o.key} className={m ? "mw-chip" : "nw2-chip"} {...go(o.pick)}>{o.label}</span>)}<span className={m ? "mw-chip" : "nw2-chip"} {...go(clear)}>{t(AD.clear)}</span></div></div>
  );
  const fields = INGEST_V2_FIELDS.filter((f) => f !== "address" || draft.fields.address.trim());
  return (
    <div className={m ? "mw-form" : undefined} style={m ? undefined : { display: "grid", gap: 12 }}>
      {fields.map(fld)}
      {draft.industry?.conflicted ? choice(addBatchCopy.fieldIndustry, industryCandidates(card.card).map((p) => ({ key: `${p.primaryIndustryId}/${p.secondaryIndustryId ?? ""}`, label: industryLabel(p, language), pick: () => set(setDraftIndustry(draft, p)) })), () => set(setDraftIndustry(draft, { primaryIndustryId: null, secondaryIndustryId: null }))) : null}
      {draft.seniority?.conflicted ? choice(addBatchCopy.fieldSeniority, seniorityCandidates(card.card).map((l) => ({ key: l, label: seniorityLevelLabel(l, language), pick: () => set(setDraftSeniority(draft, l)) })), () => set(setDraftSeniority(draft, null))) : null}
      <div className="fld"><label>{t(AD.memo)}</label><NsTextArea value={draft.fields.notes} onChange={(v) => set(setManualDraftNotes(draft, v))} label={t(AD.memo)} /></div>
    </div>
  );
}
function industryLabel(p: { primaryIndustryId: string; secondaryIndustryId: string | null }, language: OrbitLanguage): string {
  const a = INDUSTRY_CATALOG.find((x) => x.id === p.primaryIndustryId);
  const b = isIndustryIdCode(p.primaryIndustryId) ? listSecondaryIndustries(p.primaryIndustryId).find((x) => x.id === p.secondaryIndustryId) : undefined;
  return [a ? a.labels[language] : p.primaryIndustryId, b ? b.labels[language] : null].filter(Boolean).join(" › ");
}

function DonePanel({ view, t, nav, back, shell, fixture }: { view: ScanBatchView; t: NsTextFn; nav: (href: string) => void; back: string; shell: Shell; fixture?: NsScanBatchFixture }) {
  const added = view.counts.created + view.counts.merged;
  const date = view.createdAt ? md(view.createdAt) : "";
  const sub = date ? t(AD.doneSub, { n: view.cards.length, date }) : "";
  const nums: Num[] = [{ label: t(AD.newAdded), value: String(view.counts.created), unit: t(AD.peopleUnit) }, { label: t(AD.merged), value: String(view.counts.merged), unit: t(AD.peopleUnit) }, { label: t(AD.unreadable), value: String(view.counts.unreadable), unit: t(AD.cardsUnit) }];
  const ev = view.events.find((e) => view.writtenEventIds.includes(e.eventId));
  const note = [ev ? t(AD.metAll, { event: `${ev.title}（${md(ev.startsAt)}）` }) : "", t(AD.laterFill)].filter(Boolean).join(" · ");
  const d = view.density;
  const rows: [string, number][] | null = d ? [[t(AD.d3), d[3]], [t(AD.d2), d[2]], [t(AD.d1), d[1]]] : null;
  const planTitle = fixture?.planCount ? `${t(AD.nextPlan)} · ${fixture.planCount}${t(AD.peopleUnit)}` : t(AD.nextPlan);
  const planSub = t(view.completed ? AD.nextPlanSub : AD.nextPlanPending);
  const plan = () => nav(planTaskSegmentHref("web"));
  const retake = () => nav("/app/contacts/new/scan");
  const tag = <span className="ptag offer">{t(AD.done)}</span>;
  const main = <>
    <Back href={back} label={t(AD.network)} />
    <Hd3 title={t(AD.doneTitle, { n: added })} tag={tag} sub={sub} nums={nums} />
    <div className="nw2-grid">
      <div className="col"><div className="card"><div className="ch"><b>{t(AD.density)}</b><span className="sp" /></div>{rows ? <Sbars rows={rows} /> : null}
        <p className="nw2-s" style={{ marginTop: 8 }}>{note}</p>
        <div className="nw2-acts"><span className="sp" /><span className="btn3" {...go(retake)} data-done-more=""><I n="scan" />{t(AD.scanMore)}</span><span className="btn3 p" {...go(() => nav("/app/contacts"))} data-done-network="">{t(AD.viewNetwork)}</span></div></div></div>
      <div className="col"><div className="card"><div className="ch"><b>{t(AD.nextTitle)}</b><span className="sp" /></div>
        <div className="nw2-nx"><span className="ai"><I n="flag" /></span><div><b>{planTitle}</b><span>{planSub}</span></div>{view.completed || fixture ? <span className="nw2-go" {...go(plan)}>{t(AD.viewPlan)}<I n="right" /></span> : null}</div>
        {view.counts.unreadable ? <div className="nw2-nx"><span className="ai"><I n="scan" /></span><div><b>{t(AD.nextFailed)}</b><span>{t(AD.nextFailedSub)}</span></div><span className="btn3 xs" {...go(retake)}>{t(AD.retake)}</span></div> : null}
      </div></div>
    </div>
  </>;
  const mobile = <>
    <BackM href={back} label={t(AD.network)} />
    <HdM title={t(AD.doneTitleM, { n: added })} tag={tag} when={sub} nums={nums} />
    <div className="card"><div className="ch"><b>{t(AD.density)}</b><span className="sp" /></div><div className="mw-stack">{rows ? <Hb rows={rows} /> : null}<p className="mw-p s">{note}</p></div></div>
    <div className="card mw-list"><div className="ch"><b>{t(AD.nextTitle)}</b><span className="sp" /></div>
      <Nx i="flag" title={planTitle} sub={planSub} onClick={view.completed || fixture ? plan : undefined} />
      {view.counts.unreadable ? <Nx i="scan" title={t(AD.nextFailed)} sub={t(AD.nextFailedSub)} right={<span className="btn3 xs" {...go(retake)}>{t(AD.retake)}</span>} /> : null}</div>
  </>;
  const bar = <div className="mw-actbar"><div className="bts"><span className="btnS" {...go(retake)}><I n="scan" />{t(AD.scanMore)}</span><span className="btnP" {...go(() => nav("/app/contacts"))}>{t(AD.viewNetwork)}</span></div></div>;
  return shell(main, mobile, bar, 400);
}

