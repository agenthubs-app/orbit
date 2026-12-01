// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Read-only verification of the local FIX3 dataset; never invokes a model. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME } from "./fixture";
import { rankCandidates } from "../../features/agent-v1/functions/rank";
import { FIELD_WEIGHT } from "../../features/agent-v1/judgment/funnel";
import { readContactGoalRelated } from "../../features/contacts/goal-related";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
async function main() {
  const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8")) as Record<string, { accountId: string }>;
  const manifest = JSON.parse(await readFile(new URL("./out/manifest-b.json", import.meta.url), "utf8")) as { ids: Record<string, { contactId: string; personKey: string }> };
  const actorId = accounts.U001.accountId;
  const pg = new Client({ connectionString: url });
  await pg.connect();
  try {
    assert.equal((await pg.query("select current_database() db")).rows[0].db, DEMO_DB_NAME);
    const rows = (await pg.query(`select record_id,payload from orbit_records
      where workspace_id='workspace:default' and user_id=$1 and collection_name='contacts' and lifecycle_state='active'`, [actorId])).rows as Array<{ record_id: string; payload: Record<string, any> }>;
    assert.equal(rows.length, 38);
    const byId = new Map(Object.entries(manifest.ids).map(([key, value]) => [value.contactId, key]));
    const candidates = rows.map((row) => {
      const p = row.payload;
      const tags = (p.customTags as string[] | undefined) ?? [];
      const name = String(p.displayName ?? "");
      const company = String(p.organization ?? p.company ?? "");
      const role = String(p.role ?? p.headline ?? "");
      const place = String(p.location ?? "");
      const city = String(p.region?.city ?? "");
      const industry = tags.find((tag) => tag.startsWith("行业:"))?.slice(3) ?? "";
      const plainTags = tags.filter((tag) => !tag.startsWith("行业:"));
      const notes = String(p.notes ?? "");
      return {
        id: row.record_id, ref: `contact:${row.record_id}`, name, relation: byId.get(row.record_id) ?? "",
        event: String(p.metEventId ?? ""), words: [name, company, role, place, city, industry, ...plainTags, notes].join(" "),
        fields: [
          { text: name, weight: FIELD_WEIGHT.name },
          { text: company, weight: FIELD_WEIGHT.company },
          { text: place, weight: FIELD_WEIGHT.place },
          { text: city, weight: FIELD_WEIGHT.place },
          ...[role, industry, ...plainTags, notes].map((text) => ({ text, weight: FIELD_WEIGHT.describes })),
        ],
      };
    });
    const ranked = await rankCandidates({
      candidates, hard: (item) => item.event !== "d0202612-0000-4000-8000-000000000004",
      time: [], timeZone: "Asia/Tokyo", topic: "拓展日本市场：本地销售渠道、SI伙伴、制造业客户与引荐",
      field: null, natural: { direction: "asc", value: (item) => item.name }, count: 8,
    });
    const top8 = ranked.ordered.map(({ candidate, ruleScore }, index) => ({ rank: index + 1, relation: candidate.relation, name: candidate.name, ruleScore }));
    const related = await readContactGoalRelated(actorId);
    const expectedKeys = ["R036", "R010", "R012", "R021", "R037", "R001", "R002", "R028", "R038", "R016"];
    const expected = expectedKeys.map((key) => manifest.ids[key].contactId);
    assert.equal(related.ids.length, 10);
    for (const id of expected) assert(related.ids.includes(id));
    assert(top8.some((item) => item.relation === "R010"));
    assert(top8.some((item) => item.relation === "R021"));
    assert(top8.some((item) => item.relation === "R028"));
    assert(!top8.some((item) => ["R036", "R037", "R038"].includes(item.relation)));
    const sql = (await pg.query(`select
      (select count(*)::int from plans where workspace_id='workspace:default' and actor_id=$1 and status='active' and model_version=1) active_plans,
      (select count(*)::int from plan_items where workspace_id='workspace:default' and actor_id=$1 and kind='network_need') needs,
      (select count(*)::int from ai_usage_calls) ai_calls`, [actorId])).rows[0];
    assert.equal(sql.active_plans, 1);
    assert.equal(sql.needs, 4);
    assert.equal(sql.ai_calls, 0);
    console.log(JSON.stringify({ database: DEMO_DB_NAME, candidatesBeforeHard: candidates.length, candidatesAfterHard: ranked.coverage.afterHardConditions, ranked: top8, goalRelatedCount: related.ids.length, goalRelatedTalked: related.links.filter((link) => link.talked).length, ...sql }, null, 2));
  } finally { await pg.end(); }
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "FIX3_VERIFY_FAILED"); process.exitCode = 1; });
