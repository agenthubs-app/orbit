import { helpNs as en } from "../../../i18n/en/helpNs";
import { helpNs as ja } from "../../../i18n/ja/helpNs";
import { helpNs as zh } from "../../../i18n/zh/helpNs";

const copy = { ja, zh, en };
type CopyKey<T> = T extends `helpNs.${infer Key}` ? Key : never;
export type HelpCopyKey = CopyKey<keyof typeof ja>;

export function helpCopy(language: keyof typeof copy, key: HelpCopyKey): string {
  return copy[language][`helpNs.${key}`];
}
