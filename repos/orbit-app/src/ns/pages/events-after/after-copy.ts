import ja from "../../../i18n/ja/eventsAfterNs";
import zh from "../../../i18n/zh/eventsAfterNs";
import en from "../../../i18n/en/eventsAfterNs";
export type AXKey = keyof typeof ja extends `eventsAfterNs.${infer K}`
  ? K
  : never;
export function afterCopy(
  language: "ja" | "zh" | "en",
  key: AXKey,
  p: Record<string, string | number> = {},
): string {
  const text =
    ({ ja, zh, en }[language] as Record<string, string>)[
      `eventsAfterNs.${key}`
    ] ?? "";
  return text.replace(/\{(\w+)\}/gu, (all, k: string) =>
    p[k] === undefined ? all : String(p[k]),
  );
}
