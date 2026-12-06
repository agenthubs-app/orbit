"use client";

// イベント詳細（NSW4-D）的两个入口：真实数据（NsEventDetailLive）与设计稿示例数据（NsEventDetailDesign，只在本机门禁 / 预览）。
// 读写与旧页 EventDetail.tsx 相同：overview 走同一缓存键（events:detail:<id>）；取り消し = POST …/join/cancel（幂等键）；フォロー = journeyApi.follow；共有 = 复制链接。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { eventJoinCancelResultSchema } from "../../../../../../shared/api-schema/event-join";
import type { EventPrepResponse } from "../../../../../../shared/contract/event-prep";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { FRESH } from "../../../orbit-last-answer";
import { useDetailTiming, useLiveClock } from "../../../orbit-2026/events/detail-timing";
import { eventsCall, newIdempotencyKey } from "../../../orbit-2026/events/events-api";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import { useJourneyAnswer } from "../../../orbit-2026/events/use-journey-answer";
import type { NsMsg } from "../../ns-text";
import { DX } from "./detail-copy";
import type { HostOverviewResponse } from "../../../../../../shared/contract/host-console";
import { hostApi } from "../../../orbit-2026/host/host-api";
import { nsAfterAddFromVenue } from "../after/after-add";
import { useHostRead } from "../../host/matching/matching-live";
import { useNsVenueAnswer } from "../venue/venue-live";
import { buildEventDetailVM, hostRecordLine, withHosting } from "./detail-live";
import type { NsEvDetailFixture, NsEvHosting } from "./detail-vm";
import { NsEventDetailScreen, type NsEvDetailActions } from "./NsEventDetailScreen";

function useToast(): [NsMsg | null, (m: NsMsg) => void] {
  const [msg, setMsg] = useState<NsMsg | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((m: NsMsg) => { window.clearTimeout(timer.current); setMsg(m); timer.current = window.setTimeout(() => setMsg(null), 2_000); }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [msg, show];
}
const copyLink = async (toast: (m: NsMsg) => void) => { try { await navigator.clipboard.writeText(window.location.href); toast(DX.shareCopied); } catch { /* clipboard blocked */ } };

/**
 * 主催者本人も参加していた終了イベント：「あなたの参加」用に 会場の記録 を読む（ふりかえり と同じ口径・同じキャッシュキー）。
 * 只在需要时挂载，避免给不是参加者的主催者多发一次请求。
 */
function HostMineReader({ eventId, language, onMine }: { eventId: string; language: OrbitLanguage; onMine: (m: NsEvHosting["mine"]) => void }) {
  const venue = useNsVenueAnswer(eventId, language);
  const data = venue.data;
  const failed = Boolean(venue.failure);
  useEffect(() => {
    if (!data) { if (failed) onMine({ recap: { k: "pick" }, record: null }); return; }
    const add = nsAfterAddFromVenue(data, language);
    const pendingSame = add?.source === "same" ? add.list.filter((p) => !p.known).length : 0;
    const recap: NonNullable<NsEvHosting["mine"]>["recap"] = !add || !add.list.length ? { k: "pick" }
      : add.source === "recs" ? (add.pending.length ? { k: "recs", n: add.pending.length } : { k: "plain" })
      : pendingSame ? { k: "same", n: pendingSame } : { k: "plain" };
    onMine({ recap, record: hostRecordLine(data.rounds, language) });
  }, [data, failed, language, onMine]);
  return null;
}

export function NsEventDetailLive({ eventId }: { eventId: string }) {
  const language = useOrbitLanguage().language as OrbitLanguage;
  const answer = useJourneyAnswer(`events:detail:${eventId}`, () => journeyApi.overview(eventId), FRESH.list);
  const data = answer.data;
  const timing = useDetailTiming(data);
  const { now } = useLiveClock(data);
  const [toast, showToast] = useToast();
  const status = data?.registration.status;
  // 会う準備 n/m：只在已报名、没结束时读（与旧 会う準備 页同一接口）。
  const wantPrep = Boolean(data) && status === "registered" && !timing.ended;
  const [prep, setPrep] = useState<EventPrepResponse | null>(null);
  useEffect(() => {
    if (!wantPrep) return;
    let alive = true;
    void journeyApi.prep(eventId).then((r) => { if (alive && r.ok) setPrep(r.data); });
    return () => { alive = false; };
  }, [eventId, wantPrep]);
  const [followBusy, setFollowBusy] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [closeKey, setCloseKey] = useState(0);
  // 12-06 主催者本人が開いた：数字は 運営 overview（運営 › レポート と同じ集計）。参加もしていた終了イベントだけ「あなたの参加」。
  const hosting = Boolean(data?.hosting);
  const host = useHostRead<HostOverviewResponse>(`host-overview:${eventId}`, hosting, () => hostApi.overview(eventId));
  const hostOverview = host.value;
  const joinedAsAttendee = status === "registered" || status === "attended";
  const [mine, setMine] = useState<NsEvHosting["mine"]>(null);
  const wantMine = hosting && timing.ended && joinedAsAttendee;
  const vm = useMemo(() => {
    if (!data) return null;
    const base = buildEventDetailVM(data, wantPrep ? prep : null, language, now);
    return hosting ? withHosting(base, hostOverview, wantMine ? mine ?? { recap: { k: "plain" }, record: null } : null) : base;
  }, [data, prep, wantPrep, language, now, hosting, hostOverview, wantMine, mine]);
  const organizerId = data?.organizer.organizerId ?? null;
  const following = Boolean(data?.organizer.following);
  const actions: NsEvDetailActions = {
    share: () => void copyLink(showToast),
    register: `/app/events/${encodeURIComponent(eventId)}/register`,
    follow: organizerId && !data?.signedOut ? () => {
      setFollowBusy(true);
      void journeyApi.follow(organizerId, !following).then((r) => {
        setFollowBusy(false);
        if (r.ok) answer.update((cur) => (cur ? { ...cur, organizer: { ...cur.organizer, following: !following } } : cur));
        else showToast(DX.error);
      });
    } : null,
    followBusy,
    cancel: () => {
      setCancelBusy(true);
      void eventsCall(`/api/events/${encodeURIComponent(eventId)}/join/cancel`, { body: JSON.stringify({ idempotencyKey: newIdempotencyKey() }), method: "POST" }, eventJoinCancelResultSchema).then((res) => {
        setCancelBusy(false);
        if (!res.ok) { showToast(DX.cFailed); return; }
        // 取り消した席は空く（旧页同规则）：確定していた人なら残り席を 1 戻す。
        answer.update((cur) => (cur ? { ...cur, registration: { ...cur.registration, status: "cancelled" }, ...(cur.registration.status === "registered" && typeof cur.remaining === "number" ? { remaining: Math.min(cur.remaining + 1, cur.capacity ?? Number.MAX_SAFE_INTEGER) } : {}) } : cur));
        setCloseKey((k) => k + 1);
        showToast(DX.cDone);
      });
    },
    cancelBusy,
  };
  const st = data ? "ok" : answer.failure === "not_found" ? "missing" : answer.failure ? "error" : "loading";
  return <>
    {wantMine ? <HostMineReader eventId={eventId} language={language} onMine={setMine} /> : null}
    <NsEventDetailScreen key={closeKey} vm={vm} status={st} actions={actions} toast={toast} onRetry={() => void answer.reload()} />
  </>;
}

/** 本机门禁 / 预览：设计稿示例数据（不读写接口）。 */
export function NsEventDetailDesign({ fixture }: { fixture: NsEvDetailFixture }) {
  const [toast, showToast] = useToast();
  const actions: NsEvDetailActions = { share: () => void copyLink(showToast), register: "/app/events/fx-event/register", follow: () => undefined, followBusy: false, cancel: () => undefined, cancelBusy: false };
  return <NsEventDetailScreen vm={fixture.vm} status={fixture.status} actions={actions} overlay={fixture.overlay} toast={toast} />;
}
