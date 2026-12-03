/**
 * The fixed qualifier vocabulary of a search query (设计稿 §3.4 出站把关 rule 1; agent-design AG09-2).
 *
 * The first layer picks qualifier codes only (附录 C `webTarget.qualifiers`); code turns each code into its
 * words in the language of the message. Any other word the model writes is dropped. These words are the only
 * words of a query that do not come from the user's own message or a public clue the user clicked.
 */
export type WebLanguage = "zh" | "ja" | "en";

export const QUALIFIERS = {
  official: { en: "official site", ja: "公式サイト", zh: "官网" },
  price: { en: "pricing", ja: "料金", zh: "价格" },
  // AG09: zh "最新" rather than "现任" (incumbent), which read as a person's word next to a price ("Acme Cloud 官网 价格 现任").
  current: { en: "current", ja: "現在", zh: "最新" },
  role: { en: "role", ja: "役職", zh: "职务" },
  works: { en: "works", ja: "代表作", zh: "代表作" },
  profile: { en: "profile", ja: "プロフィール", zh: "简介" },
  company: { en: "company", ja: "会社", zh: "公司" },
  product: { en: "product", ja: "製品", zh: "产品" },
  news: { en: "news", ja: "ニュース", zh: "新闻" },
} as const satisfies Record<string, Record<WebLanguage, string>>;

export type QualifierCode = keyof typeof QUALIFIERS;
export const QUALIFIER_CODES = Object.keys(QUALIFIERS) as QualifierCode[];

export function isQualifierCode(value: unknown): value is QualifierCode {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(QUALIFIERS, value);
}

export function qualifierWords(code: QualifierCode, language: WebLanguage): string {
  return QUALIFIERS[code][language];
}

/**
 * v2 web (user decision 2026-12-03, item 4): common search words a model writes for the same qualifiers, accepted as
 * they are. They say what kind of public page is wanted (official site, price, reviews, news …) and nothing about the
 * user; they are not qualifier codes, so the first layer's code list (understand/prompt.ts) does not change.
 * An entry of several words ("official site") is matched as one token: tools/web.ts joins adjacent words before looking.
 */
export const SEARCH_WORDS: readonly string[] = [
  // official site
  "official website", "website", "homepage", "官方网站", "官方網站", "官網", "公式", "ホームページ",
  // price
  "price", "prices", "cost", "plans", "报价", "價格", "价钱", "收费", "定价", "価格", "値段", "プラン",
  // reviews
  "review", "reviews", "评价", "評價", "评测", "口碑", "評判", "評価", "レビュー", "口コミ",
  // news / profile / company / product / current / role
  "latest", "最新消息", "动态", "最新情報", "about", "overview", "介绍", "概要", "会社概要", "企业", "企業",
  "products", "service", "services", "服务", "サービス", "现在", "目前", "最新", "title", "职位",
];

/** Every word of the vocabulary, in every language (the eval's outbound_traceable check reads it too). */
export const VOCABULARY_WORDS: ReadonlySet<string> = new Set([...QUALIFIER_CODES.flatMap((code) => Object.values(QUALIFIERS[code]) as string[]), ...SEARCH_WORDS]);

export function isVocabularyWord(word: string): boolean {
  return VOCABULARY_WORDS.has(word);
}

const foldWord = (word: string) => word.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();
const BY_FOLD = new Map([...VOCABULARY_WORDS].map((word) => [foldWord(word), word]));

/** The vocabulary's own spelling of a word written in another case or width ("Official Site" → "official site"); null when none. */
export function vocabularyForm(word: string): string | null {
  return BY_FOLD.get(foldWord(word)) ?? null;
}

/** The most words one vocabulary entry has ("official website": 2). */
export const MAX_VOCABULARY_WORDS = Math.max(...[...VOCABULARY_WORDS].map((word) => word.split(" ").length));
