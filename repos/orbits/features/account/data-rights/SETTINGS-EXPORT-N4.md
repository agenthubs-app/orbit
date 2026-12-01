# N4 export settings handoff

Web source and isolated component tests are implemented. The live page is **not
enabled**: the two settings route compositions and `shared/api-schema` were not
included in the batch's explicit file boundary. The clarification request was
left pending; no shared route switch was edited.

## Data path

- `GET /api/account/exports/summary`: authenticated, private/no-store, SQL counts
  with the archive's exact workspace/actor/lifecycle predicates. No export job,
  full payload download, model generation, migration or business write runs.
- `AccountExportContract.categoryCounts` is the number of rows actually archived.
  `scopeProgress` identifies queued/running/complete/failed scopes. Both are
  optional for old jobs and older clients.
- Worker progress persists the actual just-read scope and its count, including
  zero, under the existing actor/version/lease checks. All-JSON follows the
  archive's fixed order; selected exports follow request order.
- Existing JSON payload storage needs no table or column migration.
- `NsExportsLive` reads actor-isolated memory answers, refreshes on focus and the
  existing invalidation cursor, and uses the existing create/download service.
  No new polling loop was introduced. A fresh grant is read when downloading.

## Required shared integration

1. Add optional `categoryCounts` / `scopeProgress` to
   `shared/api-schema/account.ts`. The current response wrapper strips unknown
   keys, so this is required for the existing list/create HTTP responses.
2. In `settings/exports/page.tsx`, keep the dynamic design fixture branch, then
   render `NsExportsLive` for the enabled real branch.
3. The shared `NS_LIVE_READY` switch remains owned by the coordinator; enable
   `settingsExports` only after route/schema integration and live verification.
4. App contract synchronization is intentionally deferred to the App session.

The contract snapshot must contain only N4 contract changes in this commit;
concurrent profile-contract changes belong to their owner. Evidence, test
results, graph limitations and final commit identity live under
`/Users/li/orbit-sprint-evidence/new-style/settings/N4/`.
