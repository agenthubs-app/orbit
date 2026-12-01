// Owner: Web appointments (N4). Consumers: Web settings / App (sync deferred).
export type MeetingDetailsActorRole = "you" | "other";

export type MeetingDetailsMedium =
  | { kind: "in_person"; location: string }
  | { kind: "video"; provider: "google_meet" | "other"; joinUrl: string | null }
  | { kind: "phone"; phoneHint: string | null };

export interface MeetingDetailsContract {
  appointmentId: string;
  confirmed: {
    durationMinutes: number;
    medium: MeetingDetailsMedium;
    startsAtUtc: string;
    timezone: string;
  } | null;
  contactId: string | null;
  details: string;
  detailsUpdatedAt: string | null;
  detailsUpdatedBy: MeetingDetailsActorRole | null;
  eventId: string | null;
  pendingProposalRevision?: number | null | undefined;
  proposals: readonly {
    candidateTimes?: readonly { candidateId: string; startsAtUtc: string }[] | undefined;
    createdAt: string;
    durationMinutes: number;
    medium: MeetingDetailsMedium;
    note: string;
    proposedBy: MeetingDetailsActorRole;
    revision: number;
    timezone: string;
  }[];
  status: "draft" | "awaiting_response" | "negotiating" | "confirmed" | "reschedule_pending" | "cancelled" | "completed";
  title: string;
  updatedAt: string;
  version: number;
  visibility: "participants" | "private";
  /** Factual provenance; absent in older responses. No generated recommendation is implied. */
  source?: { kind: "event" | "contact"; eventId: string | null; referenceId: string };
  talkingPoints?: readonly {
    text: string;
    basis: { kind: "proposal_note"; revision: number; recordedAt: string };
  }[];
  /** Only the current actor's schedule is read. Unknown coverage never means free. */
  scheduleContext?: MeetingScheduleContextContract;
}

export interface MeetingScheduleContextContract {
  /** This enrichment is private to the requesting actor, unlike the shared appointment. */
  visibility: "private";
  from: string;
  to: string;
  timezone: string;
  coverage: "complete" | "partial" | "unavailable";
  external: "connected" | "not_connected" | "needs_reconnect" | "unavailable" | "off";
  /** Design day-focus window, emitted only when calendar coverage includes it completely. */
  dayWindow?: { from: string; to: string };
  items?: readonly { source: "orbit" | "google_calendar"; title: string; startsAt: string; endsAt: string }[];
  conflicts: readonly { source: "orbit" | "google_calendar"; startsAt: string; endsAt: string; overlapMinutes: number }[];
  /** Maximal free intervals, without ranking or the counterparty's private calendar. */
  free: readonly { startsAt: string; endsAt: string }[];
}

export interface MeetingDetailsMutationContract extends MeetingDetailsContract {
  replayed: boolean;
}

/** Wide proposal read, preserving the frozen nullable confirmed shape for old detail consumers. */
export interface MeetingProposalDetailsContract extends MeetingDetailsContract {
  confirmed: (NonNullable<MeetingDetailsContract["confirmed"]> & {
    candidateId?: string | undefined;
    proposalRevision?: number | undefined;
  }) | null;
}

/** No caller-supplied actor, event authority or counterparty identity. */
export interface MeetingInitialProposalRequestContract {
  contactId: string;
  proposal: {
    candidateTimes: readonly { startsAtUtc: string }[];
    durationMinutes: number;
    medium: MeetingDetailsMedium;
    note: string;
    timezone: string;
  };
}

export interface MeetingInitialProposalAvailabilityContract {
  contactId: string;
  available: boolean;
}
