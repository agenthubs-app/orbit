import { clearInitialURL, useLinkingURL } from "expo-linking";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { PasswordResetResponse } from "../../../api/contract/password-reset";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { authReturnStorage } from "../../../storage/auth-return-storage";
import { loginHrefReturningTo } from "../../../view-models/account-auth";
import { returnHref } from "../../../view-models/return-href";
import { passwordResetFragmentFromAppLink, passwordResetTokenFromFragment, passwordResetTokenFromLink, passwordResetValidation } from "../../../view-models/password-reset";

import { NsAuthSheetView } from "./NsAuthSheetView";
import { NsLandingView } from "./NsLandingView";

export function NsPasswordResetScreen() {
  const client = useOrbitApiClient();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const locale = useOrbitLocale();
  const router = useRouter();
  const params = useLocalSearchParams<{ "#"?: string | string[]; next?: string | string[] }>();
  // Opened from the login page it knows where that came from; opened from the mail, this device remembers it.
  const [remembered, setRemembered] = useState<string | null>(null);
  useEffect(() => { void authReturnStorage.read("reset").then(setRemembered); }, []);
  const loginHref = loginHrefReturningTo(returnHref(params.next) ?? remembered);
  const fragment = typeof params["#"] === "string" ? params["#"] : undefined;
  const linkingUrl = useLinkingURL();
  const nativeFragment = passwordResetFragmentFromAppLink(linkingUrl);
  const capturedFragment = fragment ?? nativeFragment;
  const actorId = auth.user?.id ?? null;
  const ready = auth.ready && server.ready;
  const [scope, setScope] = useState({ client, actorId, ready });
  const scopeRef = useRef(scope);
  const mounted = useRef(true);
  const pendingRef = useRef(false);
  const requestId = useRef(0);
  // A still-present fragment is consumed once, including across account switches.
  const fragmentHandled = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!capturedFragment) return;
    const fragmentKey = capturedFragment;
    if (!ready || fragmentHandled.current === fragmentKey) return;
    fragmentHandled.current = fragmentKey;
    requestId.current++;
    pendingRef.current = false;
    setPending(false);
    const captured = passwordResetTokenFromFragment(capturedFragment);
    setToken(captured);
    setLink("");
    setPassword("");
    setConfirmation("");
    setNotice(null);
    setError(captured ? null : locale.t("reset.invalidLink"));
    clearInitialURL();
    router.setParams({ "#": undefined });
  }, [capturedFragment, fragment, linkingUrl, ready, router]);

  if (scope.client !== client || scope.actorId !== actorId || scope.ready !== ready) {
    const nextScope = { client, actorId, ready };
    scopeRef.current = nextScope;
    setScope(nextScope);
    if (scope.ready && capturedFragment) fragmentHandled.current = capturedFragment;
    pendingRef.current = false;
    setToken(null);
    setLink("");
    setPassword("");
    setConfirmation("");
    setPending(false);
    setError(null);
    setNotice(null);
    return null;
  }

  function captureLink() {
    if (!ready || pendingRef.current) return;
    const captured = passwordResetTokenFromLink(link, client.baseUrl);
    if (!captured) { setError(locale.t("reset.invalidServerLink")); return; }
    setToken(captured);
    setLink("");
    setPassword("");
    setConfirmation("");
    setError(null);
    setNotice(null);
    router.setParams({ "#": undefined });
  }

  async function submit() {
    if (!ready || !token || pendingRef.current) return;
    const validation = passwordResetValidation(password, confirmation, locale.t);
    if (validation) { setError(validation); return; }
    const requestScope = scope;
    const submittedId = ++requestId.current;
    const isCurrent = () => mounted.current && scopeRef.current === requestScope && requestId.current === submittedId;
    pendingRef.current = true;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const result = await client.post<PasswordResetResponse>("/api/auth/password-reset/confirm", { body: { token, password } });
      if (!isCurrent()) return;
      if (!result.success) {
        setError(result.error.code === "INVALID_TOKEN" ? locale.t("auth.resetLinkUnavailable") : locale.t("reset.unconfirmed"));
        if (result.error.code === "INVALID_TOKEN") {
          setToken(null);
          setPassword("");
          setConfirmation("");
          router.setParams({ "#": undefined });
        }
        return;
      }
      if (typeof result.data?.message !== "string" || !result.data.message.trim() || result.status >= 400) {
        setError(locale.t("reset.unconfirmed"));
        return;
      }
      setToken(null);
      setLink("");
      setPassword("");
      setConfirmation("");
      setNotice(result.data.message);
      router.setParams({ "#": undefined });
    } catch {
      if (isCurrent()) setError(locale.t("reset.networkFailure"));
    } finally {
      if (isCurrent()) { pendingRef.current = false; setPending(false); }
    }
  }

  const state = token ? "reset" : notice ? "reset-done" : error ? "reset-invalid" : "reset-paste";
  const login = () => router.replace(loginHref as Href);
  const forgot = () => router.push(loginHref.replace("/account/login", "/account/forgot-password") as Href);
  const close = () => router.canGoBack() ? router.back() : login();
  const mismatch = token && error === locale.t("reset.mismatch") ? error : undefined;

  return <View style={{ flex: 1 }}>
    <View style={{ flex: 1 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <NsLandingView full={false} language={locale.language} googleEnabled={auth.googleEnabled}
        onLogin={login} onSignup={() => router.push("/account/signup")} onGoogle={login} onHelp={() => router.push("/help")} />
    </View>
    <NsAuthSheetView state={state} language={locale.language} t={locale.t}
      password={password} confirmation={confirmation} pasteLink={link} pending={pending} disabled={!ready}
      error={token ? error : null} {...(mismatch ? { confirmationError: mismatch } : {})} submittingLabel={locale.t("reset.pending")}
      onChange={(name, value) => {
        if (name === "password") setPassword(value);
        if (name === "confirmation") setConfirmation(value);
        if (name === "link") setLink(value);
      }}
      onLogin={login} onSignup={() => router.push("/account/signup")} onForgot={forgot} onClose={close}
      onSubmit={token ? submit : captureLink} onTerms={() => router.push("/legal/terms")} onPrivacy={() => router.push("/legal/privacy")} />
  </View>;
}
