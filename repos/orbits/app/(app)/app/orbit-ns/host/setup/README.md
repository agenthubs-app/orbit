# H4 registration settings

`?tab=setup` is dispatched by `h4-route.tsx`; legacy/cohost queries retain the
existing route. This route is fixture-only until live business validation.

`setup-live.ts` uses the existing setup read/save/publish interfaces, revision
checks, `draftOf`, `draftInput`, `sameDraft`, draft validation, delayed autosave,
unmount flush and unload protection. Review policies are preserved instead of
being rewritten to the design's registration-confirmed policy.

`library-live.ts` uses the existing library categories, search, selection limit,
localization and insertion functions. No library entries or API behavior change.
The design fixture's four added + two selected questions exceed the existing
five-question maximum; actual insertion still enforces the existing maximum.

Notices/contact/agenda editing links to the existing setup interface. Their
replacement editing states are not among H4's six supplied boards. Template
selection uses the existing question-template helper; no description/grouping
mutation is invented. Public preview actions remain non-submitting previews.

Scoped boards: desktop 29–31; mobile 68–70 (DOM indices 134–139).

Data ownership:
- Description, questions, capacity, closing time and admission policy: setup
  draft built with the existing model; review / WeChat policy fields are retained
  in every save, including when absent from the design presentation.
- Publication, changes, revision and notices: setup response; no fixed question
  number or fictional save timestamp is attached to real changes.
- Explicit closing times never show the no-deadline explanation. Ended, cancelled
  and archived events reject draft changes, saves and publication in the adapter.
- Contact and agenda values: setup event; missing values are left empty.
- The design's automatic group-publication claim needs business validation; the
  setup contract does not expose its schedule. No API or shared contract changed.

The shared server is `http://localhost:3043`; H4 never starts or stops it.

## H4 validation, 2026-12-01

Final visual coverage is 12/12 for this suite, with no over-threshold bands or
attributions. Cross-suite maximum raw difference is 0.0007. Final evidence uses
the shared :3043 server, one worker and separate gate-lock acquisitions; only
affected views were repeated after fixes. H4 unit tests: 7/7; changed-file
TypeScript check: 0 diagnostics. Generic tests were not repeated.

Per-view evidence, initial failures, external worker-rewrite exclusion, commit
and Bridge handoff: `/Users/li/orbit-sprint-evidence/new-style/host/H4/resume-2/`.
This is visual validation with guarded fixture interactions, not validation of
live writes or Web/App synchronization. Existing live-ready gaps above remain.
