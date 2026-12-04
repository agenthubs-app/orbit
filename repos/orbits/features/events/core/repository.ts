import type {
  CanonicalEventRecord,
  EventAliasResolution,
} from "./contract";

export interface EventCoreRepository {
  getEvent(eventId: string): Promise<CanonicalEventRecord | null>;
  listEvents(): Promise<readonly CanonicalEventRecord[]>;
  /**
   * W0041: the same rows, mapping and order as `listEvents`, limited to the given
   * event ids. Optional: a repository without it has no narrow read.
   */
  listEventsByIds?(eventIds: readonly string[]): Promise<readonly CanonicalEventRecord[]>;
  /**
   * The public catalogue's narrow read: published events with a public code that end after
   * `endsAfter` and start before `startsBefore`, earliest first, at most `limit`. Optional: a
   * repository without it leaves the catalogue on `listEvents`.
   */
  listPublishedEventsInWindow?(window: { endsAfter: string; startsBefore: string; limit: number }): Promise<readonly CanonicalEventRecord[]>;
  /**
   * Agent v3b: a word search over the events an account may see (not archived; published, or its own as organizer;
   * starting at or after `startsFrom`, or with no start yet; not one of `excludeIds`), matched in SQL on title, venue
   * and description (every word, case-insensitive): the total as a count (no event read) and the first `limit`
   * matches, earliest first. Optional: a repository without it leaves the search on `listEvents`.
   */
  searchVisibleEvents?(input: { words: readonly string[]; actorId: string; startsFrom: string; excludeIds: readonly string[]; limit: number }): Promise<{ total: number; events: readonly CanonicalEventRecord[] }>;
  resolveAlias(alias: string): Promise<EventAliasResolution | null>;
}
