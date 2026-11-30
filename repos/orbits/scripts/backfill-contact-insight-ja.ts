/**
 * 2026-12-01（方案 A）一次性补日文：已有 ready 洞察的「TA 能帮你」一句（goal_relation）与下一步（next_step）补 ja。
 *
 *   node --import tsx scripts/backfill-contact-insight-ja.ts                       预演（默认）：只读，数行数／人数、估算 token 与花费，0 次模型调用
 *   node --import tsx scripts/backfill-contact-insight-ja.ts --dry-run             同上
 *   node --import tsx scripts/backfill-contact-insight-ja.ts --apply [--limit N] [--batch 20] [--max-batches K]
 *                                                                                 真实补：每批一次 DeepSeek 调用，只翻 ja，不改 zh／en
 *
 * - 只翻译不重生成（理由见 features/contacts/insights/ja-backfill.ts）；幂等：已有 ja 的行不选、不覆盖，可重跑；
 * - 批次之间可停：Ctrl-C／SIGTERM 等本批写完再停；`--max-batches K` 跑 K 批后停；
 * - `--apply` 需要 `DEEPSEEK_API_KEY`（模型同洞察生成：`ORBIT_BUSINESS_CARD_OCR_TEXT_MODEL` 或默认 deepseek-v4-flash），
 *   且必须带 `ORBIT_INSIGHT_JA_BACKFILL=build-only`（与 account-ops 同样只在部署构建里跑；Next 运行时／函数里拒绝）；
 * - 生产只在部署构建里跑（`…; exit 1`，不产生新版本）；本次付费调用须另行授权。不扣用户 AI 额度。
 * 输出只有计数、用量与花费，不输出任何 id 或文字。
 */
import { PRICE_TABLE } from "../tests/agent-eval/lib/costs";
import { createDeepseekJaTranslator, runJaBackfill, type JaBackfillPrice, type JaTranslator } from "../features/contacts/insights/ja-backfill";
import { DEFAULT_BUSINESS_CARD_TEXT_MODEL } from "../features/acquisition/deepseek-business-card-ocr-provider";
import { resolveLiveDatabaseConnectionConfig } from "../shared/storage/live-database-config";
import { createTransactionalPostgresClient } from "../shared/storage/transactional-postgres";
import { loadLocalEnv } from "./load-local-env";

const args = process.argv.slice(2);
const log = (label: string, value: unknown) => console.info(`[insight-ja-backfill] ${label} ${JSON.stringify(value)}`);

function numberArg(name: string): number | undefined {
  const at = args.indexOf(`--${name}`);
  const raw = at >= 0 ? args[at + 1] : args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error(`--${name} takes a non-negative integer`);
  return value;
}

/** 价表（元／百万 token，缓存未命中输入 + 输出），按模型别名取；取不到返回空（只报 token）。 */
function jaBackfillPrices(model: string): JaBackfillPrice[] {
  const name = PRICE_TABLE.aliases[model] ?? model;
  const table = PRICE_TABLE.deepseek[name as keyof typeof PRICE_TABLE.deepseek];
  if (!table) return [];
  return [
    { inputPerMillion: table.peak.cacheMiss, label: `peak@${PRICE_TABLE.version}`, outputPerMillion: table.peak.output },
    { inputPerMillion: table.offPeak.cacheMiss, label: `offPeak@${PRICE_TABLE.version}`, outputPerMillion: table.offPeak.output },
  ];
}

function assertBuildOnly(env: Record<string, string | undefined> = process.env): void {
  if (env.ORBIT_INSIGHT_JA_BACKFILL !== "build-only" || env.AWS_LAMBDA_FUNCTION_NAME || env.NEXT_RUNTIME || env.NEXT_PHASE === "phase-production-server") {
    throw new Error("INSIGHT_JA_BACKFILL_DISABLED (set ORBIT_INSIGHT_JA_BACKFILL=build-only)");
  }
}

async function main() {
  const apply = args.includes("--apply") && !args.includes("--dry-run");
  loadLocalEnv();
  const model = process.env.ORBIT_BUSINESS_CARD_OCR_TEXT_MODEL?.trim() || DEFAULT_BUSINESS_CARD_TEXT_MODEL;
  let translator: JaTranslator | null = null;
  if (apply) {
    assertBuildOnly();
    const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
    if (!apiKey) throw new Error("DEEPSEEK_API_KEY missing");
    translator = createDeepseekJaTranslator({ apiKey, model });
  }
  const config = resolveLiveDatabaseConnectionConfig();
  if (!config) throw new Error("DATABASE_UNCONFIGURED");
  const client = createTransactionalPostgresClient({ connectionString: config.connectionString, max: 1 });
  const maxBatches = numberArg("max-batches");
  let stop = false;
  let batchesSeen = 0;
  const onSignal = () => {
    stop = true;
    log("signal", "stopping after the current batch");
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);
  try {
    const database = await client.query<{ db: string }>("select current_database() as db");
    log("database", { apply, model, name: database.rows[0]?.db, vercelEnv: process.env.VERCEL_ENV ?? null, workspace: config.workspaceId });
    const prices = jaBackfillPrices(model);
    if (!prices.length) log("price", `no price for model ${model}; cost is not estimated`);
    const summary = await runJaBackfill({
      batchSize: numberArg("batch"),
      client,
      dryRun: !apply,
      limit: numberArg("limit"),
      log,
      price: prices,
      shouldStop: () => {
        batchesSeen += 1;
        return stop || (maxBatches !== undefined && batchesSeen >= maxBatches);
      },
      translator,
      workspaceId: config.workspaceId,
    });
    log("summary", summary);
    if (!apply) log("mode", "dry-run (0 model calls, no writes)");
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(`[insight-ja-backfill] FAILED ${error instanceof Error ? error.message.slice(0, 200) : "unknown"}`);
  process.exitCode = 1;
});
