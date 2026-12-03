import { hostNs as ja } from "../../../i18n/ja/hostNs";
import { hostNs as zh } from "../../../i18n/zh/hostNs";
import { hostNs as en } from "../../../i18n/en/hostNs";

export type HostLanguage = "ja" | "zh" | "en";
type HostTranslation = Record<HostLanguage, string>;
export type HostMessage = string | HostTranslation | { t: HostTranslation; p: Record<string, string | number | HostTranslation> };

export function hostMessage(message: HostMessage, language: string): string {
  const lang = language === "zh" || language === "en" ? language : "ja";
  if (typeof message === "string") return message;
  if (!("t" in message)) return message[lang];
  return message.t[lang].replace(/\{(\w+)\}/gu, (match, key: string) => {
    const value = message.p[key];
    return value === undefined ? match : typeof value === "object" ? value[lang] : String(value);
  });
}

type CopyKey = keyof typeof ja;
type Group<Area extends string> = {
  [Key in CopyKey as Key extends `hostNs.${Area}.${infer Name}` ? Name : never]: HostTranslation;
};

function group<Area extends "center" | "create">(area: Area): Group<Area> {
  const prefix = `hostNs.${area}.`;
  const entries = (Object.keys(ja) as CopyKey[]).filter((key) => key.startsWith(prefix))
    .map((key) => [key.slice(prefix.length), { ja: ja[key], zh: zh[key], en: en[key] }]);
  return Object.fromEntries(entries) as Group<Area>;
}

export const centerCopy = group("center");
export const createCopy = group("create");
