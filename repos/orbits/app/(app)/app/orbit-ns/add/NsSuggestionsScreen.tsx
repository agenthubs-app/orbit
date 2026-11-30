"use client";

// 更新の提案（/app/profile/suggestions）· 新风格 NSW4-C。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html E1「更新の提案 · 空」/ E2「更新の提案 · 少し（2 件）」（左栏 設定 高亮）
//   手机 network-detail-mobile.html 同名画板（E1 底部胶囊不高亮；E2 底部操作条）。
// 数据与动作与旧页 SuggestionsPage 相同（SuggestionsApi / SuggestionsModel）：读 /api/profile/update-suggestions + /api/profile；
// 见送る / 採用 只在本页记着，「選んだ n項目を反映」= applyConfirmedSelection（PUT /api/profile + 逐条 accept / dismiss）；
// 「テキストから下書きを作る」= 现有提取接口（用户点了才调）。
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";

import type { ProfilePayload } from "../../../../../features/profile/contract";
import type { ProfileDocumentExtractionKind } from "../../../../../features/profile/extraction-contract";
import { applyConfirmedSelection, extractProfileText, readSuggestionProfile, readSuggestions } from "../../orbit-2026/account/SuggestionsApi";
import { suggestionFieldLabel, suggestionSourceLabel } from "../../orbit-2026/account/SuggestionsCopy";
import { buildExtractionCard, buildLiveCards, selectCard, setDecision, type SuggestionCard, type SuggestionDecision, type SuggestionSource, type SuggestionValue } from "../../orbit-2026/account/SuggestionsModel";
import { useOrbitLanguage } from "../../orbit-language-context";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg, type NsText } from "../ns-ui";
import { go, off, NsModal, NsSelect, NsTextArea, useMobile } from "../overlays/ns-overlay";
import { AD } from "./add-copy";
import { Back, BackM, H, TopM, md } from "./add-parts";
import { Av, useNsSelfSeed } from "../ns-avatar";

export interface NsSgRow { id: string; label: string; old: string; next: string; decision: SuggestionDecision }
export interface NsSgCard { id: string; initial: string; who: string; sub: string; self: boolean; source: SuggestionSource; sourceLabel: string; icon: string; when: string; why: string; rows: NsSgRow[] }
/** 门禁 / 预览：设计稿的提案卡（只在本页记选择，不写库）。 */
export interface NsSuggestionsFixture { cards: NsSgCard[] }

const ICON: Record<SuggestionSource, string> = { "business-card": "card", resume: "note", chat: "sparkle", contact: "user", activity: "calendar" };
const WHEN: Record<SuggestionSource, NsText> = { "business-card": AD.sgScanned, resume: AD.sgUploaded, chat: AD.sgTalked, contact: AD.sgNoted, activity: AD.sgNoted };
/** 右列「提案の出どころ」一直列这三种（设计稿）；别的来源有提案时接在后面。 */
const RAIL_SOURCES: readonly SuggestionSource[] = ["business-card", "resume", "chat"];
/** 空状态里的三行「サンプル」（设计稿 E1：新提案长什么样；标着サンプル，不是你的数据）。 */
const SAMPLES: readonly [NsText, NsText][] = [
  [{ ja: "鈴木 大輔 · 役職", zh: "鈴木 大輔 · 职位", en: "鈴木 大輔 · Title" }, { ja: "DX 推進室 課長 → DX 推進室 室長 · 新しい名刺", zh: "DX 推进室 科长 → DX 推进室 室长 · 新名片", en: "Manager, DX Office → Head of DX Office · new card" }],
  [{ ja: "伊藤 直子 · 会社", zh: "伊藤 直子 · 公司", en: "伊藤 直子 · Company" }, { ja: "ハルモニア → ハルモニア・ホールディングス · 新しい名刺", zh: "ハルモニア → ハルモニア・ホールディングス · 新名片", en: "ハルモニア → ハルモニア・ホールディングス · new card" }],
  [{ ja: "加藤 健太 · 役職", zh: "加藤 健太 · 职位", en: "加藤 健太 · Title" }, { ja: "営業本部長 → 執行役員 営業本部長 · iOrbit との会話", zh: "销售本部长 → 执行董事兼销售本部长 · iOrbit 对话", en: "Head of Sales → Executive Officer & Head of Sales · iOrbit chat" }],
];

function show(value: SuggestionValue, empty: string): string {
  const s = Array.isArray(value) ? value.join(" · ") : String(value);
  return s.trim() || empty;
}

export function NsSuggestionsScreen({ fixture }: { fixture?: NsSuggestionsFixture }) {
  const t = useNsText();
  const { language, preserveHref } = useOrbitLanguage();
  const router = useRouter();
  const mobileView = useMobile();
  const [cards, setCards] = useState<SuggestionCard[]>([]);
  const [profile, setProfile] = useState<ProfilePayload | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(fixture ? "ready" : "loading");
  const [fxDecisions, setFxDecisions] = useState<Record<string, SuggestionDecision>>({});
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [message, setMessage] = useState<NsMsg | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [kind, setKind] = useState<ProfileDocumentExtractionKind>("resume");
  const [text, setText] = useState("");
  const [extractError, setExtractError] = useState<NsMsg | null>(null);

  const load = useCallback(async () => {
    if (fixture) return;
    setStatus("loading"); setBlocked(false);
    try {
      const [s, p] = await Promise.all([readSuggestions(language), readSuggestionProfile()]);
      setCards(buildLiveCards(s)); setProfile(p); setStatus("ready"); setMessage(null);
    } catch { setStatus("failed"); }
  }, [language, fixture]);
  useEffect(() => { void load(); }, [load]);

  const selfName = profile?.profile?.displayName ?? "";
  const unknown = t({ ja: "未設定", zh: "未填写", en: "Not set" });
  const views: NsSgCard[] = fixture
    ? fixture.cards.map((c) => ({ ...c, rows: c.rows.map((r) => ({ ...r, decision: fxDecisions[r.id] ?? r.decision })) }))
    : cards.map((c) => ({
      id: c.id, initial: selfName.trim()[0] ?? "·", who: t(AD.sgYou), sub: selfName, self: true, source: c.source, sourceLabel: suggestionSourceLabel(c.source, language), icon: ICON[c.source],
      when: t(WHEN[c.source], { date: md(c.createdAt.length === 10 ? `${c.createdAt}T12:00:00Z` : c.createdAt) }),
      why: [...new Set(c.rows.map((r) => r.rationale).filter(Boolean))].join(" · "),
      rows: c.rows.map((r) => ({ id: r.id, label: suggestionFieldLabel(r.field, language), old: show(r.currentValue, unknown), next: show(r.suggestedValue, unknown), decision: r.decision })),
    }));
  const all = views.flatMap((c) => c.rows);
  const yes = all.filter((r) => r.decision === "yes").length;
  const no = all.filter((r) => r.decision === "no").length;
  const decide = (cardId: string, rowId: string, d: SuggestionDecision) => (fixture ? setFxDecisions((x) => ({ ...x, [rowId]: d })) : setCards((x) => setDecision(x, cardId, rowId, d)));
  const acceptAll = (cardId: string) => (fixture ? setFxDecisions((x) => ({ ...x, ...Object.fromEntries((views.find((c) => c.id === cardId)?.rows ?? []).map((r) => [r.id, "yes" as const])) })) : setCards((x) => selectCard(x, cardId)));
  const skipAll = () => (fixture ? setFxDecisions(Object.fromEntries(all.map((r) => [r.id, "no" as const]))) : setCards((x) => x.map((c) => ({ ...c, rows: c.rows.map((r) => ({ ...r, decision: "no" as const })) }))));
  const decided = yes + no > 0;
  const apply = async () => {
    if (!decided || busy || blocked || fixture) return;
    setBusy(true); setMessage(null);
    try {
      const r = await applyConfirmedSelection(cards);
      if (r.decisionFailures.length) { setMessage(AD.sgPartial); setBlocked(true); }
      else { setCards((x) => x.flatMap((c) => { const rows = c.rows.filter((row) => row.decision === "pending"); return rows.length ? [{ ...c, rows }] : []; })); setMessage(r.applied ? AD.sgSaved : AD.sgDismissed); }
    } catch (e) { setMessage(e instanceof Error && e.message.includes("Conflicting") ? AD.sgConflict : AD.sgFailed); } finally { setBusy(false); }
  };
  const extract = async () => {
    if (!profile?.profile || !text.trim() || busy) return;
    setBusy(true); setExtractError(null);
    try {
      const draft = await extractProfileText(kind, text.trim());
      const card = draft ? buildExtractionCard(draft, profile.profile) : null;
      if (!card) { setExtractError(AD.sgNoFields); return; }
      setCards((x) => [card, ...x.filter((c) => c.id !== card.id)]); setText(""); setExtracting(false);
    } catch { setExtractError(AD.sgFailed); } finally { setBusy(false); }
  };
  const scan = () => router.push(preserveHref("/app/contacts/new/scan"));
  const counts = (s: SuggestionSource) => views.filter((c) => c.source === s).length;
  const railSources = [...RAIL_SOURCES, ...(["contact", "activity"] as const).filter((s) => counts(s))];
  const head = views.length ? t(AD.sgHead, { c: views.length, r: all.length }) : t(AD.sgIntro);
  const tally = t(AD.sgTally, { y: yes, n: no, p: all.length - yes - no });
  const applyLabel = t(AD.sgApply, { n: yes });
  const msg = (m: boolean) => (message ? <p className={m ? "mw-p s" : "nw2-s"} role={message === AD.sgSaved || message === AD.sgDismissed ? "status" : "alert"}>{t(message)}{blocked ? <> <span className="btn3 xs" {...go(() => void load())}>{t(AD.retryLoad)}</span></> : null}</p> : null);
  const yn = (c: NsSgCard, r: NsSgRow, cls: string) => <span className={cls}>{(["no", "yes"] as const).map((k) => <span key={k} className={r.decision === k ? "on" : ""} {...go(() => decide(c.id, r.id, r.decision === k ? "pending" : k), busy || blocked)}>{t(k === "no" ? AD.sgSkip : AD.sgAccept)}</span>)}</span>;
  const back = "/app/profile";

  const selfSeed = useNsSelfSeed();
  const rail = <div className="col">
    <div className="card"><div className="ch"><b>{t(AD.sgRule)}</b><span className="sp" /></div><p className="nw2-s">{t(AD.sgRuleBody)}</p></div>
    <div className="card"><div className="ch"><b>{t(AD.sgSources)}</b><span className="sp" /></div>
      <div className="nw2-leg">{railSources.map((s) => <span key={s} style={{ "--c": "var(--acc)" } as CSSProperties}>{suggestionSourceLabel(s, language)} <b>{counts(s)}</b></span>)}</div>
      <p className="nw2-s" style={{ marginTop: 10 }}>{t(AD.sgChatNote)}</p></div>
  </div>;
  const emptyActsD = <div className="nw2-acts"><span className="btn3" {...go(() => setExtracting(true), fixture !== undefined)}><I n="note" />{t(AD.sgFromText)}</span><span className="btn3 p" {...go(scan)}><I n="scan" />{t(AD.sgScan)}</span></div>;
  const sgcD = (c: NsSgCard) => <div key={c.id} className="card"><div className="nw2-sgc">
    <div className="nw2-sgh"><Av cls={`avM m${c.self ? " self" : ""}`} t={c.initial} seed={c.self ? selfSeed : null} /><div className="tx"><b>{c.who}</b><span>{c.sub}</span></div><span className="chipS"><I n={c.icon} />{c.sourceLabel}</span><span className="d">{c.when}</span><span className="btn3 xs" {...go(() => acceptAll(c.id), busy || blocked)}>{t(AD.sgAcceptAll)}</span></div>
    {c.rows.map((r) => <div key={r.id} className={`nw2-sgr${r.decision === "no" ? " no" : ""}`}><span>{r.label}</span><s>{r.old}</s><I n="right" /><span>{r.next}</span>{yn(c, r, "seg3 xs nw2-yn")}</div>)}
    {c.why ? <div className="nw2-sgb"><I n="flag" />{t(AD.sgBasis, { why: c.why })}</div> : null}
  </div></div>;
  const sgcM = (c: NsSgCard) => <div key={c.id} className="card mw-list mw-sg">
    <div className="mw-row"><Av cls={`avM m${c.self ? " self" : ""}`} t={c.initial} seed={c.self ? selfSeed : null} /><div className="m"><b>{c.who} <span>{c.sub}</span></b><div className="s"><span>{c.sourceLabel} · {c.when}</span></div></div><span className="btn3 xs" {...go(() => acceptAll(c.id), busy || blocked)}>{t(AD.sgAcceptAll)}</span></div>
    {c.rows.map((r) => <div key={r.id} className={`it${r.decision === "no" ? " no" : ""}`}><div className="hd"><b>{r.label}</b><span className="sp" />{yn(c, r, "seg3 xs")}</div><div className="nv">{r.next}</div><div className="ov">{t(AD.sgBefore, { v: r.old === t(AD.sgNoneP) || r.old === "—" ? t(AD.sgNone) : r.old })}</div></div>)}
    {c.why ? <div className="mw-note"><I n="flag" /><span>{t(AD.sgBasis, { why: c.why })}</span></div> : null}
  </div>;

  let main: ReactNode; let mobile: ReactNode; let bar: ReactNode = null;
  const headD = <><Back href={back} label={t(AD.profile)} /><H title={t(AD.sgTitle)} sub={head} /></>;
  const headM = <><BackM href={back} label={t(AD.profile)} /><TopM title={t(AD.sgTitle)} sub={head} /></>;
  if (status !== "ready") {
    const line = status === "failed" ? <p role="alert">{t(AD.sgFailed)} <span className="btn3 xs" {...go(() => void load())}>{t(AD.retryLoad)}</span></p> : <p role="status">{t(AD.sgLoading)}</p>;
    main = <>{headD}<div className="nw2-s">{line}</div></>;
    mobile = <>{headM}<div className="mw-p s">{line}</div></>;
  } else if (!views.length) {
    main = <>{headD}{msg(false)}<div className="nw2-grid"><div className="col"><div className="card nw2-empty"><div className="none2"><I n="refresh" /><b>{t(AD.sgEmpty)}</b>
      <div className="nw3-smp">{SAMPLES.map(([n, c], k) => <div key={k}><Av cls="avM m" t={t(n).trim()[0]} /><div className="m"><b>{t(n)}</b><span>{t(c)}</span></div><span className="ptag ask">{t(AD.sgSample)}</span></div>)}</div>
      <span>{t(AD.sgEmptyNote)}</span>{emptyActsD}</div></div></div>{rail}</div></>;
    mobile = <>{headM}{msg(true)}<div className="card mw-list mw-empty"><span className="mw-ic"><I n="refresh" /></span><b>{t(AD.sgEmpty)}</b>
      <div className="mw-smp" style={{ justifySelf: "stretch", textAlign: "left" }}>{SAMPLES.map(([n, c], k) => <div key={k} className="mw-row"><Av cls="avM m" t={t(n).trim()[0]} /><div className="m"><b>{t(n)}</b><div className="s"><span>{t(c)}</span></div></div><span className="r"><span className="ptag ask">{t(AD.sgSample)}</span></span></div>)}</div>
      <span>{t(AD.sgEmptyNote)}</span>
      <div className="mw-btns"><span className="btnS" {...go(() => setExtracting(true), fixture !== undefined)}><I n="note" />{t(AD.sgFromTextM)}</span><span className="btnP" {...go(scan)}><I n="scan" />{t(AD.scanCards)}</span></div></div></>;
  } else {
    const pips = (cls: string) => <span className={cls}>{all.map((r) => <i key={r.id} className={r.decision !== "pending" ? "on" : ""} />)}</span>;
    main = <>{headD}
      <div className="nw2-tabs">{pips("nw3-pips")}<span className="nw2-cnt">{tally}</span><span className="sp" /><span className="btn3" {...go(skipAll, busy || blocked)}>{t(AD.sgSkipAll)}</span><span className="btn3 p" {...go(() => void apply(), !decided || busy || blocked)} style={off(!fixture && (!decided || busy || blocked))}>{applyLabel}</span></div>
      {msg(false)}
      <div className="nw2-grid"><div className="col">{views.map(sgcD)}</div>{rail}</div></>;
    mobile = <>{headM}<div className="mw-prog">{pips("mw-pips")}<span>{tally}</span></div>{msg(true)}{views.map(sgcM)}</>;
    bar = <div className="mw-actbar"><div className="bts auto"><span className="btnS" {...go(skipAll, busy || blocked)}>{t(AD.sgSkipAll)}</span><span className="btnP" {...go(() => void apply(), !decided || busy || blocked)} style={off(!fixture && (!decided || busy || blocked))}>{applyLabel}</span></div></div>;
  }
  const modal = extracting ? <NsModal title={t(AD.sgFromText)} onClose={() => setExtracting(false)} busy={busy} foot={<><span className="sp" /><span className="btn3" {...go(() => setExtracting(false), busy)}>{t(AD.cancel)}</span><span className="btn3 p" {...go(() => void extract(), busy || !text.trim())} style={off(busy || !text.trim())}>{t(AD.sgMake)}</span></>}>
    <div className="fld"><label>{t(AD.sgTextKind)}</label><NsSelect text={suggestionSourceLabel(kind, language)} value={kind} onChange={(v) => setKind(v as ProfileDocumentExtractionKind)} label={t(AD.sgTextKind)}><option value="resume">{suggestionSourceLabel("resume", language)}</option><option value="business-card">{suggestionSourceLabel("business-card", language)}</option></NsSelect></div>
    <div className="fld"><label>{t(AD.sgText)}</label><NsTextArea value={text} onChange={setText} label={t(AD.sgText)} placeholder={t(AD.sgTextPh)} style={{ minHeight: 160 }} /></div>
    {extractError ? <p className="nw2-s" role="alert">{t(extractError)}</p> : null}
  </NsModal> : null;
  return <NsShell active="settings" rootClass="ns-x-network ns-x-mwn2" mainStyle={{ "--rcol": "340px" } as CSSProperties} mobileTop={false} mobileBare={Boolean(bar)}
    main={<>{main}{mobileView ? null : modal}</>} mobile={<>{mobile}{mobileView ? modal : null}</>} mobileOverlay={bar} />;
}

