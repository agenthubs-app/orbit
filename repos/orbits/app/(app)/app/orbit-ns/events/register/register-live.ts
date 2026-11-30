"use client";

// 参加登録（NSW4-D）· 真实数据：读写全部沿用旧 RegisterFlow（orbit-2026/events/RegisterFlow.tsx 的 RegisterInner）——
//   join/current（新报名 / 改资料 / 不能改）→ join/next（≤5 问，服务端 AI 访谈）+ join/profile（规则，实时）→ 答完 join/profile draft
//   （自我介绍草稿，最多等 INTRO_DRAFT_WAIT_MS）→ join/submit（幂等键）→ 日历已自动写入，可 外す / 追加。
// 与旧页的差别只在界面：确认页每一项都能「編集」（只问那一项，答了替换原回答）；「質問に戻る」= 回到上一题重答。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

import type { EventJoinAnswer, EventJoinPrefilledField, EventJoinProfile, EventJoinProfileItemKey, EventJoinQuestion, EventJoinResult, EventJoinStep, EventJoinWechatAnswer } from "../../../../../../shared/contract/event-join";
import type { EventOverviewResponse } from "../../../../../../shared/contract/event-overview";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { eventRange, parts } from "../../../orbit-2026/events/EventDetail";
import { introDraftOutcome, waitForIntroDraft } from "../../../orbit-2026/events/intro-draft-wait";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import { joinApiFor } from "../../../orbit-2026/events/RegisterFlow";
import type { NsText } from "../../ns-text";
import { RG } from "./register-copy";
import type { NsRegEvent, NsRegItem, NsRegRow, NsRegSession } from "./register-vm";

const id = (value: string) => encodeURIComponent(value);
const ITEM_OF_FIELD: Readonly<Record<string, EventJoinProfileItemKey>> = { desiredOutcome: "purpose", experienceHighlight: "topics", targetAttendees: "target", valueOffered: "offer" };
/** 设计稿的项目顺序（参加用プロフィール / 确认页）。 */
export const NS_REG_ORDER: readonly EventJoinProfileItemKey[] = ["company", "purpose", "target", "offer", "topics"];
const ROW_ORDER: readonly EventJoinProfileItemKey[] = ["company", "purpose", "target", "topics", "offer"];
export const NS_REG_LABEL: Record<EventJoinProfileItemKey, NsText> = { company: RG.iCompany, purpose: RG.iPurpose, target: RG.iTarget, offer: RG.iOffer, topics: RG.iTopics };
const PREFILL: Record<EventJoinPrefilledField, NsText> = { company: RG.pfCompany, title: RG.pfTitle, industry: RG.pfIndustry };
const REFUSAL: Readonly<Record<string, NsText>> = { JOIN_CANCELLED: RG.joinCancelled, JOIN_CLOSED: RG.joinClosed, JOIN_LOCKED: RG.joinLocked, JOIN_REJECTED: RG.joinRejected };

const profileSchema = z.object({ profile: z.object({ organization: z.string().catch(""), role: z.string().catch(""), offering: z.array(z.string()).optional().catch(undefined), seeking: z.array(z.string()).optional().catch(undefined) }).passthrough() }).passthrough();
type Me = z.infer<typeof profileSchema>["profile"];

/** 「渋谷ストリーム 4F ホール」→「渋谷」（同旧 RegisterFlow venueArea）。 */
function venueArea(venue: string | null | undefined): string {
  const head = (venue ?? "").trim().split(/\s+/)[0] ?? "";
  return head.match(/^\p{Script=Han}+(?=\p{Script=Katakana})/u)?.[0] ?? head;
}
/** グループ公開 = 开始前 1 小时（11-29 用户定的活动流程 E2）：「12/6 17:30」。 */
export function nsGroupPublishAt(startsAt: string | null | undefined): string | null {
  const start = Date.parse(startsAt ?? "");
  if (!Number.isFinite(start)) return null;
  const p = parts(new Date(start - 3_600_000).toISOString());
  return p ? `${p.month}/${p.day} ${p.hm}` : null;
}
export function nsRegEvent(event: EventOverviewResponse, language: OrbitLanguage): NsRegEvent {
  return {
    cover: event.coverUrl ?? null,
    title: event.title,
    when: [eventRange(event.startsAt, null, language), venueArea(event.venue)].filter(Boolean).join(" · "),
    publish: nsGroupPublishAt(event.startsAt),
    detailHref: `/app/events/${id(event.eventId)}`,
  };
}

type SpeechCtor = new () => { lang: string; interimResults: boolean; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; start: () => void };
function speechRecognition(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useNsRegisterLive(eventId: string, onError: (m: NsText) => void): NsRegSession {
  const { language } = useOrbitLanguage();
  const joinApi = useMemo(() => joinApiFor(language as OrbitLanguage), [language]);
  const [event, setEvent] = useState<EventOverviewResponse | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [answers, setAnswers] = useState<EventJoinAnswer[]>([]);
  // 新报名：每一答对应的题（「質問に戻る」/「編集」时重新显示那一题）。
  const [shown, setShown] = useState<Record<string, EventJoinQuestion>>({});
  const [step, setStep] = useState<EventJoinStep | null>(null);
  const [profile, setProfile] = useState<EventJoinProfile | null>(null);
  const [prefilled, setPrefilled] = useState<readonly EventJoinPrefilledField[] | null>(null);
  const takeProfile = (data: EventJoinProfile) => { setProfile(data); if (data.prefilledFrom) setPrefilled(data.prefilledFrom); };
  const [wechat, setWechat] = useState<EventJoinWechatAnswer | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [free, setFree] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<EventJoinResult | null>(null);
  const [calendar, setCalendar] = useState<{ state: "added" | "removed" | "none"; title: string; final: boolean } | null>(null);
  const [intro, setIntro] = useState<string | null>(null);
  const introRef = useRef<string | null>(null);
  introRef.current = intro;
  const [introTouched, setIntroTouched] = useState(false);
  const [draft, setDraft] = useState<"idle" | "running" | "ready" | "failed">("idle");
  const draftSeq = useRef(0);
  const [editingIntro, setEditingIntro] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState<"new" | "edit" | null>(null);
  const [blocked, setBlocked] = useState<NsText | null>(null);
  const [asked, setAsked] = useState<Record<string, { item: EventJoinProfileItemKey | null; question: EventJoinQuestion }>>({});
  const [queue, setQueue] = useState<readonly EventJoinQuestion[]>([]);
  // 只重答一项（编辑 / 补上）：答完回确认页，不往下问。
  const [single, setSingle] = useState(false);
  const [dirty, setDirty] = useState(false);
  const editing = mode === "edit";
  const Speech = useMemo(() => speechRecognition(), []);

  const showStep = (next: EventJoinStep) => { setStep(next); setSelected([...(next.question?.prefill ?? [])]); };
  const toReview = () => { setStep((s) => ({ done: true, index: s?.total ?? 1, question: null, remainingMinutes: 0, total: s?.total ?? 1 })); setSelected([]); setFree(""); setSingle(false); };
  const showQuestion = (question: EventJoinQuestion, given: readonly EventJoinAnswer[], total: number, index: number) => {
    setStep({ done: false, index, question, remainingMinutes: 0, total });
    const prior = given.find((item) => item.field === question.field)?.answer ?? "";
    const parts_ = prior.split(" · ").filter(Boolean);
    const picked = question.options.filter((o) => parts_.includes(o));
    setSelected(picked.length ? picked : [...(question.prefill ?? [])]);
    setFree(parts_.filter((p) => !question.options.includes(p)).join(" · "));
  };
  const showEditQuestions = (list: readonly EventJoinQuestion[], given: readonly EventJoinAnswer[]) => {
    const [first, ...rest] = list;
    setQueue(rest);
    if (!first) { toReview(); return; }
    showQuestion(first, given, 1, 1);
  };

  useEffect(() => {
    let live = true;
    setLoadFailed(false);
    setMode(null);
    void journeyApi.overview(eventId).then((res) => { if (live && res.ok) setEvent(res.data); });
    void fetch("/api/profile", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      const parsed = profileSchema.safeParse((j as { data?: unknown } | null)?.data);
      if (live && parsed.success) setMe(parsed.data.profile);
    }).catch(() => undefined);
    void joinApi.current(eventId).then(async (current) => {
      if (!live) return;
      if (!current.ok) { setLoadFailed(true); return; }
      if (current.data.blocked) { setBlocked(REFUSAL[current.data.blocked] ?? RG.joinClosed); return; }
      const edit = ["registered", "pending_review", "waitlisted"].includes(current.data.status);
      setMode(edit ? "edit" : "new");
      if (!edit) {
        void joinApi.profile(eventId, [], false).then((res) => { if (live && res.ok) takeProfile(res.data); });
        const first = await joinApi.next(eventId, []);
        if (!live) return;
        if (first.ok) { showStep(first.data); if (first.data.question) setShown({ [first.data.question.field]: first.data.question }); } else setLoadFailed(true);
        return;
      }
      const given = current.data.answers.map(({ answer, field, prompt, questionToken }) => ({ answer, field, prompt, questionToken }));
      setAnswers(given);
      setAsked(Object.fromEntries([...current.data.answers.map((item) => [item.field, { item: item.item, question: item.question }] as const), ...current.data.ask.map(({ item, ...question }) => [question.field, { item, question }] as const)]));
      setIntro(current.data.selfIntro ?? "");
      showEditQuestions(current.data.ask, given);
      const read = await joinApi.profile(eventId, given, false, true);
      if (live && read.ok) takeProfile(read.data);
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 与旧 RegisterFlow 相同：只在活动 / 重试 / 语言变化时重读
  }, [eventId, attempt, joinApi]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (leave: BeforeUnloadEvent) => { leave.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const question = step?.question ?? null;
  const toggle = (option: string) => {
    if (!question) return;
    if (!question.multi) { setSelected([option]); return; }
    setSelected((list) => (list.includes(option) ? list.filter((item) => item !== option) : question.max && list.length >= question.max ? list : [...list, option]));
  };
  const draftIntro = async (given: readonly EventJoinAnswer[]) => {
    if (introRef.current !== null) return;
    const seq = ++draftSeq.current;
    setDraft("running");
    const request = joinApi.profile(eventId, given, true);
    const take = (drafted: Awaited<typeof request>) => {
      if (drafted.ok) setProfile(drafted.data);
      const outcome = introDraftOutcome(drafted.ok ? { ok: true, selfIntro: drafted.data.selfIntro } : { ok: false });
      setIntro(outcome.text);
      setDraft(outcome.state === "idle" ? "ready" : outcome.state);
    };
    const first = await waitForIntroDraft(request);
    if (seq !== draftSeq.current) return;
    if (first.timedOut === false) { take(first.value); return; }
    setIntro("");
    setDraft("failed");
    const late = await first.late;
    if (seq === draftSeq.current && introRef.current === "" && late.ok && late.data.selfIntro?.source === "ai_draft") take(late);
  };
  const replace = (list: readonly EventJoinAnswer[], given: EventJoinAnswer) => (list.some((item) => item.field === given.field) ? list.map((item) => (item.field === given.field ? given : item)) : [...list, given]);
  const submitAnswer = async () => {
    if (!question || busy) return;
    const value = [...selected, free.trim()].filter(Boolean).join(" · ");
    if (!value) return;
    const given = { answer: value, field: question.field, prompt: question.prompt, questionToken: question.questionToken };
    if (editing || single) {
      // 只改这一答，其余原样；不再往下问，也不重写介绍（同旧页改资料）。
      const changed = replace(answers, given);
      const picked = question.options.length ? [...selected, free.trim()].filter(Boolean) : [];
      setAnswers(changed);
      if (editing) setDirty(true);
      setAsked((list) => ({ ...list, [given.field]: { item: list[given.field]?.item ?? ITEM_OF_FIELD[given.field] ?? null, question: { ...question, options: [...new Set([...picked, ...question.options])].slice(0, 12), ...(picked.length ? { prefill: picked } : {}) } } }));
      setShown((s) => ({ ...s, [given.field]: question }));
      if (editing) showEditQuestions(queue, changed); else toReview();
      setBusy(true);
      const read = await joinApi.profile(eventId, changed, false, editing);
      if (read.ok) setProfile(read.data);
      setBusy(false);
      return;
    }
    const next = replace(answers, given);
    setBusy(true);
    const [nextStep, nextProfile] = await Promise.all([joinApi.next(eventId, next), joinApi.profile(eventId, next, false)]);
    if (!nextStep.ok) { onError(RG.genericError); setBusy(false); return; }
    setAnswers(next); setFree("");
    showStep(nextStep.data);
    if (nextStep.data.question) { const q = nextStep.data.question; setShown((s) => ({ ...s, [q.field]: q })); }
    if (nextProfile.ok) setProfile(nextProfile.data);
    setBusy(false);
    if (nextStep.data.done) void draftIntro(next);
  };
  const askMore = async (focus: EventJoinProfileItemKey) => {
    setBusy(true);
    const res = await joinApi.next(eventId, answers, true, focus);
    setBusy(false);
    if (!res.ok) { onError(RG.genericError); return; }
    if (res.data.question) { setSingle(true); const q = res.data.question; setShown((s) => ({ ...s, [q.field]: q })); showQuestion(q, answers, res.data.total, res.data.index); } else showStep(res.data);
  };
  const itemOf = (field: string): EventJoinProfileItemKey | null => asked[field]?.item ?? ITEM_OF_FIELD[field] ?? null;
  const editItem = (key: EventJoinProfileItemKey) => {
    const answered = answers.find((item) => itemOf(item.field) === key);
    const q = answered ? asked[answered.field]?.question ?? shown[answered.field] : undefined;
    if (q) { setSingle(true); setQueue([]); showQuestion(q, answers, 1, 1); } else void askMore(key);
  };
  const apply = async () => {
    if (!mode || draft === "running" || (profile?.wechatCheck && !wechat)) return;
    setBusy(true);
    const confirmed = (intro ?? profile?.selfIntro?.text ?? "").trim().slice(0, 400);
    const res = await joinApi.submit(eventId, answers, confirmed || undefined, editing, profile?.wechatCheck ? wechat : null);
    setBusy(false);
    if (res.ok) {
      setDirty(false);
      setResult(res.data);
      const written = res.data.calendar;
      setCalendar(written ? { final: written.final, state: "added", title: written.title } : { final: res.data.status === "registered", state: "none", title: res.data.tentative?.title ?? "" });
    } else onError(REFUSAL[("code" in res ? res.code : undefined) ?? ""] ?? RG.submitFailed);
  };
  const addCalendar = async () => {
    if (busy) return;
    setBusy(true);
    const res = await joinApi.tentative(eventId);
    setBusy(false);
    if (res.ok) setCalendar((c) => ({ final: c?.final ?? result?.status === "registered", state: "added", title: res.data.title || c?.title || "" })); else onError(RG.genericError);
  };
  const removeCalendar = async () => {
    if (busy) return;
    setBusy(true);
    const res = await joinApi.removeCalendar(eventId);
    setBusy(false);
    if (res.ok) setCalendar((c) => (c ? { ...c, state: "removed" } : c)); else onError(RG.genericError);
  };
  const dictate = useCallback(() => {
    if (!Speech) return;
    const recognition = new Speech();
    recognition.lang = language === "zh" ? "zh-CN" : language === "en" ? "en-US" : "ja-JP";
    recognition.interimResults = false;
    recognition.onresult = (ev) => { const text = ev.results[0]?.[0]?.transcript ?? ""; setFree((value) => `${value}${text}`); };
    recognition.start();
  }, [Speech, language]);
  // 「質問に戻る」：新报名 = 回到最后一题重答（答了替换）；改资料 = 没有（确认页就是起点）。
  const back = () => {
    const last = answers[answers.length - 1];
    const q = last ? shown[last.field] ?? asked[last.field]?.question : undefined;
    if (!q) return;
    setSingle(true);
    showQuestion(q, answers, step?.total ?? 5, Math.max(1, answers.length));
  };

  const reviewing = Boolean(step?.done) && !result;
  const items: NsRegItem[] = NS_REG_ORDER.map((key) => { const it = profile?.items.find((x) => x.key === key); return { key, done: Boolean(it?.done), fromProfile: Boolean(it?.fromProfile) || (key === "company" && Boolean(it?.done) && !answers.some((a) => itemOf(a.field) === "company")) }; });
  const joinVal = (list: readonly string[] | undefined) => (list ?? []).filter(Boolean).join(" · ");
  const rows: NsRegRow[] = [
    ...ROW_ORDER.map((key): NsRegRow => {
      const answered = answers.filter((a) => itemOf(a.field) === key);
      const it = items.find((x) => x.key === key);
      const fromMe = key === "company" ? [me?.organization, me?.role].filter(Boolean).join(" · ") : key === "offer" ? joinVal(me?.offering) : key === "target" ? joinVal(me?.seeking) : "";
      const value = answered.length ? answered.map((a) => a.answer).join(" · ") : it?.done || it?.fromProfile ? fromMe : "";
      const fromProfile = !answered.length && Boolean(value);
      // 会社・役職 在资料里改（报名问题不问它）→ 編集 去プロフィール。
      return { key, label: NS_REG_LABEL[key], value, source: answered.length ? RG.fromAnswer : fromProfile ? RG.fromProfile : null, action: value ? "edit" : "add", onClick: key === "company" ? () => { window.location.assign("/app/profile"); } : () => (value ? editItem(key) : void askMore(key)) };
    }),
    ...answers.filter((a) => itemOf(a.field) === null).map((a): NsRegRow => ({ key: a.field, label: a.prompt, value: a.answer, source: RG.fromAnswer, action: "edit", onClick: () => { const q = asked[a.field]?.question ?? shown[a.field]; if (q) { setSingle(true); setQueue([]); showQuestion(q, answers, 1, 1); } } })),
  ];
  const shownIntro = intro ?? profile?.selfIntro?.text ?? "";
  const introSource = !shownIntro ? null : introTouched ? RG.fromSelf : profile?.selfIntro?.source === "ai_draft" || draft === "ready" ? RG.fromAi : RG.fromProfile;
  const calendarLine = result?.tentative ? `${eventRange(result.tentative.startsAt, result.tentative.endsAt, language as OrbitLanguage)}${language === "en" ? ` "${calendar?.title || result.tentative.title}"` : `「${calendar?.title || result.tentative.title}」`}` : "";

  return {
    phase: blocked ? "blocked" : result ? "done" : loadFailed && !step ? "error" : !step || !mode ? "loading" : reviewing ? "review" : "ask",
    event: event ? nsRegEvent(event, language as OrbitLanguage) : null,
    editing,
    step: step && !editing && !single ? { index: step.index, total: step.total, remaining: step.remainingMinutes } : null,
    prefilled: prefilled?.length ? prefilled.map((f) => PREFILL[f]) : null,
    history: editing || single ? [] : answers.map((a) => ({ prompt: a.prompt, answer: a.answer })),
    question,
    selected,
    free,
    setFree,
    toggle,
    submitAnswer: () => void submitAnswer(),
    dictate: Speech ? dictate : null,
    items,
    rows,
    intro: { text: shownIntro, source: introSource, drafting: draft === "running", failed: draft === "failed" && !shownIntro.trim(), editing: editingIntro, setEditing: setEditingIntro, set: (v) => { setIntro(v); setIntroTouched(true); if (editing) setDirty(true); } },
    canBack: !editing && answers.length > 0,
    back,
    apply: () => void apply(),
    busy,
    wechat: profile?.wechatCheck ? { value: wechat, set: setWechat } : null,
    done: result ? { review: result.status === "pending_review", calendar: calendar && result.tentative && !editing ? { state: calendar.state, final: calendar.final, line: calendarLine } : null, removeCalendar: () => void removeCalendar(), addCalendar: () => void addCalendar() } : null,
    blocked,
    retry: () => setAttempt((v) => v + 1),
    error: loadFailed && !step ? RG.loadFailed : null,
  };
}
