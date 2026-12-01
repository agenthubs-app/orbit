// R08 contract 11 — data export, account deletion request, minimum app version.
// Owner: 乙 (R18). Used by: settings, App start-up.
export type AccountExportScope = "contacts" | "notes" | "tasks" | "events" | "plans";
export type AccountExportMode = "selected" | "all-json";
export type AccountContactsFormat = "csv" | "vcard";

export interface AccountExportContract {
  id: string;
  scope: readonly AccountExportScope[];
  status: "queued" | "running" | "ready" | "failed" | "expired";
  requestedAt: string;
  mode?: AccountExportMode;
  contactsFormat?: AccountContactsFormat;
  completedItems?: number;
  totalItems?: number;
  /** Counts of rows actually included; old jobs omit these fields. */
  categoryCounts?: Partial<Record<AccountExportScope, number>>;
  scopeProgress?: readonly AccountExportScopeProgress[];
  readyAt?: string;
  fileName?: string;
  fileSizeBytes?: number;
  /** Generated when read. This URL expires in five minutes; the file lasts seven days after ready. */
  downloadUrl?: string;
  expiresAt?: string;
}

/** N4 — owner Web account-rights; consumers Web settings / App (sync pending). */
export interface AccountExportScopeProgress {
  scope: AccountExportScope;
  status: "queued" | "running" | "complete" | "failed";
  count?: number;
}

/** Read-only preview, using the archive's ownership predicates. */
export interface AccountExportSummaryContract {
  categoryCounts: Record<AccountExportScope, number>;
  planBreakdown: { goals: number; logs: number };
  asOf: string;
}

/** POST /api/account/exports. */
export interface AccountExportCreateInput {
  scope: readonly AccountExportScope[];
  idempotencyKey: string;
  mode?: AccountExportMode;
  contactsFormat?: AccountContactsFormat;
}

/** POST /api/account/deletion-request. A fresh, single-use receipt is mandatory in live mode. */
export interface AccountDeletionCreateInput {
  reauthReceipt: string;
  confirmed: true;
}

export interface AccountDeletionRequestContract {
  requestedAt: string;
  /** requestedAt + 30 days; cancelling before then keeps the account. */
  purgeAfter: string;
  cancelledAt?: string;
  status?: "pending" | "purging" | "deleted" | "cancelled";
}

/**
 * GET /api/app/version. Enforced only after the first public release (README rule 10,
 * confirmed 2026-10-10): before that there are no installed versions to keep working,
 * so contract changes ship with a new App build; afterwards a change an installed
 * version cannot read either waits for a tolerant release or raises this minimum.
 */
export interface AppVersionContract {
  minSupportedAppVersion: string;
  latestAppVersion: string;
  /** Disabled until the first public App release. Old responses omit it. */
  enforceMinimum?: boolean;
  /** Only an explicit active signal represents planned maintenance. */
  maintenance?: { active: boolean; until?: string };
  /** A build identity, not an ordered version number. */
  webBuildId?: string;
}
