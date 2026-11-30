"use client";

// 評価（NSW4-D）← 现有接口（与旧 評価 页签同一组读写，行为不变）：
//   GET /api/events/assessments（调べたイベント）· /availability（URL / 海报读取可用、本月余量）·
//   POST /api/events/assessments（url / poster / text / manual）+ 2 秒轮询 · PATCH（needs_input 补 3 项，按规则重算）·
//   POST …/posters（海报上传）· …/add-to-plan · …/dismiss。页头读 参加イベント 同一份缓存（going-live.ts）。
// 读取 URL / 海报 / 本文会调用付费 AI：只在用户点「調べる」「画像を選ぶ」「この内容で調べる」时发出（同旧页）。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { EVENT_AREA_ONLINE, EVENT_PRICE_FREE } from "../../../../../../shared/compute/event-score-input";
import type { EventAssessmentAvailability, EventAssessmentContract, EventAssessmentCreateInput, EventAssessmentFacts } from "../../../../../../shared/contract/event-assessment";
import type { MyEventsResponse } from "../../../../../../shared/contract/events-mine";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { eventAssessmentLimitText } from "../../../orbit-2026/copy/ai-monthly-limit";
import { eventsCopy as EC } from "../../../orbit-2026/copy/events";
import { eventsApi, newIdempotencyKey, pollAssessment } from "../../../orbit-2026/events/events-api";
import { orderAssessed, isShownInGrid } from "../../../orbit-2026/events/events-model";
import { peopleText, relevanceRows, type RelevanceTone } from "../../../orbit-2026/events/Relevance";
import { NS_LIST_SEP, nsText, type NsMsg } from "../../ns-text";
import { nsDay, nsWhen } from "../events-live";
import { GX } from "./going-copy";
import { headOf, nsMonthDay, useNsEventsMine, useNsNow } from "./going-live";
import type { NsAssessFill, NsAssessPanel, NsAssessRow, NsAssessVM } from "./going-vm";

const TOKYO = 9 * 3_600_000;
const md = (iso: string | null | undefined) => { const p = nsMonthDay(iso); return p ? `${p.m}/${p.d}` : ""; };
const hm = (iso: string | null | undefined) => { const ms = Date.parse(iso ?? ""); if (!Number.isFinite(ms)) return ""; const t = new Date(ms + TOKYO); return `${t.getUTCHours()}:${String(t.getUTCMinutes()).padStart(2, "0")}`; };
const hostOf = (url: string | null | undefined) => { try { return url ? new URL(url).host.replace(/^www\./u, "") : ""; } catch { return ""; } };
const priceText = (price: string | undefined, lang: OrbitLanguage) => (price === EVENT_PRICE_FREE ? nsText(GX.free, lang) : price ?? "");
const placeText = (f: EventAssessmentFacts, lang: OrbitLanguage) => f.venue ?? (f.area === EVENT_AREA_ONLINE ? nsText(GX.online, lang) : f.area) ?? "";
const TONE_ICON: Record<RelevanceTone, string> = { lav: "users", teal: "hand", blue: "target", warn: "wallet" };
const clashOf = (item: EventAssessmentContract) => (item.cautions ?? []).some((c) => c.kind === "calendar");

function rowOf(item: EventAssessmentContract, lang: OrbitLanguage): NsAssessRow {
  const f = item.facts;
  const p = nsMonthDay(f.startsAt);
  const r = item.relevance;
  const parts: string[] = [];
  let tag: NsAssessRow["tag"] = null;
  if (item.status === "reading") tag = { k: "plain", l: GX.reading };
  else if (item.userDecision === "dismissed") tag = { k: "plain", l: EC.dismissed };
  else if (clashOf(item)) tag = { k: "ask", l: GX.plan };
  else if (r?.people.length) tag = { k: "goal", l: r.people[0]!.label };
  else if (r?.topic?.labels.length) tag = { k: "goal", l: GX.theme };
  if (clashOf(item)) parts.push(nsText(GX.clash, lang));
  else {
    for (const person of r?.people ?? []) parts.push(peopleText(person, lang));
    if (r?.topic?.labels.length) parts.push(nsText(GX.topicNear, lang));
    for (const w of r?.warnings ?? []) parts.push(nsText(w.kind === "budget" ? EC.relBudgetChip : EC.relTravelChip, lang));
  }
  const mm = parts.length ? parts.slice(0, 3).join(" · ") : null;
  const place = placeText(f, lang);
  const sub = [f.startsAt ? nsWhen(f.startsAt, null, lang) : null, place || null, f.price ? priceText(f.price, lang) : null].filter(Boolean).join(" · ");
  const subM = [f.startsAt ? nsDay(f.startsAt, lang) : null, place || null, parts[0] ?? null].filter(Boolean).join(" · ");
  const src = item.sourceKind === "poster" ? { icon: "image", label: GX.fromPoster as NsMsg } : item.sourceKind === "manual" ? { icon: "pen", label: GX.typedIn as NsMsg }
    : item.sourceKind === "text" ? { icon: "note", label: (hostOf(f.url) || GX.pastedText) as NsMsg } : { icon: "link", label: (hostOf(f.url) || item.sourceLabel || "") as NsMsg };
  return {
    id: item.id, month: p?.m ?? null, day: p?.d ?? null, title: f.title ?? item.sourceLabel ?? f.url ?? "", sub, subM, tag, mm,
    source: { ...src, when: { t: GX.checkedOn, p: { d: md(item.createdAt) } } },
  };
}

function resultOf(item: EventAssessmentContract, lang: OrbitLanguage): NsAssessPanel {
  const f = item.facts;
  const p = nsMonthDay(f.startsAt);
  const d = md(item.assessedAt ?? item.createdAt);
  const src: NsMsg = item.sourceKind === "poster" ? { t: GX.readPoster, p: { d } } : item.sourceKind === "manual" ? { t: GX.readTyped, p: { d } }
    : { t: GX.readFrom, p: { v: hostOf(f.url) || item.sourceLabel || nsText(GX.pastedText, lang), d } };
  const kv: Extract<NsAssessPanel, { kind: "result" }>["kv"] = [];
  if (f.startsAt) kv.push({ l: GX.kWhen, v: `${nsWhen(f.startsAt, null, lang)}${f.endsAt ? `–${hm(f.endsAt)}` : ""}`, r: clashOf(item) ? GX.clash : null });
  const place = placeText(f, lang);
  if (place) kv.push({ l: GX.kWhere, v: place });
  if (f.price) kv.push({ l: GX.kFee, v: priceText(f.price, lang) });
  if (f.speakers?.length) kv.push({ l: GX.kTalk, v: nsText(GX.speakersN, lang, { n: f.speakers.length }), desktopOnly: true });
  const rel = relevanceRows(item.relevance, lang).slice(0, 3).map((row) => ({ icon: TONE_ICON[row.tone], main: row.main, basis: row.basis, warn: row.tone === "warn" }));
  const missing = item.missingFields.map((k) => GX.fieldLabels[k]).filter(Boolean).map((label) => nsText(label!, lang));
  return {
    kind: "result", id: item.id, src, url: f.url ?? null, month: p?.m ?? null, day: p?.d ?? null, title: f.title ?? item.sourceLabel ?? "", org: f.organizer ?? null,
    kv, rel, note: missing.length ? { t: GX.missing, p: { v: missing.join(nsText(NS_LIST_SEP, lang)) } } : null,
    decision: item.userDecision ?? null,
  };
}

/** needs_input（海报读到一部分）/ 手入力 的 3 项表单初值。 */
export function fillOf(item: EventAssessmentContract | null, lang: OrbitLanguage): NsAssessFill {
  const f = item?.facts ?? {};
  const b = item?.factBasis ?? {};
  const local = (() => { const ms = Date.parse(f.startsAt ?? ""); if (!Number.isFinite(ms)) return ""; return new Date(ms + TOKYO).toISOString().slice(0, 16); })();
  const state = (key: "startsAt" | "venue" | "price") => (b[key] === "guessed" ? "guessed" as const : item && !f[key] ? "missing" as const : undefined);
  return {
    id: item?.id ?? null, poster: item?.posterAssetIds?.[0] ? `/api/events/assessments/posters/${encodeURIComponent(item.posterAssetIds[0])}` : null, blurry: item?.readIssue === "blurry",
    title: f.title ?? "", organizer: f.organizer ?? "", when: local, whenText: f.startsAt ? nsWhen(f.startsAt, null, lang) : "",
    venue: f.venue ?? "", fee: f.price === EVENT_PRICE_FREE ? "free" : f.price ? "paid" : item ? "unknown" : null, amount: f.price && f.price !== EVENT_PRICE_FREE ? f.price.replace(/[^\d]/gu, "") : "",
    basis: { ...(b.organizer === "guessed" ? { organizer: "guessed" as const } : {}), startsAt: state("startsAt"), venue: state("venue"), price: state("price") }, whenHint: null,
  };
}

type Flow = { kind: "reading"; id: string; host: string; step: 0 | 1 | 2 } | { kind: "posterUpload" } | null;

export interface NsAssessActions {
  setUrl: (v: string) => void;
  submitUrl: () => void;
  files: (list: FileList | File[]) => void;
  select: (id: string) => void;
  dismiss: (id: string) => void;
  addToPlan: (id: string) => void;
  tryOther: () => void;
  /** 手入力（3 项）/ 补项弹窗。 */
  openManual: () => void;
  closeFill: () => void;
  saveFill: (fill: NsAssessFill) => void;
  /** 本文を貼り付ける（打开 / 关闭 / 提交）。 */
  paste: { open: boolean; show: () => void; hide: () => void; submit: (text: string) => void };
  /** 失败页「ページ内のイベント」的一条。 */
  assessCandidate: (url: string | null) => void;
  toast: NsMsg | null;
}

export function useNsAssessLive(): { vm: NsAssessVM | null; actions: NsAssessActions } {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const { upcoming, past, loading } = useNsEventsMine();
  const nowMs = useNsNow();
  const [items, setItems] = useState<EventAssessmentContract[] | null>(null);
  const [avail, setAvail] = useState<EventAssessmentAvailability | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [flow, setFlow] = useState<Flow>(null);
  const [fill, setFill] = useState<NsAssessFill | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<NsMsg | null>(null);
  const abort = useRef<AbortController | null>(null);

  const say = useCallback((msg: NsMsg) => { setToast(msg); window.setTimeout(() => setToast((v) => (v === msg ? null : v)), 3000); }, []);
  const load = useCallback(async () => {
    const [list, a] = await Promise.all([eventsApi.list(), eventsApi.availability()]);
    setItems(list.ok ? list.data : []);
    if (a.ok) setAvail(a.data);
  }, []);
  useEffect(() => { void load(); return () => abort.current?.abort(); }, [load]);
  // 初次打开 = 一起来的 `?url=`（探す 的「URL で評価」带过来）只填进框里，不自动读取（读取 = 付费 AI，用户点「調べる」才发出）。
  useEffect(() => { const v = new URLSearchParams(window.location.search).get("url"); if (v) setUrl(v); }, []);

  const replace = useCallback((next: EventAssessmentContract) => setItems((list) => [next, ...(list ?? []).filter((i) => i.id !== next.id)]), []);
  const failToast = (reason: string) => say(reason === "rate_limited" ? EC.rateLimited : EC.genericError);

  const settle = (value: EventAssessmentContract) => {
    replace(value);
    setFlow(null);
    if (value.status === "failed" && (value.failureReason === "login_required" || value.failureReason === "not_event_page")) { setSelected(value.id); return; }
    if (value.status === "needs_input") { setSelected(value.id); setFill(fillOf(value, lang)); return; }
    if (value.status === "failed" && value.failureReason === "quota_exceeded") {
      void eventsApi.availability().then((fresh) => {
        if (fresh.ok) setAvail(fresh.data);
        say((fresh.ok ? eventAssessmentLimitText(lang, fresh.data) : null) ?? EC.genericError);
      });
      return;
    }
    if (value.status === "failed") { say(EC.genericError); return; }
    setSelected(value.id);
  };

  const start = async (input: EventAssessmentCreateInput, host: string) => {
    setBusy(true);
    const created = await eventsApi.create(input);
    setBusy(false);
    if (created.ok === false) { setFlow(null); failToast(created.reason); return; }
    if (created.data.status !== "reading") { settle(created.data); return; }
    replace(created.data);
    setFlow({ kind: "reading", id: created.data.id, host, step: 0 });
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    let step: 0 | 1 | 2 = 0;
    const ticker = window.setInterval(() => { step = Math.min(2, step + 1) as 0 | 1 | 2; setFlow((v) => (v?.kind === "reading" ? { ...v, step } : v)); }, 2500);
    const done = await pollAssessment(created.data.id, replace, controller.signal);
    window.clearInterval(ticker);
    if (!done) { setFlow(null); if (!controller.signal.aborted) say(EC.slow); return; }
    settle(done);
  };

  const actions: NsAssessActions = {
    setUrl,
    submitUrl: () => {
      const value = url.trim();
      if (!/^https?:\/\//u.test(value)) { say(GX.urlHint); return; }
      if (busy || flow?.kind === "reading") return;
      void start({ idempotencyKey: newIdempotencyKey(), sourceKind: "url", url: value }, hostOf(value) || value);
    },
    files: (list) => {
      const files = [...list].slice(0, 3);
      if (!files.length || busy) return;
      setFlow({ kind: "posterUpload" });
      setBusy(true);
      void Promise.all(files.map((f) => eventsApi.uploadPoster(f))).then((ups) => {
        setBusy(false);
        const ids = ups.flatMap((u) => (u.ok ? [u.data.posterAssetId] : []));
        if (!ids.length) { setFlow(null); say(EC.genericError); return; }
        void start({ idempotencyKey: newIdempotencyKey(), posterAssetId: ids[0]!, ...(ids.length > 1 ? { posterAssetIds: ids } : {}), sourceKind: "poster" }, nsText(GX.fromPoster, lang));
      });
    },
    select: (id) => setSelected(id),
    dismiss: (id) => {
      const item = items?.find((i) => i.id === id);
      if (!item || busy) return;
      setBusy(true);
      void eventsApi.dismiss(id).then((r) => { setBusy(false); if (r.ok === false) { failToast(r.reason); return; } replace({ ...item, userDecision: "dismissed" }); });
    },
    addToPlan: (id) => {
      const item = items?.find((i) => i.id === id);
      if (!item || busy) return;
      setBusy(true);
      void eventsApi.addToPlan(id).then((r) => {
        setBusy(false);
        if (r.ok === false) { failToast(r.reason); return; }
        replace({ ...item, userDecision: "added" });
        say(EC.added);
        upcoming.retry();
        void load();
      });
    },
    tryOther: () => { setUrl(""); setSelected(null); setFlow(null); },
    openManual: () => setFill(fillOf(null, lang)),
    closeFill: () => setFill(null),
    saveFill: (form) => {
      const unknown: ("startsAt" | "venue" | "price")[] = [];
      const facts: EventAssessmentFacts = {};
      if (form.title.trim()) facts.title = form.title.trim();
      if (form.organizer.trim()) facts.organizer = form.organizer.trim();
      if (form.when) facts.startsAt = `${form.when.slice(0, 16)}:00+09:00`; else unknown.push("startsAt");
      if (form.venue.trim()) facts.venue = form.venue.trim(); else unknown.push("venue");
      if (form.fee === "free") facts.price = EVENT_PRICE_FREE;
      else if (form.fee === "paid" && form.amount) facts.price = `¥${Number(form.amount).toLocaleString("en-US")}`;
      else unknown.push("price");
      setFill(null);
      if (form.id) {
        setBusy(true);
        void eventsApi.patch(form.id, { facts, unknownFields: unknown }).then((r) => { setBusy(false); if (r.ok === false) { failToast(r.reason); return; } settle(r.data); });
        return;
      }
      void start({ facts, idempotencyKey: newIdempotencyKey(), sourceKind: "manual" }, nsText(GX.typedIn, lang));
    },
    paste: {
      open: pasteOpen, show: () => setPasteOpen(true), hide: () => setPasteOpen(false),
      submit: (text) => {
        if (text.trim().length < 20) return;
        const failed = items?.find((i) => i.id === selected);
        setPasteOpen(false);
        void start({ idempotencyKey: newIdempotencyKey(), sourceKind: "text", text: text.trim(), ...(failed?.facts.url ? { url: failed.facts.url } : {}) }, hostOf(failed?.facts.url) || nsText(GX.pastedText, lang));
      },
    },
    assessCandidate: (candidate) => {
      if (!candidate) { setFill(fillOf(null, lang)); return; }
      setUrl(candidate);
      void start({ idempotencyKey: newIdempotencyKey(), sourceKind: "url", url: candidate }, hostOf(candidate) || candidate);
    },
    toast,
  };

  const vm = useMemo((): NsAssessVM | null => {
    if (loading || items === null) return null;
    const up = upcoming.kind === "ready" ? (upcoming as { data: MyEventsResponse }).data : null;
    const before = past.kind === "ready" ? (past as { data: MyEventsResponse }).data : null;
    const shown = orderAssessed(items.filter(isShownInGrid).filter((i) => i.status !== "failed"));
    const current = items.find((i) => i.id === selected) ?? null;
    const sel = current ?? shown.find((i) => i.status === "ready") ?? null;
    let panel: NsAssessPanel = null;
    if (flow?.kind === "reading") panel = { kind: "reading", host: flow.host, step: flow.step, firstSeconds: null };
    else if (flow?.kind === "posterUpload" || (fill && fill.id && fill.poster)) panel = { kind: "posterReading" };
    else if (sel?.status === "failed" && (sel.failureReason === "login_required" || sel.failureReason === "not_event_page")) {
      panel = { kind: "failed", id: sel.id, host: hostOf(sel.facts.url) || sel.sourceLabel || "", reason: sel.failureReason,
        candidates: (sel.pageCandidates ?? []).map((c) => ({ title: c.title, url: c.url ?? null, line: [c.venue, c.startsAt ? nsWhen(c.startsAt, null, lang) : null].filter(Boolean).join(" · ") })) };
    } else if (sel?.status === "reading") panel = { kind: "reading", host: hostOf(sel.facts.url) || sel.sourceLabel || "", step: 0, firstSeconds: null };
    else if (sel && (sel.status === "ready" || sel.status === "needs_input")) panel = resultOf(sel, lang);
    const counts = { url: 0, poster: 0, other: 0 };
    for (const i of shown) { if (i.sourceKind === "url" || i.sourceKind === "text") counts.url += 1; else if (i.sourceKind === "poster") counts.poster += 1; else counts.other += 1; }
    const groups = [{ cls: "a1", label: GX.srcUrl, n: counts.url }, { cls: "a3", label: GX.srcPoster, n: counts.poster }, { cls: "a4", label: GX.srcOther, n: counts.other }].filter((g) => g.n > 0);
    return {
      head: headOf(up, before, nowMs, lang),
      band: shown.length ? { total: shown.length, clash: shown.filter(clashOf).length, groups } : null,
      rows: shown.map((i) => rowOf(i, lang)),
      selected: sel && shown.some((i) => i.id === sel.id) ? sel.id : null,
      panel, url, busy: busy || flow?.kind === "reading", aiRead: avail?.aiReadAvailable !== false, fill,
    };
  }, [loading, items, selected, flow, fill, url, busy, avail, lang, nowMs, upcoming, past]);

  return { vm, actions };
}
