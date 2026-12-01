# G1f account deletion preview

`GET /api/account/deletion-request/summary` is authenticated, read-only and `no-store`.
It returns `AccountDeletionSummaryContract` inside the normal success envelope.
No export, reauthentication, deletion, OAuth health check or model call runs on this read.

Verified storage sources:

| Field | Source and ownership |
| --- | --- |
| contacts | `orbit_records`: `contacts`, `workspace_id`, `user_id`, non-deleted lifecycle |
| withCardImages | Count those contacts with an owned `businessCardBatchItems.item.confirmedContactId` / nonempty `imagePath`, or `bc_ingest_items.confirmed_contact_id` / nonempty `derivative_object_key` joined to `bc_ingest_batches.actor_id`. Multiple references count one contact. Confirmed V2 images normally have already been removed by ingest. |
| memos / voice | `orbit_records.notes`, `payload.note.accountId` and `ownerUserId`, non-deleted; `noteKind='voice'` |
| goals / progressLogs / tasks | `plans`, `plan_log`, `plan_items(kind='action')`, scoped by workspace / actor |
| attended | Own `event_ops_membership_heads` rsvped/attended and published/cancelled `event_ops_events`; past uses `ends_at`, otherwise `starts_at + 3 hours`, as events-mine does |
| hosted | `event_ops_events.organizer_actor_id`; legacy owned events only when canonical event tables are absent |
| connections | Existing `listAuthorizations`: active plus healthy/not_checked; `microsoft_graph` projects to `microsoft`. Integration ownership uses the Auth.js user ID, matching `/api/integrations`, rather than the canonical account actor. |

`readAccountHostBlockers` is shared by preview, submission and purge. It follows the
existing purge scope: canonical organizer and legacy event owner/accountId, any
lifecycle or date, with another user's `rsvped` registration. A canonical and
legacy projection of the same event/guest counts once. It returns the first three
events by start time, with null dates last and event ID as tie-breaker. Purge keeps
its sync commit lock and locks hosted rows before checking. Submission now uses
this same scope instead of its formerly narrower active-only check.

Numbers are SQL counts, never application-side record counts. Domain work uses at
most six statements, including one bounded OAuth token/health snapshot of six
records. The integration factory's optional request-scoped `readStore` preserves
the existing authorization projection and bypasses its service cache.
**The literal whole-request six-SQL limit is not satisfied:** existing shared
authentication/read-budget work adds statements; authenticated QA receipts on
:3041 observed 7–11 total. Changing that shared boundary is outside G1f. This
performance acceptance remains open for the shared owner, and must not be reported
as a fully satisfied request-wide budget.

Web routes retain both old and fixture branches; only the existing ORBIT_NS switch
enables the live account/delete/pending/deleted adapters. Reads use account-scoped
memory answers; focus and write invalidation refresh them. Pending/result reads
only the deletion endpoint because the pending account gate disallows profile
and summary. No pending/deleted dates or counts come from fixtures. Google return
receipt acquisition is restricted to callback entry on the deletion page and
survives Strict Mode effect replay without consuming the one-time challenge twice. Password/Google reauthentication, request, local draft
cleanup, cancellation and sign-out use the existing account-rights client.

Contract change is append-only: new zero-import type file, tolerant response
schema, index export and generated Web snapshot. Existing deletion-request fields
are unchanged. **App must run `sync:contract` and integrate the new endpoint**;
this batch does not edit the App, commit, publish or claim cross-client acceptance.
The eventual coordinator commit should start `contract:` and mention App sync.

Evidence and Bridge handoff: `~/orbit-sprint-evidence/new-style/settings/G1f/`.
Only the dedicated local `orbit_line_c_test` database is written by automated
tests. Actual QA account checks are reads; browser flow mutations are intercepted.
