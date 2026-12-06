# IL-RUM2

`content-ready` measures the first committed key content per navigation, separately from `route-change` and standard Web Vitals. Cold loads start at navigation time zero; soft links and button/router navigations use the captured click time, with router invocation time for programmatic pushes/replacements and History commit time for raw History navigation. Back/forward starts at popstate (the earliest browser event available here). Query changes receive a new generation, but raw query/IDs never leave memory. Ordinary data refresh does not add a generation. An unchanged retained view cannot complete a new generation. Unresolved/loading detail pages do not mark ready.

Nine page files contain one added call line each. The inline typed `require` keeps those files to the brief's exact one-line boundary; all timing, hooks, cancellation and deduplication live here. Home waits for layout and key profile/KPI/event/todo slots; events for head/cards; tasks for the real list; plan for the resolved plan/empty state; inbox for its selected list/detail; settings for the loaded profile; contact/event detail for the matching successful resource. Optional analysis, recommendations and history do not gate ready.

The server component `rum.tsx` passes `ORBIT_RELEASE_SHA` (first 12 hex characters, or `dev`) to the deferred client. No private environment variable is read in client code. Marks before the reporter loads are buffered (20 maximum), with their original timestamp.

## Persistence and retention

The API still logs one `[rum]` line per valid record. Its asynchronous, parameterized batch writer reuses the configured transactional pool. One active write plus at most 200 pending records; failure drops the batch and suppresses attempts for 60 seconds. It never retries a failed batch or blocks 204. No IP, user identity, cookie, UA or raw URL is stored.

The formal, explicit migration is `shared/storage/migrations/20261207-web-vitals.sql`. PostgreSQL numeric scale is a column property: non-CLS values use `value numeric(10,1)` and CLS uses `cls_value numeric(10,3)`, with a CHECK requiring exactly the appropriate column. SQL readers use `coalesce(cls_value,value)` as the logical value. The earlier `rum-migration.draft.ts` is superseded and is not imported or executed.

Coordinator deployment step, from `repos/orbits` with the approved environment URL (not executed by this batch):

```sh
psql "$ORBIT_EVENT_DATABASE_URL" -v ON_ERROR_STOP=1 -f shared/storage/migrations/20261207-web-vitals.sql
```

The existing selfhost worker's hourly maintenance callback checks a durable daily `rum-cleanup` marker under an advisory lock, deleting `created_at < now() - interval '90 days'`. Cleanup failure does not block other maintenance. No additional timer or startup migration is installed. The worker must be deployed with this change after the table migration.

## Log report

```sh
node scripts/report-rum.mjs --build abc123 --nav navigate --net 4g --since 2026-12-07T00:00:00Z < rum.log
```

Filters combine with AND. Output groups route × metric × device and uses nearest-rank p50/p75/p95; cells with fewer than 30 samples show `样本不足`. CLS retains three decimals. Missing filter fields are excluded when that filter is active. Reports are log-based; persistence is independent.

This batch changes only Web telemetry; App payloads and shared contracts are unchanged. No production migration, production database write, deployment, or paid AI call is part of validation.

## Local verification (2026-12-07)

- Existing RUM tests before: 18/18; final targeted suite: 27/27. Page regression suite: first run 14/19, then 19/19 after removing the tool’s Next-router-hook dependency (test stubs unchanged). Includes once-per-navigation, cold/click/query/history timing, retained data, hanging data, build propagation, filters, failure-to-204, and cleanup SQL/locks.
- Dedicated local database `orbit_il_rum2_test`: schema/precision/retention and an independent Next service's HTTP→204→insert test passed. No production connection. Formal migration was applied only inside this isolated test.
- Full `tsconfig.build.json` before/after diagnostics are identical (pre-existing generated `scripts/demo-judge/out/next/dev/types` syntax errors). A scoped typecheck including all new/changed code, its transitive dependencies and `types/next-auth.d.ts` passed.
- Original evidence is outside the repository: `/tmp/il-rum2-tests-before.log`, `/tmp/il-rum2-tests-after.log`, `/tmp/il-rum2-http-postgres.log`, `/tmp/il-rum2-server.log`, `/tmp/il-rum2-tsc-{before,after,scoped}.log`, `/tmp/il-rum2-page-regression{,-after}.log`, `/tmp/il-rum2-browser.log`, `/tmp/il-rum2-impact-pages.log`, `/tmp/il-rum2-detect-all.json`.
- NEXT/bridge ledgers are outside this batch's allowed paths. Coordinator should update PERF-10 with this commit and record the deployment/migration receipt. App has no implementation dependency; nine authenticated production pages have not been browser-validated by this local telemetry test.
