// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME, DEMO_EVENTS, DEMO_PEOPLE, type DemoPerson } from "./fixture";
import { DATA_B } from "./data-b";
import { createPostgresLiveRecordStore, type LiveRecordSqlClient } from "../../shared/storage/postgres-live-record-store";
import type { LiveRecord, LiveRecordStoreLike } from "../../shared/storage/live-record-store";
import type { ContactDTO, ConnectionDTO, RelationshipEvidenceDTO } from "../../shared/domain/contracts";
import type { NetworkCategory } from "../../shared/domain/source-types";
import { contactFor, connectionFor } from "../../features/events/event-operations/relationship-acquisition";
import type { EventOperationsParticipant } from "../../features/events/event-operations/contract";
import { createStorageContactActorLinkProvider } from "../../features/contacts/contact-actor-links/storage-provider";
import { createStorageContactGraphProvider } from "../../features/contacts/storage/contact-live-record-provider";
import { createLiveContactDetailTagStatusService } from "../../features/contacts/live-detail-service";
import type { LiveContactDetailState, LiveContactDetailStoredNote } from "../../features/contacts/live-service";
import { createNoteRepository } from "../../features/notes/repository";
import { createNoteService } from "../../features/notes/service";
import { createNoteAssociationReader } from "../../features/notes/association-reader";
import { createTaskRepository } from "../../features/tasks/repository";
import { createTaskService } from "../../features/tasks/service";
import { createPostgresRecordSource } from "../../features/agent-v1/domains/source";
import { createDomainRegistry, readPages } from "../../features/agent-v1/domains/registry";
import { createPostgresRelationshipEventExchanges } from "../../features/relationship-communication/event-exchange-link";
import { createPostgresEventCoreRepository } from "../../features/events/core/storage/postgres-repository";

const databaseUrl = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(databaseUrl);

const PREFIX = "demo-judge:b";
const LABEL = "Demo / Synthetic Data — 虚构商务交流，仅供评委演示";
const OLD_GOAL = "日本市场拓展；寻找日本本地销售渠道和SI伙伴，了解采购路径。";
const OUT = new URL("./out/", import.meta.url);
type Accounts = Record<string, { accountId: string; authUserId: string; email: string }>;
type Counts = { inserted: number; updated: number; skipped: number };
type Relationship = { key: string; person: DemoPerson; eventKey: string; category: string; summary: string; createdAt: string };
type Communication = { key: string; relation: string; occurredAt: string; originalLabel: string; body: string; channel: "meeting" | "email" | "message" | "other"; outgoing: boolean };
type RelationIds = Record<string, { contactId: string; connectionId: string; personKey: string; eventId: string; createdAt: string }>;
const digest = (...values: string[]) => {
  const hash = createHash("sha256");
  for (const value of values) hash.update(value).update("\u0000");
  return hash.digest("hex").slice(0, 28);
};
const iso = (date: string) => new Date(`2026-${date.replace(" ", "T")}:00+09:00`).toISOString();
const stableNoteId = (actorId: string, key: string) => `note:${createHash("sha256").update(`${actorId}\u0000${PREFIX}:${key}`).digest("hex").slice(0, 24)}`;
const json = (value: unknown) => JSON.parse(JSON.stringify(value));
function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)).map(([key, item]) => [key, canonicalValue(item)]));
  return value;
}
async function readSideEffects(sql: LiveRecordSqlClient) {
  return (await sql.query(`select
    (select count(*)::int from event_ops_outbox) as event_outbox,
    (select count(*)::int from ai_usage_calls) as ai_calls,
    (select count(*)::int from relationship_messages) as shared_messages,
    (select count(*)::int from appointment_outbox) as appointment_outbox`)).rows[0];
}

function buildPlan() {
  const relationships: Relationship[] = DATA_B.relationships.map(row => {
    const personKey = row[1].match(/^U\d{3}/)?.[0];
    const person = DEMO_PEOPLE.find(item => item.key === personKey);
    assert(person, `Missing fixture person ${personKey}`);
    const old = Number(row[0].slice(1)) <= 35;
    const eventKey = old ? row[3] : "E004";
    const event = DEMO_EVENTS.find(item => item.key === eventKey);
    assert(event, `Missing event ${eventKey}`);
    return {
      key: row[0], person, eventKey,
      category: old ? row[2] : row[0] === "R036" ? "渠道/SI" : row[0] === "R037" ? "潜在客户" : "投资机构",
      summary: row[4],
      createdAt: old ? new Date(Date.parse(event.startsAt) + 15 * 60_000).toISOString() : iso(row[2]),
    };
  });
  const communications: Communication[] = DATA_B.communications.map(row => {
    const [key, relation] = row[0].split(" / ");
    const originalLabel = row[1].slice(12);
    return {
      key, relation, occurredAt: iso(row[1].slice(0, 11)), originalLabel, body: row[2],
      channel: originalLabel.includes("邮件") ? "email" : originalLabel.includes("聊天") ? "message" : originalLabel.includes("备注") ? "other" : "meeting",
      outgoing: originalLabel.includes("·林"),
    };
  });
  assert.equal(relationships.length, 38);
  assert.equal(communications.length, 50);
  assert(!relationships.some(item => item.person.key === "U005"));
  for (const item of communications) {
    const relation = relationships.find(candidate => candidate.key === item.relation);
    assert(relation && item.occurredAt >= relation.createdAt, `${item.key} predates relation`);
    assert(item.occurredAt < iso("12-01 00:00"));
  }
  return { relationships, communications };
}

function participant(person: DemoPerson, actorId: string, participantId: string): EventOperationsParticipant {
  return { actorId, participantId, company: person.org, displayName: person.nameZh, role: person.title,
    energyStyle: null, evidenceIds: [], experienceHighlight: null, industry: null, languages: person.langs,
    lateRegistration: false, needs: [person.need], offers: [person.offer], profileCompleteness: "complete", seniority: null, topics: person.tags };
}

function networkCategory(category: string): NetworkCategory {
  return category === "潜在客户" ? "prospect" : category === "投资机构" ? "investor" : category === "商务顾问" ? "advisor" : category === "活动组织者" ? "connector" : "partner";
}

function recordsFor(input: { relation: Relationship; ownerId: string; peerId?: string; eventId: string; participantId?: string; evidenceId?: string }) {
  const { relation, ownerId, eventId } = input;
  const evidenceId = input.evidenceId ?? `${PREFIX}:evidence:${relation.key}:${ownerId}`;
  const person = relation.person;
  const other = participant(person, input.peerId ?? `${PREFIX}:person:${person.key}`, input.participantId ?? `${PREFIX}:participant:${person.key}`);
  const eventShape = contactFor({ evidenceId, eventId, ownerActorId: ownerId, participant: other, timestamp: relation.createdAt });
  const contact: ContactDTO = {
    ...eventShape,
    ...(Number(relation.key.slice(1)) <= 35 ? { id: `${PREFIX}:contact:${relation.key}`, stage: "nurture" as const, lifecycleInitialization: "ready" as const } : {}),
    location: person.city,
    networkCategory: networkCategory(relation.category),
    metEventId: eventId,
    metEventTitle: DEMO_EVENTS.find(event => event.key === relation.eventKey)!.title,
    importFormat: "event",
    customTags: ["Demo / Synthetic Data", relation.key, relation.category, relation.eventKey, ...person.tags],
    source: { type: "event_import", id: eventId, label: `${LABEL} · ${relation.eventKey}` },
    publicProfile: { ...eventShape.publicProfile, bio: person.bio, selfIntroduction: person.bio },
  };
  const baseConnection = connectionFor({ contact, evidenceId, eventId, ownerActorId: ownerId, participant: other, timestamp: relation.createdAt });
  const connection: ConnectionDTO = {
    ...baseConnection,
    ...(Number(relation.key.slice(1)) <= 35 ? { id: `${PREFIX}:connection:${relation.key}`, stage: "nurture" as const, lifecycleInitialization: "ready" as const } : {}),
    summary: relation.summary,
    sharedTopics: [relation.category, ...person.tags],
    source: contact.source,
  };
  const evidence: RelationshipEvidenceDTO = { id: evidenceId, sourceType: "event_import", sourceId: eventId,
    summary: `${LABEL} · ${relation.key} · ${relation.category} · ${relation.summary}`, occurredAt: relation.createdAt, confidence: 1, createdBy: ownerId };
  return { contact, connection, evidence };
}

async function seedB(verifyOnly: boolean) {
  const plan = buildPlan();
  const accounts: Accounts = JSON.parse(await readFile(new URL("accounts.json", OUT), "utf8"));
  const actorId = accounts.U001?.accountId;
  assert(actorId, "A has not provided U001 account mapping");
  for (const person of DEMO_PEOPLE.filter(person => person.hasAccount)) assert(accounts[person.key]?.accountId, `Missing account ${person.key}`);
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  let sqlTail = Promise.resolve();
  const sql: LiveRecordSqlClient = { query<TRow>(text: string, values?: readonly unknown[]) {
    const pending = sqlTail.then(async () => {
      const result = await client.query(text, values ? [...values] : undefined);
      return { rows: result.rows as TRow[] };
    });
    sqlTail = pending.then(() => {}, () => {});
    return pending;
  } };
  const stats: Record<string, Counts> = {};
  const tally = (collection: string, action: keyof Counts) => { const count = stats[collection] ??= { inserted: 0, updated: 0, skipped: 0 }; count[action]++; };
  let committed = false;
  try {
    assert.equal((await client.query("select current_database() as name")).rows[0].name, DEMO_DB_NAME);
    const owners = (await client.query("select workspace_id from orbit_records where collection_name='accounts' and record_id=$1 and lifecycle_state='active'", [actorId])).rows;
    assert.equal(owners.length, 1, "Expected one U001 account in target database");
    const workspaceId: string = owners[0].workspace_id;
    const baseStore = createPostgresLiveRecordStore({ client: sql });
    const store: LiveRecordStoreLike = {
      ...baseStore,
      async updateRecordIfCurrent(record, expected) {
        const updated = await baseStore.updateRecordIfCurrent!(record, expected);
        tally(record.collectionName, updated ? "updated" : "skipped");
        return updated;
      },
      async upsertRecord(record) {
        const existing = await baseStore.getRecord({ workspaceId, collectionName: record.collectionName, recordId: record.recordId, includeDeleted: true });
        if (existing && existing.userId !== record.userId) throw new Error(`Owner conflict: ${record.collectionName}/${record.recordId}`);
        if (existing && ["contacts", "connections", "evidence"].includes(record.collectionName) && existing.provider !== PREFIX) throw new Error(`Non-seed record conflict: ${record.collectionName}/${record.recordId}`);
        if (existing && isDeepStrictEqual(json(existing.payload), json(record.payload)) && existing.searchText === record.searchText && existing.updatedAt === record.updatedAt && existing.lifecycleState === record.lifecycleState) {
          tally(record.collectionName, "skipped"); return existing;
        }
        tally(record.collectionName, existing ? "updated" : "inserted");
        return baseStore.upsertRecord(record);
      },
      async insertRecordIfAbsent(record) {
        const inserted = await baseStore.insertRecordIfAbsent!(record);
        tally(record.collectionName, inserted ? "inserted" : "skipped");
        return inserted;
      },
    };
    const provider = createStorageContactGraphProvider({ store, workspaceId, source: PREFIX, sourceLabel: LABEL });
    const links = createStorageContactActorLinkProvider({ store, workspaceId });
    const notes = createNoteService({ repository: createNoteRepository({ store, workspaceId }),
      associationReader: createNoteAssociationReader({ store, workspaceId, contactProvider: provider, eventOps: sql }) });
    const tasks = createTaskService({ repository: createTaskRepository({ store, workspaceId }) });
    const eventIds: Record<string, string> = {};
    const eventRepository = createPostgresEventCoreRepository({ workspaceId, client: {
      async query(text, values) { const result = await client.query(text, values ? [...values] : undefined); return { rows: result.rows, rowCount: result.rowCount ?? 0 }; },
    } });
    const actualEvents = await eventRepository.listEvents();
    for (const event of DEMO_EVENTS) {
      const matches = actualEvents.filter(actual => actual.title === event.title && actual.startsAt === new Date(event.startsAt).toISOString());
      assert.equal(matches.length, 1, `A event ${event.key} not ready`);
      eventIds[event.key] = matches[0].eventId;
    }
    const ids: RelationIds = {};
    const put = async (collectionName: string, payload: { id: string; createdAt?: string; updatedAt?: string; evidenceIds?: readonly string[] }, relation: Relationship, ownerId = actorId) => {
      const record: LiveRecord = { workspaceId, collectionName, recordId: payload.id, userId: ownerId,
        sourceType: "event_import", sourceId: eventIds[relation.eventKey], sourceLabel: LABEL,
        provider: PREFIX, providerRecordId: `${relation.key}:${ownerId}`, evidenceIds: payload.evidenceIds ?? [payload.id],
        targetType: collectionName === "contacts" ? "contact" : collectionName === "connections" ? "connection" : "evidence", targetId: payload.id,
        occurredAt: relation.createdAt, createdAt: payload.createdAt ?? relation.createdAt, updatedAt: payload.updatedAt ?? relation.createdAt,
        lifecycleState: "active", searchText: `${relation.person.nameZh} ${relation.person.nameJa} ${relation.person.org} ${relation.category} ${relation.summary} ${relation.person.bio}`, payload: json(payload) };
      await store.upsertRecord(record);
    };
    const membership = async (eventId: string, ownerId: string) => {
      const rows = (await client.query("select participant_id from event_ops_membership_heads where workspace_id=$1 and event_id=$2 and actor_id=$3 and status='rsvped'", [workspaceId, eventId, ownerId])).rows;
      assert.equal(rows.length, 1, `Missing registered membership for ${ownerId}`);
      return String(rows[0].participant_id);
    };
    await client.query(verifyOnly ? "begin read only" : "begin");
    if (!verifyOnly) await client.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [`${PREFIX}:${workspaceId}`]);
    const sideEffectsBefore = await readSideEffects(sql);
    for (const relation of plan.relationships) {
      const peerId = accounts[relation.person.key]?.accountId;
      const eventId = eventIds[relation.eventKey];
      const fresh = Number(relation.key.slice(1)) >= 36;
      const participantId = fresh ? await membership(eventId, peerId!) : undefined;
      const ownerParticipantId = fresh ? await membership(eventId, actorId) : undefined;
      const pairKey = fresh ? digest("participant-pair", ...[ownerParticipantId!, participantId!].sort()) : undefined;
      const requestId = fresh ? `event-contact-request:${digest(eventId, pairKey!)}` : undefined;
      const records = recordsFor({ relation, ownerId: actorId, peerId, eventId, participantId,
        ...(fresh ? { evidenceId: `evidence:event-contact-consent:${digest(eventId, requestId!, actorId)}` } : {}) });
      ids[relation.key] = { contactId: records.contact.id, connectionId: records.connection.id, personKey: relation.person.key, eventId, createdAt: relation.createdAt };
      if (verifyOnly) continue;
      await put("evidence", records.evidence, relation);
      await put("contacts", records.contact, relation);
      await put("connections", records.connection, relation);
      if (peerId) {
        const linked = await links.ensureActive({ ownerActorId: actorId, linkedActorId: peerId, contactId: records.contact.id, evidenceIds: [records.evidence.id], linkedAt: relation.createdAt });
        if (linked.state === "replayed") tally("contact_actor_links", "skipped");
      }
      if (fresh) {
        assert(peerId);
        const pairId = `event-relationship-pair:${digest(eventId, pairKey!)}`;
        const existing = (await client.query("select status,relationship_pair_id,accepted_at from event_ops_contact_requests where workspace_id=$1 and request_id=$2", [workspaceId, requestId])).rows[0];
        if (existing) {
          assert.equal(existing.status, "accepted", "Refuse to overwrite live request state");
          assert.equal(existing.relationship_pair_id, pairId);
          assert.equal(new Date(existing.accepted_at).toISOString(), relation.createdAt);
          tally("event_exchanges", "skipped");
        } else {
          await client.query(`insert into event_ops_contact_requests
            (workspace_id,request_id,event_id,participant_pair_key,requester_actor_id,requester_participant_id,target_actor_id,target_participant_id,status,accepted_at,declined_at,withdrawn_at,relationship_pair_id,revision,created_at,updated_at)
            values($1,$2,$3,$4,$5,$6,$7,$8,'accepted',$9,null,null,$10,2,$9,$9)`,
          [workspaceId, requestId, eventId, pairKey, actorId, ownerParticipantId, peerId, participantId, relation.createdAt, pairId]);
          await client.query(`insert into event_ops_relationship_pairs(workspace_id,relationship_pair_id,event_id,request_id,participant_pair_key,accepted_at,created_at) values($1,$2,$3,$4,$5,$6,$6)`, [workspaceId, pairId, eventId, requestId, pairKey, relation.createdAt]);
          const self = DEMO_PEOPLE.find(person => person.key === "U001")!;
          const reverse = recordsFor({ relation: { ...relation, person: self }, ownerId: peerId, peerId: actorId, eventId, participantId: ownerParticipantId,
            evidenceId: `evidence:event-contact-consent:${digest(eventId, requestId!, peerId)}` });
          for (const [owner, other, side] of [[actorId, peerId, records], [peerId, actorId, reverse]] as const) {
            await client.query(`insert into event_ops_relationship_sides(workspace_id,relationship_pair_id,owner_actor_id,other_actor_id,contact_id,connection_id,side_payload,created_at) values($1,$2,$3,$4,$5,$6,$7::jsonb,$8)`,
            [workspaceId, pairId, owner, other, side.contact.id, side.connection.id, JSON.stringify({ contact: side.contact, connection: side.connection }), relation.createdAt]);
            await client.query(`insert into event_ops_relationship_evidence(workspace_id,evidence_id,relationship_pair_id,owner_actor_id,evidence_payload,evidence_hash,created_at) values($1,$2,$3,$4,$5::jsonb,$6,$7)`,
            [workspaceId, side.evidence.id, pairId, owner, JSON.stringify(side.evidence), createHash("sha256").update(JSON.stringify(canonicalValue(side.evidence))).digest("hex"), relation.createdAt]);
          }
          tally("event_exchanges", "inserted");
        }
      }
    }
    const noteIds: Record<string, string> = {};
    for (const item of plan.communications) {
      const relation = plan.relationships.find(relation => relation.key === item.relation)!;
      const contactId = ids[item.relation].contactId;
      noteIds[item.key] = stableNoteId(actorId, item.key);
      if (verifyOnly) continue;
      const before = await notes.get({ actorId, noteId: noteIds[item.key] });
      const saved = await notes.create({ actorId, idempotencyKey: `${PREFIX}:${item.key}`, body: item.body,
        title: `${relation.person.nameZh} · ${item.key} · ${item.originalLabel} · Demo / Synthetic Data`, contactIds: [contactId], eventIds: [ids[item.relation].eventId],
        noteKind: "meeting", now: item.occurredAt, autoExtraction: "suppressed",
        interaction: { actualContactIds: [contactId], channel: item.channel, direction: item.outgoing ? "outgoing" : "incoming", occurredAt: item.occurredAt, precision: "instant", sentence: { start: 0, end: item.body.length } } });
      assert.equal(saved.id, noteIds[item.key]);
      if (before) tally("notes", "skipped");
    }
    if (!verifyOnly) for (const relation of plan.relationships) {
      const items = plan.communications.filter(item => item.relation === relation.key);
      const expectedNotes: LiveContactDetailStoredNote[] = items.map(item => ({
        noteId: `note:live-contact-detail-update:${PREFIX}:${item.key}`, body: item.body,
        authorLabel: item.originalLabel.split("·")[1] ?? "林", createdAt: item.occurredAt,
        privacy: "private", sourceLabel: `${LABEL} · ${item.key} · ${item.originalLabel}`, kind: "memo",
        occurredAt: new Date(Date.parse(item.occurredAt) + 9 * 60 * 60_000).toISOString().slice(0, 10),
        channel: item.channel === "meeting" ? "meeting" : "other", eventId: ids[relation.key].eventId,
      }));
      const existing = await provider.readContactDetailState!(ids[relation.key].contactId, actorId);
      const last = items.at(-1);
      const next: LiveContactDetailState = { actorId, contactId: ids[relation.key].contactId, status: "nurture",
        tags: ["Demo / Synthetic Data", relation.category, relation.eventKey, relation.key], notes: expectedNotes,
        ...(last ? { lastInteraction: { channel: last.channel === "meeting" ? "meeting" : "manual_note", occurredAt: last.occurredAt, summary: last.body } } : {}),
        updatedAt: last?.occurredAt ?? relation.createdAt };
      if (existing && isDeepStrictEqual(json({ ...existing, updatedAt: next.updatedAt }), json(next))) tally("contact_detail_states", "skipped");
      else {
        if (existing && existing.notes.some(note => !note.noteId.includes(PREFIX))) throw new Error("Refuse to overwrite non-seed contact notes");
        await provider.upsertContactDetailState!(next, existing ? { updatedAt: existing.updatedAt } : null);
      }
    }
    for (const row of DATA_B.cooperations) {
      const [key, relationKey, status, content, sources] = row;
      noteIds[key] = stableNoteId(actorId, key);
      if (verifyOnly) continue;
      const relation = plan.relationships.find(item => item.key === relationKey)!;
      const occurredAt = plan.communications.filter(item => item.relation === relationKey).at(-1)!.occurredAt;
      const before = await notes.get({ actorId, noteId: noteIds[key] });
      await notes.create({ actorId, idempotencyKey: `${PREFIX}:${key}`, title: `${key} · ${relation.person.nameZh} · ${status} · Demo / Synthetic Data`,
        body: `${LABEL}\n合作事项：${key}\n当前状态：${status}\n内容及下一步：${content}\n证据：${sources}\n关系：${relationKey}；组织：${relation.person.org}`,
        contactIds: [ids[relationKey].contactId], eventIds: [ids[relationKey].eventId], noteKind: "free", now: occurredAt, autoExtraction: "suppressed" });
      if (before) tally("notes", "skipped");
    }
    const taskIds: Record<string, string> = {};
    for (const row of DATA_B.tasks) {
      const [key, source, due, status, content] = row;
      const relationKey = content.match(/R\d{3}/)![0];
      const communicationKey = source.match(/C\d{3}/)![0];
      const original = plan.communications.find(item => item.key === communicationKey)!;
      const person = plan.relationships.find(item => item.key === relationKey)!.person;
      const title = `${person.nameZh}：${content.split(" / ")[0].replace(/^[^：]+：/, "")}`;
      const expectedId = `task:${createHash("sha256").update([actorId, `${PREFIX}:${key}`].join("\u0000")).digest("hex").slice(0, 24)}`;
      taskIds[key] = expectedId;
      if (verifyOnly) continue;
      const before = await tasks.get({ actorId, taskId: expectedId });
      const created = await tasks.create({ actorId, idempotencyKey: `${PREFIX}:${key}`, now: original.occurredAt,
        category: "relationship", title, notes: `${LABEL}\n${key} · ${source}\n${content}`, source: "manual",
        relatedContactId: ids[relationKey].contactId, relatedEventId: ids[relationKey].eventId,
        sourceNoteId: noteIds[communicationKey], sourceNoteVersion: 1, dueAt: iso(due) });
      assert.equal(created.task.id, expectedId);
      tally("tasks_logical", before ? "skipped" : "inserted");
      if (status === "已完成") {
        const completionKey = { T004: "C008", T005: "C016", T006: "C036" }[key as "T004" | "T005" | "T006"];
        const completedAt = plan.communications.find(item => item.key === completionKey)!.occurredAt;
        assert(completedAt <= iso(due));
        await tasks.complete({ actorId, taskId: expectedId, completedBy: actorId, completionSource: "user", idempotencyKey: `${PREFIX}:${key}:complete`, now: completedAt });
      }
    }
    if (!verifyOnly) {
      const profiles = await store.listRecords({ workspaceId, collectionName: "profiles", userId: actorId, limit: 5 });
      assert.equal(profiles.length, 1, "Expected one U001 profile");
      const profile = profiles[0];
      await store.upsertRecord({ ...profile, payload: { ...profile.payload, relationshipGoal: OLD_GOAL },
        searchText: [profile.payload.displayName, OLD_GOAL].join(" ") });
    }
    const report = await verifyB({ sql, store, workspaceId, actorId, accounts, ids, noteIds, taskIds, plan, provider, notes, tasks });
    assert.deepEqual(report.noSideEffects, sideEffectsBefore, "B must not enqueue messages, notifications, appointments or model calls");
    await client.query("commit"); committed = true;
    await mkdir(OUT, { recursive: true });
    if (!verifyOnly) await writeFile(new URL("manifest-b.json", OUT), JSON.stringify({ dataset: PREFIX, actorId, workspaceId, ids, noteIds, taskIds }, null, 2) + "\n");
    await writeFile(new URL("verification-b.json", OUT), JSON.stringify({ verifiedAt: new Date().toISOString(), mode: verifyOnly ? "verify" : "seed", stats, ...report }, null, 2) + "\n");
    console.log(JSON.stringify({ mode: verifyOnly ? "verify" : "seed", database: DEMO_DB_NAME, workspaceId, actorId, stats, ...report }, null, 2));
  } finally {
    if (!committed) await client.query("rollback").catch(() => {});
    await client.end();
  }
}

async function verifyB(input: {
  sql: LiveRecordSqlClient; store: LiveRecordStoreLike; workspaceId: string; actorId: string; accounts: Accounts; ids: RelationIds;
  noteIds: Record<string, string>; taskIds: Record<string, string>; plan: ReturnType<typeof buildPlan>;
  provider: ReturnType<typeof createStorageContactGraphProvider>; notes: ReturnType<typeof createNoteService>; tasks: ReturnType<typeof createTaskService>;
}) {
  const { sql, store, workspaceId, actorId, accounts, ids, noteIds, taskIds, plan, provider, notes, tasks } = input;
  const graph = await provider.readContactGraph(actorId);
  assert.equal(graph.contacts.length, 38);
  assert.equal(graph.connections.length, 38);
  assert.equal(new Set(graph.contacts.map(contact => contact.id)).size, 38);
  assert(!graph.contacts.some(contact => contact.personId === accounts.U005?.accountId || contact.displayName.includes("山本直树")));
  const allNotes = [];
  let notesCursor: string | undefined;
  do {
    const page = await notes.search({ actorId, limit: 50, ...(notesCursor ? { cursor: notesCursor } : {}) });
    allNotes.push(...page.notes);
    notesCursor = page.nextCursor;
  } while (notesCursor);
  const allTasks = await tasks.list({ actorId });
  const details = createLiveContactDetailTagStatusService({ provider });
  assert.equal(allNotes.length, 58);
  assert.equal(allTasks.length, 9);
  assert.equal(allTasks.filter(task => task.status === "open").length, 6);
  assert.equal(allTasks.filter(task => task.status === "completed").length, 3);
  let timelineCount = 0;
  let productContactDetailsVerified = 0;
  for (const relation of plan.relationships) {
    const contact = graph.contacts.find(contact => contact.id === ids[relation.key].contactId)!;
    assert.equal(contact.createdAt, relation.createdAt);
    const detail = await provider.readContactDetailState!(contact.id, actorId);
    assert(detail);
    const expected = plan.communications.filter(item => item.relation === relation.key);
    assert.equal(detail.notes.length, expected.length);
    timelineCount += detail.notes.length;
    for (const item of expected) {
      assert.equal(detail.notes.find(note => note.noteId.endsWith(item.key))?.body, item.body);
      const note = await notes.get({ actorId, noteId: noteIds[item.key] });
      assert.equal(note?.body, item.body);
      assert.equal(note?.interaction?.occurredAt, item.occurredAt);
      assert.equal(note?.interaction?.channel, item.channel);
      assert.deepEqual(note?.contactIds, [contact.id]);
      assert.equal(note?.autoExtraction, "suppressed");
    }
    if (expected.length) {
      const productDetail = await details.getContactDetail({ actorId, contactId: contact.id, language: "zh" });
      assert(productDetail.success, `Product contact detail failed for ${relation.key}`);
      assert(productDetail.data.contact);
      for (const item of expected) assert(productDetail.data.contact.notes.some(note => note.body === item.body), `Product timeline missing ${item.key}`);
      productContactDetailsVerified++;
    }
  }
  assert.equal(timelineCount, 50);
  for (const row of DATA_B.tasks) {
    const task = allTasks.find(task => task.id === taskIds[row[0]]);
    assert(task);
    assert.equal(task.dueAt, iso(row[2]));
    assert.equal(task.status, row[3] === "已完成" ? "completed" : "open");
    assert.equal(task.relatedContactId, ids[row[4].match(/R\d{3}/)![0]].contactId);
  }
  const exchanges = createPostgresRelationshipEventExchanges(sql, workspaceId);
  for (const relationKey of ["R036", "R037", "R038"]) {
    const exchange = await exchanges.forContact(actorId, ids[relationKey].contactId);
    assert.equal(exchange?.peerAccountId, accounts[ids[relationKey].personKey].accountId);
  }
  const activeLinks = await createStorageContactActorLinkProvider({ store, workspaceId }).listActiveForOwner(actorId);
  const registeredRelationships = plan.relationships.filter(relation => relation.person.hasAccount);
  assert.equal(activeLinks.length, registeredRelationships.length);
  for (const relation of registeredRelationships) assert(activeLinks.some(link => link.contactId === ids[relation.key].contactId && link.linkedActorId === accounts[relation.person.key].accountId));
  for (const relation of plan.relationships.filter(relation => !relation.person.hasAccount)) assert(!activeLinks.some(link => link.contactId === ids[relation.key].contactId));
  const source = createPostgresRecordSource(sql);
  const reader = createDomainRegistry({ source, cursorKey: randomBytes(32), now: () => new Date().toISOString(), events: { byIds: async () => [] } });
  const scope = { accountId: actorId, workspaceId, authorizationEpoch: "agent-v1:1" };
  const upcoming = await reader.read("todo", scope, { status: "open", from: iso("12-02 00:00"), to: iso("12-09 00:00"), limit: 10 });
  assert.equal(upcoming.items.length, 6);
  const dueDates = upcoming.items.map(item => String(item.fields.dueAt));
  assert.deepEqual(dueDates, [...dueDates].sort());
  const retrieval = [];
  for (const [name, relationKey, expectedTask] of [["田中健一", "R036", "T007"], ["高桥", "R028", "T003"]] as const) {
    const people = await reader.read("contact", scope, { text: name });
    assert.equal(people.items.length, 1);
    const contactId = people.items[0].id;
    assert.equal(contactId, ids[relationKey].contactId);
    const communications = await readPages(reader, "memo", scope, { contactId, status: "interaction", limit: 10 }, 5);
    const todo = await reader.read("todo", scope, { contactId, status: "open", limit: 10 });
    assert.equal(communications.items.length, 4);
    assert(communications.complete && communications.partialReasons.length === 0);
    assert.equal(todo.items.length, 1);
    assert.equal(todo.items[0].id, taskIds[expectedTask]);
    for (const original of plan.communications.filter(item => item.relation === relationKey)) assert.equal(communications.items.find(item => item.id === noteIds[original.key])?.fields.body, original.body);
    const directMemos = await reader.read("memo", scope, { text: name, status: "interaction" });
    const directTodos = await reader.read("todo", scope, { text: name });
    assert.equal(directMemos.items.length, 4);
    assert.equal(directTodos.items.length, 1);
    retrieval.push({ query: name, contactId, communicationIds: communications.items.map(item => item.id), taskId: todo.items[0].id, dueAt: todo.items[0].fields.dueAt, directNameSearch: true, complete: true });
  }
  const unauthorized = [];
  for (const key of ["U008", "U005"]) {
    const foreignScope = { ...scope, accountId: accounts[key].accountId };
    assert.equal((await reader.read("memo", foreignScope, { contactId: ids.R036.contactId })).items.length, 0);
    assert.equal((await reader.read("todo", foreignScope, { contactId: ids.R036.contactId })).items.length, 0);
    assert.equal((await reader.read("contact", foreignScope, { text: "田中健一" })).items.length, 0);
    unauthorized.push({ account: key, privateRecordsRead: 0 });
  }
  const sqlCounts = (await sql.query(`select collection_name,count(*)::int as count from orbit_records where workspace_id=$1 and user_id=$2 and lifecycle_state='active' and collection_name in ('contacts','connections','notes','tasks','contact_detail_states','contact_actor_links') group by 1 order by 1`, [workspaceId, actorId])).rows;
  const profile = (await store.listRecords({ workspaceId, collectionName: "profiles", userId: actorId, limit: 5 }))[0];
  assert.equal(profile.payload.relationshipGoal, OLD_GOAL);
  const noSideEffects = await readSideEffects(sql);
  assert.equal(noSideEffects.ai_calls, 0);
  assert.equal(noSideEffects.shared_messages, 0);
  assert.equal(noSideEffects.appointment_outbox, 0);
  const ownedRecords = (await store.listRecords({ workspaceId, userId: actorId, limit: "unbounded" })).filter(record => ["contacts", "connections", "evidence", "contact_detail_states", "contact_actor_links", "notes", "tasks", "task_mutations"].includes(record.collectionName));
  const contentHash = createHash("sha256").update(JSON.stringify(ownedRecords.sort((left, right) => `${left.collectionName}:${left.recordId}`.localeCompare(`${right.collectionName}:${right.recordId}`)))).digest("hex");
  const cooperationMemos = allNotes.filter(note => Object.entries(noteIds).some(([key, id]) => key.startsWith("K") && id === note.id)).length;
  assert.equal(cooperationMemos, 8);
  return { counts: { contacts: graph.contacts.length, connections: graph.connections.length, communications: timelineCount, cooperationMemos, totalNotes: allNotes.length, tasks: allTasks.length, openTasks: allTasks.filter(task => task.status === "open").length, completedTasks: allTasks.filter(task => task.status === "completed").length, accountLinkedContacts: activeLinks.length, cardOnlyContacts: graph.contacts.length - activeLinks.length }, sqlCounts, productContactDetailsVerified, retrievalFunction: "createDomainRegistry.read + readPages (agent-v1, PostgreSQL source, no model)", retrieval, upcomingTasks: upcoming.items.map(item => ({ id: item.id, dueAt: item.fields.dueAt })), unauthorized, noSideEffects, oldGoal: OLD_GOAL, contentHash };
}

async function main() {
  if (process.argv.includes("--dry-run")) {
    const plan = buildPlan();
    console.log(JSON.stringify({ dryRun: true, database: DEMO_DB_NAME, relationships: plan.relationships.length, oldRelationships: 35, newRelationships: 3, communications: plan.communications.length, cooperationMemos: DATA_B.cooperations.length, tasks: DATA_B.tasks.length, completedTasks: DATA_B.tasks.filter(row => row[3] === "已完成").length, targetOwner: "U001", goal: OLD_GOAL, requires: "out/accounts.json from A", writes: 0 }, null, 2));
    return;
  }
  await seedB(process.argv.includes("--verify-only"));
}

main().catch(error => {
  console.error(error instanceof Error ? error.message.replace(/postgres(?:ql)?:\/\/\S+/g, "[database URL redacted]") : "B seed failed");
  process.exitCode = 1;
});
