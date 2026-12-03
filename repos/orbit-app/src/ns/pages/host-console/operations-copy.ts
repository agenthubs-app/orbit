import { hostNs as ja } from "../../../i18n/ja/hostNs";
import { hostNs as zh } from "../../../i18n/zh/hostNs";
import { hostNs as en } from "../../../i18n/en/hostNs";
import { hostMessage } from "../host-center/host-copy";

type Key = Extract<keyof typeof ja, `hostNs.${"console" | "matching"}.${string}`> | "hostNs.center.sPublished";
export type OperationsCopy = (key: Key, values?: Record<string, string | number>) => string;

export function operationsCopy(language: string): OperationsCopy {
  return (key, p = {}) => hostMessage({ t: { ja: ja[key], zh: zh[key], en: en[key] }, p }, language);
}
