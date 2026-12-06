// 会後 · ふりかえり（NSW4-D）的视图数据。界面文字 = NsMsg，数据 = string。
import type { NsMsg, NsText } from "../../ns-text";

export type NsAfterFixtureVariant = "few" | "empty" | "many" | "draft" | "add" | "pick" | "industry" | "norec" | "done";
/** few = 少量（会った人 + まとめ + 次の一手 + 右栏 人脈に追加 入口 / 名刺・メモ）；many = 大量（次の一手带搜索 / 页签 / 翻页，右栏 まとめ）；empty = 空。 */
export type NsAfterLayout = "few" | "many" | "empty";

export interface NsAfterKpi { l: NsMsg; n: number; u: NsMsg; avs?: { a: string; seed: string | null }[]; pb?: number; pips?: { n: number; on: number } }
export interface NsAfterMet { a: string; seed: string | null; name: string; sub: string; st: "added" | "in" | "add" | null }
export interface NsAfterGroup { no?: string; title?: string; sub?: string; people: NsAfterMet[] }
export interface NsAfterStep {
  id: string; a: string; seed: string | null; name: string; sub: string; subM: string;
  checked: boolean;
  /** 作成済み 后面的那个词（お礼 / 资料の送付…）；null = 还没有下书き。 */
  draft: string | NsText | null;
  date: string;
  /** YYYY-MM-DD（确定时原样送回）。 */
  followupDate: string;
  plan: string | null;
  planKey: string | null;
}
export interface NsAfterDraft { stepId: string; a: string; seed: string | null; name: string; sub: NsMsg; to: string | null; subject: string; body: string; basis: string | null }

export interface NsAfterVM {
  eventId: string;
  backLabel: string;
  sub: NsMsg;
  layout: NsAfterLayout;
  kpis: NsAfterKpi[];
  met: NsAfterGroup[];
  summary: { text: string; label: NsMsg; basis: string | null; editable: boolean } | null;
  steps: NsAfterStep[];
  /** 大量：搜索 / 页签计数 / 翻页（电脑每页 8 条，手机前 8 条 + 滑动）。 */
  tabs: { all: number; checked: number; notDrafted: number } | null;
  /** 12-06 会後に人脈へ追加（#43–#47 / 手机 #51–#55）：示例数据直接给；真实数据由 after-add-live 读会場の記録接口现算。 */
  add?: NsAfterAdd | null;
  /** 名刺・メモから追加：录音（没有语音笔记功能 → 真实数据不画）。 */
  voice: boolean;
  /** 「下書きを作成」（要调 AI 写草稿 → 真实数据不画）。 */
  makeDraft: boolean;
  event: { cover: string | null; title: string; sub: NsMsg };
  confirmed: boolean;
  draftOpen: NsAfterDraft | null;
  drafts: NsAfterDraft[];
}

/** 12-06 · 会った人を人脈に追加（events-detail 稿 #43–#47 / 手机 #51–#55）。 */
export type NsAddTag = "rec" | "wanted" | "same";
export interface NsAddPerson {
  id: string; a: string; seed: string | null; name: string;
  /** 电脑：会社 · 役職；手机：会社（没有 = 役職）。 */
  sub: string; subM: string;
  /** 推荐理由（recommendations[].why 原句；手机示例稿是短句）。 */
  why: string; whyM?: string;
  /** 行尾：Round n で同席 / テーブル X。 */
  where: NsMsg | null;
  tags: NsAddTag[]; tagsM?: NsAddTag[];
  industry: string | null;
  known: boolean;
  contactId?: string | null;
}
export interface NsAfterAddDone { n: number; people: NsAddPerson[] }
export interface NsAfterAdd {
  /** 卡里的名单：recs = 当天推荐；same = 同じテーブル（没有推荐时）。 */
  source: "recs" | "same";
  list: NsAddPerson[];
  /** 参加者（本人除外）人数。 */
  total: number;
  counts: { rec: number; same: number; wanted: number };
  /** 業界 选项（服务端算）；null = 不画「業界」。 */
  industries: { label: string; n: number }[] | null;
  /** 还不在人脈的推荐（右栏入口卡 / 会場の記録 横幅 / 首页横条用）。 */
  pending: NsAddPerson[];
  /** 示例数据：对话框 / 整页的名单、打开哪一屏、完成态。 */
  fixture?: { pool: NsAddPerson[]; open?: "pick" | "industry"; selected?: number; pages?: number; filter?: "same"; done?: NsAfterAddDone };
}
