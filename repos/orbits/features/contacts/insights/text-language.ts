/**
 * 洞察文字（goalRelation／nextStep／列表一句）的取语言规则（纯函数，客户端与服务端共用，不 import 任何模块）。
 *
 * 2026-12-01（方案 A）：生成时同时出 zh／en／ja；ja 之前生成的旧行只有 zh／en。
 * 取法：zh → zh；en → en；ja → ja，没有 ja（旧行、补生成前）回落 en（与此前「日文界面读 en」一致，不出空）。
 */
export type InsightTextLanguage = "zh" | "en" | "ja";

export interface InsightTextLike {
  zh: string;
  en: string;
  ja?: string;
}

/** 请求参数／界面语言 → 取文字的语言：只认 zh／ja，其余按 en。 */
export function insightTextLanguage(value: unknown): InsightTextLanguage {
  return value === "zh" ? "zh" : value === "ja" ? "ja" : "en";
}

/** 按界面语言取一句；ja 缺失回落 en。 */
export function pickInsightText(text: InsightTextLike | null | undefined, language: unknown): string {
  if (!text) return "";
  const lang = insightTextLanguage(language);
  if (lang === "zh") return text.zh;
  if (lang === "ja") return text.ja?.trim() ? text.ja : text.en;
  return text.en;
}
