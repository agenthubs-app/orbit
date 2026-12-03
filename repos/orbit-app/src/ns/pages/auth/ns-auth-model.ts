import type { EmailVerificationConfirmResult } from "../../../api/contract/email-verification";

import { authNs as en } from "../../../i18n/en/authNs";
import { authNs as ja } from "../../../i18n/ja/authNs";
import { authNs as zh } from "../../../i18n/zh/authNs";

const copy = { ja, zh, en };
export type NsAuthLanguage = keyof typeof copy;
type AuthNsKey = keyof typeof ja;
type CopyKey<T> = T extends `authNs.${infer Key}` ? Key : never;
export type NsAuthCopyKey = CopyKey<AuthNsKey>;

export function nsAuthCopy(language: NsAuthLanguage, key: NsAuthCopyKey): string {
  return copy[language][`authNs.${key}`];
}

export type NsAuthSheetState = "login" | "signup" | "signup-sent" | "forgot" | "forgot-sent" | "reset" | "reset-done" | "reset-invalid" | "reset-paste";
export type NsVerifyState = "done" | "expired" | "fail";

export function nsVerifyState(result: EmailVerificationConfirmResult | null): NsVerifyState {
  if (!result) return "fail";
  return result.outcome === "expired" ? "expired" : "done";
}

export function nsSheetCanClose(state: NsAuthSheetState): boolean {
  return state !== "signup-sent";
}

export function nsMailLink(baseUrl: string, kind: "verify" | "reset"): string | undefined {
  try {
    const { host } = new URL(baseUrl);
    if (!host) return undefined;
    const path = kind === "verify" ? "/verify-email" : "/app/account/reset-password";
    return host + path + "#token=…";
  } catch {
    return undefined;
  }
}
