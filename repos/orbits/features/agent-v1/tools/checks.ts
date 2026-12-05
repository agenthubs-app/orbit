/**
 * D1 (from v7a C + v7b, weekday part only): a fact in the answer that code can check against today's date — a date
 * written with a weekday whose weekday is wrong (11 月 21 日（周五） when the 21st is a Saturday). Each issue is one short
 * line for the send-back; the loop sends a reply back once at most for them.
 */

const MONTHS_EN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY_EN = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_ZH: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 };
const DAY_JA: Record<string, number> = { 月: 1, 火: 2, 水: 3, 木: 4, 金: 5, 土: 6, 日: 0 };
const NAME_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The year that puts month/day nearest to today (an answer on Dec 30 about "1 月 5 日" means next year). */
function dated(today: string, month: number, day: number, year?: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const base = Date.parse(`${today}T00:00:00Z`);
  const years = year ? [year] : [Number(today.slice(0, 4)) - 1, Number(today.slice(0, 4)), Number(today.slice(0, 4)) + 1];
  let best: { ms: number; gap: number } | null = null;
  for (const y of years) {
    const ms = Date.UTC(y, month - 1, day);
    if (new Date(ms).getUTCDate() !== day) continue;
    const gap = Math.abs(ms - base);
    if (!best || gap < best.gap) best = { gap, ms };
  }
  return best ? iso(best.ms) : null;
}

interface Found { day: string; weekday?: number; at: number; written: string }

/** Dates in the text (with the weekday written next to them, when there is one). */
export function datesIn(text: string, today: string): Found[] {
  const found: Found[] = [];
  const push = (day: string | null, at: number, written: string, weekday?: number) => {
    if (day && !found.some((item) => item.at === at)) found.push({ at, day, written, ...(weekday === undefined ? {} : { weekday }) });
  };
  // 2026-11-21 (Sat) / 2026-11-21（周六）
  for (const m of text.matchAll(/(\d{4})-(\d{2})-(\d{2})(?:\s*[（(]\s*(?:(周|星期|礼拜)([一二三四五六日天])|([月火水木金土日])(?:曜日?)?|(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\.?)\s*[)）])?/giu)) {
    const weekday = m[5] ? DAY_ZH[m[5]] : m[6] ? DAY_JA[m[6]] : m[7] ? DAY_EN.indexOf(m[7].slice(0, 3).toLowerCase()) : undefined;
    push(dated(today, Number(m[2]), Number(m[3]), Number(m[1])), m.index ?? 0, m[0], weekday);
  }
  // 11 月 21 日（周六）/ 11月21日(土) / 11/21（水）/ 11 月 21 号 周六
  for (const m of text.matchAll(/(?<![\d-])(\d{1,2})\s*(?:月\s*(\d{1,2})\s*[日号號]?|\/(\d{1,2}))(?![\d/])(?:\s*[（(，,]?\s*(?:(?:周|星期|礼拜|週)([一二三四五六日天])|[（(]?([月火水木金土日])(?:曜日?)?[)）]))?/gu)) {
    const day = Number(m[2] ?? m[3]);
    const weekday = m[4] ? DAY_ZH[m[4]] : m[5] && /[（(]/u.test(m[0]) ? DAY_JA[m[5]] : undefined;
    push(dated(today, Number(m[1]), day), m.index ?? 0, m[0], weekday);
  }
  // Sat, Nov 21 / Saturday Nov 21 / Nov 21 (Sat)
  for (const m of text.matchAll(/\b(?:(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\b\.?,?\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?\s+(\d{1,2})\b(?:\s*\(\s*(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\b\.?\s*\))?/giu)) {
    const named = m[1] ?? m[4];
    push(dated(today, MONTHS_EN.indexOf(m[2].toLowerCase()) + 1, Number(m[3])), m.index ?? 0, m[0], named ? DAY_EN.indexOf(named.slice(0, 3).toLowerCase()) : undefined);
  }
  return found.sort((a, b) => a.at - b.at);
}

/** 1. A weekday written next to a date that is not that date's weekday. */
export function weekdayIssues(text: string, today: string): string[] {
  const issues: string[] = [];
  for (const item of datesIn(text, today)) {
    if (item.weekday === undefined) continue;
    const real = new Date(`${item.day}T00:00:00Z`).getUTCDay();
    if (real !== item.weekday) issues.push(`"${item.written.trim()}": ${item.day} is a ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][real]} (${NAME_ZH[real]})`);
  }
  return issues;
}
