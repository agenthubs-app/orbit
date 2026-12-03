# H4 check-in

`/operations/check-in` uses `H4Frame` and the read-only shared `HostHeader` /
`HostTabs`. The previous standalone kiosk remains behind `?legacy=1`. Nothing in
`console/`, `host-parts.tsx`, the API or kiosk store is changed.

`checkin-live.ts` adapts the existing kiosk/roster/check-in/undo/scan/heartbeat
interfaces. Durable storage, roster expiry, duplicate handling and ordered queue
replay remain owned by `kiosk-store.ts`. QR decoding reuses `createQrDecoder`.
The read adapter uses the account-scoped last-answer cache and change cursor.

The route is still fixture-only. The kiosk contract cannot identify people who
registered after matching publication, their application time or automatic-seat
reason. Those groups exist only in the design fixture; the live mapper does not
invent them. The legacy kiosk's internal polling/controller is not an exported
hook; periodic heartbeat parity needs a shared controller before live-ready.

Scoped boards: desktop 26–28; mobile 65–67 (DOM indices 128–133).

Data ownership:
- Event title, cover and host header: existing overview response / console mapper.
- Counts, staff, venue, timestamps, roster and recent arrivals: kiosk response.
- Pending status and ordered replay: existing durable kiosk store; failed rows
  retain their error and are not relabeled as successful.
- Public registration QR: overview public slug, absent when not supplied.
- Newcomer grouping / application time / automatic-seat reason: missing in the
  kiosk contract; shown only by the dynamically imported design fixture.

H4 uses the coordinator's shared `http://localhost:3043` server. Do not run the
old evidence-directory start-server or run-gates scripts; they predate shared
server ownership. Each visual suite must acquire gate-lock separately.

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
