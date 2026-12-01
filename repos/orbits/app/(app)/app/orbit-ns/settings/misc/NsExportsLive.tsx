"use client";
import { useRef, useState } from "react";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { getSharedReadAccount } from "../../../orbit-shared-read";
import { signOutAndForget } from "../../../orbit-sign-out";
import { accountRightsApi, AccountRightsApiError } from "../../../orbit-2026/account-rights/api";
import { useNsText } from "../../ns-ui";
import { NsSettingsPage, useNsSettingsMe } from "../NsSettingsFrame";
import { ST_G1G as C } from "../settings-copy";
import { N4 } from "./n4-copy";
import { useSettingsAnswer } from "./use-settings-answer";
import { exportCreateInput, nsExportsVM, readNsExports } from "./exports-live";
import { NsExportsScreen } from "./NsExportsScreen";

export function NsExportsLive() {
  const t = useNsText(), { language } = useOrbitLanguage(), me = useNsSettingsMe();
  const resource = useSettingsAnswer("settings:ns-exports", readNsExports);
  const [error, setError] = useState<{ owner: string | null; reason: string } | null>(null);
  const key = useRef<{ payload: string; key: string } | null>(null);
  const reason = error?.owner === resource.account ? error.reason : "";
  const fail = (error: unknown, owner: string | null) => {
    if (owner === getSharedReadAccount()) setError({ owner, reason: error instanceof AccountRightsApiError ? error.reason : "UNAVAILABLE" });
  };
  if (!resource.answer) {
    const body = <div className="card" aria-busy={!resource.failed}><div className="st2-empty"><p role={resource.failed ? "alert" : "status"}>{t(resource.failed ? N4.unavailable : N4.loading)}</p>{resource.failed ? <button className="btn3" onClick={() => void resource.refresh()}>{t(N4.retry)}</button> : null}</div></div>;
    return <NsSettingsPage on="export" title={C.exports} desc={C.exportSub} body={body} mobile={body}/>;
  }
  const { vm, state } = nsExportsVM(resource.answer, me, language, t);
  const active = resource.answer.history.some(item => item.status === "queued" || item.status === "running");
  const problem = reason === "RECENT_LOGIN_REQUIRED" ? t(C.fresh) : reason === "DAILY_EXPORT_LIMIT" ? t(N4.quota) : reason === "EXPORT_IN_PROGRESS" ? t(C.active) : reason || resource.failed ? t(N4.unavailable) : "";
  return <NsExportsScreen fixture={vm} actions={{ state: reason === "RECENT_LOGIN_REQUIRED" ? "err" : state, active, busy: resource.busy, reauth: reason === "RECENT_LOGIN_REQUIRED", problem,
    prepare(selected, format) {
      if (active || resource.busy || !selected.some(Boolean)) return;
      const payload = JSON.stringify([selected, format]);
      if (key.current?.payload !== payload) key.current = { payload, key: crypto.randomUUID() };
      const request = exportCreateInput(selected, format, key.current.key), owner = getSharedReadAccount();
      void resource.mutate(async () => { try { await accountRightsApi.createExport(request); if (owner === getSharedReadAccount()) { key.current = null; setError(null); } } catch (error) { fail(error, owner); } });
    },
    download() {
      const id = resource.answer!.history[0]?.id, owner = getSharedReadAccount();
      // Re-read to obtain a fresh five-minute, actor-bound grant.
      if (id) void accountRightsApi.listExports().then(history => {
        const item = history.find(item => item.id === id);
        if (owner !== getSharedReadAccount()) return;
        if (item?.status !== "ready" || !item.downloadUrl) throw new Error("Download unavailable");
        const url = new URL(item.downloadUrl, window.location.origin);
        // The existing service may use a configured public API origin (also for App links).
        if (!["http:", "https:"].includes(url.protocol) || !url.pathname.startsWith("/api/account/exports/")) throw new Error("Invalid download URL");
        window.location.assign(url.href);
      }).catch(error => fail(error, owner));
    },
    login: () => void signOutAndForget("/app/account/login?next=/app/settings/exports"),
    refresh: () => { setError(null); void resource.refresh(); },
  }}/>;
}
