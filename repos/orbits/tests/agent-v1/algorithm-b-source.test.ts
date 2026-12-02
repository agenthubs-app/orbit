import assert from "node:assert/strict";
import test from "node:test";
import { createMemoryRecordSource, createPostgresRecordSource } from "../../features/agent-v1/domains/source";
import { contact, memo, WORKSPACE } from "./read-kit";

const scope = { workspaceId: WORKSPACE, accountId: "a" };
test("#5 narrow source aggregates interaction and relationship facts and excludes other accounts, deleted and denied records", async () => {
  const records = [contact("a", "c", "中村", { publicProfile: { offering: ["日本渠道"], seeking: ["制造业"] }, primaryEmail: "private@test.invalid" }),
    memo("a", "n", "摘要之外的秘密", "2026-11-01T00:00:00Z", ["c"], { summary: "SI 伙伴", interaction: { actualContactIds: ["c"], occurredOn: "2026-11-01" } }),
    memo("a", "n2", "摘要之外的秘密", "2026-11-02T00:00:00Z", ["c"], { summary: "SI 伙伴", interaction: { actualContactIds: ["c"], occurredOn: "2026-11-02" } }),
    memo("a", "mentioned", "只提及不算交流", "2026-11-03T00:00:00Z", ["c"]),
    { collection: "connections", id: "r", userId: "a", workspaceId: WORKSPACE, payload: { contactId: "c", summary: "关系摘要" } },
    { collection: "contact_detail_states", id: "detail", userId: "a", workspaceId: WORKSPACE, payload: { contactId: "c", lastInteraction: { summary: "SI 伙伴", occurredAt: "2026-11-03T00:00:00Z" } } },
    { collection: "connections", id: "foreign", userId: "b", workspaceId: WORKSPACE, payload: { contactId: "c", summary: "外人秘密" } },
    { collection: "connections", id: "denied", userId: "a", workspaceId: WORKSPACE, payload: { contactId: "c", summary: "拒绝读取" } },
    { collection: "connections", id: "deleted", userId: "a", workspaceId: WORKSPACE, deleted: true, payload: { contactId: "c", summary: "已删秘密" } },
  ];
  const source = createMemoryRecordSource(records);
  const [row] = await source.contactRankingPage!(scope, null, 10, ["denied"]);
  assert.deepEqual(row.payload.rankingHistory, { interactionCount: 2, lastInteraction: "2026-11-03T00:00:00.000Z" });
  assert.match(JSON.stringify(row), /SI 伙伴|关系摘要|日本渠道|制造业/u);
  for (const fact of ["SI 伙伴", "关系摘要", "日本渠道", "制造业"]) assert.match(JSON.stringify(row.payload.rankingFacts), new RegExp(fact, "u"));
  assert.doesNotMatch(JSON.stringify(row), /外人秘密|拒绝读取|已删秘密|摘要之外的秘密|private@test/u);
});

test("#5 PostgreSQL computes the narrow projection and plan-link aggregation, with bound scope/cursor/deny values", async () => {
  let sql = ""; let values: readonly unknown[] | undefined;
  const source = createPostgresRecordSource({ query: async (text, params) => { sql = text; values = params; return { rows: [] }; } });
  await source.contactRankingPage!(scope, { id: "c", key: "中村" }, 50, ["denied"]);
  assert.deepEqual(values, [WORKSPACE, "a", ["denied"], "中村", "c", 50]);
  assert.match(sql, /jsonb_agg\(distinct/u);
  assert.match(sql, /plan_items i join plans p/u);
  assert.match(sql, /p.status = 'active'/u);
  assert.match(sql, /i.actor_id = c.user_id/u);
  assert.match(sql, /r.user_id = c.user_id/u);
  assert.doesNotMatch(sql, /primaryEmail|primaryPhone|publicProfile'\s*\)/u);
});

test("#5 real local PostgreSQL: SQL aggregation, scope, deny list, plan links, and contact pagination", { skip: !process.env.ORBIT_LIFECYCLE_TEST_DATABASE_URL }, async () => {
  const { Pool } = await import("pg");
  const { randomUUID } = await import("node:crypto");
  const { ORBIT_RECORDS_SCHEMA_SQL } = await import("../../shared/storage/migrations");
  const url = new URL(process.env.ORBIT_LIFECYCLE_TEST_DATABASE_URL!);
  assert.match(url.hostname, /^(localhost|127\.0\.0\.1)$/u);
  assert.match(url.pathname, /test/iu);
  const schema = `alg_b_${randomUUID().replaceAll("-", "")}`;
  const admin = new Pool({ connectionString: url.toString(), max: 1 });
  url.searchParams.set("options", `-c search_path=${schema}`);
  const pool = new Pool({ connectionString: url.toString(), max: 1 });
  try {
    await admin.query(`create schema "${schema}"`);
    await pool.query(ORBIT_RECORDS_SCHEMA_SQL);
    await pool.query(`create table plans(id text, workspace_id text, actor_id text, status text);
      create table plan_items(id text, plan_id text, workspace_id text, actor_id text, kind text, title text, detail text, criteria jsonb, contact_links jsonb)`);
    const put = async (collection: string, id: string, actor: string, payload: object, deleted = false) => pool.query(`insert into orbit_records(workspace_id, collection_name, record_id, user_id, source_type, source_id, evidence_ids, lifecycle_state, search_text, payload, created_at, updated_at, deleted_at) values ($1,$2,$3,$4,'test','test','{}',$5,'',$6::jsonb,now(),now(),$7)`, [WORKSPACE, collection, id, actor, deleted ? "deleted" : "active", JSON.stringify(payload), deleted ? new Date().toISOString() : null]);
    await put("contacts", "c", "a", { displayName: "中村", publicProfile: { offering: ["日本渠道"], seeking: ["制造业"] }, primaryEmail: "private@test.invalid", createdAt: "2026-10-01T00:00:00Z" });
    await put("contacts", "d", "a", { displayName: "田中" });
    await put("connections", "r", "a", { contactId: "c", summary: "SI 伙伴" });
    await put("contact_detail_states", "detail", "a", { contactId: "c", lastInteraction: { summary: "SI 伙伴", occurredAt: "2026-11-03T00:00:00Z" } });
    await put("connections", "foreign", "b", { contactId: "c", summary: "外人秘密" });
    await put("connections", "denied", "a", { contactId: "c", summary: "拒绝读取" });
    await put("connections", "deleted", "a", { contactId: "c", summary: "已删秘密" }, true);
    await put("notes", "n", "a", { note: { body: "摘要之外的秘密", summary: "渠道交流", interaction: { actualContactIds: ["c"], occurredOn: "2026-11-01" } } });
    await put("notes", "n2", "a", { note: { summary: "渠道交流", interaction: { actualContactIds: ["c"], occurredOn: "2026-11-02" } } });
    for (const [id, actor, deleted] of [["denied-note", "a", false], ["foreign-note", "b", false], ["deleted-note", "a", true]] as const) {
      await put("notes", id, actor, { note: { summary: "不该聚合", interaction: { actualContactIds: ["c"], occurredOn: "2026-12-01" } } }, deleted);
    }
    await pool.query(`insert into plans values ('p',$1,'a','active'),('foreign',$1,'b','active'),('archived',$1,'a','archived')`, [WORKSPACE]);
    await pool.query(`insert into plan_items values ('i','p',$1,'a','network_need','计划需求','日本市场','{}','[{"contactId":"c"}]'),('bad','foreign',$1,'b','network_need','外人计划','','{}','[{"contactId":"c"}]'),('old','archived',$1,'a','network_need','归档计划','','{}','[{"contactId":"c"}]')`, [WORKSPACE]);
    const source = createPostgresRecordSource(pool);
    const first = await source.contactRankingPage!(scope, null, 1, ["denied", "denied-note"]);
    assert.equal(first[0].id, "c");
    assert.deepEqual(first[0].payload.rankingHistory, { interactionCount: 2, lastInteraction: "2026-11-03T00:00:00Z" });
    const facts = JSON.stringify(first[0].payload.rankingFacts);
    for (const fact of ["SI 伙伴", "渠道交流", "日本渠道", "制造业", "计划需求"]) assert.ok(facts.includes(fact), fact);
    assert.doesNotMatch(JSON.stringify(first), /外人秘密|拒绝读取|已删秘密|外人计划|归档计划|摘要之外的秘密|private@test/u);
    const second = await source.contactRankingPage!(scope, { id: first[0].id, key: first[0].sortKey }, 1, []);
    assert.deepEqual(second.map((r) => r.id), ["d"]);
  } finally {
    await pool.end();
    await admin.query(`drop schema if exists "${schema}" cascade`);
    await admin.end();
  }
});
