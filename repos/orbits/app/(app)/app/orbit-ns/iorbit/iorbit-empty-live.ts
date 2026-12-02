"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { answerFresh, FRESH, lastAnswer, onAnswersStale, rememberAnswer } from "../../orbit-last-answer";
import { getSharedReadAccount, sharedRead } from "../../orbit-shared-read";
import { useSharedReadAccount } from "../../orbit-shared-read-account";
import type { NsIOrbitVM } from "./iorbit-vm";

type Information = NonNullable<NsIOrbitVM["information"]>;
const KEY = "agent:ns-iorbit-information";
const planFields = z.object({ current: z.object({ goal: z.string() }).nullable() });
const profileFields = z.object({ profile: z.object({ seeking: z.array(z.string()).optional() }).nullable() });

/** Same two sources as settings/iorbit/iorbit-live.ts, projecting only displayed fields.
 * No recommendation preference, bio, memories, semantic search, or model reads. */
export async function readNsIOrbitInformation(fetcher: typeof fetch = fetch, signal?: AbortSignal): Promise<Information> {
  const read = async (url: string) => {
    const response = await fetcher(url, { cache: "no-store", signal });
    const body = await response.json();
    if (!response.ok || body.success !== true) throw Error("iOrbit information unavailable");
    return body.data;
  };
  const [plan, profile] = await Promise.all([
    read("/api/agent/plans/v2/summary").then(value => planFields.parse(value)),
    read("/api/profile").then(value => profileFields.parse(value)),
  ]);
  return { goal: plan.current?.goal ?? null, asks: profile.profile?.seeking ?? [] };
}

/** Reserve the information card while opening a new chat; keep account-scoped answers isolated. */
export function useNsIOrbitInformation(active: boolean, status: true): { information: Information | null; pending: boolean };
export function useNsIOrbitInformation(active: boolean): Information | null;
export function useNsIOrbitInformation(active: boolean, status = false) {
  const { account, ready } = useSharedReadAccount();
  const [state, setState] = useState<{ owner: string | null; value: Information | null; settled: boolean }>(() => ({ owner: account, value: lastAnswer<Information>(KEY) ?? null, settled: Boolean(lastAnswer<Information>(KEY)) }));
  useEffect(() => {
    if (!active || !ready || !account) return;
    let alive = true;
    let reading = false;
    const controller = new AbortController();
    const valid = () => alive && account === getSharedReadAccount();
    setState({ owner: account, value: lastAnswer<Information>(KEY) ?? null, settled: Boolean(lastAnswer<Information>(KEY)) });
    const refresh = async (force = true) => {
      if (reading || (!force && lastAnswer<Information | null>(KEY) && answerFresh(KEY, FRESH.slow))) return;
      reading = true;
      try {
        const value = await sharedRead(KEY, signal => readNsIOrbitInformation(fetch, signal), controller.signal);
        if (valid()) { rememberAnswer(KEY, value); setState({ owner: account, value, settled: true }); }
      } catch {
        if (valid()) { rememberAnswer(KEY, null); setState({ owner: account, value: null, settled: true }); }
      } finally { reading = false; }
    };
    void refresh(false);
    const focus = () => void refresh();
    const off = onAnswersStale(areas => { if (!areas || areas.includes("agent")) void refresh(); });
    window.addEventListener("focus", focus);
    return () => { alive = false; controller.abort(); off(); window.removeEventListener("focus", focus); };
  }, [active, ready, account]);
  const owned = ready && account && state.owner === account;
  const information = active && owned ? state.value : null;
  return status ? { information, pending: active && (!owned || !state.settled) } : information;
}
