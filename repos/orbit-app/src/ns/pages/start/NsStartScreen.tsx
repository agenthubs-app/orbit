import * as Crypto from "expo-crypto";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { guessGoalKindByKeywords } from "../../../api/compute/plan-templates";
import type { PlanGoalKind } from "../../../api/contract/plan-v2";
import { readAppGuideEntry } from "../../../api/guide-progress";
import { resumeOrCreateAppOnboardingIntake } from "../../../api/onboarding-plan-intake";
import { openMainTab } from "../../../components/shell-navigation";
import { emailSendText } from "../../../email-verification/EmailNotice";
import { useEmailVerification } from "../../../email-verification/EmailVerificationContext";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { usePlanApi } from "../../../screens/plan/plan-api";
import { NsStartView } from "./NsStartView";
import { buildStartGuide, type StartGuide } from "./ns-start-model";
import { startCopy } from "./start-copy";

export function NsStartScreen() {
  const router = useRouter();
  const client = useOrbitApiClient();
  const planApi = usePlanApi();
  const { language, t } = useOrbitLocale();
  const email = useEmailVerification();
  const [guide, setGuide] = useState<StartGuide | null>(null);
  const [step, setStep] = useState<StartGuide["view"]>("contacts");
  const [kind, setKind] = useState<PlanGoalKind | null>(null);
  const [pending, setPending] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [readRequest, refresh] = useState(0);
  const attempt = useRef<{ input: string; key: string } | null>(null);
  const reading = useRef(0);
  const readAt = useRef(0);
  const opening = useRef(false);

  const reload = useCallback(async () => {
    const revision = ++reading.current;
    setPending(true);
    setError("");
    const result = await readAppGuideEntry(client).catch(() => ({ kind: "failed" } as const));
    if (revision !== reading.current) return;
    if (result.kind === "onboarding") {
      router.replace("/profile/onboarding?next=%2Fstart" as Href);
      return;
    }
    const next = result.kind === "ready" ? buildStartGuide(result.guide) : null;
    setGuide(next);
    if (next) {
      readAt.current = Date.now();
      setStep(next.view);
      setKind(next.planGoal.suggestedKind ?? (next.planGoal.text.trim() ? guessGoalKindByKeywords(next.planGoal.text) : null));
    }
    setPending(false);
  }, [client, router]);

  useFocusEffect(useCallback(() => {
    // Coalesce focus events fired together by the router. A return from an
    // action that can change the guide always invalidates this window.
    if (Date.now() - readAt.current >= 1000) refresh((current) => current + 1);
    return () => { reading.current += 1; };
  }, []));
  useEffect(() => {
    if (readRequest > 0) void reload();
  }, [readRequest, reload]);

  async function make() {
    const text = guide?.planGoal.text.trim();
    if (!text || !kind || opening.current || guide?.planDone) return;
    opening.current = true;
    setBusy(true);
    setError("");
    const input = JSON.stringify([text, kind]);
    if (attempt.current?.input !== input) attempt.current = { input, key: `ios:guide-plan:${Crypto.randomUUID()}` };
    try {
      const result = await resumeOrCreateAppOnboardingIntake(planApi, {
        goalText: text, goalKind: kind, idempotencyKey: attempt.current.key,
      });
      if (result.ok) {
        readAt.current = 0;
        router.push(result.href as Href);
      }
      else setError(result.kind === "contract" ? t("guide.href") : startCopy(language, "planOpenFailed"));
    } catch {
      setError(startCopy(language, "planOpenFailed"));
    } finally {
      opening.current = false;
      setBusy(false);
    }
  }

  const banner = email && !email.verified && email.noticeVisible ? {
    label: emailSendText(email, t) ?? startCopy(language, "vnUnverified"),
    ...(email.send.kind !== "limit" && email.send.kind !== "sent" ? {
      button: startCopy(language, email.mailed ? "vnResend" : "vnSend"),
      ...(email.send.kind !== "sending" ? { onSend: email.requestMail } : {}),
    } : {}),
  } : undefined;
  return <NsStartView language={language} guide={guide} pending={pending} step={step} kind={kind} busy={busy} error={error}
    {...(banner ? { banner } : {})}
    actions={{
      home: () => openMainTab(router, "/home"),
      scan: () => {
        readAt.current = 0;
        router.push("/contacts/new/scan?returnTo=%2Fstart" as Href);
      },
      importContacts: () => {
        readAt.current = 0;
        router.push("/contacts/new/import?method=csv&returnTo=%2Fstart" as Href);
      },
      select: (next) => { setStep(next); setError(""); },
      pick: (next) => { attempt.current = null; setKind(next); },
      make: () => void make(),
      retry: () => void reload(),
    }} />;
}
