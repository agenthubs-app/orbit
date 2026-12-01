import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { build } from "esbuild";
import { Pool } from "pg";
import { z } from "zod";
import { loadLocalEnv } from "../../scripts/load-local-env";
import { createTransactionalPostgresClient } from "../../shared/storage/transactional-postgres";
import { createEventOperationsPostgresClient } from "../../features/events/event-operations/storage/postgres-client";
import { createAccountExportRecordStore } from "../../features/account/data-rights/records";
import { createAccountExportService } from "../../features/account/data-rights/service";
import { createAccountExportLiveHandlers } from "../../features/account/data-rights/handlers";
import { createAccountExportCategoryCountReader, createAccountExportDomainReader } from "../../features/account/data-rights/domain-reader";
import { createAccountExportSummaryGetHandler } from "../../features/account/data-rights/summary-handler";
import { runAccountExportOnce } from "../../features/account/data-rights/worker";
import { redesignContractRoute } from "../../features/redesign-contracts/route";
import { accountExportSchema } from "../../shared/api-schema/account";
import { createPostgresAppointmentRepository } from "../../features/appointments/postgres-repository";
import { createAppointmentService } from "../../features/appointments/service";
import { createAppointmentSettingsReader } from "../../features/appointments/settings-reader";
import { createAppointmentSettingsGetHandler } from "../../app/api/appointments/settings-handlers";
import { createAppointmentCalendarProjector } from "../../features/appointments/calendar-projector";
import type { AppointmentOutboxEvent } from "../../features/appointments/contract";
import type { OrbitIntegrationService } from "../../features/integrations/service";

const require = createRequire(import.meta.url);
const state = globalThis as typeof globalThis & { __n4bActor: any; __n4bService: any; __n4bRefresh?: () => Promise<void> };
const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(r => { resolve = r; }); return { promise, resolve }; };

// Explicit opt-in. Uses existing local tables, a unique workspace for all writes,
// real QA-owned source reads, and no configured outbox/provider worker.
test("N4b local QA live UI → HTTP → PostgreSQL export progress, meeting 409 and draft-only cancellation", {
  skip: process.env.ORBIT_N4B_LOCAL_E2E === "1" ? false : "opt in with ORBIT_N4B_LOCAL_E2E=1 (localhost PostgreSQL only)",
}, async () => {
  loadLocalEnv();
  const connectionString = process.env.ORBIT_LOCAL_DATABASE_URL ?? process.env.ORBIT_EVENT_DATABASE_URL;
  assert.ok(connectionString);
  const url = new URL(connectionString);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "local database required");
  const pool = new Pool({ connectionString, max: 3 });
  const db = createTransactionalPostgresClient({ connectionString, pool });
  const workspaceId = `n4b-qa:${randomUUID()}`;
  const dir = await mkdtemp(join(tmpdir(), "orbit-n4b-e2e-"));
  const originalFetch = globalThis.fetch, originalWindow = globalThis.window;
  const gate = deferred();
  let view: TestRenderer.ReactTestRenderer | undefined, worker: ReturnType<typeof runAccountExportOnce> | undefined;
  const server = createServer();
  const listeners = new EventTarget();
  Reflect.set(globalThis, "window", listeners);
  try {
    const auth = await pool.query("select workspace_id,user_id,payload->>'id' as id from orbit_records where collection_name='auth_users' and payload->>'email'=$1 and lifecycle_state<>'deleted'", ["qa@orbit.test"]);
    assert.equal(auth.rows.length, 1, "existing local QA identity required");
    const sourceWorkspace = auth.rows[0].workspace_id;
    const principal = await pool.query("select payload->>'id' as id from orbit_records where workspace_id=$1 and collection_name='accounts' and payload->>'id'=$2 and lifecycle_state<>'deleted'", [sourceWorkspace, auth.rows[0].user_id]);
    assert.equal(principal.rows.length, 1);
    const actor = { id: principal.rows[0].id, userId: auth.rows[0].id, workspaceId, email: "qa@orbit.test" };
    state.__n4bActor = actor;
    const records = createAccountExportRecordStore({ db, workspaceId });
    const objects = new Map<string, Buffer>();
    const storage = { async put(_actor: string, id: string, bytes: Buffer) { objects.set(id, bytes); return id; }, async get(_actor: string, id: string) { return objects.get(id) ?? null; }, async delete(_actor: string, id: string) { objects.delete(id); } };
    const exports = createAccountExportService({ records, storage, secret: "n4b-local-test-only", publicBaseUrl: "http://localhost" });
    const rights = createAccountExportLiveHandlers({ resolveActor: async () => actor, resolveClaims: async () => ({ userId: actor.userId, authenticatedAt: Date.now() }), service: exports });
    const create = redesignContractRoute("account-lifecycle", accountExportSchema, request => rights.create(request));
    const list = redesignContractRoute("account-lifecycle", z.array(accountExportSchema), request => rights.list(request));
    const summary = createAccountExportSummaryGetHandler({ resolveActor: async () => actor, read: createAccountExportCategoryCountReader({ db, workspaceId: sourceWorkspace }) });
    const runtime = { client: createEventOperationsPostgresClient({ connectionString, pool }), workspaceId };
    const service = createAppointmentService({ repository: createPostgresAppointmentRepository(runtime), authorityVerifier: { async resolveAcceptedBilateralContact() { return { authorityRequestId: "n4b:accepted", contactIdsByActor: { [actor.id]: "n4b:other-contact", "n4b:other": "n4b:qa-contact" }, counterpartyActorId: "n4b:other", relationshipPairId: "n4b:pair" }; } } });
    state.__n4bService = service;
    const id = `appointment:n4b:${randomUUID()}`;
    const created = await service.createDraft({ actorId: actor.id, appointmentId: id, authorityReference: "n4b:accepted", eventId: null, idempotencyKey: "n4b:create" });
    const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const startsAtUtc = day + "T01:00:00.000Z";
    const candidateTimes = [1, 2, 3].map(hour => ({ startsAtUtc: day + `T0${hour}:00:00.000Z` }));
    const proposed = await service.command({ actorId: actor.id, appointmentId: id, command: "propose", expectedVersion: created.appointment.version, idempotencyKey: "n4b:propose", proposal: { candidateTimes, durationMinutes: 30, medium: { kind: "in_person", location: "Local QA room" }, timezone: "Asia/Tokyo", note: "N4b recorded talking point" } });
    const confirmed = await service.command({ actorId: "n4b:other", appointmentId: id, command: "accept", expectedVersion: proposed.appointment.version, candidateId: proposed.appointment.proposals[0].candidateTimes[0].candidateId, idempotencyKey: "n4b:accept" });
    const read = createAppointmentSettingsReader({
      internal: async () => [{ id: "n4b:busy", sourceId: "n4b:busy", kind: "personal", category: "personal", state: "upcoming", title: "Local calendar overlap", startsAt: startsAtUtc, endsAt: day + "T01:15:00.000Z" }],
      external: async () => ({ connection: "off", provider: "google_calendar", events: [], asOf: new Date().toISOString() }),
    });
    const details = createAppointmentSettingsGetHandler({ resolveActor: async () => actor, service, read });
    // Run the real command handler with only auth/runtime boundaries injected.
    const commandsOutput = join(dir, "commands.cjs");
    await build({ entryPoints: ["app/api/appointments/handlers.ts"], outfile: commandsOutput, platform: "node", format: "cjs", bundle: true, packages: "external", logLevel: "silent", plugins: [{ name: "command-runtime", setup(b) {
      b.onResolve({ filter: /(?:_shared\/authenticated-actor|appointments\/runtime)$/ }, args => ({ path: args.path, namespace: "command-boundary" }));
      b.onResolve({ filter: /features\/appointments\/contract$/ }, args => ({ path: join(args.resolveDir, args.path) + ".ts", external: true }));
      b.onResolve({ filter: /^[^./]/ }, args => ({ path: require.resolve(args.path), external: true }));
      b.onLoad({ filter: /.*/, namespace: "command-boundary" }, args => ({ contents: args.path.endsWith("runtime") ? `export const createConfiguredAppointmentService=()=>globalThis.__n4bService;` : `export const resolveAuthenticatedApiActor=async()=>globalThis.__n4bActor;export const authenticatedApiActorRequiredResponse=()=>new Response(null,{status:401});`, loader: "js" }));
    } }] });
    const commands = require(commandsOutput).postAppointmentCommand;
    const requests: { path: string; method: string; status: number }[] = [];
    server.on("request", async (req, res) => {
      try {
        const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(Buffer.from(chunk));
        const request = new Request(`http://127.0.0.1${req.url}`, { method: req.method, headers: req.headers as Record<string, string>, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) });
        const path = new URL(request.url).pathname;
        const response = path === "/api/account/exports/summary" ? await summary()
          : path === "/api/account/exports" ? await (req.method === "POST" ? create(request) : list(request))
          : path === `/api/appointments/${encodeURIComponent(id)}/commands` ? await commands(request, { params: Promise.resolve({ id }) })
          : path === `/api/appointments/${encodeURIComponent(id)}` ? await details(request, { params: Promise.resolve({ id }) })
          : new Response(null, { status: 404 });
        requests.push({ path, method: req.method!, status: response.status });
        res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(Buffer.from(await response.arrayBuffer()));
      } catch { res.writeHead(500); res.end(); }
    });
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address(); assert.ok(address && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    globalThis.fetch = (input, init) => { assert.ok(typeof input === "string" && input.startsWith("/api/"), "no external network permitted"); return originalFetch(origin + input, init); };
    const screensOutput = join(dir, "screens.cjs");
    await build({ stdin: { contents: `export {NsExportsLive} from './app/(app)/app/orbit-ns/settings/misc/NsExportsLive';export {NsMeetingLive} from './app/(app)/app/orbit-ns/settings/meeting/NsMeetingLive';`, resolveDir: process.cwd(), loader: "ts" }, outfile: screensOutput, platform: "node", format: "cjs", bundle: true, jsx: "automatic", loader: { ".css": "empty" }, logLevel: "silent", plugins: [{ name: "ui-boundaries", setup(b) {
      b.onResolve({ filter: /^react(?:\/.*)?$/ }, args => ({ path: require.resolve(args.path), external: true }));
      b.onResolve({ filter: /(?:NsShell|ns-ui|ns-avatar|ns-overlay|tk-ui|orbit-language-context|orbit-shared-read(?:-account)?|orbit-last-answer|orbit-sign-out|NsSettingsFrame)$|^next\/(navigation|link)$/ }, args => ({ path: args.path, namespace: "ui-boundary" }));
      b.onLoad({ filter: /.*/, namespace: "ui-boundary" }, args => {
        const p = args.path;
        const text = `(copy,p={})=>typeof copy==='string'?copy:copy.en.replace(/\{([^}]+)\}/g,(_,k)=>String(p[k]??''))`;
        const body = p.endsWith("ns-ui") ? `export const useNsText=()=>${text};export const I=()=>null;`
          : p.endsWith("NsShell") ? `export const NsShell=p=><main>{p.mobile}{p.mobileOverlay}</main>;`
          : p.endsWith("ns-avatar") ? `export const Av=()=>null;`
          : p.endsWith("ns-overlay") ? `export const go=(f,disabled=false)=>({role:'button','aria-disabled':disabled,onClick:disabled?undefined:f});export const useMobile=()=>true;export const NsModal=p=><section>{p.children}{p.foot}</section>;export const NsSheet=p=><section role='dialog'>{p.children}</section>;export const NsToast=()=>null;`
          : p.endsWith("tk-ui") ? `export const useTkPlace=()=>{};export const useTkDismiss=()=>{};`
          : p.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'en'});`
          : p.endsWith("orbit-shared-read-account") ? `export const useSharedReadAccount=()=>({account:globalThis.__n4bActor.id,ready:true});`
          : p.endsWith("orbit-shared-read") ? `export const getSharedReadAccount=()=>globalThis.__n4bActor.id;`
          : p.endsWith("orbit-last-answer") ? `export const lastAnswer=()=>undefined;export const rememberAnswer=()=>{};export const answerFresh=()=>false;export const FRESH={list:60000};export const onAnswersStale=f=>{globalThis.__n4bRefresh=f;return()=>{}};`
          : p.endsWith("orbit-sign-out") ? `export const signOutAndForget=async()=>{};`
          : p.endsWith("NsSettingsFrame") ? `export const useNsSettingsMe=()=>({name:'Orbit QA',email:'qa@orbit.test',tier:'Free',seed:'user:'+globalThis.__n4bActor.id});export const NsSettingsPage=p=><main>{p.mobile}</main>;`
          : p === "next/navigation" ? `export const useRouter=()=>({push(){}});`
          : `export default p=><a {...p}>{p.children}</a>;`;
        return { contents: `import React from 'react';` + body, loader: "tsx" };
      });
    } }] });
    const { NsExportsLive, NsMeetingLive } = require(screensOutput);
    const wait = async (predicate: () => boolean) => { for (let n = 0; n < 100 && !predicate(); n++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); }); assert.ok(predicate(), JSON.stringify({ requests, rendered: JSON.stringify(view?.toJSON()).slice(0, 1000) })); };
    const rendered = () => JSON.stringify(view?.toJSON());
    const click = async (text: string) => act(async () => { const node = view!.root.findAll(n => typeof n.props.onClick === "function" && n.children.some(c => c === text))[0]; assert.ok(node, `clickable ${text}`); node.props.onClick(); });
    await act(async () => { view = TestRenderer.create(<NsExportsLive/>); });
    await wait(() => rendered().includes("Prepare export"));
    await click("Prepare export");
    await wait(() => requests.some(r => r.method === "POST" && r.path === "/api/account/exports" && r.status === 202) && rendered().includes("0 / 3 items complete"));
    const domain = createAccountExportDomainReader({ db, workspaceId: sourceWorkspace, actorId: actor.id });
    worker = runAccountExportOnce({ records, storage, read: async (_actor, scope) => { assert.equal(_actor, actor.id); if (scope === "notes") await gate.promise; return domain(scope); } });
    let progress: any;
    for (let n = 0; n < 100; n++) { progress = (await exports.list(actor.id, new Request(origin)))[0]; if (progress?.completedItems === 1) break; await new Promise(resolve => setTimeout(resolve, 20)); }
    assert.equal(progress.status, "running"); assert.equal(progress.scopeProgress[0].status, "complete");
    assert.equal(objects.size, 0, "archive cannot be ready before the held scope");
    await act(async () => { await state.__n4bRefresh?.(); });
    await wait(() => rendered().includes("1 / 3 items complete"));
    gate.resolve(); assert.equal((await worker).kind, "ready");
    await act(async () => { await state.__n4bRefresh?.(); });
    await wait(() => rendered().includes("Download ZIP"));
    const complete = (await exports.list(actor.id, new Request(origin)))[0];
    assert.ok(complete.scopeProgress?.every(row => row.status === "complete"));
    assert.ok(complete.categoryCounts && complete.categoryCounts.contacts === progress.categoryCounts.contacts);
    assert.ok(objects.get(complete.id)?.subarray(0, 2).equals(Buffer.from("PK")));
    const grant = new URL(complete.downloadUrl!); const downloaded = await exports.download(actor.id, complete.id, grant);
    assert.equal(downloaded.kind, "ok");
    await act(async () => { view!.unmount(); view = TestRenderer.create(<NsMeetingLive appointmentId={id}/>); });
    await wait(() => rendered().includes("N4b recorded talking point"));
    assert.match(rendered(), /Local QA room/);
    await service.updateDetails({ actorId: actor.id, appointmentId: id, expectedVersion: confirmed.appointment.version, details: "Concurrent QA edit", idempotencyKey: "n4b:concurrent" });
    await click("Move");
    for (const time of ["11:00", "12:00", "13:00"]) await act(async () => { const slot = view!.root.findByProps({ className: "tm" }).findAll(n => n.type === "span" && n.children[0] === time)[0]; assert.ok(slot); slot.props.onClick(); });
    await click("Propose new time");
    await wait(() => rendered().includes("Updated elsewhere"));
    assert.ok(requests.some(r => r.path.endsWith("/commands") && r.status === 409));
    assert.equal((await service.get({ actorId: actor.id, appointmentId: id })).confirmed?.startsAtUtc, startsAtUtc);
    // A failed proposal keeps its panel; close using the existing action.
    await click("Close");
    await click("Cancel meeting"); await click("Cancel and draft");
    await wait(() => rendered().includes("Cancelled") && rendered().includes("Draft only · Not sent"));
    const cancelled = await service.get({ actorId: actor.id, appointmentId: id });
    assert.equal(cancelled.status, "cancelled"); assert.equal(cancelled.details, "Concurrent QA edit");
    assert.equal(cancelled.proposals[0].note, "N4b recorded talking point");
    const pending = await pool.query("select payload,event_type,outbox_event_id,aggregate_version,created_at,available_at,dedupe_key from appointment_outbox where workspace_id=$1 and appointment_id=$2 and event_type='appointment.calendar.cancel'", [workspaceId, id]);
    assert.equal(pending.rows.length, 1);
    let mockedDeletes = 0;
    const projector = createAppointmentCalendarProjector({ actorDirectory: { async load(ids) { return ids.map(actorId => ({ actorId, displayName: "Local QA", email: "qa@orbit.test" })); } }, integrationForActor: () => ({ async listAuthorizations() { return [{ provider: "google_calendar", status: "active", capabilities: ["calendar.write"] }]; }, async deleteCalendarEvent() { mockedDeletes++; } } as unknown as OrbitIntegrationService) });
    const row = pending.rows[0];
    await projector.cancel({ eventId: row.outbox_event_id, eventType: row.event_type, appointmentId: id, aggregateVersion: row.aggregate_version, payload: row.payload, createdAt: new Date(row.created_at).toISOString(), availableAt: new Date(row.available_at).toISOString(), dedupeKey: row.dedupe_key } as AppointmentOutboxEvent);
    assert.equal(mockedDeletes, 1, "Google delete is a local no-network mock only");
    console.log(JSON.stringify({ qa: actor.email, sourceWorkspace, isolatedWriteWorkspace: workspaceId, export: { status: complete.status, categoryCounts: complete.categoryCounts, scopeProgress: complete.scopeProgress, zipBytes: objects.get(complete.id)?.length }, appointment: { status: cancelled.status, retainedDetails: true, retainedProposal: true }, conflict409: true, mockedGoogleDeletes: mockedDeletes, externalFetches: 0, sentMessages: 0, boundaries: ["QA auth resolved from existing local records", "live-ready injected only by route unit test", "UI shell/context mocked; actual live components and answer hook", "real HTTP handlers; injected QA auth/runtime", "read-only source workspace; all mutations in unique workspace", "no configured outbox worker; calendar deletion locally mocked"], requests }));
  } finally {
    gate.resolve(); await worker?.catch(() => {});
    if (view) await act(async () => { view!.unmount(); });
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) Reflect.deleteProperty(globalThis, "window"); else Reflect.set(globalThis, "window", originalWindow);
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()));
    await pool.query("delete from appointment_outbox where workspace_id=$1", [workspaceId]);
    await pool.query("delete from appointment_command_receipts where workspace_id=$1", [workspaceId]);
    await pool.query("delete from appointment_aggregates where workspace_id=$1", [workspaceId]);
    await pool.query("delete from orbit_records where workspace_id=$1", [workspaceId]);
    await db.close(); await rm(dir, { recursive: true, force: true });
  }
});
