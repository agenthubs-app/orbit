// 認証（NSW4-auth）的视图数据：落地页「イベント」两卡（readLandingEvents() → 卡片）与门禁示例数据的形状。
// 纯函数、无界面；示例数据本身在 shared/mock/ns-design/auth.ts（只在示例分支动态加载）。
import type { LandingEvent } from "../../../../../features/events/journey/landing-events";
import type { NsMsg } from "../ns-text";
import { AU } from "./auth-copy";

/** 落地页 / 手机横滑里的一张活动卡（设计稿 .au2-ec / .mw-ev）。 */
export interface NsLandingEventCard {
  /** 活动 ID（点卡片去 /app/events/<id>）；示例数据为 null（不可点）。 */
  id: string | null;
  /** 封面图；真实数据没有封面字段 → null（只画卡片底色）。 */
  img: string | null;
  /** 日期块：月（{m}月 / 英文月份缩写）与日。 */
  month: NsMsg;
  day: string;
  title: string;
  /** 标题下一行（设计稿 = 参加者构成「投資家 4人 · …」；真实数据 = 会場 · 残り N席 / 受付中）。 */
  line: NsMsg;
}

/** 设计稿 .au2-evs 只排两张卡。 */
export const NS_LANDING_EVENT_LIMIT = 2;

/** readLandingEvents()（已发布、可报名、按开始时间）→ 前两张卡。读失败（null）或没有 → 空数组（只留左边的说明）。 */
export function nsLandingEventCards(events: readonly LandingEvent[] | null | undefined, limit = NS_LANDING_EVENT_LIMIT): NsLandingEventCard[] {
  return (events ?? []).slice(0, limit).map((event) => {
    const date = new Date(event.startsAt);
    const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: event.timezone, ...options }).format(date);
    const m = Number(part({ month: "numeric" }));
    const seats: NsMsg = event.seatsLeft !== null ? { t: AU.seatsLeft, p: { n: event.seatsLeft } } : AU.open;
    return {
      id: event.eventId,
      img: null,
      month: { t: AU.month, p: { m, mon: part({ month: "short" }) } },
      day: part({ day: "numeric" }),
      title: event.title,
      line: event.venue ? { j: [event.venue, seats] } : seats,
    };
  });
}

/** 认证弹窗的四个路由视图。 */
export type NsAuthView = "login" | "register" | "forgot" | "reset";

/**
 * 门禁示例状态（?nsfx=）：login = default / bad；register = default / taken / sent；forgot = default / forgotSent；
 * reset = default（两次不一致）/ resetDone / invalid。只决定画哪一屏与预填的值，不发请求。
 */
export type NsAuthFixtureState = "default" | "bad" | "taken" | "sent" | "forgotSent" | "resetDone" | "invalid";

export interface NsAuthFixture {
  state: NsAuthFixtureState;
  /** 预填的邮箱（空 = 显示占位 you@company.com）。 */
  email: string;
  /** 预填的密码 / 再输入（只决定显示的 ● 个数）。 */
  password: string;
  confirmation: string;
  /** 设计稿画了焦点框的那一格。 */
  focus: "email" | "password" | "newPassword" | null;
  /** 邮件预览里链接的主机名（设计稿 orbit.app）。 */
  host: string;
  /** 邮件预览里的链接路径（设计稿写法）。 */
  verifyPath: string;
  resetPath: string;
  googleEnabled: boolean;
  events: NsLandingEventCard[];
}

/** /verify-email 的状态（设计稿 B：完了 / 期限切れ / 読み込めない；checking 为读取中，设计稿没画）。 */
export type NsVerifyState = "checking" | "done" | "expired" | "fail";
