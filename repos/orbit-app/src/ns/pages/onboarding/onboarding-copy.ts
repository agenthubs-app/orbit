import { onboardingNs as en } from "../../../i18n/en/onboardingNs";
import { onboardingNs as ja } from "../../../i18n/ja/onboardingNs";
import { onboardingNs as zh } from "../../../i18n/zh/onboardingNs";

const copy = { ja, zh, en };
type CopyKey<T> = T extends `onboardingNs.${infer Key}` ? Key : never;
export type ObCopyKey = CopyKey<keyof typeof ja>;

/** 引导新页的文字（页面级分文件，不进 i18n index）。{name} 占位按 params 替换。 */
export function obCopy(language: keyof typeof copy, key: ObCopyKey, params?: Record<string, string | number>): string {
  const text: string = copy[language][`onboardingNs.${key}`];
  return params ? text.replace(/\{(\w+)\}/gu, (all, name: string) => (name in params ? String(params[name]) : all)) : text;
}
