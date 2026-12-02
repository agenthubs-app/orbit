/**
 * npm run agent-eval:calibrate [-- --write] (agent-design AG08, 设计稿 §3.8 "置信度怎么用"; PLANNER 执行顺序 5).
 *
 * Sends labelled samples of docs/epics/agent-design/eval/calibration/judgment-samples-v3.yaml to the real
 * DeepSeek JSON endpoint (or explicit --provider gemini for historical compatibility), built as the product's request (question wording, criteria
 * and input text), and picks per question × language the threshold: the lowest confidence at which no
 * non-conservative answer of the dev samples is wrong. A cell with fewer than 20 dev samples, or with no correct
 * non-conservative answer above the highest wrong one, is not enabled. The val samples are only checked.
 *
 * Writes the record and raw answers outside the repository (~/orbit-sprint-evidence/algorithm/ALG-B2/calibration); with
 * --write also features/agent-v1/judgment/thresholds-config.ts. The key is read from the environment or the eval
 * env file and never printed. Paid calls: one per sample (match.level: one per set), input and output tokens.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";

import yaml from "js-yaml";

import { atLeast, optionOf, type JudgmentItem } from "../../features/agent-v1/judgment/ask";
import { wireIdOf } from "../../features/agent-v1/judgment/gemini-decision";
import { calibrationClient } from "./calibration-client";
import { duplicateJudgmentInput } from "../../features/agent-v1/judgment/duplicate";
import { rankJudgmentInput } from "../../features/agent-v1/judgment/funnel";
import { intentJudgmentInput, intentSubject } from "../../features/agent-v1/judgment/intent-review";
import { questionOf, QUESTION_IDS, type JudgmentLanguage, type JudgmentQuestionId } from "../../features/agent-v1/judgment/questions";
import type { ThresholdConfig } from "../../features/agent-v1/judgment/thresholds";
import { JUDGMENT_THRESHOLDS } from "../../features/agent-v1/judgment/thresholds-config";
import { outboundJudgmentInput, outboundSubject } from "../../features/agent-v1/web/second-gate";
import { extractJudgmentInput, interactionSubject } from "../../features/agent-v1/functions/extract-interactions";
import { followUpSubject } from "../../features/agent-v1/functions/extract-followups";
import { splitSentences } from "../../features/agent-v1/text/sentences";

const ORBITS = path.resolve(__dirname, "..", "..");
const ROOT = path.resolve(ORBITS, "..", "..");
// AG10: v3 samples (v2 plus interaction.happened and followup.owner); the record of this run is v3.
const SAMPLES = path.join(ROOT, "docs", "epics", "agent-design", "eval", "calibration", "judgment-samples-v3.yaml");
const CONFIG = path.join(ORBITS, "features", "agent-v1", "judgment", "thresholds-config.ts");
const EVIDENCE = path.join(os.homedir(), "orbit-sprint-evidence", "algorithm", "ALG-B2", "calibration");
const RECORD = path.join(EVIDENCE, "judgment-thresholds.md");
export const MIN_SAMPLES = 20;
/** The questions this command calibrates (AG08: the first three; AG09: outbound.extra; AG10: the two extraction reviews). */
const CALIBRATED: JudgmentQuestionId[] = ["match.level", "intent.explicitWrite", "duplicate.same", "outbound.extra", "interaction.happened", "followup.owner"];
const LANGUAGES: JudgmentLanguage[] = ["zh", "ja", "en"];

interface Result {
  /** score questions: P(level ≥ each level), as the product reads a graded answer. */
  atLeast?: number[];
  id: string;
  question: JudgmentQuestionId;
  language: JudgmentLanguage;
  group: "dev" | "val";
  label: string;
  raw: string | null;
  confidence: number | null;
}

/** Whether a non-conservative answer is right (the labelling rule written at the top of the samples file). */
export function correct(question: JudgmentQuestionId, raw: string, label: string): boolean {
  if (question === "match.level") return label !== "insufficient";
  return raw === label;
}

/** A graded threshold is never below one half: an answer taken as at least "partial" is more likely than not. */
export const SCORE_FLOOR = 0.5;

/** The lowest confidence at which no wrong non-conservative dev answer is taken; null when there is none to take. */
export function pickThreshold(question: JudgmentQuestionId, results: readonly Result[]): number | null {
  if (questionOf(question).type === "score") {
    // A graded answer is taken as at least the second level when P(level ≥ 1) reaches the threshold (ask.ts scoreDecision).
    const graded = results.filter((result) => result.atLeast);
    const wrong = graded.filter((result) => !correct(question, "taken", result.label));
    const highestWrong = wrong.length ? Math.max(...wrong.map((result) => result.atLeast![1])) : -Infinity;
    const right = graded.filter((result) => correct(question, "taken", result.label) && result.atLeast![1] > highestWrong && result.atLeast![1] >= SCORE_FLOOR);
    return right.length ? Math.min(...right.map((result) => result.atLeast![1])) : null;
  }
  const conservative = questionOf(question).conservative;
  const taken = results.filter((result) => result.raw !== null && result.raw !== conservative && result.confidence !== null);
  const wrong = taken.filter((result) => !correct(question, result.raw!, result.label));
  const highestWrong = wrong.length ? Math.max(...wrong.map((result) => result.confidence!)) : -Infinity;
  const right = taken.filter((result) => correct(question, result.raw!, result.label) && result.confidence! > highestWrong);
  if (!right.length) return null;
  return Math.min(...right.map((result) => result.confidence!));
}

function calibrationEnvironment(): Record<string, string | undefined> {
  const file = path.join(ORBITS, ".env.agent-eval");
  return { ...(fs.existsSync(file) ? parseEnv(fs.readFileSync(file, "utf8")) : {}), ...process.env };
}

async function main(): Promise<void> {
  const write = process.argv.includes("--write");
  // AG09: --only <ids> calibrates those questions and carries every other cell over from the current configuration.
  const onlyAt = process.argv.indexOf("--only");
  const wanted = new Set<JudgmentQuestionId>(onlyAt > 0 ? (process.argv[onlyAt + 1] ?? "").split(",").filter((id): id is JudgmentQuestionId => (QUESTION_IDS as readonly string[]).includes(id)) : CALIBRATED);
  const samples = yaml.load(fs.readFileSync(SAMPLES, "utf8")) as Record<string, any>;
  const providerAt = process.argv.indexOf("--provider");
  const provider = providerAt >= 0 ? process.argv[providerAt + 1] : "deepseek";
  if (!provider) throw new Error("--provider needs deepseek or gemini; nothing was sent.");
  const client = calibrationClient(calibrationEnvironment(), provider);
  const JUDGMENT_MODEL = client.model;
  const results: Result[] = [];
  let requests = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  const request: typeof client.request = async (input) => {
    const raw = await client.request(input);
    requests += 1;
    inputTokens += raw.inputTokens ?? 0;
    outputTokens += (raw.usage as { outputTokens?: number } | null)?.outputTokens ?? 0;
    return raw;
  };
  const ask = async (language: JudgmentLanguage, input: string[], items: JudgmentItem[], _purpose: "rank" | "intent" | "duplicate" | "outbound" | "extract") => {
    const raw = await request({ input, questions: Object.fromEntries(items.map((item) => {
      const question = questionOf(item.question);
      return [wireIdOf(item.question, item.key), { instructions: question.instructions(language, item.subject), type: question.type, ...(question.criteria ? { criteria: question.criteria(language) } : {}) }];
    })), timeoutMs: 15_000 });
    return { verdicts: new Map(items.map((item) => {
      const answer = raw.answers[wireIdOf(item.question, item.key)];
      return [item.key, { raw: answer ? optionOf(answer, questionOf(item.question).options) : null, confidence: answer?.confidence ?? null }];
    })) };
  };
  for (const set of (wanted.has("match.level") ? samples["match.level"] : []) as any[]) {
    const candidates = set.candidates as { key: string; text: string; label: string }[];
    // The raw graded answers (probabilities by level), built exactly as askJudgment builds the request.
    const question = questionOf("match.level");
    const raw = await request({
      input: rankJudgmentInput(set.language, set.basis, candidates),
      questions: Object.fromEntries(candidates.map((candidate) => [wireIdOf("match.level", candidate.key), { criteria: question.criteria!(set.language), instructions: question.instructions(set.language, candidate.key), type: question.type }])),
      timeoutMs: 15_000,
    });
    for (const candidate of candidates) {
      const answer = raw.answers[wireIdOf("match.level", candidate.key)];
      const cumulative = answer ? atLeast(answer, question.options.length) : undefined;
      results.push({ ...(cumulative ? { atLeast: cumulative } : {}), confidence: cumulative?.[1] ?? null, group: set.group, id: `${set.set}:${candidate.key}`, label: candidate.label, language: set.language, question: "match.level", raw: cumulative ? "taken" : null });
    }
  }
  for (const sample of (wanted.has("intent.explicitWrite") ? samples["intent.explicitWrite"] : []) as any[]) {
    const outcome = await ask(sample.language, intentJudgmentInput(sample.language, sample.message), [{ key: "m", question: "intent.explicitWrite", subject: intentSubject(sample.quote ?? sample.message) }], "intent");
    const verdict = outcome.verdicts.get("m");
    results.push({ confidence: verdict?.confidence ?? null, group: sample.group, id: sample.id, label: sample.label, language: sample.language, question: "intent.explicitWrite", raw: verdict?.raw ?? null });
  }
  for (const sample of (wanted.has("duplicate.same") ? samples["duplicate.same"] : []) as any[]) {
    const outcome = await ask(sample.language, duplicateJudgmentInput(sample.language, sample.fresh, [{ ...sample.existing, key: "d1" }]), [{ key: "d1", question: "duplicate.same", subject: "d1" }], "duplicate");
    const verdict = outcome.verdicts.get("d1");
    results.push({ confidence: verdict?.confidence ?? null, group: sample.group, id: sample.id, label: sample.label, language: sample.language, question: "duplicate.same", raw: verdict?.raw ?? null });
  }
  // AG09: the second gate of the outbound check, built exactly as web/second-gate.ts builds it.
  for (const sample of (wanted.has("outbound.extra") ? samples["outbound.extra"] ?? [] : []) as any[]) {
    const outcome = await ask(sample.language, outboundJudgmentInput(sample.language, sample.message), [{ key: "q", question: "outbound.extra", subject: outboundSubject(sample.query) }], "outbound");
    const verdict = outcome.verdicts.get("q");
    results.push({ confidence: verdict?.confidence ?? null, group: sample.group, id: sample.id, label: sample.label, language: sample.language, question: "outbound.extra", raw: verdict?.raw ?? null });
  }
  // AG10: the extraction reviews, built exactly as functions/extract-memo.ts builds them — one request per memo, one item per entry.
  for (const question of ["interaction.happened", "followup.owner"] as const) {
    for (const memo of (wanted.has(question) ? samples[question] ?? [] : []) as any[]) {
      const sentences = splitSentences(String(memo.body));
      const entries = memo.items as { person?: string; channel?: string; action?: string; sentences: number[]; label: string }[];
      for (const entry of entries) if (entry.sentences.some((id) => !sentences.some((sentence) => sentence.id === id))) throw new Error(`${memo.memo}: sentence numbers ${entry.sentences.join(",")} do not exist (${sentences.length} sentences); nothing was sent`);
      const items: JudgmentItem[] = entries.map((entry, index) => ({ key: `${question === "interaction.happened" ? "i" : "f"}${index + 1}`, question, subject: question === "interaction.happened" ? interactionSubject(memo.language, String(entry.person), String(entry.channel ?? "other"), entry.sentences) : followUpSubject(memo.language, String(entry.action), entry.sentences) }));
      const outcome = await ask(memo.language, extractJudgmentInput(memo.language, { day: String(memo.day), title: String(memo.title ?? "") }, sentences), items, "extract");
      entries.forEach((entry, index) => {
        const verdict = outcome.verdicts.get(items[index].key);
        results.push({ confidence: verdict?.confidence ?? null, group: memo.group, id: `${memo.memo}#${index + 1}`, label: entry.label, language: memo.language, question, raw: verdict?.raw ?? null });
      });
    }
  }
  fs.mkdirSync(EVIDENCE, { recursive: true });
  const at = new Date().toISOString();
  fs.writeFileSync(path.join(EVIDENCE, `raw-${at.replace(/[:.]/gu, "-")}.json`), JSON.stringify({ at, inputTokens, outputTokens, provider: client.provider, model: JUDGMENT_MODEL, requests, results }, null, 2));

  // AG09: the cells of questions not calibrated in this run are carried over from the current configuration, unchanged.
  const carried = CALIBRATED.filter((id) => !wanted.has(id));
  const cells: ThresholdConfig["cells"] = Object.fromEntries(carried.filter((id) => JUDGMENT_THRESHOLDS.cells[id]).map((id) => [id, { ...JUDGMENT_THRESHOLDS.cells[id] }]));
  const rows: string[] = [];
  for (const question of CALIBRATED.filter((id) => wanted.has(id))) {
    for (const language of LANGUAGES) {
      const dev = results.filter((result) => result.question === question && result.language === language && result.group === "dev");
      const val = results.filter((result) => result.question === question && result.language === language && result.group === "val");
      const picked = dev.length >= MIN_SAMPLES ? pickThreshold(question, dev) : null;
      // Rounded down to a thousandth; the counts below are taken at the rounded value.
      const threshold = picked === null ? null : Math.floor(picked * 1000) / 1000;
      const conservative = questionOf(question).conservative;
      const acted = (list: Result[]) => (threshold === null ? [] : list.filter((result) => result.raw !== null && result.raw !== conservative && result.confidence !== null && result.confidence >= threshold));
      const wrongAt = (list: Result[]) => acted(list).filter((result) => !correct(question, result.raw!, result.label));
      if (threshold !== null) cells[question] = { ...(cells[question] ?? {}), [language]: threshold };
      rows.push(`| \`${question}\` | ${language} | ${dev.length} | ${threshold === null ? "未启用" : threshold.toFixed(3)} | ${threshold === null ? "—" : `${acted(dev).length}/${dev.length}`} | ${threshold === null ? "—" : wrongAt(dev).length} | ${val.length} | ${threshold === null ? "—" : `${acted(val).length}/${val.length}，误判 ${wrongAt(val).length}`} |`);
    }
  }
  const notCalibrated = QUESTION_IDS.filter((id) => !(CALIBRATED as readonly string[]).includes(id));
  for (const id of carried) for (const language of LANGUAGES) rows.push(`| \`${id}\` | ${language} | — | ${JUDGMENT_THRESHOLDS.cells[id]?.[language]?.toFixed(3) ?? "未启用"} | 沿用（本次未重跑） | — | — | — |`);
  const record = [
    "# 判断题门槛的校准记录 v3",
    "",
    `由 \`npm run agent-eval:calibrate\` 写出（scripts/agent-eval/calibrate-judgment.ts），最近一次：${at}。模型 \`${JUDGMENT_MODEL}\`，逻辑请求 ${requests} 次，输入 ${inputTokens} / 输出 ${outputTokens} token（底层重试可能增加 HTTP 次数）。样本：[judgment-samples-v3.yaml](judgment-samples-v3.yaml)；本次只校准 ${[...wanted].map((id) => `\`${id}\``).join("、")}，其余格子沿用当时的配置（[v1](judgment-thresholds-v1.md)、[v2](judgment-thresholds-v2.md) 记录的值）；原始返回在 \`${EVIDENCE}\`。`,
    "",
    "门槛的定法（PLANNER 执行顺序 5）：只看 dev 样本，取“非保守答案零误判”的最低置信度——比最高的一个误判还高的正确非保守答案里，置信度最低的那个；dev 样本不足 20 条，或者没有这样的答案，这一格不启用。val 只用来核对。门槛向下取到千分位。",
    "",
    "`match.level` 是评级题，按等级读：置信度取“至少部分匹配”的概率（证据不足以外两级之和），过门槛才算部分匹配，“至少匹配”的概率也过门槛才算匹配（ask.ts `scoreDecision`）；它的门槛不低于 0.5。误判指标注为证据不足的候选被算成至少部分匹配。",
    "",
    "| 题目 | 语言 | dev 样本 | 门槛 | dev 上采纳（非保守且过门槛） | dev 误判 | val 样本 | val 上采纳 |",
    "|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
    `未校准、不启用（按“判断不可用”处理）：${notCalibrated.map((id) => `\`${id}\``).join("、")}；证据核对的四题与 \`quote.sentence\` 还没有样本。\`outbound.extra\` 的标注口径：no = 只含查所问公开信息需要的内容；误判 = 答“否”（可发）而标注是 yes。\`interaction.happened\`：误判 = 答“是”而标注是 no（只被提到、打算、别人之间、转述）。\`followup.owner\`：保守结果 doubtful 不是选项，每个答案都算采纳；误判 = 答案与标注不同。`,
    "",
  ].join("\n");
  fs.writeFileSync(RECORD, record);
  const config: ThresholdConfig = { calibratedOn: at.slice(0, 10), cells, model: JUDGMENT_MODEL, version: "judgment-thresholds@3" };
  if (write) {
    fs.writeFileSync(CONFIG, [
      "/**",
      " * Written by `npm run agent-eval:calibrate -- --write` (scripts/agent-eval/calibrate-judgment.ts). Do not edit",
      " * by hand: a changed value needs a calibration run and its record (eval/calibration/judgment-thresholds-v3.md; v1/v2 for the cells it carries).",
      " * A question or language missing here is not enabled.",
      " */",
      'import type { ThresholdConfig } from "./thresholds";',
      "",
      `export const JUDGMENT_THRESHOLDS: ThresholdConfig = ${JSON.stringify(config, null, 2).replace(/"([A-Za-z]+)":/gu, "$1:")};`,
      "",
    ].join("\n"));
  }
  console.log(record);
  console.log(`requests ${requests}, input tokens ${inputTokens}, output tokens ${outputTokens}${write ? `; wrote ${path.relative(ORBITS, CONFIG)}` : ""}`);
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
