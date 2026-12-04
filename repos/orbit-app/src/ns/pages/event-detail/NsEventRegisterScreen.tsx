// B1 registration: existing signed-question/current/draft/submit controller, new NS view.
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type {
  EventJoinAnswer,
  EventJoinCurrent,
  EventJoinProfile,
  EventJoinProfileItemKey,
  EventJoinQuestion,
  EventJoinResult,
  EventJoinStep,
  EventJoinWechatAnswer,
} from "../../../api/contract/event-join";
import type { EventOverviewResponse } from "../../../api/contract/event-overview";
import { useToast } from "../../../components/ui";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useAccountProfile } from "../../../screens/me/useAccountProfile";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { createEventRegistrationSubmit } from "./event-registration-submit";
import { useCoverUri } from "../../../screens/events/v2/event-cover";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import {
  announceEventChanged,
  eventRange,
  tokyo,
} from "../../../screens/events/v2/journey-model";
import { HostContactCard } from "../../../screens/events/v2/HostContact";
import { useJourneyT } from "../../../screens/events/v2/useJourneyT";
import { addDesignMock } from "../../../screens/add/add-design-mock";
import { eventDetailCopy, eventRouteParam } from "./ns-event-detail-model";
import { NsEventRegisterView } from "./NsEventRegisterView";
import { NsEventStateView } from "./NsEventStateView";
import type { NsEventRegisterVM } from "./ns-event-register-model";
const REFUSAL: Readonly<
  Record<string, "joinCancelled" | "joinClosed" | "joinLocked" | "joinRejected">
> = {
  JOIN_CANCELLED: "joinCancelled",
  JOIN_CLOSED: "joinClosed",
  JOIN_LOCKED: "joinLocked",
  JOIN_REJECTED: "joinRejected",
};
const ITEM_OF_FIELD: Readonly<Record<string, EventJoinProfileItemKey>> = {
  desiredOutcome: "purpose",
  experienceHighlight: "topics",
  targetAttendees: "target",
  valueOffered: "offer",
};
export const INTRO_DRAFT_TIMEOUT_MS = 70_000;
type AskedQuestion = {
  item: EventJoinProfileItemKey | null;
  question: EventJoinQuestion;
};
function RegisterContent() {
  const { t } = useJourneyT();
  const router = useRouter();
  const toast = useToast();
  const api = useJourneyApi();
  const client = useOrbitApiClient();
  const submit = useMemo(() => createEventRegistrationSubmit(client), [client]);
  const params = useLocalSearchParams<{
    id?: string | string[];
    replay?: string | string[];
    to?: string | string[];
  }>();
  const eventId = eventRouteParam(params.id);
  const detail = `/events/${encodeURIComponent(eventId)}`;
  const [event, setEvent] = useState<EventOverviewResponse | null>(null);
  const [answers, setAnswers] = useState<EventJoinAnswer[]>([]);
  const [step, setStep] = useState<EventJoinStep | null>(null);
  const [profile, setProfile] = useState<EventJoinProfile | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [free, setFree] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<EventJoinResult | null>(null);
  // 新报名还是改资料：进页先读 join/current 确定（null = 还没读到，不提问、不能提交），之后不再变（同 Web）。
  const [mode, setMode] = useState<"new" | "edit" | null>(null);
  const editing = mode === "edit";
  const [blocked, setBlocked] = useState<
    "joinCancelled" | "joinClosed" | "joinLocked" | "joinRejected" | null
  >(null);
  // 改资料：上次每一答的题（按字段）；queue = 这之后还要答的（主办方新加的必答题等）；optional = 自己点「编辑」打开的，可以不答就回去。
  const [asked, setAsked] = useState<Record<string, AskedQuestion>>({});
  const [queue, setQueue] = useState<readonly EventJoinQuestion[]>([]);
  const [optional, setOptional] = useState(false);
  /** Fields answered again on this page: a re-read (the language changed) keeps them. */
  const touched = useRef(new Set<string>());
  // B1 / Web: successful registration leaves host contact in the event detail; no automatic sheet.
  // 2026-11-27（同 Web）：报名成功时服务端已写入日历（result.calendar）；完成页只告知，可「移除」/「添加」。
  const [calendar, setCalendar] = useState<{
    state: "added" | "removed" | "none";
    title: string;
    final: boolean;
  } | null>(null);
  const settle = useCallback((done: EventJoinResult) => {
    const written = done.calendar;
    setCalendar(
      written
        ? { final: written.final, state: "added", title: written.title }
        : {
            final: done.status === "registered",
            state: "none",
            title: done.tentative?.title ?? "",
          },
    );
  }, []);
  const [intro, setIntro] = useState<string | null>(null);
  // 2026-11-27（同 Web）：主办方开了「已加群自动通过」时确认页的必答题；问不问由服务端定（新报名，或审核中的人改资料时）。
  const [wechat, setWechat] = useState<EventJoinWechatAnswer | null>(null);
  const [editingIntro, setEditingIntro] = useState(false);
  // 自我介绍草稿：running = 正在写（不能报名、不能改介绍）；failed = 失败或超时（可以自己写，也可以直接报名）。改资料不写草稿。
  const [drafting, setDrafting] = useState<"idle" | "running" | "failed">(
    "idle",
  );
  // 2026-11-27 走查：只有这次 AI 真写出了草稿，确认页才说「AI 根据回答写好了草稿」（同 Web）。
  const [aiDrafted, setAiDrafted] = useState(false);
  // 问题页「已从资料填好」（同 Web）：服务端只在新报名第一次读取和改资料时给 prefilledFrom；页面记住第一次给的。
  const [prefilled, setPrefilled] = useState<
    EventJoinProfile["prefilledFrom"] | null
  >(null);
  useEffect(() => {
    if (profile?.prefilledFrom) setPrefilled(profile.prefilledFrom);
  }, [profile]);
  const draftRun = useRef(0);
  // The API speaks the screen language: changing it asks the current question again in the new one and keeps the answers given.
  const given = useRef({ answers, asked, intro, mode, submitted: false });
  given.current = { answers, asked, intro, mode, submitted: Boolean(result) };
  const [loadFailed, setLoadFailed] = useState(false);
  // What the profile already says is selected from the start (2026-11-25, as Web); it can be unselected like any option.
  const showStep = useCallback((next: EventJoinStep) => {
    setStep(next);
    setSelected([...(next.question?.prefill ?? [])]);
  }, []);
  const [attempt, setAttempt] = useState(0);
  // Only the latest draft counts, and only within the time allowed: what arrives later is dropped, so the page never changes
  // under the person after it has offered them to write or apply.
  const announced = useRef<typeof drafting>("idle");
  const tRef = useRef(t);
  tRef.current = t;
  useEffect(() => {
    // VoiceOver hears the change: started, done, or that it could not be written.
    if (announced.current === drafting) return;
    announced.current = drafting;
    // Failed with an introduction already there (the profile's own): nothing to say.
    if (drafting === "failed" && given.current.intro?.trim()) return;
    const said =
      drafting === "running"
        ? "introDrafting"
        : drafting === "failed"
          ? "introDraftFailed"
          : "introDrafted";
    AccessibilityInfo.announceForAccessibility(tRef.current(said));
  }, [drafting]);
  // 答完后 AI 写自我介绍：写好之前确认页说「正在写」，不能报名、不能改介绍。已经有介绍（写过或本人改过）就不再写（同 Web）。
  // 最多等 INTRO_DRAFT_TIMEOUT_MS；没写成 / 超时 → 资料里的介绍或空，并说明可以自己写或直接报名。超时后才回来的 AI 稿，介绍还空着就放进去。
  const draftIntro = useCallback(
    async (answered: readonly EventJoinAnswer[]) => {
      if (given.current.intro !== null) return;
      const run = ++draftRun.current;
      setDrafting("running");
      const take = (drafted: Awaited<ReturnType<typeof api.joinProfile>>) => {
        if (drafted.ok) setProfile(drafted.data);
        const self = drafted.ok ? drafted.data.selfIntro : null;
        setIntro(self?.text ?? "");
        setAiDrafted(self?.source === "ai_draft");
        setDrafting(self?.source === "ai_draft" ? "idle" : "failed");
      };
      const request = api.joinProfile(eventId, answered, true);
      let timer: ReturnType<typeof setTimeout> | undefined;
      // Tests shorten the wait through window.orbitIntroDraftTimeoutMs.
      const limit =
        (globalThis as { orbitIntroDraftTimeoutMs?: number })
          .orbitIntroDraftTimeoutMs ?? INTRO_DRAFT_TIMEOUT_MS;
      const first = await Promise.race([
        request,
        new Promise<"timeout">((resolve) => {
          timer = setTimeout(() => resolve("timeout"), limit);
        }),
      ]);
      clearTimeout(timer);
      if (run !== draftRun.current) return;
      if (first !== "timeout") {
        take(first);
        return;
      }
      setIntro("");
      setDrafting("failed");
      const late = await request;
      if (
        run === draftRun.current &&
        given.current.intro === "" &&
        late.ok &&
        late.data.selfIntro?.source === "ai_draft"
      )
        take(late);
    },
    [api, eventId],
  );
  const showEdit = useCallback(
    (
      list: readonly EventJoinQuestion[],
      answered: readonly EventJoinAnswer[],
      byChoice: boolean,
    ) => {
      const [first, ...rest] = list;
      setQueue(rest);
      setOptional(byChoice && Boolean(first));
      showStep({
        done: !first,
        index: 1,
        question: first ?? null,
        remainingMinutes: 0,
        total: 1,
      });
      setFree(
        first && !first.options.length
          ? (answered.find((item) => item.field === first.field)?.answer ?? "")
          : "",
      );
    },
    [showStep],
  );
  const openEdit = useCallback(
    async (mine: EventJoinCurrent, live: () => boolean) => {
      const kept = given.current.answers.filter((item) =>
        touched.current.has(item.field),
      );
      const stored = mine.answers.map(
        ({ answer, field, prompt, questionToken }) =>
          kept.find((item) => item.field === field) ?? {
            answer,
            field,
            prompt,
            questionToken,
          },
      );
      const answered = [
        ...stored,
        ...kept.filter(
          (item) => !stored.some((other) => other.field === item.field),
        ),
      ];
      const keptQuestions = Object.entries(given.current.asked).filter(
        ([field]) => touched.current.has(field),
      );
      const read = await api.joinProfile(eventId, answered, false, true);
      // Answered on meanwhile: that answer stays, and its own read follows.
      if (
        !live() ||
        kept.length !==
          given.current.answers.filter((item) =>
            touched.current.has(item.field),
          ).length
      )
        return;
      setAnswers(answered);
      setAsked(
        Object.fromEntries([
          ...mine.answers.map(
            (item) =>
              [
                item.field,
                { item: item.item, question: item.question },
              ] as const,
          ),
          ...mine.ask.map(
            ({ item, ...question }) =>
              [question.field, { item, question }] as const,
          ),
          ...keptQuestions,
        ]),
      );
      setIntro((current) => current ?? mine.selfIntro ?? "");
      if (read.ok) setProfile(read.data);
      showEdit(
        mine.ask
          .filter((item) => !touched.current.has(item.field))
          .map(({ item: _item, ...question }) => question),
        answered,
        false,
      );
    },
    [api, eventId, showEdit],
  );

  useEffect(() => {
    let live = true;
    const before = given.current;
    if (before.submitted) return;
    void api.overview(eventId).then((res) => {
      if (live && res.ok) setEvent(res.data);
    });
    const replay =
      addDesignMock("open-path") && params.replay
        ? eventRouteParam(params.replay)
            .split("|")
            .map((group) => group.split(",").filter(Boolean))
        : null;
    void (async () => {
      setLoadFailed(false);
      let mode = before.mode;
      if (mode !== "new") {
        const mine = await api.joinCurrent(eventId);
        if (!live) return;
        if (!mine.ok) {
          if (!mode) setLoadFailed(true);
          return;
        }
        if (mine.data.blocked) {
          setBlocked(REFUSAL[mine.data.blocked] ?? "joinClosed");
          // 报过名的人（已决定 / 已截止）：只读显示已提交的资料（同 Web b8a6c97f1）；没报过名就不画空卡。
          const submitted = mine.data.answers.map(
            ({ answer, field, prompt, questionToken }) => ({
              answer,
              field,
              prompt,
              questionToken,
            }),
          );
          if (!submitted.length) return;
          setAnswers(submitted);
          setAsked(
            Object.fromEntries(
              mine.data.answers.map((item) => [
                item.field,
                { item: item.item, question: item.question },
              ]),
            ),
          );
          setIntro(mine.data.selfIntro ?? "");
          const read = await api.joinProfile(eventId, submitted, false, true);
          if (live && read.ok) setProfile(read.data);
          return;
        }
        const held =
          mine.data.status === "registered" ||
          mine.data.status === "pending_review" ||
          mine.data.status === "waitlisted";
        // Settled once: what it is now is told on sending.
        if (mode && !held) return;
        mode = held ? "edit" : "new";
        setMode(mode);
        if (held) {
          await openEdit(mine.data, () => live);
          return;
        }
      }
      const first = await api.joinNext(eventId, before.answers);
      if (!live) return;
      if (!first.ok) {
        setLoadFailed(true);
        return;
      }
      let current = first.data;
      let answered: EventJoinAnswer[] = [...before.answers];
      let picked: string[] | null = null;
      // 开发回放：依次回答，最后一组按 `to` 决定只选中（select）还是也提交。
      if (replay) {
        const submitAll =
          eventRouteParam(params.to) === "review" ||
          eventRouteParam(params.to) === "done";
        for (const [index, group] of replay.entries()) {
          const question = current.question;
          if (!question) break;
          if (index === replay.length - 1 && !submitAll) {
            picked = group;
            break;
          }
          answered = [
            ...answered,
            {
              answer: group.join(" · "),
              field: question.field,
              prompt: question.prompt,
              questionToken: question.questionToken,
            },
          ];
          const next = await api.joinNext(eventId, answered);
          if (!next.ok) break;
          current = next.data;
        }
      }
      const shown = await api.joinProfile(eventId, answered, false);
      // Answered on meanwhile: this answer is about an earlier question.
      if (!live || given.current.answers !== before.answers) return;
      setAnswers(answered);
      showStep(current);
      if (picked) setSelected(picked);
      if (shown.ok) setProfile(shown.data);
      if (current.done) await draftIntro(answered);
      if (!live) return;
      if (replay && eventRouteParam(params.to) === "done" && current.done) {
        const res = await submit(
          eventId,
          answered,
          given.current.intro?.trim().slice(0, 400) || undefined,
        );
        if (live && res.ok) {
          setResult(res.data);
          settle(res.data);
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [
    api,
    submit,
    eventId,
    params.replay,
    params.to,
    attempt,
    showStep,
    openEdit,
    draftIntro,
    settle,
  ]);

  const question = step?.question ?? null;
  const reviewing = Boolean(step?.done) && !result;
  const toggle = (option: string) => {
    if (!question) return;
    if (!question.multi) {
      setSelected([option]);
      return;
    }
    setSelected((list) =>
      list.includes(option)
        ? list.filter((item) => item !== option)
        : question.max && list.length >= question.max
          ? list
          : [...list, option],
    );
  };
  const submitAnswer = async () => {
    if (!question || busy) return;
    const value = [...selected, free.trim()].filter(Boolean).join(" · ");
    if (!value) return;
    const answer = {
      answer: value,
      field: question.field,
      prompt: question.prompt,
      questionToken: question.questionToken,
    };
    if (editing || optional) {
      // 改资料：只换这一答，其余原样；不再往下问，也不重写介绍。
      const changed = answers.some((item) => item.field === answer.field)
        ? answers.map((item) => (item.field === answer.field ? answer : item))
        : [...answers, answer];
      const picked = question.options.length
        ? [...selected, free.trim()].filter(Boolean)
        : [];
      touched.current.add(answer.field);
      setAnswers(changed);
      setAsked((list) => ({
        ...list,
        [answer.field]: {
          item: list[answer.field]?.item ?? ITEM_OF_FIELD[answer.field] ?? null,
          question: {
            ...question,
            options: [...new Set([...picked, ...question.options])].slice(
              0,
              12,
            ),
            ...(picked.length ? { prefill: picked } : {}),
          },
        },
      }));
      showEdit(queue, changed, optional);
      setBusy(true);
      const read = await api.joinProfile(eventId, changed, false, editing);
      if (read.ok) setProfile(read.data);
      setBusy(false);
      return;
    }
    setAsked((list) => ({
      ...list,
      [question.field]: {
        item: ITEM_OF_FIELD[question.field] ?? null,
        question,
      },
    }));
    const next = answers.some((a) => a.field === answer.field)
      ? answers.map((a) => (a.field === answer.field ? answer : a))
      : [...answers, answer];
    setBusy(true);
    const [nextStep, nextProfile] = await Promise.all([
      api.joinNext(eventId, next),
      api.joinProfile(eventId, next, false),
    ]);
    // 成功才记下这一答（失败时题目不变、选项保留，重答不会带着同一个 questionToken 重复入列）。
    if (!nextStep.ok) {
      toast.error(t("submitFailed"));
      setBusy(false);
      return;
    }
    setAnswers(next);
    setFree("");
    showStep(nextStep.data);
    if (nextProfile.ok) setProfile(nextProfile.data);
    setBusy(false);
    if (nextStep.data.done) await draftIntro(next);
  };
  // 确认页「追加 / 補う / 編集」：只问那一项（可选入口；2026-11-27 起 5 题问完不再追问，同 Web 8e0a5ff3a）。
  const askMore = async (focus: EventJoinProfileItemKey) => {
    setBusy(true);
    const res = await api.joinNext(eventId, answers, true, focus);
    setBusy(false);
    if (res.ok) {
      showStep(res.data);
      setOptional(Boolean(res.data.question));
      setQueue([]);
    } else toast.error(t("submitFailed"));
  };
  const editItem = (key: EventJoinProfileItemKey) => {
    if (busy || drafting === "running") return;
    const list = answers.flatMap((item) =>
      asked[item.field]?.item === key ? [asked[item.field]!.question] : [],
    );
    if (list.length) showEdit(list, answers, true);
    else void askMore(key);
  };
  const apply = async () => {
    if (
      !mode ||
      busy ||
      drafting === "running" ||
      (profile?.wechatCheck && !wechat)
    )
      return;
    setBusy(true);
    // The introduction on the review page goes with the registration, edited or not: the event's other attendees see it, and
    // one that is not sent is cleared on the server.
    const confirmed = (intro ?? profile?.selfIntro?.text ?? "")
      .trim()
      .slice(0, 400);
    const res = await submit(
      eventId,
      answers,
      confirmed || undefined,
      editing,
      profile?.wechatCheck ? wechat : null,
    );
    setBusy(false);
    if (res.ok) {
      setResult(res.data);
      settle(res.data);
      announceEventChanged(eventId);
      return;
    }
    const refusal = res.code ? REFUSAL[res.code] : undefined;
    if (refusal && refusal !== "joinCancelled") {
      setBlocked(refusal);
      return;
    }
    toast.error(t(refusal ?? "submitFailed"));
    // Cancelled meanwhile (another device): start over as a new registration.
    if (refusal && editing) {
      touched.current.clear();
      setMode(null);
      setAnswers([]);
      setAsked({});
      setQueue([]);
      setOptional(false);
      setStep(null);
      setProfile(null);
      setIntro(null);
      setAiDrafted(false);
      setPrefilled(null);
      setEditingIntro(false);
      setSelected([]);
      setFree("");
      setAttempt((value) => value + 1);
    }
  };
  const addTentative = async () => {
    if (busy) return;
    setBusy(true);
    const res = await api.joinTentative(eventId);
    setBusy(false);
    if (res.ok) {
      setCalendar((current) => ({
        final: current?.final ?? result?.status === "registered",
        state: "added",
        title: res.data.title || current?.title || "",
      }));
      announceEventChanged(eventId);
    } else toast.error(t("submitFailed"));
  };
  const removeCalendar = async () => {
    if (busy) return;
    setBusy(true);
    const res = await api.joinRemoveCalendar(eventId);
    setBusy(false);
    if (res.ok) {
      setCalendar((current) =>
        current ? { ...current, state: "removed" } : current,
      );
      announceEventChanged(eventId);
    } else toast.error(t("submitFailed"));
  };
  // × goes back to the detail it was opened from (a replace left a second detail in the stack); a deep link has none, so it opens the detail.
  const close = () =>
    router.canGoBack() ? router.back() : router.replace(detail as Href);

  const { language: screenLanguage } = useOrbitLocale();
  const cover = useCoverUri(event?.coverUrl);
  const me = useAccountProfile("event-registration").data?.profile;
  const cp = (
    key: Parameters<typeof eventDetailCopy>[1],
    values?: Record<string, string | number>,
  ) => eventDetailCopy(screenLanguage, key, values);
  if (loadFailed || (!step && !result && !blocked))
    return (
      <NsEventStateView
        state={loadFailed ? "error" : "loading"}
        onBack={close}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  const label = {
    company: "r.iCompany",
    purpose: "r.iPurpose",
    target: "r.iTarget",
    topics: "r.iTopics",
    offer: "r.iOffer",
  } as const;
  const order = ["company", "purpose", "target", "topics", "offer"] as const;
  const rows: import("./ns-event-register-model").NsRegisterRow[] = order.map(
    (key) => {
      const answered = answers.filter(
          (a) => (asked[a.field]?.item ?? ITEM_OF_FIELD[a.field]) === key,
        ),
        item = profile?.items.find((i) => i.key === key);
      const fromMe =
        key === "company"
          ? [me?.organization, me?.role].filter(Boolean).join(" · ")
          : key === "offer"
            ? (me?.offering ?? []).join(" · ")
            : key === "target"
              ? (me?.seeking ?? []).join(" · ")
              : "";
      const fromProfile =
        !!item?.fromProfile ||
        (key === "company" && !!item?.done && !answered.length);
      const value =
        answered.map((a) => a.answer).join(" · ") ||
        (key === "topics" ? profile?.topics.join(" · ") : "") ||
        (fromProfile ? fromMe : "");
      return {
        key,
        label: cp(label[key]),
        value,
        source: answered.length
          ? cp("r.fromAnswer")
          : fromProfile
            ? cp("r.fromProfile")
            : null,
        ...(!blocked
          ? {
              onEdit:
                key === "company"
                  ? () => router.push("/profile" as Href)
                  : () => editItem(key),
            }
          : {}),
      };
    },
  );
  for (const answer of answers) {
    if (
      (asked[answer.field]?.item ?? ITEM_OF_FIELD[answer.field]) !==
        undefined &&
      (asked[answer.field]?.item ?? ITEM_OF_FIELD[answer.field]) !== null
    )
      continue;
    const own = asked[answer.field]?.question;
    rows.push({
      key: answer.field,
      label: answer.prompt,
      value: answer.answer,
      source: cp("r.fromAnswer"),
      ...(!blocked && own
        ? {
            onEdit: () => {
              if (!busy && drafting !== "running")
                showEdit([own], answers, true);
            },
          }
        : {}),
    });
  }
  const start = event?.startsAt ?? result?.startsAt ?? "",
    pub = Number.isFinite(Date.parse(start))
      ? tokyo(new Date(Date.parse(start) - 3_600_000).toISOString())
      : null;
  const shownIntro = intro ?? profile?.selfIntro?.text ?? "";
  const selectedFields = prefilled
    ?.map((f) =>
      cp(
        f === "company"
          ? "r.pfCompany"
          : f === "title"
            ? "r.pfTitle"
            : "r.pfIndustry",
      ),
    )
    .join(cp("r.pfSep"));
  const view: NsEventRegisterVM = {
    phase: result ? "done" : blocked ? "blocked" : reviewing ? "review" : "ask",
    back: event?.title ?? cp("d.back"),
    event: {
      cover: cover ?? null,
      title: event?.title ?? "",
      when: event
        ? [eventRange(event.startsAt, null, screenLanguage), event.venue]
            .filter(Boolean)
            .join(" · ")
        : "",
      publish: pub
        ? `${pub.month}/${pub.day} ${String(pub.hh).padStart(2, "0")}:${String(pub.mm).padStart(2, "0")}`
        : null,
    },
    editing,
    step: {
      index: step?.index ?? 1,
      total: step?.total ?? 5,
      remaining: step?.remainingMinutes ?? 0,
    },
    prefilled: selectedFields
      ? cp("r.prefilledM", { items: selectedFields })
      : null,
    history: answers.map((a) => ({ prompt: a.prompt, answer: a.answer })),
    question,
    selected,
    free,
    items: (["company", "purpose", "target", "offer", "topics"] as const).map(
      (key) => ({
        key,
        done: !!profile?.items.find((i) => i.key === key)?.done,
      }),
    ),
    rows,
    intro: {
      value: shownIntro,
      source: shownIntro ? cp(aiDrafted ? "r.fromAi" : "r.fromProfile") : null,
      editing: editingIntro,
      drafting: drafting === "running",
      failed: drafting === "failed" && !shownIntro.trim(),
    },
    wechat: profile?.wechatCheck ? wechat : undefined,
    calendar:
      result && calendar && result.tentative
        ? {
            ...calendar,
            line: `${eventRange(result.tentative.startsAt, result.tentative.endsAt, screenLanguage)}「${calendar.title || result.tentative.title}」`,
          }
        : null,
    pending: result?.status === "pending_review",
    blocked: blocked ? t(blocked) : null,
    canBack: true,
    busy,
  };
  const toDetail = () => router.dismissTo(detail as Href);
  return (
    <NsEventRegisterView
      vm={view}
      onBack={() => {
        if (optional && !reviewing) {
          setStep({
            done: true,
            index: step?.index ?? 1,
            total: step?.total ?? 5,
            remainingMinutes: 0,
            question: null,
          });
          setOptional(false);
        } else close();
      }}
      onFree={setFree}
      onToggle={toggle}
      onAnswer={() => void submitAnswer()}
      onReviewBack={() => {
        const last = answers.at(-1);
        if (!last) return;
        const own = asked[last.field];
        if (own) showEdit([own.question], answers, true);
        else if (!editing) {
          setStep(null);
          setAttempt((n) => n + 1);
        }
      }}
      onApply={() => void apply()}
      onIntro={setIntro}
      onEditIntro={() => setEditingIntro((v) => !v)}
      onWechat={setWechat}
      onCalendar={() =>
        void (calendar?.state === "added" ? removeCalendar() : addTentative())
      }
      onProfile={() => router.push("/profile" as Href)}
      onDetail={toDetail}
      extra={
        profile?.wechatCheck &&
        wechat === "not_yet" &&
        profile.hostContact !== undefined ? (
          <HostContactCard contact={profile.hostContact} t={t} />
        ) : null
      }
    />
  );
}
export function NsEventRegisterScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>(),
    { cookieHeader } = useOrbitAuthSession(),
    { baseUrl } = useOrbitApiBaseUrl();
  return (
    <RegisterContent
      key={`${baseUrl}\n${cookieHeader}\n${eventRouteParam(id)}`}
    />
  );
}
