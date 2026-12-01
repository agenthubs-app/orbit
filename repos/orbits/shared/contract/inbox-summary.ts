// Owner: Web inbox (N2b). Consumers: Web unread badges/filter menu; App optional response extension.
/** Unread counts for the existing inbox filters; secretary overlaps the base kinds.
 * history=true includes active rows too, so its unread count equals all. */
export type InboxNotificationUnreadByKind = {
  all: number; secretary: number; reminder: number; suggestion: number; update: number; history: number;
};

/** Read-only counts from bounded, permission-checked summary readers. */
export type InboxSummaryDTO = {
  actorId: string;
  messagesUnread: number;
  asOf: string;
  notificationMode: 'legacy' | 'typed';
  notificationRead: 'ready';
  notificationsUnread: number;
  notificationUnreadByKind?: InboxNotificationUnreadByKind;
};
