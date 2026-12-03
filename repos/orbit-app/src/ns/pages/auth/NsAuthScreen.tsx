import { type Href, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, View, type TextInput } from "react-native";

import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { reportRegisterOpened, signupSourceOf, signupVisitorId } from "../../../api/signup-funnel";
import { authReturnStorage } from "../../../storage/auth-return-storage";
import { profileOnboardingStorage } from "../../../storage/profile-onboarding-storage";
import type { PasswordResetResponse } from "../../../api/contract/password-reset";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { resetStackTo } from "../../../components/shell-navigation";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { credentialsLandingHref, readMustChangePassword, trimPastedPassword } from "../../../view-models/password-change";
import {
  accountAuthToView,
  accountAuthEmailError,
  accountAuthPasswordError,
  isGoogleSignInCancelled,
  localizeAuthMessage,
  nextHrefForAccountAuthSubmit,
  normalizedNext,
  rememberSignupFallbackEmail,
  signedInHref,
  takeSignupFallbackEmail,
  type AccountAuthFieldView,
  type AccountAuthMode,
} from "../../../view-models/account-auth";
import { NsAuthSheetView } from "./NsAuthSheetView";
import { NsLandingView } from "./NsLandingView";
import { nsMailLink } from "./ns-auth-model";

function firstParam(value: string | string[] | undefined, fallback = ""): string {
  if (Array.isArray(value)) {
    return value[0] ?? fallback;
  }

  return value ?? fallback;
}

export function NsAuthScreen({ mode }: { mode: AccountAuthMode }) {
  const params = useLocalSearchParams<{
    created?: string | string[];
    email?: string | string[];
    next?: string | string[];
  }>();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Problems found before sending, shown on their own field.
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AccountAuthFieldView["name"], string>>>({});
  const emailInput = useRef<TextInput>(null);
  const passwordInput = useRef<TextInput>(null);
  const inputs = { email: emailInput, password: passwordInput };
  const [agreed, setAgreed] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);
  // Signed up and signed in: the verification mail's popup (VA1), and where its button goes on to.
  const [mailSent, setMailSent] = useState<{ email: string; href: string } | null>(null);
  // Login / forgot-password links only help when the server refused the sign-up (e.g. the address is taken), not for a short password.
  const [signupRefused, setSignupRefused] = useState(false);
  const [devicePendingWrites, setDevicePendingWrites] = useState<{
    baseUrl: string;
    count: number | null;
  } | null>(null);
  const auth = useOrbitAuthSession();
  const locale = useOrbitLocale();
  const client = useOrbitApiClient();
  const server = useOrbitApiBaseUrl();
  const actorId = auth.user?.id ?? null;
  const ready = auth.ready && server.ready;
  const [scope, setScope] = useState({ client, actorId, ready, mode });
  const scopeRef = useRef(scope);
  const mounted = useRef(true);
  const authPending = useRef(false);
  const authScopeKey = `${server.baseUrl}\u0000${mode}`;
  const authScopeRef = useRef(authScopeKey);
  const recoveryPending = useRef(false);
  // Email + password sign-in succeeded: where it was going, until the account's mustChangePassword is read with the new session.
  const [landing, setLanding] = useState<string | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!ready || mode !== "login" || Platform.OS === "web") {
      setDevicePendingWrites(null);
      return;
    }

    let active = true;
    const requestedBaseUrl = server.baseUrl;
    setDevicePendingWrites(null);
    void auth.readPendingWritesOnDevice().then(
      count => {
        if (active) setDevicePendingWrites({ baseUrl: requestedBaseUrl, count });
      },
      () => {
        if (active) setDevicePendingWrites({ baseUrl: requestedBaseUrl, count: null });
      },
    );
    return () => { active = false; };
  }, [auth.readPendingWritesOnDevice, mode, ready, server.baseUrl]);
  useEffect(() => {
    if (landing === null) return;
    let live = true;
    // Runs on the render that carries `landing`, which already has the session signIn() accepted.
    // An unreadable status never blocks sign-in (as Web credentialsLandingPath).
    void readMustChangePassword({ baseUrl: server.baseUrl, cookieHeader: auth.cookieHeader }).then((mustChange) => {
      if (live && mounted.current) resetStackTo(router, credentialsLandingHref(mustChange, landing));
    });
    return () => { live = false; };
  }, [auth.cookieHeader, landing, router, server.baseUrl]);
  const view = useMemo(
    () => accountAuthToView(mode, { googleEnabled: auth.googleEnabled, t: locale.t }),
    [auth.googleEnabled, locale.t, mode]
  );
  const next = normalizedNext(firstParam(params.next, view.defaultNext));
  const created = firstParam(params.created) === "1";
  const [values, setValues] = useState<Record<AccountAuthFieldView["name"], string>>({
    email: firstParam(params.email),
    password: ""
  });
  useEffect(() => {
    if (mode === "forgot") return;
    const fallbackEmail = takeSignupFallbackEmail(next);
    if (fallbackEmail) setValues((current) => current.email ? current : { ...current, email: fallbackEmail });
  }, [mode, next]);
  useEffect(() => {
    if (mode === "signup" && server.ready) void reportRegisterOpened(server.baseUrl, signupSourceOf(next));
  // Once per opening of the page, not per change of `next`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, server.baseUrl, server.ready]);
  // The popup is the only thing between the new account and onboarding: closing the App there keeps the way back.
  const returnScope = mailSent && auth.actorId ? auth.actorId : null;
  useEffect(() => {
    if (returnScope) void profileOnboardingStorage.writeReturn({ actorId: returnScope, baseUrl: server.baseUrl }, next);
  }, [next, returnScope, server.baseUrl]);
  const accepted = mode === "forgot" && notice !== null;
  const navigation = useNavigation();
  useEffect(() => {
    if (!mailSent) return;
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [mailSent, navigation]);

  if (authScopeRef.current !== authScopeKey) {
    authScopeRef.current = authScopeKey;
    authPending.current = false;
  }

  if (scope.client !== client || scope.actorId !== actorId || scope.ready !== ready || scope.mode !== mode) {
    const nextScope = { client, actorId, ready, mode };
    scopeRef.current = nextScope;
    setScope(nextScope);
    authPending.current = false;
    setSubmitting(false);
    setFieldErrors({});
    if (mode === "forgot" || scope.mode === "forgot") {
      recoveryPending.current = false;
      setValues({ email: "", password: "" });
      setNotice(null);
      setError(null);
    }
    return null;
  }

  function updateValue(name: AccountAuthFieldView["name"], value: string) {
    setFieldErrors(({ [name]: _cleared, ...rest }) => rest);
    setValues((current) => ({
      ...current,
      // Login: a pasted password loses its surrounding spaces (as Web); typing is untouched.
      [name]: mode === "login" && name === "password" ? trimPastedPassword(current.password, value) : value
    }));
  }

  function changeConsent(value: boolean) {
    setAgreed(value);
    if (value) setConsentMissing(false);
  }

  function navigateTo(href: string) {
    router.push(href as Href);
  }

  /** Login ↔ signup: next stays in the URL, the typed email is handed over in-process. */
  function switchMode(href: string) {
    if (values.email.trim()) rememberSignupFallbackEmail(values.email, next);
    navigateTo(`${href}?next=${encodeURIComponent(next)}`);
  }

  async function submit() {
    if (mode === "forgot") {
      if (!ready || recoveryPending.current) return;
      recoveryPending.current = true;
      const requestScope = scope;
      const isCurrent = () => mounted.current && scopeRef.current === requestScope;
      setSubmitting(true);
      setNotice(null);
      setError(null);
      try {
        const result = await client.post<PasswordResetResponse>("/api/auth/password-reset/request", {
          body: { email: values.email.trim() }
        });
        if (!isCurrent()) return;
        // QA-D: the API client turns server errors into fixed Chinese text; show the UI language instead.
        if (!result.success) setError(result.status >= 500 ? locale.t("auth.forgotUnavailable") : result.error.code === "ORBIT_APP_NETWORK_ERROR" ? locale.t("auth.networkFailure") : locale.t("auth.pendingUnconfirmed"));
        else if (typeof result.data?.message !== "string" || !result.data.message.trim() || result.status >= 400) {
          setError(locale.t("auth.pendingUnconfirmed"));
        } else {
          setNotice(locale.t("auth.forgotAccepted"));
          void authReturnStorage.remember(next, "reset");
        }
      } catch {
        if (isCurrent()) setError(locale.t("auth.networkFailure"));
      } finally {
        if (isCurrent()) { recoveryPending.current = false; setSubmitting(false); }
      }
      return;
    }
    if (!ready || authPending.current || landing !== null) return;
    setSignupRefused(false);
    const problems: typeof fieldErrors = {};
    if (mode === "signup" && accountAuthEmailError(values.email)) problems.email = locale.t("auth.err.emailInvalid");
    const passwordError = accountAuthPasswordError(values.password);
    if (passwordError) problems.password = locale.t(passwordError === "too-long" ? "auth.err.passwordTooLong" : "auth.err.passwordTooShort");
    setFieldErrors(problems);
    const consentProblem = mode === "signup" && !agreed;
    setConsentMissing(consentProblem);
    const firstProblem = problems.email ? "email" : problems.password ? "password" : null;
    if (firstProblem || consentProblem) {
      setNotice(null);
      setError(null);
      if (firstProblem) inputs[firstProblem].current?.focus();
      return;
    }
    authPending.current = true;
    const requestAuthScope = authScopeKey;
    const isCurrent = () => mounted.current && authScopeRef.current === requestAuthScope;
    setSubmitting(true);
    setNotice(null);
    setError(null);

    try {
      if (mode === "signup") {
        const visitorId = await signupVisitorId();
        if (!isCurrent()) return;
        const result = await auth.register({
          email: values.email,
          language: locale.language,
          password: values.password,
          source: signupSourceOf(next),
          ...(visitorId ? { visitorId } : {})
        });

        if (!isCurrent()) return;
        if (!result.success) {
          setError(localizeAuthMessage(result.message, locale.t) ?? locale.t("auth.signupFailure"));
          setSignupRefused(true);
          return;
        }

        const signedIn = await auth.signIn({ email: values.email, password: values.password, redirectTo: next });
        if (!isCurrent()) return;
        if (!signedIn.success) rememberSignupFallbackEmail(values.email, next);
        // Signed in now: nothing from before (welcome, login, signup) stays to go back to.
        const href = signedIn.success ? signedInHref({ next, pendingDeletion: signedIn.pendingDeletion }) : nextHrefForAccountAuthSubmit({ mode: "signup", next });
        if (result.mailSentTo) setMailSent({ email: result.mailSentTo, href });
        else resetStackTo(router, href);
        return;
      }

      const result = await auth.signIn({
        email: values.email,
        password: values.password,
        redirectTo: next
      });

      if (!isCurrent()) return;
      if (!result.success) {
        setError(localizeAuthMessage(result.message, locale.t) ?? locale.t("auth.loginFailure"));
        return;
      }

      if (result.pendingDeletion) {
        resetStackTo(router, "/account/pending");
        return;
      }
      // First sign-in of an account created with an initial password: change it first (checked once the new session is in).
      setLanding(next);
    } finally {
      if (isCurrent()) {
        authPending.current = false;
        setSubmitting(false);
      }
    }
  }

  async function startGoogleSignIn() {
    if (!ready || authPending.current) return;
    authPending.current = true;
    const requestAuthScope = authScopeKey;
    const isCurrent = () => mounted.current && authScopeRef.current === requestAuthScope;
    setSubmitting(true);
    setNotice(null);
    setError(null);

    try {
      await authReturnStorage.remember(next);
      const result = await auth.startGoogleSignIn({ redirectTo: next, signup: { source: signupSourceOf(next), visitorId: await signupVisitorId() } });

      if (!isCurrent()) return;
      if (!result.success) {
        if (isGoogleSignInCancelled(result.message)) {
          setNotice(locale.t("auth.googleCancelled"));
        } else {
          setError(localizeAuthMessage(result.message, locale.t) ?? locale.t("auth.googleIncomplete"));
        }
        return;
      }

      // Google completes a session even when launched from the signup screen.
      resetStackTo(router, signedInHref({ next, pendingDeletion: result.pendingDeletion }));
    } finally {
      if (isCurrent()) {
        authPending.current = false;
        setSubmitting(false);
      }
    }
  }

  const close = () => router.canGoBack() ? router.back() : router.replace("/");
  const login = () => {
    if (accepted || mode === "forgot") {
      router.replace(nextHrefForAccountAuthSubmit({ mode: "forgot", next }) as Href);
    } else switchMode("/account/login");
  };
  const signup = () => switchMode("/account/signup");
  const forgot = () => navigateTo(`/account/forgot-password?next=${encodeURIComponent(next)}`);
  const pending = submitting || landing !== null;
  const pendingWrites = mode === "login" && Platform.OS !== "web" &&
    devicePendingWrites?.baseUrl === server.baseUrl && devicePendingWrites.count !== 0
    ? devicePendingWrites.count === null
      ? locale.t("auth.devicePendingWritesUnknown")
      : locale.t("auth.devicePendingWriteCount", { count: devicePendingWrites.count })
    : null;
  const state = mailSent ? "signup-sent" : accepted ? "forgot-sent" : mode;

  return <View style={{ flex: 1 }}>
    <View style={{ flex: 1 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      <NsLandingView full={false} language={locale.language} googleEnabled={auth.googleEnabled}
        onLogin={login} onSignup={signup} onGoogle={startGoogleSignIn} onHelp={() => router.push("/help")} />
    </View>
    <NsAuthSheetView state={state} language={locale.language} t={locale.t} googleEnabled={auth.googleEnabled}
      email={mailSent ? values.email.trim() || mailSent.email : accepted ? values.email.trim() : values.email} password={values.password}
      mailLink={mailSent ? nsMailLink(server.baseUrl, "verify") : accepted ? nsMailLink(server.baseUrl, "reset") : undefined}
      emailRef={emailInput} passwordRef={passwordInput} emailError={fieldErrors.email} passwordError={fieldErrors.password}
      error={error} notice={created ? locale.t("auth.createdNotice") : accepted ? null : notice} deviceNotice={pendingWrites}
      pending={pending} disabled={!ready} submittingLabel={view.busyLabel}
      agreed={agreed} consentMissing={consentMissing} signupRefused={signupRefused}
      onChange={(name, value) => { if (name === "email" || name === "password") updateValue(name, value); }}
      onConsent={changeConsent} onClose={close} onLogin={login} onSignup={signup} onForgot={forgot}
      onGoogle={startGoogleSignIn} onSubmit={() => { if (mailSent) resetStackTo(router, mailSent.href); else void submit(); }}
      onTerms={() => navigateTo("/legal/terms")} onPrivacy={() => navigateTo("/legal/privacy")} />
  </View>;
}
