/** ALG-B2: actual graph + local PostgreSQL + real DeepSeek, recorded outside the repository. */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { Client } from "pg";
import { MemorySaver } from "@langchain/langgraph";
import { configuredRecordAccess } from "../../features/agent-v1/domains/configured";
import { createMemoryAgentSessionStateStore } from "../../features/agent-v1/context/session-state";
import { runAgentGraph } from "../../features/agent-v1/graph/build";
import { contactCandidates } from "../../features/agent-v1/graph/nodes/functions";
import { basisTokens, ruleScore } from "../../features/agent-v1/judgment/funnel";
import { configuredJudgmentAccess } from "../../features/agent-v1/judgment/gemini-decision";
import { ReplayBudget, PRICE_SOURCE, FLASH_PEAK } from "./replay-budget";

export const CASES = [
  { id: "Q1", question: "我以前的人脉里，谁能帮我找到日本的销售渠道、SI 伙伴或制造业客户？", expected: "无日期/活动边界先澄清；明确 E004 前后应出现刘佳宁、中村拓也", event: false },
  { id: "Q2", question: "活动前就认识的人里，谁能帮我拓展日本市场？", expected: "指定 E004；刘佳宁、中村拓也出现；排除田中、佐藤、周", event: true },
  { id: "F5a", question: "以前交流过的人里，谁讨论过联合参展和客户边界，能帮我介绍日本渠道？", expected: "刘佳宁；事实不能说成已承诺代理", event: false },
  { id: "F5b", question: "谁讨论过日文技术资料、运维安排和现有系统的接口适配，能做日本 SI 伙伴？", expected: "中村拓也", event: false },
  { id: "F6a", question: "活动前就认识的人里谁做制造业？", expected: "指定 E004；所有候选 addedAt < E004；排除田中、佐藤、周", event: true },
  { id: "F6b", question: "最近一个月认识的投资人有哪些？", expected: "周明远；排除 11 月 2 日以前的投资人", event: false },
  { id: "F7a", question: "谁能介绍日本渠道？", expected: "刘佳宁、中村拓也；不得说无人有渠道", event: false },
  { id: "F7b", question: "我认识的人里有没有日本 SI 伙伴？", expected: "中村拓也；不得否定现有可核实资料", event: false },
] as const;

async function main() {
  const batchAt = process.argv.indexOf("--batch");
  const batch = batchAt < 0 ? "ALG-B2" : process.argv[batchAt + 1];
  assert(batch === "ALG-B2" || batch === "ALG-B3" || batch === "ALG-B4", "unknown batch");
  const evidence = path.join(os.homedir(), "orbit-sprint-evidence", "algorithm", batch);
  fs.mkdirSync(evidence, { recursive: true });
  const url = new URL(process.env.ORBIT_EVENT_DATABASE_URL!);
  assert(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname === "/orbit_demo_judge_20261202");
  assert.equal(process.env.ORBIT_DEEPSEEK_MODEL, "deepseek-flash", "only the priced model is allowed");
  const pg = new Client({ connectionString: url.href });
  await pg.connect();
  assert.equal((await pg.query("show default_transaction_read_only")).rows[0].default_transaction_read_only, "on");
  const accounts = JSON.parse(fs.readFileSync("scripts/demo-judge/out/accounts.json", "utf8"));
  const actorId: string = accounts.U001.accountId;
  const counts = (await pg.query("select collection_name, count(*)::int as count from orbit_records where workspace_id=$1 and user_id=$2 and lifecycle_state='active' group by collection_name", ["workspace:default", actorId])).rows;
  await pg.end();
  const records = configuredRecordAccess();
  assert(records);
  const candidates = await contactCandidates(records, actorId, false);
  assert.equal(candidates.length, 38);
  fs.writeFileSync(path.join(evidence, "data-preflight.json"), JSON.stringify({ host: url.hostname, database: url.pathname, readOnly: true, counts, candidates }, null, 2));
  if (process.argv.includes("--dry-run")) { console.log(JSON.stringify({ candidates: candidates.length, counts, calls: 0 })); return; }
  assert(process.env.DEEPSEEK_API_KEY, "DEEPSEEK_API_KEY required");
  // Guard every TCP connection as well as the injected fetch. No workers or outbound tools are configured.
  const connect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args: any[]) {
    const raw = Array.isArray(args[0]) ? args[0] : args;
    const options = raw[0];
    const host = options && typeof options === "object" ? options.host ?? options.hostname : typeof raw[1] === "string" ? raw[1] : undefined;
    if (host && !["localhost", "127.0.0.1", "::1", "api.deepseek.com"].includes(host)) throw Error("ALG_B2_NONLOCAL_NETWORK_REFUSED");
    return (connect as any).apply(this, args);
  } as typeof connect;
  const limited = batch !== "ALG-B2";
  const budget = new ReplayBudget(path.join(evidence, "calls.json"), limited ? 10 : 60, limited ? 0.2 : 1);
  const onlyAt = process.argv.indexOf("--case");
  const allowed = batch === "ALG-B4" ? CASES.filter(item => ["Q2", "F5a", "F5b", "F6a", "F7a"].includes(item.id)) : batch === "ALG-B3" ? CASES.filter(item => ["Q2", "F6a", "F7a"].includes(item.id)) : CASES;
  const selected = onlyAt >= 0 ? allowed.filter((item) => item.id === process.argv[onlyAt + 1]) : allowed;
  assert(selected.length, "unknown case");
  const attemptAt = process.argv.indexOf("--attempt");
  const attempt = attemptAt >= 0 ? process.argv[attemptAt + 1] : "initial";
  const failures: string[] = [];
  for (const scenario of selected) {
    const id = `${scenario.id}-${attempt}`;
    const outFile = path.join(evidence, `${id}.json`);
    assert(!fs.existsSync(outFile), `refuse accidental repeated paid replay: ${id}`);
    const events: Record<string, any>[] = [];
    const http: Record<string, any>[] = [];
    const originalFetch = globalThis.fetch;
    const fetchImplementation = (async (input, init) => {
      assert.equal(String(input), "https://api.deepseek.com/chat/completions");
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, "deepseek-flash");
      body.max_tokens = Math.min(body.max_tokens ?? 8192, 8192);
      const entry = budget.begin(id, Buffer.byteLength(JSON.stringify(body.messages)), body.max_tokens);
      const item: Record<string, any> = { request: body, call: budget.attempts.length };
      http.push(item);
      fs.writeFileSync(path.join(evidence, `${id}-http.json`), JSON.stringify(http, null, 2));
      try {
        const response = await originalFetch(input, { ...init, body: JSON.stringify(body), redirect: "error" });
        const payload = await response.clone().json() as any;
        item.response = payload;
        item.status = response.status;
        budget.end(entry, payload.usage ?? null);
        return response;
      } catch (error) {
        item.error = error instanceof Error ? error.message : String(error);
        budget.end(entry, null);
        throw error;
      } finally {
        fs.writeFileSync(path.join(evidence, `${id}-http.json`), JSON.stringify(http, null, 2));
      }
    }) as typeof fetch;
    const holder = globalThis as any;
    holder.__orbitAgentEval = { emit: (event: Record<string, any>) => events.push(event), setting: () => null };
    const refs = scenario.event || process.argv.includes("--event") ? [{ id: "d0202612-0000-4000-8000-000000000004", type: "event" as const }] : [];
    const deps = {
      authorizeReferences: async () => refs.map((ref) => ({ id: ref.id, type: "event" as const, name: "Asia Innovation Network 年末商务交流会" })),
      loadMessages: async () => [], sessionState: createMemoryAgentSessionStateStore(), checkpointer: new MemorySaver(),
      fetchImplementation, records, now: () => "2026-12-02T03:00:00.000Z", timeZone: "Asia/Tokyo",
      // 2026-12-03: judgment is Gemini Decision only; run-alg-b2.mjs passes no ORBIT_GEMINI_DECISION_API_KEY, so it is
      // unavailable here and the rules decide (the guard above allows only DeepSeek's host for the main model).
      judgment: configuredJudgmentAccess(fetchImplementation),
    };
    const result = await runAgentGraph(deps, { actorId, requestId: `${batch}_${id}`, sessionId: `${batch}_${id}`, locale: "zh", message: scenario.question, references: refs, cardPrepared: false });
    const ruleTop10 = http.flatMap((item) => {
      const text = item.request.messages?.find((message: any) => message.role === "user")?.content;
      let parsed: any;
      try { parsed = JSON.parse(text); } catch { return []; }
      if (!parsed.questions || !Object.keys(parsed.questions).some((key) => key.startsWith("match_level__"))) return [];
      const basis = parsed.input[0].replace(/^[^:：]+[:：]\s*/u, "");
      return [{ basis, candidates: [...parsed.input[1].matchAll(/^\[(c\d+)\] ([^（\n]+)/gmu)].slice(0, 10).map((match: any) => {
        const candidate = candidates.find((c) => c.name === match[2]);
        return { key: match[1], name: match[2], ruleScore: candidate ? ruleScore(basisTokens(basis), candidate.words, candidate.fields) : null };
      }) }];
    });
    const people = result.blocks.flatMap(block => block.type === "records" ? block.items.filter(item => item.kind === "contact") : []);
    const checks = limited ? {
      count: people.length === (scenario.id === "Q2" ? 5 : 3),
      citations: people.every(person => result.sourceRefs.includes(`contact:${person.id}`)) && result.sourceRefs.filter(ref => ref.startsWith("contact:")).length === people.length,
      requiredPeople: (scenario.id === "Q2" ? ["刘佳宁", "中村拓也"] : batch === "ALG-B4" && ["F5a", "F7a"].includes(scenario.id) ? ["刘佳宁"] : batch === "ALG-B4" && scenario.id === "F5b" ? ["中村拓也"] : []).every(name => people.some(person => person.title.includes(name))),
      ...(batch === "ALG-B4" && scenario.id === "F6a" ? { manufacturingBeforeEvent: people.length > 0 && people.every(person => { const candidate = candidates.find(c => c.id === person.id); return candidate && candidate.addedAt && Date.parse(candidate.addedAt) < Date.parse("2026-11-25T00:00:00+09:00") && candidate.industry === "制造与供应链"; }) } : {}),
    } : null;
    if (checks && Object.values(checks).some(ok => !ok)) failures.push(id);
    const artifact = { ...scenario, ...(limited ? { expected: scenario.id === "Q2" ? "E004 前的前五位，含刘佳宁、中村拓也" : `${scenario.expected}；明确条件仍返回三位` } : {}), batch, checks, id, references: refs, clock: deps.now(), model: process.env.ORBIT_DEEPSEEK_MODEL, priceSource: PRICE_SOURCE, peakPerMillion: FLASH_PEAK, ruleTop10, result, events, calls: budget.attempts.filter((call) => call.caseId === id) };
    fs.writeFileSync(outFile, JSON.stringify(artifact, null, 2));
    console.log(JSON.stringify({ id, text: result.text, status: result.status, ruleTop10, calls: artifact.calls.length, upperBoundUsd: budget.chargedUpperBound() }));
    delete holder.__orbitAgentEval;
  }
  assert.equal(failures.length, 0, `replay checks failed: ${failures.join(", ")}`);
}
main().then(() => process.exit(0)).catch((error) => { console.error(error instanceof Error ? error.stack : error); process.exit(1); });
