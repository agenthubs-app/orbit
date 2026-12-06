"use client";
// 12-06 会后加人脉 · ホーム「活動終了後」横条（desktop home-new-style-proposal.html hA / mobile home-mobile.html #7）。
// 活动 = 本人参加确定且 endsAt 已过 7 天内最近的一场（home-live 给候选）；人数 = 会場の記録 推荐中不在人脈的人。
// × 关掉：「用户×活动 横条已关」记到服务端 PATCH /api/guide/state {dismissAfterEvent}（home-live 读 dismissedAfterEvents 过滤候选）；
// 同时写本机记录，服务端读 / 写失败时兜底（AE-WEB2）。
import { useEffect, useState } from "react";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { nsAddCardShows, useNsAfterAdd } from "../events/after/after-add";
import type { NsHomeAfter } from "./home-vm";

export interface NsHomeAfterView extends NsHomeAfter { sample: NonNullable<NsHomeAfter["sample"]>; close: () => void }

// 本机兜底记录（这台设备 × 活动）：只在服务端记录读 / 写失败时起作用。
const closedKey = (eventId: string) => `orbit.ns.home.after-closed:${eventId}`;

export function useNsHomeAfter(candidate: NsHomeAfter | null | undefined, design: boolean): NsHomeAfterView | null {
  const { language } = useOrbitLanguage();
  const key = candidate ? closedKey(candidate.eventId) : "";
  // null = 还没读本机记录（不先画再消失）。
  const [closed, setClosed] = useState<boolean | null>(design ? false : null);
  useEffect(() => {
    if (design || !key) return;
    try { setClosed(window.localStorage.getItem(key) === "1"); } catch { setClosed(false); }
  }, [key, design]);
  const live = useNsAfterAdd(candidate?.eventId ?? "", language as OrbitLanguage, Boolean(candidate && !design && !candidate.sample && closed === false));
  if (!candidate || closed !== false) return null;
  const close = () => {
    setClosed(true);
    if (design) return;
    try { window.localStorage.setItem(key, "1"); } catch { /* private mode: the server record still applies */ }
    void fetch("/api/guide/state", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ dismissAfterEvent: candidate.eventId }) }).catch(() => undefined);
  };
  if (candidate.sample) return { ...candidate, sample: candidate.sample, close };
  const add = live.add;
  if (!add || !nsAddCardShows(add)) return null;
  const n = add.list.filter((p) => !p.known).length;
  return { ...candidate, sample: { source: add.list.length ? add.source : "none", n }, close };
}
