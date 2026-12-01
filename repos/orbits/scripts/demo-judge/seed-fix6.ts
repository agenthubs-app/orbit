// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Local judge demo publication repair. Run through run.mjs fix6. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { createHash } from "node:crypto";
import { assertDemoDatabase, DEMO_DB_NAME } from "./fixture";
import { createPostgresEventOperationsRepository } from "../../features/events/event-operations/storage/postgres-repository";
import { withRuleMatching } from "../../features/events/event-operations/rule-provider";
import { createEventOperationsEngine } from "../../features/events/event-operations/engine";
import type { EventOperationsAiProvider } from "../../features/events/event-operations/contract";
import { DEMO_PEOPLE } from "./fixture";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
const mode = process.argv[2] ?? "inspect";
assert(["inspect", "apply", "verify"].includes(mode));
const workspaceId = "workspace:default";
const eventId = "d0202612-0000-4000-8000-000000000004";
const words = ["虚构", "Demo", "Synthetic", "低匹配", "未授权", "仍待双方验证", "仅供"];
const quote = (s: string) => `"${s.replaceAll('"', '""')}"`;
const stable = (value: unknown): string => JSON.stringify(value, (_, item) => item && typeof item === "object" && !Array.isArray(item)
  ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
function commentPaths(value: unknown, path = ""): string[] {
  if (typeof value === "string") return words.some(word => value.toLowerCase().includes(word.toLowerCase())) ? [path] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, item]) => commentPaths(item, path ? `${path}.${key}` : key));
}

const localProvider: EventOperationsAiProvider = {
  requestFingerprint: "demo-judge:local-rule-tables:fix6-v1",
  async generateRecommendations() { throw Error("RULE_WRAPPER_EXPECTED"); },
  async generateGroupingFeatures() { throw Error("RULE_WRAPPER_EXPECTED"); },
  async generateTableContent(request) {
    const members = request.members;
    const text = (index: number) => `${members[index % members.length]?.displayName ?? "参会者"}：交流各自可提供的资源与实际需求`;
    return { success: true, provider: "rules", model: "local-deterministic-tables-fix6-v1", data: {
      tableNumber: request.tableNumber,
      theme: `第 ${request.roundNumber} 轮商务交流`,
      rationale: "按已填写的参会资料组织交流，请当面确认合作边界。",
      icebreakers: [text(0), text(1), text(2)] as [string, string, string],
      members: members.map((member, index) => ({ participantId: member.participantId, seat: `R${request.roundNumber}-T${request.tableNumber}-S${index + 1}` })),
      memberPrompts: Object.fromEntries(members.map(member => [member.participantId, [`介绍${member.company ?? "机构"}的业务`, "说明希望寻找的合作类型"]])),
      memberRationales: Object.fromEntries(members.map(member => [member.participantId, `${member.displayName}按已填写的资源和需求参加本组交流。`])),
    } };
  },
};

async function scanComments(pg: Client) {
  const columns = (await pg.query<{ table_name: string; column_name: string }>(`
    select table_name,column_name from information_schema.columns
    where table_schema='public' and data_type in ('text','character varying','json','jsonb')
    order by table_name,column_name`)).rows;
  const hits: { table: string; field: string; count: number; words: string[] }[] = [];
  for (const { table_name, column_name } of columns) {
    const expr = `${quote(column_name)}::text`;
    const result = await pg.query<{ word: string; n: number }>(`
      select word,count(*)::int as n from ${quote(table_name)}
      cross join unnest($1::text[]) as word
      where position(lower(word) in lower(${expr}))>0 group by word`, [words]);
    if (result.rows.length) hits.push({ table: table_name, field: column_name,
      count: result.rows.reduce((n, row) => n + row.n, 0), words: result.rows.map(row => `${row.word}:${row.n}`) });
  }
  return hits;
}

async function main() {
  const pg = new Client({ connectionString: url });
  await pg.connect();
  const client = {
    query: async <T = Record<string, unknown>>(sql: string, values?: readonly unknown[]) => {
      const result = await pg.query(sql, values ? [...values] : undefined);
      return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
    },
    transaction: async <T>(operation: (executor: any) => Promise<T>) => {
      await pg.query("begin");
      try { const result = await operation(client); await pg.query("commit"); return result; }
      catch (error) { await pg.query("rollback"); throw error; }
    },
    close: async () => {},
  };
  try {
    const actual = await pg.query<{ db: string }>("select current_database() as db");
    assert.equal(actual.rows[0]?.db, DEMO_DB_NAME);
    const aiBefore = Number((await pg.query<{ n: string }>("select count(*)::text as n from ai_usage_calls")).rows[0]?.n ?? -1);
    const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8"));
    const lin = accounts.U001.accountId as string;
    const owner = accounts.U008.accountId as string;
    const ops = createPostgresEventOperationsRepository({ client, workspaceId });
    let responseUpdates = 0;
    const responses = (await pg.query<{ event_id: string; participant_id: string; profile_version: number; response_id: string; response_payload: any; actor_id: string }>(`
      select r.event_id,r.participant_id,r.profile_version,r.response_id,r.response_payload,m.actor_id
      from event_ops_profile_response_versions r join event_ops_membership_heads m
        on m.workspace_id=r.workspace_id and m.event_id=r.event_id and m.participant_id=r.participant_id
      where r.workspace_id=$1 and r.field_key='experienceHighlight'`, [workspaceId])).rows;
    for (const response of responses) {
      const person = DEMO_PEOPLE.find(p => (accounts[p.key]?.accountId ?? `demo-judge:person:${p.key}`) === response.actor_id);
      assert(person, `unknown response actor ${response.actor_id}`);
      const current = response.response_payload;
      if (current.answer?.customText === person.bio && current.answer?.displayText === person.bio) continue;
      responseUpdates++;
      if (mode !== "apply") continue;
      await pg.query(`update event_ops_profile_response_versions set response_payload=$6::jsonb
        where workspace_id=$1 and event_id=$2 and participant_id=$3 and profile_version=$4 and response_id=$5`,
        [workspaceId, response.event_id, response.participant_id, response.profile_version, response.response_id,
          JSON.stringify({ ...current, answer: { ...current.answer, customText: person.bio, displayText: person.bio } })]);
    }
    let profileUpdates = 0;
    const profiles = (await pg.query<{ event_id: string; participant_id: string; profile_version: number; profile_payload: any; actor_id: string }>(`
      select p.event_id,p.participant_id,p.profile_version,p.profile_payload,m.actor_id
      from event_ops_profile_versions p join event_ops_membership_heads m
        on m.workspace_id=p.workspace_id and m.event_id=p.event_id and m.participant_id=p.participant_id and m.profile_version=p.profile_version
      where p.workspace_id=$1`, [workspaceId])).rows;
    for (const profile of profiles) {
      const person = DEMO_PEOPLE.find(p => (accounts[p.key]?.accountId ?? `demo-judge:person:${p.key}`) === profile.actor_id);
      assert(person);
      const current = profile.profile_payload;
      const answers = current.registrationProfile?.answers;
      assert(answers, "canonical registration answers missing");
      if (stable(current.participant?.profileAnswers) === stable(answers) && current.participant?.industry === answers.industry) continue;
      profileUpdates++;
      if (mode !== "apply") continue;
      const payload = { ...current, participant: { ...current.participant, profileAnswers: answers, industry: answers.industry } };
      const hash = createHash("sha256").update(stable(payload)).digest("hex");
      await pg.query(`update event_ops_profile_versions set profile_payload=$5::jsonb,profile_hash=$6
        where workspace_id=$1 and event_id=$2 and participant_id=$3 and profile_version=$4`,
        [workspaceId, profile.event_id, profile.participant_id, profile.profile_version, JSON.stringify(payload), hash]);
    }
    const before = await ops.getPublishedResult(eventId);
    assert(before, "E004 publication missing");
    let snapshot = await ops.captureGenerationSnapshotAsOperator({ actingActorId: owner, capability: "generation.run", eventId, ownerOrganizerActorId: owner });
    let matchingUpdates = 0;
    for (const profile of profiles.filter(p => p.event_id === eventId)) {
      const derived = snapshot.snapshot.participants.find(p => p.participantId === profile.participant_id);
      assert(derived);
      const current = mode === "apply" && profileUpdates ? (await pg.query<{ profile_payload: any }>(`
        select profile_payload from event_ops_profile_versions where workspace_id=$1 and event_id=$2 and participant_id=$3 and profile_version=$4`,
        [workspaceId, eventId, profile.participant_id, profile.profile_version])).rows[0]!.profile_payload : profile.profile_payload;
      const nextParticipant = { ...current.participant,
        about: derived.about, matchFields: derived.matchFields, needs: derived.needs, offers: derived.offers,
        topics: derived.topics, goals: derived.goals, wants: derived.wants, profileAnswers: derived.profileAnswers };
      if (stable(current.participant) === stable(nextParticipant)) continue;
      matchingUpdates++;
      if (mode !== "apply") continue;
      const payload = { ...current, participant: nextParticipant };
      const hash = createHash("sha256").update(stable(payload)).digest("hex");
      await pg.query(`update event_ops_profile_versions set profile_payload=$5::jsonb,profile_hash=$6
        where workspace_id=$1 and event_id=$2 and participant_id=$3 and profile_version=$4`,
        [workspaceId, eventId, profile.participant_id, profile.profile_version, JSON.stringify(payload), hash]);
    }
    if (mode === "apply" && matchingUpdates) snapshot = await ops.captureGenerationSnapshotAsOperator({ actingActorId: owner, capability: "generation.run", eventId, ownerOrganizerActorId: owner });
    const wrongRound = [
      ...(before.grouping.roundOne.some(t => t.theme !== "第 1 轮商务交流") ? [1] : []),
      ...(before.grouping.roundTwo.some(t => t.theme !== "第 2 轮商务交流") ? [2] : []),
    ];
    const oldText = JSON.stringify(before.directory).includes("仍待双方验证") || JSON.stringify(before.directory).includes("未授权上传真实数据");
    const snapshotOldText = JSON.stringify(snapshot.snapshot.participants).includes("仍待双方验证") || JSON.stringify(snapshot.snapshot.participants).includes("未授权上传真实数据");
    const priorLin = before.directory.find(p => p.actorId === lin);
    const priorLinCount = before.recommendations.find(r => r.sourceParticipantId === priorLin?.participantId)?.recommendations.length ?? 0;
    const currentComment = words.some(word => JSON.stringify(before).toLowerCase().includes(word.toLowerCase()));
    const needsUpdate = before.snapshotHash !== snapshot.snapshot.hash || wrongRound.length > 0 || oldText || priorLinCount < 10 || currentComment;
    let updated = 0;
    if (mode === "apply" && needsUpdate) {
      const engine = createEventOperationsEngine({ aiProvider: withRuleMatching(localProvider), repository: ops, now: () => new Date().toISOString(), maxConcurrency: 4 });
      const generation = await engine.createGeneration({ actorId: owner, capturedSnapshot: snapshot, idempotencyKey: `demo-judge:E004:fix6-v3:${snapshot.snapshot.hash}` });
      const progress = await engine.runGeneration({ actorId: owner, generationId: generation.generationId, workerId: "demo-judge-fix6-local", maxConcurrency: 4 });
      assert.equal(progress.status, "completed", `generation ${progress.status}`);
      await engine.publishGeneration({ actorId: owner, generationId: generation.generationId });
      updated = 1;
    }
    const published = await ops.getPublishedResult(eventId);
    assert(published);
    const source = published.directory.find(item => item.actorId === lin);
    assert(source);
    const top = published.recommendations.find(item => item.sourceParticipantId === source.participantId)?.recommendations.slice(0, 10).map(item => ({
      rank: item.rank, name: published.directory.find(candidate => candidate.participantId === item.targetParticipantId)?.displayName,
      reasons: item.reasons,
    })) ?? [];
    const tasks = (await pg.query<{ status: string; category: string; related_contact_id: string | null }>(`
      select payload->'task'->>'status' as status,payload->'task'->>'category' as category,
        payload->'task'->>'relatedContactId' as related_contact_id
      from orbit_records where workspace_id=$1 and user_id=$2 and collection_name='tasks' and lifecycle_state='active'`, [workspaceId, lin])).rows;
    const aiAfter = Number((await pg.query<{ n: string }>("select count(*)::text as n from ai_usage_calls")).rows[0]?.n ?? -1);
    assert.equal(aiAfter, aiBefore, "FIX6 must not call AI");
    const result = { mode, database: DEMO_DB_NAME, aiUsageCalls: aiAfter, counts: { inserted: 0, updated: updated + (mode === "apply" ? responseUpdates + profileUpdates + matchingUpdates : 0), skipped: needsUpdate || responseUpdates || profileUpdates || matchingUpdates ? 0 : 1, responseUpdates, profileUpdates, matchingUpdates },
      before: { snapshotHash: before.snapshotHash, oldText, snapshotOldText, wrongRound }, after: { snapshotHash: published.snapshotHash,
        roundOneThemes: [...new Set(published.grouping.roundOne.map(t => t.theme))], roundTwoThemes: [...new Set(published.grouping.roundTwo.map(t => t.theme))],
        oldText: JSON.stringify(published.directory).includes("仍待双方验证") || JSON.stringify(published.directory).includes("未授权上传真实数据") },
      currentPublicationWords: words.filter(word => JSON.stringify(published).toLowerCase().includes(word.toLowerCase())),
      currentCommentPaths: commentPaths(published).slice(0, 30),
      currentCommentNames: published.directory.filter(p => JSON.stringify(p).includes("低匹配")).map(p => p.displayName),
      top, tasks, commentHits: await scanComments(pg) };
    if (mode === "verify") {
      assert.equal(result.after.oldText, false);
      assert.deepEqual(result.after.roundOneThemes, ["第 1 轮商务交流"]);
      assert.deepEqual(result.after.roundTwoThemes, ["第 2 轮商务交流"]);
      assert.equal(published.snapshotHash, snapshot.snapshot.hash);
      assert.equal(top.length, 10);
    }
    console.log(JSON.stringify(result, null, 2));
  } finally { await pg.end(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "FIX6_FAILED"); process.exitCode = 1; });
