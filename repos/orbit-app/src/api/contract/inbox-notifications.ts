export type InboxNotificationKind = 'reminder' | 'suggestion' | 'update';
export type InboxNotificationOrigin = 'user' | 'automation' | 'business';
export type InboxNotificationDisposition = 'open' | 'dismissed' | 'handled' | 'accepted' | 'expired' | 'archived';
export type InboxNotificationAction = 'read' | 'dismiss' | 'handle' | 'snooze' | 'accept';
export type InboxSourceKind = 'reminder_plan' | 'task' | 'schedule' | 'appointment' | 'batch' | 'connection' | 'note' | 'message' | 'contact' | 'goal' | 'read_cost_alert' | 'event_contact_request'
  // R08 (R13 owns, inbox / home secretary use): secretary sources.
  | 'event_deadline' | 'event_prep' | 'event_pick' | 'mail_summary'
  // R17 (host/DESIGN.md §2.10): fixed-template host notices (admission decisions, cancel / change, co-host invite, desktop link).
  | 'event_host_notice'
  // agent-design AG15 (设计稿 §5.3, §10 站内收件箱): what a scheduled task found (sourceId = the run), a change waiting for
  // the owner's click (sourceId = the card), and a proposal from a connected external agent (AG17 writes these).
  | 'automation_result' | 'agent_card' | 'external_proposal'
  // AE-WEB2 (12-06 会后加人脉): 活动结束次日 08:00「会った人を人脈に追加」(sourceId = eventId, revision = scheduledFor).
  | 'event_after_add';
export interface InboxNotificationSource {
  sourceKind: InboxSourceKind;
  sourceId: string;
  sourceRevision: string;
  occurredAt: string;
  readAt: string;
  authorId?: string;
  objectId?: string;
  excerpt?: string;
}
export interface InboxNotificationTarget {
  kind: 'task' | 'schedule' | 'appointment' | 'event' | 'conversation' | 'batch' | 'source'
    // agent-design AG15: a confirmation card (id = the card), a scheduled task (id = the task).
    | 'card' | 'automation';
  id: string;
  href: string | null;
  status: 'available' | 'changed' | 'unavailable';
}
export interface InboxNotificationDTO {
  id: string;
  actorId: string;
  revision: number;
  kind: InboxNotificationKind;
  origin: InboxNotificationOrigin;
  semanticKey: string;
  title: string;
  reason: string;
  object?: { id: string; name: string };
  sources: readonly InboxNotificationSource[];
  target: InboxNotificationTarget;
  actions: readonly InboxNotificationAction[];
  occurredAt: string;
  updatedAt: string;
  readAt: string | null;
  dueAt?: string;
  scheduledFor?: string;
  expiresAt?: string;
  disposition: InboxNotificationDisposition;
  legacyId?: string;
  createdTaskId?: string;
  copy?: Readonly<Record<'zh' | 'en' | 'ja', { title: string; reason: string }>>;
  /** R08: a demo-world record; the UI shows the sample tag. */
  sample?: true;
}
export interface InboxNotificationListDTO {
  enabled: boolean;
  items: readonly InboxNotificationDTO[];
  unreadCount: number;
  nextCursor: string | null;
  asOf: string;
}
export interface InboxNotificationActionInput {
  action: InboxNotificationAction;
  expectedRevision: number;
  idempotencyKey: string;
  scheduledFor?: string;
}
export interface InboxNotificationActionReceipt {
  notification: InboxNotificationDTO;
  createdTaskId?: string;
}
export interface InboxNotificationReadBatchInput {
  items: readonly { id: string; expectedRevision: number }[];
  idempotencyKey: string;
}
