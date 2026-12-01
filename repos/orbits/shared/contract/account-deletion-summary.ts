/** Owner: Web G1f / account data rights. Consumers: Web settings and App (sync:contract). */
export interface AccountDeletionSummaryContract {
  contacts: { count: number; withCardImages: number };
  memos: { count: number; voice: number };
  plans: { goals: number; progressLogs: number; tasks: number };
  connections: readonly ("gmail" | "google_calendar" | "microsoft")[];
  events: { attended: number; hosted: number };
  hostBlockers: readonly {
    eventId: string; title: string; startsAt: string | null; registered: number;
  }[];
}
