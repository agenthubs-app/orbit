// Only design fixtures use this adapter. Live names, notes and other user data
// never pass through the design-board dictionaries.
import { nsText, type NsMsg } from "../../../app/(app)/app/orbit-ns/ns-text";

type Dictionary = Record<string, { zh: string; en: string }>;
export type LocalizedFixture<T> = T & { locales?: { zh: T; en: T } };

export function withFixtureLocales<T extends object>(fixture: T, dictionary: Dictionary): LocalizedFixture<T> {
  const localize = (value: unknown, language: "zh" | "en"): unknown => {
    if (typeof value === "string") {
      const key = value.trim();
      return dictionary[key] ? value.replace(key, dictionary[key][language]) : value;
    }
    if (Array.isArray(value)) return value.map(item => localize(item, language));
    if (!value || typeof value !== "object") return value;
    // UI copy already has its own language variants. Composed sample sentences
    // must be translated as a whole, just like a text node on the design board.
    if ("ja" in value && "zh" in value && "en" in value) return value;
    if ("j" in value || "t" in value && "p" in value) {
      const key = nsText(value as NsMsg, "ja");
      if (dictionary[key.trim()]) return localize(key, language);
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localize(item, language)]));
  };
  return { ...fixture, locales: { zh: localize(fixture, "zh") as T, en: localize(fixture, "en") as T } };
}
