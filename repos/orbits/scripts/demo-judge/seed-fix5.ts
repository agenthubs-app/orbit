// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** FIX5: local-only contact correction and model-free candidate prefilter check. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME } from "./fixture";
import { createPostgresLiveRecordStore } from "../../shared/storage/postgres-live-record-store";
import { rankCandidates } from "../../features/agent-v1/functions/rank";
import { FIELD_WEIGHT } from "../../features/agent-v1/judgment/funnel";
import { INDUSTRY_WORDS } from "../../features/agent-v1/graph/nodes/functions";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
const workspaceId = "workspace:default";
const changes = {
  R010: {
    notes: "中村在大阪做日本企业系统集成（SI）。已评估 AI 产品与现有系统的接口适配；代理合作仍在评估中，需先确认日文技术资料及运维安排。",
    customTags: ["日本SI伙伴", "大阪企业系统集成", "AI接口适配评估", "日文技术资料待确认", "行业:企业系统集成"],
  },
  R021: {
    notes: "刘佳宁在日本做企业知识库，有日本本地合作渠道和展会资源。文档自动化产品互补，讨论过联合参展及匿名渠道线索；先确认目标客户、客户归属和联合展台方案，再决定是否介绍渠道。",
    customTags: ["日本本地销售渠道资源", "联合参展讨论", "企业知识库与文档自动化互补", "客户边界待确认", "行业:企业AI"],
  },
} as const;

async function main() {
  const mode = process.argv[2] ?? "apply";
  assert(["preview", "apply", "verify"].includes(mode), "FIX5_MODE_INVALID");
  const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8")) as Record<string, { accountId: string }>;
  const manifest = JSON.parse(await readFile(new URL("./out/manifest-b.json", import.meta.url), "utf8")) as { ids: Record<string, { contactId: string; eventId: string }> };
  const actorId = accounts.U001?.accountId;
  assert(actorId && Object.keys(manifest.ids).length === 38, "FIX5_FIXTURE_INCOMPLETE");
  const pg = new Client({ connectionString: url });
  await pg.connect();
  try {
    assert.equal((await pg.query("select current_database() as db")).rows[0]?.db, DEMO_DB_NAME);
    const store = createPostgresLiveRecordStore<Record<string, unknown>>({ client: {
      query: async <T = Record<string, unknown>>(sql: string, values?: readonly unknown[]) => {
        const result = await pg.query(sql, values ? [...values] : undefined);
        return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
      }, close: async () => {},
    } });
    const counters = { inserted: 0, updated: 0, skipped: 0 };
    if (mode === "apply") {
      await pg.query("begin");
      try {
        for (const [key, patch] of Object.entries(changes)) {
          const id = manifest.ids[key]?.contactId;
          assert(id, `FIX5_MISSING_${key}`);
          const record = await store.getRecord({ workspaceId, collectionName: "contacts", recordId: id });
          assert(record && record.userId === actorId, `FIX5_WRONG_OWNER_${key}`);
          const payload = { ...record.payload, ...patch };
          if (isDeepStrictEqual(record.payload, payload)) counters.skipped++;
          else { await store.upsertRecord({ ...record, payload }); counters.updated++; }
        }
        await pg.query("commit");
      } catch (error) { await pg.query("rollback"); throw error; }
    }
    const byId = new Map(Object.entries(manifest.ids).map(([key, value]) => [value.contactId, key]));
    const rows = (await pg.query(`select record_id, payload from orbit_records where workspace_id=$1 and user_id=$2 and collection_name='contacts' and lifecycle_state='active'`, [workspaceId, actorId])).rows as Array<{ record_id: string; payload: Record<string, unknown> }>;
    assert.equal(rows.length, 38);
    const str = (value: unknown) => typeof value === "string" ? value : "";
    const candidates = rows.flatMap((row) => {
      const p = row.payload;
      if (!str(p.displayName) || p.stage === "archived") return [];
      const tags = Array.isArray(p.customTags) ? p.customTags.filter((tag): tag is string => typeof tag === "string") : [];
      const industry = tags.find(tag => tag.startsWith("行业:"))?.slice(3) ?? "";
      const plainTags = tags.filter(tag => !tag.startsWith("行业:"));
      const name = str(p.displayName), company = str(p.organization) || str(p.company);
      const role = str(p.role) || str(p.headline), place = str(p.location);
      const city = str((p.region as { city?: unknown } | undefined)?.city), notes = str(p.notes);
      const aliases = INDUSTRY_WORDS[industry] ?? [];
      return [{ id: row.record_id, ref: `contact:${row.record_id}`, relation: byId.get(row.record_id) ?? "", name,
        eventId: manifest.ids[byId.get(row.record_id) ?? ""]?.eventId ?? "",
        words: [name, company, role, place, city, industry, ...aliases, ...plainTags, notes].filter(Boolean).join(" "),
        fields: [
          { text: name, weight: FIELD_WEIGHT.name },
          ...(company ? [{ text: company, weight: FIELD_WEIGHT.company }] : []),
          ...[place, city].filter(Boolean).map(text => ({ text, weight: FIELD_WEIGHT.place })),
          ...[role, industry, ...aliases, ...plainTags, notes].filter(Boolean).map(text => ({ text, weight: FIELD_WEIGHT.describes })),
        ],
        line: `${name}（${[company, role, place, industry && `行业：${industry}`, plainTags.length && `标签：${plainTags.join("、")}`].filter(Boolean).join("，")}）`,
      }];
    });
    const questions = [
      { text: "我以前的人脉里，谁能帮我找到日本的销售渠道、SI 伙伴或制造业客户？", count: 10 },
      { text: "活动前就认识的人里，谁能帮我拓展日本市场？", count: 8 },
    ];
    const results = [];
    for (const question of questions) {
      const ranked = await rankCandidates({ candidates, hard: candidate => candidate.eventId !== "d0202612-0000-4000-8000-000000000004",
        time: [], timeZone: "Asia/Tokyo", topic: question.text, field: null,
        natural: { direction: "asc", value: candidate => candidate.name }, count: 50 });
      results.push({ question: question.text, coverage: ranked.coverage, prefilter: ranked.ordered.map((item, index) => ({ rank: index + 1, relation: item.candidate.relation, name: item.candidate.name, ruleScore: item.ruleScore, line: item.candidate.line })), displayedWithoutModel: ranked.ordered.slice(0, question.count).map(item => item.candidate.relation) });
    }
    if (mode === "verify") {
      for (const result of results) {
        assert(result.prefilter.some(item => item.relation === "R010"), "FIX5_R010_MISSING");
        assert(result.prefilter.some(item => item.relation === "R021"), "FIX5_R021_MISSING");
        assert(result.displayedWithoutModel.includes("R010") && result.displayedWithoutModel.includes("R021"), "FIX5_FOCUS_OUTSIDE_DISPLAY_COUNT");
      }
      for (const [key, patch] of Object.entries(changes)) {
        const row = rows.find(item => item.record_id === manifest.ids[key].contactId);
        assert(row && row.payload.notes === patch.notes && isDeepStrictEqual(row.payload.customTags, patch.customTags), `FIX5_FIELD_MISMATCH_${key}`);
      }
    }
    const aiCalls = Number((await pg.query("select count(*)::int as count from ai_usage_calls")).rows[0].count);
    console.log(JSON.stringify({ database: DEMO_DB_NAME, mode, counters, candidates: candidates.length, aiCalls, results }, null, 2));
  } finally { await pg.end(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "FIX5_FAILED"); process.exitCode = 1; });
