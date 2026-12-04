import ja from "../../../i18n/ja/eventsVenueNs";
import zh from "../../../i18n/zh/eventsVenueNs";
import en from "../../../i18n/en/eventsVenueNs";
export type VXKey = keyof typeof ja extends `eventsVenueNs.${infer K}`
  ? K
  : never;
export function venueCopy(
  language: "ja" | "zh" | "en",
  key: VXKey,
  p: Record<string, string | number> = {},
): string {
  const text =
    ({ ja, zh, en }[language] as Record<string, string>)[
      `eventsVenueNs.${key}`
    ] ?? "";
  return text.replace(/\{(\w+)\}/gu, (all, k: string) =>
    p[k] === undefined ? all : String(p[k]),
  );
}
