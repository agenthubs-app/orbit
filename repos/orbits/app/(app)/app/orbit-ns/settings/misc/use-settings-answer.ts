"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FRESH, answerFresh, lastAnswer, rememberAnswer, onAnswersStale } from "../../../orbit-last-answer";
import { useSharedReadAccount } from "../../../orbit-shared-read-account";
import { getSharedReadAccount } from "../../../orbit-shared-read";

/** Account-bound memory answers, refreshed by focus and the existing change/write cursor. */
export function useSettingsAnswer<T>(key: string, read: () => Promise<T>) {
  const { account, ready } = useSharedReadAccount();
  const [answer, setAnswer] = useState<{ owner: string | null; key: string; value: T } | null>(() => {
    if (!ready || !account || account !== getSharedReadAccount()) return null;
    const value = lastAnswer<T>(key); return value === undefined ? null : { owner: account, key, value };
  });
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef<object | null>(null), generation = useRef(0), readRef = useRef(read);
  const scope = useRef({ account, ready, key }), mounted = useRef(false);
  const refreshRef = useRef<() => Promise<void>>(async () => {});
  readRef.current = read;
  scope.current = { account, ready, key };
  useEffect(() => {
    if (!ready || !account) { mounted.current = false; refreshRef.current = async () => {}; return; }
    mounted.current = true;
    let alive = true, reading = false;
    const epoch = ++generation.current;
    pending.current = null;
    const valid = () => alive && scope.current.ready && scope.current.account === account && scope.current.key === key && epoch === generation.current && account === getSharedReadAccount();
    const cached = account === getSharedReadAccount() ? lastAnswer<T>(key) : undefined;
    setAnswer(cached === undefined ? null : { owner: account, key, value: cached }); setFailed(false); setBusy(false);
    const refresh = async () => {
      if (!valid() || reading || pending.current) return;
      reading = true;
      try { const value = await readRef.current(); if (valid()) { rememberAnswer(key, value); setAnswer({ owner: account, key, value }); setFailed(false); } }
      catch { if (valid()) setFailed(true); }
      finally { reading = false; }
    };
    refreshRef.current = refresh;
    if (!answerFresh(key, FRESH.list)) void refresh();
    const off = onAnswersStale(() => void refresh());
    const focus = () => void refresh(); window.addEventListener("focus", focus);
    return () => { alive = false; mounted.current = false; off(); window.removeEventListener("focus", focus); };
  }, [account, ready, key]);
  const refresh = useCallback(() => refreshRef.current(), []);
  const mutate = useCallback(async (work: () => Promise<void>) => {
    if (!mounted.current || !ready || !account || account !== getSharedReadAccount() || scope.current.account !== account || scope.current.key !== key || !scope.current.ready || pending.current) return;
    const token = {}; pending.current = token; setBusy(true);
    const owner = getSharedReadAccount(), epoch = generation.current;
    try { await work(); }
    finally {
      if (pending.current === token) pending.current = null;
      if (mounted.current && scope.current.ready && scope.current.account === owner && scope.current.key === key && owner === getSharedReadAccount() && epoch === generation.current) { setBusy(false); await refreshRef.current(); }
    }
  }, [account, ready, key]);
  return { answer: ready && account && account === getSharedReadAccount() && answer?.owner === account && answer.key === key ? answer.value : null, failed, busy, refresh, mutate, account };
}
