"use client";

import { useEffect, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { signOutAndForget } from "../../../orbit-sign-out";
import { FRESH, answerFresh, lastAnswer, rememberAnswer, onAnswersStale } from "../../../orbit-last-answer";
import { useSharedReadAccount } from "../../../orbit-shared-read-account";
import { getSharedReadAccount } from "../../../orbit-shared-read";
import { accountRightsApi, AccountRightsApiError } from "../../../orbit-2026/account-rights/api";
import { clearWebAccountRightsData, hasUnsyncedWebDrafts } from "../../../orbit-2026/account-rights/local-data";
import { accountDeletionSummarySchema } from "../../../../../../shared/api-schema/account-deletion-summary";
import { accountDeletionRequestSchema } from "../../../../../../shared/api-schema/account";
import { NsSettingsPage, useNsSettingsMe } from "../NsSettingsFrame";
import { useNsText } from "../../ns-ui";
import { ST_G1B as C } from "../settings-copy";
import { nsAccountLiveVM, type NsAccountAnswer } from "./account-live";
import { NsAccountFixtureScreen } from "./NsAccountFixtureScreen";
import type { NsAccountActions, NsAccountVariant } from "./account-vm";
import type { NsMsg } from "../../ns-text";

async function json(url: string) {
  const response = await fetch(url, { cache: "no-store" });
  const body = await response.json();
  if (!response.ok || body.success !== true) throw new AccountRightsApiError(response.status, body.error?.code ?? "UNAVAILABLE");
  return body.data;
}

export function NsAccountLive({ variant }: { variant: "account" | "leave" | "pending" | "deleted" }) {
  const { language } = useOrbitLanguage(), t = useNsText(), router = useRouter();
  const me = useNsSettingsMe(), { account: owner, ready } = useSharedReadAccount();
  const resultPage = variant === "pending" || variant === "deleted";
  const key = `settings:ns-account:${resultPage ? variant : "overview"}`;
  const [answer, setAnswer] = useState<NsAccountAnswer | null>(() => lastAnswer(key) ?? null);
  const answerOwner = useRef(owner);
  const visible = answerOwner.current === owner ? answer : null;
  const [step, setStep] = useState<"leave" | "verify">("leave");
  const [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState<NsMsg | null>(null);
  const [passwordError, setPasswordError] = useState(false), [googleReceipt, setGoogleReceipt] = useState<string | null>(null);
  const [unsynced, setUnsynced] = useState(false), [hostConflict, setHostConflict] = useState(false), [retry, setRetry] = useState(0);
  const pending = useRef(false), generation = useRef(0);
  const googleAttempt = useRef<{ owner: string | null; work: Promise<string> } | null>(null);
  const googleReturn = useRef<boolean | null>(null);
  const interactionScope = `${owner}:${variant}`;
  const interactionOwner = useRef(interactionScope);
  useEffect(() => {
    if (!ready) return;
    let alive = true, reading = false;
    const epoch = ++generation.current;
    const valid = () => alive && epoch === generation.current && owner === getSharedReadAccount();
    // Reading can restart (Strict Mode, router context, retry) without resetting
    // a completed reauthentication or a step the user has already reached.
    if (interactionOwner.current !== interactionScope) {
      interactionOwner.current = interactionScope;
      setProblem(null); setStep("leave"); setGoogleReceipt(null); setHostConflict(false); googleAttempt.current = null; googleReturn.current = null;
    }
    answerOwner.current = owner; setAnswer(lastAnswer(key) ?? null);
    setUnsynced(!resultPage && hasUnsyncedWebDrafts());
    if (variant === "pending") void clearWebAccountRightsData().then(ok => { if (valid() && !ok) setProblem(C.generalError); });
    const refresh = async (force = true) => {
      if (reading || pending.current || (!force && answerFresh(key, FRESH.list))) return;
      reading = true;
      try {
        const deletionRead = accountRightsApi.getDeletion().then(value => value === null ? null : accountDeletionRequestSchema.parse(value));
        const value: NsAccountAnswer = resultPage
          ? { deletion: await deletionRead, summary: null, profile: null, method: "credentials" }
          : await Promise.all([deletionRead, json("/api/account/deletion-request/summary"), json("/api/profile"), accountRightsApi.method()])
            .then(([deletion, summary, profile, method]) => ({ deletion, summary: accountDeletionSummarySchema.parse(summary), profile, method }));
        if (!valid()) return;
        if (value.deletion?.status === "deleted" && variant !== "deleted") { router.replace("/app/account/deleted"); return; }
        if ((value.deletion?.status === "pending" || value.deletion?.status === "purging") && variant !== "pending") { router.replace("/app/account/pending"); return; }
        if (resultPage && (!value.deletion || value.deletion.status === "cancelled")) { router.replace("/app/settings/account"); return; }
        rememberAnswer(key, value); setAnswer(value); setFailed(false);
      } catch (error) {
        if (!valid()) return;
        // Deletion removes the sign-in identity. Keep the existing public,
        // content-free completion page usable after that session is gone.
        if (variant === "deleted" && error instanceof AccountRightsApiError && error.status === 401) {
          setAnswer({ deletion: null, summary: null, profile: null, method: "credentials" }); setFailed(false); return;
        }
        if (error instanceof AccountRightsApiError && error.status === 401) router.replace(`/app/account/login?next=${encodeURIComponent(resultPage ? "/app/account/pending" : "/app/settings/account")}`);
        else setFailed(true);
      } finally { reading = false; }
    };
    void refresh(resultPage || retry > 0);
    const off = onAnswersStale(() => void refresh());
    const focus = () => void refresh(); window.addEventListener("focus", focus);
    // Only the OAuth callback page may consume this marker, and only when it
    // was already present on entry (not when this page starts a new challenge).
    googleReturn.current ??= variant === "leave" && window.sessionStorage.getItem("orbit-deletion-google-return") === "1";
    if (googleReturn.current) {
      // React Strict Mode replays effects. Keep the one-time challenge's in-flight
      // receipt across that replay; only the active effect consumes the return marker.
      if (!googleAttempt.current || googleAttempt.current.owner !== owner) googleAttempt.current = { owner, work: accountRightsApi.reauthGoogle() };
      setStep("verify");
      void googleAttempt.current.work.then(receipt => {
        if (valid()) { setGoogleReceipt(receipt); window.sessionStorage.removeItem("orbit-deletion-google-return"); googleAttempt.current = null; googleReturn.current = false; }
      }).catch(() => {
        if (valid()) { setProblem(C.generalError); window.sessionStorage.removeItem("orbit-deletion-google-return"); googleAttempt.current = null; googleReturn.current = false; }
      });
    }
    return () => { alive = false; off(); window.removeEventListener("focus", focus); };
  }, [owner, ready, key, resultPage, variant, retry, router, interactionScope]);

  const blocked = Boolean(visible?.summary?.hostBlockers.length || hostConflict);
  const mutate = async (work: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setProblem(null); setPasswordError(false);
    const actor = getSharedReadAccount(), epoch = generation.current;
    try { await work(); }
    catch (error) {
      if (actor !== getSharedReadAccount() || epoch !== generation.current) return;
      const reason = error instanceof AccountRightsApiError ? error.reason : "";
      if (reason === "HOST_EVENT_HAS_REGISTRATIONS") { setHostConflict(true); setRetry(n => n + 1); }
      setPasswordError(reason === "invalid_credentials");
      setProblem(reason === "HOST_EVENT_HAS_REGISTRATIONS" ? C.hostBlocked : reason === "invalid_credentials" ? C.passwordError : reason === "rate_limited" ? C.rateLimited : reason === "DELETION_TOO_LATE" ? C.cancelTooLate : C.generalError);
    } finally { pending.current = false; if (actor === getSharedReadAccount()) setBusy(false); }
  };
  const actions: NsAccountActions = {
    busy, blocked, method: visible?.method ?? "credentials", passwordError, googleReady: Boolean(googleReceipt),
    canCancel: visible?.deletion?.status === "pending" && Date.parse(visible.deletion.purgeAfter) > Date.now(), problem, unsynced,
    next: () => { if (!blocked && !busy) setStep("verify"); }, close: () => { if (blocked) router.push("/app/settings/account"); else setStep("leave"); },
    request: (password, confirmed) => {
      if (!visible || blocked || !confirmed || (visible.method === "google" ? !googleReceipt : !password)) return;
      void mutate(async () => {
        const receipt = visible.method === "google" ? googleReceipt! : await accountRightsApi.reauthPassword(password);
        await accountRightsApi.requestDeletion(receipt); await clearWebAccountRightsData(); window.location.assign("/app/account/pending");
      });
    },
    google: () => void mutate(async () => {
      await accountRightsApi.reauthGoogleStart(); window.sessionStorage.setItem("orbit-deletion-google-return", "1");
      await signIn("google", { callbackUrl: "/app/settings/account/delete" }, { prompt: "login", max_age: "0", claims: JSON.stringify({ id_token: { auth_time: { essential: true } } }) });
    }),
    cancel: () => { if (actions.canCancel) void mutate(async () => { await accountRightsApi.cancelDeletion(); window.location.assign("/app/settings/account"); }); },
    logout: () => void signOutAndForget("/app/account/login?next=/app/account/pending"),
  };
  if (!visible) {
    const body = <div className="card" aria-busy={!failed}><div className="st2-empty"><p role={failed ? "alert" : "status"}>{t(failed ? C.loadError : C.loading)}</p>{failed ? <button type="button" className="btn3" onClick={() => setRetry(n => n + 1)}>{t(C.retry)}</button> : null}</div></div>;
    return <NsSettingsPage on="account" title={variant === "account" ? C.account : C.leave} desc={variant === "account" ? C.accountSub : C.leaveSub}
      back={variant === "leave" ? { label: C.account, href: "/app/settings/account" } : undefined}
      mobileBack={variant === "leave" ? { label: C.account, href: "/app/settings/account" } : undefined} body={body} mobile={body} />;
  }
  const screenVariant: NsAccountVariant = variant === "leave" ? blocked ? "host" : step : variant;
  return <NsAccountFixtureScreen key={`${owner}:${variant}`} vm={nsAccountLiveVM(visible, me, language)} variant={screenVariant} actions={actions} />;
}
