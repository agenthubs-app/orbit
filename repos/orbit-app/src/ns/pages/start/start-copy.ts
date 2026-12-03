import { startNs as en } from "../../../i18n/en/startNs";
import { startNs as ja } from "../../../i18n/ja/startNs";
import { startNs as zh } from "../../../i18n/zh/startNs";

const copy = { ja, zh, en };
type CopyKey<T> = T extends `startNs.${infer Key}` ? Key : never;
export type StartCopyKey = CopyKey<keyof typeof ja>;

export function startCopy(language: keyof typeof copy, key: StartCopyKey): string {
  return copy[language][`startNs.${key}`];
}

export const START_KIND_ICON = {
  "fundraising": "wallet",
  "sales": "building",
  "hiring": "user",
  "partnership": "hand",
  "launch": "chart",
  "career": "brief"
} as const;
