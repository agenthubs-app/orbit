import { publicNs as en } from "../../../i18n/en/publicNs";
import { publicNs as ja } from "../../../i18n/ja/publicNs";
import { publicNs as zh } from "../../../i18n/zh/publicNs";

const copy = { ja, zh, en };
type CopyKey<T> = T extends `publicNs.${infer Key}` ? Key : never;
export type PublicCopyKey = CopyKey<keyof typeof ja>;

export function publicCopy(language: keyof typeof copy, key: PublicCopyKey): string {
  return copy[language][`publicNs.${key}`];
}

export const PUBLIC_WEEKDAYS = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"] as const;
