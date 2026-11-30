// iOrbit（NS · inbox-iorbit-mobile 画板 7–10）的视图数据与纯函数。会话分组 = ピン留め / 今日 / 今週 / それ以前（东京日界，同旧 IOrbitStartView）；
// 时间 = 今天 10:12、本周 曜日（月）、更早 11/12。页头「今月の会話」= GET /api/account/usage 的 agent_chat（同 Web iorbit-live useChatUsage）。
import type { IconName } from "../../../components/ui/Icon";
import type { OrbitTranslator } from "../../../i18n/messages";
import type { NsConvGroup, NsConvItem } from "./NsIOrbitViews";

export interface NsConvSource { id: string; title: string; updatedAt: string; pinned: boolean }
type Group = "pinned" | "today" | "week" | "older";

const tokyoDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

export function nsConvGroup(item: Pick<NsConvSource, "pinned" | "updatedAt">, now: Date = new Date()): Group {
  if (item.pinned) return "pinned";
  const date = new Date(item.updatedAt);
  if (Number.isNaN(date.getTime())) return "older";
  const day = tokyoDay(date), today = tokyoDay(now);
  if (day === today) return "today";
  const todayDate = new Date(`${today}T00:00:00Z`);
  const monday = new Date(todayDate.getTime() - ((todayDate.getUTCDay() + 6) % 7) * 86_400_000);
  return new Date(`${day}T00:00:00Z`) >= monday ? "week" : "older";
}


/** 行右侧时间：今天 HH:mm，本周 曜日，更早 M/D（跨年 YYYY/M/D）。东京时间。 */
export function nsConvWhen(updatedAt: string, language: "ja" | "zh" | "en", now: Date = new Date()): string {
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(date).map((p) => [p.type, p.value]));
  const g = nsConvGroup({ pinned: false, updatedAt }, now);
  if (g === "today") return `${parts.hour}:${parts.minute}`;
  // 曜日：ja「月」/ zh「周一」/ en「Mon」（Intl 短写，东京时间）。
  if (g === "week") return new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : language, { timeZone: "Asia/Tokyo", weekday: "short" }).format(date);
  const sameYear = tokyoDay(date).slice(0, 4) === tokyoDay(now).slice(0, 4);
  return sameYear ? `${parts.month}/${parts.day}` : `${parts.year}/${parts.month}/${parts.day}`;
}

const GROUP_KEYS: Record<Group, "ai.ns.groupPinned" | "ai.ns.groupToday" | "ai.ns.groupWeek" | "ai.ns.groupOlder"> = {
  pinned: "ai.ns.groupPinned", today: "ai.ns.groupToday", week: "ai.ns.groupWeek", older: "ai.ns.groupOlder",
};

/** 整页会话列表的分组（画板 9：ピン留め / 今日 / 今週 / それ以前，组内保持原顺序）。 */
export function nsConvGroups(items: readonly NsConvSource[], t: OrbitTranslator, language: "ja" | "zh" | "en", now: Date = new Date(), currentId: string | null = null): NsConvGroup[] {
  const order: Group[] = ["pinned", "today", "week", "older"];
  return order.map((key) => ({
    key, label: t(GROUP_KEYS[key]),
    items: items.filter((it) => nsConvGroup(it, now) === key).map((it): NsConvItem => ({ id: it.id, title: it.title, when: nsConvWhen(it.updatedAt, language, now), pinned: it.pinned, current: it.id === currentId })),
  })).filter((g) => g.items.length);
}

/** 新会话页的「会話」卡：只放 ピン留め + 今日（画板 8）。 */
export function nsRecentConvs(groups: readonly NsConvGroup[]): NsConvItem[] {
  return groups.filter((g) => g.key === "pinned" || g.key === "today").flatMap((g) => g.items);
}

/** 建议问题的图标（画板 8：users / ticket / task / flag，按顺序）。 */
export const NS_SUGGESTION_ICONS: readonly IconName[] = ["users", "ticket", "task", "flag"];

/** 本月和 iOrbit 的对话次数（agent_chat：已用 / 上限）。读不到 = null（页头不画）。 */
export function nsChatUsageOf(data: unknown): { used: number; limit: number } | null {
  const items = (data as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return null;
  const item = items.find((entry) => (entry as { feature?: unknown })?.feature === "agent_chat") as { used?: unknown; limit?: unknown } | undefined;
  return item && typeof item.used === "number" && typeof item.limit === "number" && item.limit > 0 ? { used: item.used, limit: item.limit } : null;
}
