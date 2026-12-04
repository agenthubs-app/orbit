// 面談の詳細（画板 79–81）的视图数据。真实数据只来自 MeetingDetailsContract（src/api/contract/appointments.ts）；
// 画板里有、契约里没有的块（来源「iOrbit がメール」、撞期提醒与空闲时段、当日日程、带依据的话题、取消致歉草稿、相关活动名、对方公司职务）
// 在 mdVmFromContract 里一律为 null（不画），清单见 MD_CONTRACT_GAPS。
import type { OrbitLanguage } from "../../../api/contract/language";
import type { MeetingDetailsContract } from "../../../api/contract/appointments";
import { meetingDetailNs as en } from "../../../i18n/en/meetingDetailNs";
import { meetingDetailNs as ja } from "../../../i18n/ja/meetingDetailNs";
import { meetingDetailNs as zh } from "../../../i18n/zh/meetingDetailNs";

const copies = { ja, zh, en };
type CopyKey<T> = T extends `meetingDetailNs.${infer Key}` ? Key : never;
export type MdCopyKey = CopyKey<keyof typeof ja>;
export type MdCopy = Record<MdCopyKey, string>;

export function mdCopy(language: OrbitLanguage): MdCopy {
  const table = copies[language] as Record<string, string>;
  return Object.fromEntries(Object.keys(ja).map((key) => [key.slice("meetingDetailNs.".length), table[key]!])) as MdCopy;
}
export const mdFill = (text: string, params: Record<string, string | number>) => text.replace(/\{(\w+)\}/gu, (all, name: string) => (name in params ? String(params[name]) : all));

export interface MdVm {
  copy: MdCopy;
  initial: string;
  title: string;
  status: string | null;
  sub: string;
  nums: { label: string; value: string; unit?: string }[];
  conflict: { text: string; source: string } | null;
  day: { range: string; lanes: { label: string; me: boolean; left: number; width: number }[]; axis: string[] } | null;
  link: { title: string; url: string } | null;
  points: { title: string; basis: string }[] | null;
  memo: string | null;
  related: { title: string; sub: string } | null;
  move: {
    title: string; sub: string; current: string; month: string; weekdays: string[];
    cells: { day: number | null; off: boolean; has: boolean; picked: boolean }[];
    freeTitle: string; times: { time: string; on: boolean }[]; pickedTitle: string; picked: { id: string; label: string }[];
  } | null;
  cancel: { when: string; draft: string | null } | null;
}

/** 画板 79–81 需要、MeetingDetailsContract 没有的数据（路由不切换的原因）。 */
export const MD_CONTRACT_GAPS = [
  "source (who created it from which email, and when; the board shows an iOrbit-from-mail line)",
  "counterpart (their company and title; the contract only has contactId)",
  "conflict + freeSlots (the clashing Google Calendar event, free slots and candidates)",
  "daySchedule (the day's 9:00-13:00 schedule strip)",
  "talkingPoints (topics with their basis; iOrbit prepare / regenerate)",
  "cancelApologyDraft (the apology draft when cancelling)",
  "relatedEvent (event name and date; the contract only has eventId)",
] as const;

/** 契约 → 视图数据：只填契约里有的（标题、日期时间、时长、方式与 Meet 链接、开始还有几天、メモ）。 */
export function mdVmFromContract(m: MeetingDetailsContract, opts: { language: OrbitLanguage; now: Date; locale: string }): MdVm {
  const copy = mdCopy(opts.language);
  const c = m.confirmed;
  const start = c ? new Date(c.startsAtUtc) : null;
  const end = c && start ? new Date(start.getTime() + c.durationMinutes * 60000) : null;
  const tz = c?.timezone;
  const date = start ? new Intl.DateTimeFormat(opts.locale, { month: "long", day: "numeric", weekday: "short", ...(tz ? { timeZone: tz } : {}) }).format(start) : "";
  const hm = (d: Date) => new Intl.DateTimeFormat(opts.locale, { hour: "numeric", minute: "2-digit", hour12: false, ...(tz ? { timeZone: tz } : {}) }).format(d);
  const days = start ? Math.max(0, Math.ceil((start.getTime() - opts.now.getTime()) / 86400000)) : null;
  const medium = c?.medium;
  const place = !medium ? "" : medium.kind === "in_person" ? medium.location : medium.kind === "video" ? copy.online : medium.phoneHint ?? "";
  const nums: MdVm["nums"] = start && end && c ? [
    { label: copy.date, value: date },
    { label: copy.time, value: `${hm(start)}–${hm(end)}`, unit: `${c.durationMinutes}${copy.minutesUnit}` },
    { label: copy.place, value: place },
    ...(days !== null ? [{ label: copy.startsIn, value: String(days), unit: copy.days }] : []),
  ] : [];
  return {
    copy, initial: [...m.title.trim()][0] ?? "·", title: m.title, status: m.status === "confirmed" ? copy.confirmed : null, sub: "", nums,
    conflict: null, day: null,
    link: medium?.kind === "video" && medium.joinUrl ? { title: medium.provider === "google_meet" ? "Google Meet" : medium.joinUrl, url: medium.joinUrl.replace(/^https?:\/\//u, "") } : null,
    points: null, memo: m.details.trim() || null, related: null, move: null,
    cancel: start && end ? { when: `${date}${hm(start)}–${hm(end)}${place ? ` · ${place}` : ""}`, draft: null } : null,
  };
}
