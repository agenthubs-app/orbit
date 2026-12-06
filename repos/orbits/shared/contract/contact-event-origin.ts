// 2026-12-06 人物ページ「出会ったイベント」. Owner: events (Web session). Used by: contacts page (both clients).
// `GET /api/contacts/[id]/event-origin` → `ContactEventOrigin | null`（null = 不是在活动上认识的人）。
// 读时现算（contact ↔ 活动报名者），不存库；`attendee` 的可见性与「参加者の詳細」相同（我是本场报名者 + 对方资料公开），否则 null。

export interface ContactEventOriginAttendee {
  attendeeId: string;
  /** 本场推荐给我的人。 */
  recommended: boolean;
  /** 推荐理由一句 + 「?」详情。 */
  why: string | null;
  whyDetail: string | null;
  /** 同桌的轮次。 */
  sharedRounds: readonly { round: number; table: string }[];
  /** 参加用プロフィールの自己紹介（公开部分）。 */
  intro: string | null;
  /** 公开的申込回答（问题 + 回答）。 */
  answers: readonly { q: string; a: string }[];
  /** 我在会場写的 自分だけのメモ。 */
  memo: string | null;
}

export interface ContactEventOrigin {
  eventId: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  attendee: ContactEventOriginAttendee | null;
}
