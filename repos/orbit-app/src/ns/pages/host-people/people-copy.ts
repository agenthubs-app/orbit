import { hostNs as ja } from "../../../i18n/ja/hostNs";
import { hostNs as zh } from "../../../i18n/zh/hostNs";
import { hostNs as en } from "../../../i18n/en/hostNs";
import { hostMessage } from "../host-center/host-copy";

export type PeopleCopyKey = Extract<keyof typeof ja, `hostNs.${"people" | "checkin"}.${string}`>;

export function peopleCopy(language: string) {
  return (key: PeopleCopyKey, p: Record<string, string | number> = {}) =>
    hostMessage({ t: { ja: ja[key], zh: zh[key], en: en[key] }, p }, language);
}
