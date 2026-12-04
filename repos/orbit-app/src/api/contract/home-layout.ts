// R08 contract 1 — home widget layout. Owner: 乙 (R10). Used by: App and Web home.
// The default layout lives with the schema (shared/api-schema/home-layout.ts):
// contract files carry no runtime values.
export type HomeWidgetKey = "today" | "planScore" | "nextEvent" | "network" | "secretary" | "pending" | "week" | "eventPick" | "memo" | "deadline" | "pastEvents" | "growNetwork" | "intro" | "askOrbit" | "nextAction";

export interface HomeWidgetSlot {
  key: HomeWidgetKey;
  size: "s" | "m";
  /** Explicit removal; absent only on layouts saved by pre-versioned clients. */
  hidden?: boolean;
}

export interface HomeLayoutContract {
  revision: number;
  /** Layout format version, separate from the concurrent-write revision. */
  schemaVersion?: number;
  app: readonly HomeWidgetSlot[];
  web: readonly HomeWidgetSlot[];
  /** When the person closed the 「長押しで並べ替え」 hint. */
  hintDismissedAt?: string;
  /** First actual Web reorder or size change; entering edit mode alone does not set it. */
  webCustomizedAt?: string;
}

/** PUT /api/home/layout — 409 when expectedRevision is stale. */
export interface HomeLayoutUpdateInput {
  expectedRevision: number;
  schemaVersion?: number;
  mutationId: string;
  app: readonly HomeWidgetSlot[];
  web: readonly HomeWidgetSlot[];
  hintDismissedAt?: string;
}
