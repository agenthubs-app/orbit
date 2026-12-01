# N4 appointment settings handoff

## Read and mutation boundaries

`GET /api/appointments/:id?view=settings` adds factual provenance, proposal-note
talking points with revision/date evidence, conflicts, and maximal free intervals
from the current actor's calendars. Optional `from`/`to` bound the read to at most
seven days (default: the appointment's local day starts at midnight).
Authorization runs before calendar reads. The old GET and command
receipts retain their existing shape: their clients compare those receipts with
an independent GET, so enrichment is deliberately opt-in.

Internal and Google reads are independent. Failed/missing coverage is explicit;
partial/unavailable coverage returns no free intervals. The appointment's own
Orbit/Google projections are excluded. All-day Google events are converted in
the appointment's timezone; unknown end times suppress free-time claims. The
counterparty's calendar, event matching and iOrbit recommendations are not read
or changed. There is no model invocation.
`scheduleContext.visibility` is explicitly `private`; it is not part of the
participant-shared appointment content.

`NsMeetingLive` uses the existing versioned/idempotent proposal/cancel client.
Rescheduling retains the old confirmed slot until accepted. A stale version/409
retains the dialog and shows a conflict; success requires a verified receipt and
independent readback. Cancellation preserves notes/proposals, creates an apology
only in component memory, and never calls a mail/send endpoint. Google deletion
already exists in `calendar-projector.ts` and remains the existing outbox
worker's responsibility. The existing provider DELETE uses `sendUpdates=all`,
so Google may send its own calendar update to attendees. This batch adds no
external writer, executes no provider DELETE, and does not promise completion
or suppression of that existing provider notification. The apology itself is
only an unsent draft.

## Integration and design limitations

- The explicit batch boundary did not include `settings/meeting/[id]/page.tsx` or
  `shared/api-schema/appointment-details.ts`; route integration remains pending.
  Keep the design fixture branch, then render `NsMeetingLive` for the enabled
  real branch. The shared `NS_LIVE_READY.settingsMeeting` and calendar entry are
  coordinator-owned and unchanged.
- The local reader validates the optional enriched fields. The shared response
  schema still needs those optional fields for other consumers. App sync is
  deferred; old clients may ignore the additive contract fields.
- Existing appointments have event/contact authority and proposal notes. They
  do not prove the design sample's email-origin/iOrbit-generated topics. Only
  stored proposal-note evidence is shown; topic regeneration is skipped.
- The memo API was checked: it only permits completed appointments; its GET
  returns capture context, not a memo body, and capture does not persist a unique
  appointment-to-private-preparation-note reference. The private memo card is
  skipped; shared participant-visible details are not presented as private.
- Desktop additional-date selection is not implemented because that picker was
  not drawn; mobile uses the existing calendar/time-grid design.
- The no-conflict reschedule entry is not drawn, so no new control is invented.
  The existing conflict banner opens rescheduling. The day chart follows the
  design's 9:00–13:00 focus and uses private existing-calendar rows only with
  complete coverage. Appointments outside that focus / non-four-hour timezone
  transitions do not get an invented timeline. The apology
  stays in the existing cancellation dialog until closed; no new result page or
  draft storage is introduced.
- The reschedule contact-letter draft described by the sample has no existing
  client action in this boundary. Its promise paragraph is skipped; proposing
  times uses the product command and sends no external mail.
- Source event IDs can be linked; no invented event title, person/company,
  meeting URL, confirmation state or sample date is shown in the live branch.
- No migration is needed. No production data, provider write, native App or
  cross-client business acceptance was exercised. The fixture pixel gate cannot
  establish live-data layout/business acceptance on its own.

Evidence and final verification scope:
`/Users/li/orbit-sprint-evidence/new-style/settings/N4/`.
