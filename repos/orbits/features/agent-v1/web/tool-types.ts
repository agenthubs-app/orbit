/**
 * What every web provider's search and fetch share (agent-design AG09; the provider is chosen in web/factory.ts): the
 * timeout, the result count, the error and the shapes the web record keeps. Moved here from deepseek-tools.ts on
 * 2026-12-03 when the default provider became Anthropic (anthropic-tools.ts); deepseek-tools.ts re-exports them.
 */
export const WEB_CALL_TIMEOUT_MS = 10_000;
/** Each search keeps its first three results (设计稿 §3.4 预算). */
export const SEARCH_RESULT_COUNT = 3;

export type WebToolFailure = "timeout" | "network" | "http" | "malformed";

/** Who answers searches and fetches (web/factory.ts): Anthropic by default; DeepSeek only when set explicitly. */
export type WebProvider = "anthropic" | "deepseek";

/**
 * The provider value on the wire (`web.queries[].provider` of the result document). Installed apps parse it with
 * `z.literal("deepseek")` and drop the whole answer on any other value, so the server keeps sending "deepseek" here — a
 * fixed label, not the provider used — until a released app accepts "anthropic" (the shared schema already does). The
 * real provider is kept server-side: the web record's `provider` (agent_v1_web_evidence), the traces and the usage meter.
 */
export const WIRE_WEB_PROVIDER = "deepseek" as const;

export class WebToolError extends Error {
  constructor(
    readonly reason: WebToolFailure,
    message: string,
    /** An HTTP response came back (non-2xx or unreadable); false for a timeout or a connection failure. */
    readonly responded: boolean,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = "WebToolError";
  }
}

export interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  /** The page's date as the provider gives it (DeepSeek: RFC 3339; Anthropic: its `page_age` text), or null. */
  date: string | null;
}

export interface FetchedPage {
  title: string;
  content: string;
  /** An update date some responses carry (the eval replay does); the real Fetch has none. */
  updated: string | null;
}

export interface WebToolOptions {
  apiKey: string;
  fetchImplementation?: typeof fetch;
  signal?: AbortSignal;
  /** 10 s by default; tests shorten it. */
  timeoutMs?: number;
}
