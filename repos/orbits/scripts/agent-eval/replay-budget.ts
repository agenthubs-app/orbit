/** Durable per-HTTP admission. Reserve worst-case bytes-as-tokens plus bounded output before sending. */
import fs from "node:fs";

export const FLASH_PEAK = { hit: 0.006, miss: 0.3, output: 1.2 };
export const PRICE_SOURCE = "https://api-docs.deepseek.com/quick_start/pricing";
export interface ReplayAttempt {
  caseId: string; at: string; reservedUsd: number; status: "pending" | "responded" | "no_response";
  inputTokens?: number; outputTokens?: number; cacheHitTokens?: number; estimatedUsd?: number;
}
export class ReplayBudget {
  readonly attempts: ReplayAttempt[];
  constructor(private file: string, private maxCalls = 60, private maxUsd = 1) {
    this.attempts = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  }
  chargedUpperBound() { return this.attempts.reduce((sum, item) => sum + (item.estimatedUsd ?? item.reservedUsd), 0); }
  private save() { fs.writeFileSync(this.file, JSON.stringify(this.attempts, null, 2)); }
  begin(caseId: string, inputBytes: number, maxOutput: number) {
    const reservedUsd = (inputBytes * FLASH_PEAK.miss + maxOutput * FLASH_PEAK.output) / 1e6;
    if (this.attempts.length >= this.maxCalls || this.chargedUpperBound() + reservedUsd > this.maxUsd) throw Error("ALG_B2_BUDGET_EXHAUSTED");
    const item: ReplayAttempt = { caseId, at: new Date().toISOString(), reservedUsd, status: "pending" };
    this.attempts.push(item);
    this.save();
    return item;
  }
  end(item: ReplayAttempt, usage: Record<string, number> | null) {
    if (!usage || !Number.isFinite(usage.prompt_tokens) || !Number.isFinite(usage.completion_tokens) || usage.prompt_tokens < 0 || usage.completion_tokens < 0) {
      item.status = "no_response";
    } else {
      item.status = "responded";
      item.inputTokens = usage.prompt_tokens;
      item.outputTokens = usage.completion_tokens;
      item.cacheHitTokens = Math.max(0, Math.min(usage.prompt_tokens, usage.prompt_cache_hit_tokens ?? 0));
      item.estimatedUsd = ((item.inputTokens - item.cacheHitTokens) * FLASH_PEAK.miss + item.cacheHitTokens * FLASH_PEAK.hit + item.outputTokens * FLASH_PEAK.output) / 1e6;
    }
    this.save();
    if (this.chargedUpperBound() > this.maxUsd) throw Error("ALG_B2_BUDGET_EXHAUSTED");
  }
}
