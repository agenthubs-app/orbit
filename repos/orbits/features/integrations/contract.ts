export const ORBIT_INTEGRATION_PROVIDERS = [
  "google_calendar",
  "gmail",
  "microsoft_graph",
] as const;

export type OrbitIntegrationProvider =
  (typeof ORBIT_INTEGRATION_PROVIDERS)[number];

export const ORBIT_INTEGRATION_CAPABILITIES = [
  "calendar.read",
  "calendar.write",
  "mail.metadata.read",
] as const;

export type OrbitIntegrationCapability =
  (typeof ORBIT_INTEGRATION_CAPABILITIES)[number];

export type IntegrationHealthStatus =
  | "healthy"
  | "not_checked"
  | "action_required"
  | "degraded"
  | "unavailable";

export const ORBIT_INTEGRATION_SCOPES = {
  google_calendar: [
    "calendar.events.readonly",
    "calendar.events.write",
  ],
  gmail: ["gmail.metadata.readonly"],
  microsoft_graph: [
    "calendar.read",
    "calendar.readwrite",
    "mail.readbasic",
  ],
} as const;

/**
 * Identity-only scopes requested alongside Google Calendar so the token
 * endpoint returns an OIDC id_token naming the connected Google account.
 * They grant no calendar/mail data access.
 */
export const GOOGLE_IDENTITY_SCOPES = ["openid", "email"] as const;

export interface IntegrationAuthorization {
  authorizationId: string;
  /** Opaque generation for one OAuth connection; rotates on a new authorization. */
  connectionVersion?: string;
  provider: OrbitIntegrationProvider;
  scopes: readonly string[];
  status: "pending" | "active" | "revoked" | "expired" | "unavailable";
  capabilities: readonly OrbitIntegrationCapability[];
  healthStatus: IntegrationHealthStatus;
  healthMessage: string;
  lastCheckedAt?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
  /**
   * Email of the connected provider account (from the OIDC id_token).
   * null when not connected, or for connections made before identity
   * scopes were requested (known after the user reconnects).
   */
  accountEmail?: string | null;
}

export interface IntegrationHealthRecord {
  provider: OrbitIntegrationProvider;
  status: "healthy" | "degraded";
  message: string;
  checkedAt: string;
  latencyMs: number;
}

export interface IntegrationToken {
  accessToken: string;
  connectionVersion?: string;
  refreshToken?: string;
  expiresAt?: string;
  scopes: readonly string[];
  tokenType: string;
  /** Connected account email, read from the id_token; stored encrypted. */
  accountEmail?: string;
}

export interface ExternalCalendarEventSummary {
  providerRecordId: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  location?: string;
  attendeeCount: number;
  evidenceId: string;
}

export interface ExternalRelationshipSignal {
  providerRecordId: string;
  kind: "email_metadata" | "calendar_metadata";
  occurredAt: string;
  counterpartDomain?: string;
  subjectHint?: string;
  evidenceId: string;
  messageBodyPersisted: false;
}
