// 12-06 · 会った人を人脈に追加（events-detail 手机稿 #51–#55）的数据口径，与 Web after-add.tsx 一致：
//   卡里 = 会場の記録接口（GET /api/events/[id]/attendees/record?context=1）的 recommendations / rounds / recordRoster.context；
//   没有推荐 = 同じテーブル（rounds 的 tablemates）；「参加者から選ぶ」= 同一接口的服务端分页（q / shared / wanted / industry），
//   おすすめ / 選択中 两个筛选在本机过滤（服务端没有这两个参数，同 Web）。
// 写入：逐个调用 POST /api/contact-drafts/event-attendees/import（不另造写入路径）。
import type { RecordResponse, RecordRoster } from "../events-venue-record/ns-events-venue-record-model";

export type NsAddTag = "rec" | "wanted" | "same";
export interface NsAddPerson {
  id: string;
  a: string;
  seed: string | null;
  name: string;
  /** 手机只写会社（没有 = 役職）。 */
  subM: string;
  /** 推荐理由（recommendations[].why）。 */
  why: string;
  tags: NsAddTag[];
  industry: string | null;
  known: boolean;
  contactId: string | null;
}
export interface NsAddDone {
  n: number;
  people: NsAddPerson[];
  failed: NsAddPerson[];
}
export type NsAddChip = "rec" | "same" | "wanted" | "sel";
export interface NsAfterAdd {
  /** recs = 当天推荐；same = 同じテーブル（没有推荐时）。 */
  source: "recs" | "same";
  list: NsAddPerson[];
  /** 参加者（本人除外）人数。 */
  total: number;
  counts: { rec: number; same: number; wanted: number };
  /** 業界 选项（服务端算）；null = 不画「業界」组。 */
  industries: { label: string; n: number }[] | null;
  /** 还不在人脈的推荐（入口卡 / 会場の記録 横幅）。 */
  pending: NsAddPerson[];
  /** 示例数据（门禁）：整页名单、打开哪一屏、默认勾几人、完成态、絞り込み 面板里预选。 */
  fixture?: {
    pool: NsAddPerson[];
    open?: "pick" | "filters";
    selected?: number;
    done?: { n: number; people: NsAddPerson[] };
    staged?: { chips: NsAddChip[]; industries: string[]; count: number };
  };
}
export const ADD_TAG_ORDER: NsAddTag[] = ["rec", "wanted", "same"];
/** 手机最多 2 个事实标签（顺序 おすすめ → 会いたい人 → 同席）。 */
export const mobileTags = (p: NsAddPerson): NsAddTag[] =>
  ADD_TAG_ORDER.filter((k) => p.tags.includes(k)).slice(0, 2);

type RosterPerson = RecordRoster["context"][number];
function personOf(p: RosterPerson, sharedIds: ReadonlySet<string>, why = "", recommended = p.recommended): NsAddPerson {
  const tags: NsAddTag[] = [];
  if (recommended) tags.push("rec");
  if (p.wanted) tags.push("wanted");
  if (sharedIds.has(p.attendeeId) || p.shared) tags.push("same");
  return {
    id: p.attendeeId,
    a: p.initial,
    seed: p.contactId ?? `event-attendee:${p.attendeeId}`,
    name: p.name,
    subM: p.org ?? p.role ?? "",
    why,
    tags,
    industry: p.industry ?? null,
    known: Boolean(p.contactId) || p.relation === "known" || p.relation === "exchanged",
    contactId: p.contactId ?? null,
  };
}
/** 名单接口的一页（参加者から選ぶ）。 */
export function rosterAddPerson(p: RosterPerson): NsAddPerson {
  return personOf(p, new Set());
}
/** 会場の記録 → 卡里的名单。没有 recordRoster（活动没结束 / 没报名）= null，卡不画。 */
export function afterAddFromRecord(data: RecordResponse): NsAfterAdd | null {
  const roster = data.recordRoster;
  if (!roster) return null;
  const ctx = new Map(roster.context.map((p) => [p.attendeeId, p]));
  const shared = new Set((data.rounds ?? []).flatMap((r) => r.tablemates.map((m) => m.attendeeId)));
  const recs = data.recommendations.flatMap((r) => {
    const p = ctx.get(r.attendeeId);
    return p ? [personOf(p, shared, r.why ?? "", true)] : [];
  });
  const mates = [...shared].flatMap((id) => {
    const p = ctx.get(id);
    return p ? [{ ...personOf(p, shared), tags: personOf(p, shared).tags.filter((k) => k !== "rec") }] : [];
  });
  const source = recs.length ? ("recs" as const) : ("same" as const);
  return {
    source,
    list: source === "recs" ? recs : mates,
    total: roster.attendeeTotal,
    counts: { rec: recs.length, same: roster.counts.met, wanted: roster.counts.wantedTotal },
    industries: roster.industries?.length ? roster.industries : null,
    pending: recs.filter((p) => !p.known),
  };
}
/** 卡是否要画：名单里还有不在人脈的人；没有推荐且没有同席 = 也画（一句 + 只留「参加者から選ぶ」）。 */
export const afterAddCardShows = (add: NsAfterAdd | null | undefined): boolean =>
  Boolean(add && (add.list.some((p) => !p.known) || (add.source === "same" && !add.list.length)));
/** 默认勾选：名单里不在人脈的人；示例数据可指定勾几个（从名单 + 参加者池里按顺序取）。 */
export function defaultSelection(add: NsAfterAdd): Map<string, NsAddPerson> {
  const fx = add.fixture;
  const on =
    fx?.selected !== undefined
      ? [...add.list, ...fx.pool].filter((p, i, all) => !p.known && all.findIndex((q) => q.id === p.id) === i).slice(0, fx.selected)
      : add.list.filter((p) => !p.known);
  return new Map(on.map((p) => [p.id, p]));
}
/** 本机筛选（おすすめ / 選択中 两个服务端没有的条件，以及示例数据）。 */
export function localAddFilter(
  people: readonly NsAddPerson[],
  chips: ReadonlySet<NsAddChip>,
  q: string,
  sel: ReadonlyMap<string, NsAddPerson>,
  industries: ReadonlySet<string> = new Set(),
): NsAddPerson[] {
  const needle = q.trim().normalize("NFKC").toLocaleLowerCase();
  return people.filter(
    (p) =>
      (!chips.has("rec") || p.tags.includes("rec")) &&
      (!chips.has("same") || p.tags.includes("same")) &&
      (!chips.has("wanted") || p.tags.includes("wanted")) &&
      (!chips.has("sel") || sel.has(p.id)) &&
      (!industries.size || (p.industry !== null && industries.has(p.industry))) &&
      (!needle || `${p.name} ${p.subM}`.normalize("NFKC").toLocaleLowerCase().includes(needle)),
  );
}
export const ADD_PAGE = 20;
/** 名单接口的查询串（服务端分页 20 / 批；industry 多选用换行连接，同 Web）。 */
export function addRosterQuery(chips: ReadonlySet<NsAddChip>, q: string, cursor: number, industries: ReadonlySet<string>, limit = ADD_PAGE): string {
  const params = new URLSearchParams({
    cursor: String(cursor),
    limit: String(limit),
    q: q.trim().slice(0, 200),
    shared: chips.has("same") ? "1" : "0",
    wanted: chips.has("wanted") ? "1" : "0",
    outside: "0",
  });
  if (industries.size) params.set("industry", [...industries].sort().join("\n"));
  return params.toString();
}
/** 本机筛选的条件（おすすめ / 選択中）有一个就整页在本机算，不请求服务端（同 Web）。 */
export const addFilterIsLocal = (chips: ReadonlySet<NsAddChip>): boolean => chips.has("rec") || chips.has("sel");
/** 完成态：把新加的人按卡里名单顺序排，再接在已加的人后面（去重）。 */
export function mergeDone(list: readonly NsAddPerson[], prev: readonly NsAddPerson[], ok: readonly NsAddPerson[]): NsAddPerson[] {
  const rank = new Map(list.map((p, i) => [p.id, i]));
  const all = [...new Map([...prev, ...ok].map((p) => [p.id, p])).values()];
  return all.sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6));
}
