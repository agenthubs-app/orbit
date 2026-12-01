/**
 * 多语拼接串（「日本語 / 中文 / English」）的段间分隔符。拼接方一律用两边带空格的 ` / `
 * （shared/ui/bilingual.ts、language-normalization-service 等），所以只在这里切；
 * 正文里不带空格的斜杠（日期「12/5」、「日本/中国」、「A/B テスト」）是内容本身，不能切。
 * 2026-12-01：iOrbit 推荐理由「等我 12/5 前发日文概要」曾按任意斜杠切段再用空格拼回，显示成「12 5」。
 */
export const LANGUAGE_VARIANT_SLASH = /\s+\/\s+/u;
