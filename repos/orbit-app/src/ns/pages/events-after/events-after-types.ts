// 会後 · ふりかえり（NSW4-D）的视图数据。界面文字 = string，数据 = string。
export type NsAfterFixtureVariant = "few" | "empty" | "many" | "draft";
/** few = 少量（会った人 + まとめ + 次の一手 + 右栏 まとめて追加 / 名刺・メモ）；many = 大量（次の一手带搜索 / 页签 / 翻页，右栏 まとめ）；empty = 空。 */
export type NsAfterLayout = "few" | "many" | "empty";
export interface NsAfterKpi {
  l: string;
  n: number;
  u: string;
  avs?: {
    a: string;
    seed: string | null;
  }[];
  pb?: number;
  pips?: {
    n: number;
    on: number;
  };
}
export interface NsAfterMet {
  /** Preserve the API identity, including met people outside nextSteps. */
  id?: string;
  a: string;
  seed: string | null;
  name: string;
  sub: string;
  st: "added" | "in" | "add" | null;
}
export interface NsAfterGroup {
  no?: string;
  title?: string;
  sub?: string;
  people: NsAfterMet[];
}
export interface NsAfterStep {
  id: string;
  a: string;
  seed: string | null;
  name: string;
  sub: string;
  subM: string;
  checked: boolean;
  /** 作成済み 后面的那个词（お礼 / 资料の送付…）；null = 还没有下书き。 */
  draft: string | null;
  date: string;
  /** YYYY-MM-DD（确定时原样送回）。 */
  followupDate: string;
  plan: string | null;
  planKey: string | null;
}
export interface NsAfterDraft {
  /** Only use the AI caption when the server identifies this answer as AI. */
  ai?: boolean;
  stepId: string;
  a: string;
  seed: string | null;
  name: string;
  sub: string;
  to: string | null;
  subject: string;
  body: string;
  basis: string | null;
}
export interface NsAfterVM {
  eventId: string;
  backLabel: string;
  sub: string;
  layout: NsAfterLayout;
  kpis: NsAfterKpi[];
  met: NsAfterGroup[];
  summary: {
    text: string;
    label: string;
    basis: string | null;
    editable: boolean;
  } | null;
  steps: NsAfterStep[];
  /** 大量：搜索 / 页签计数 / 翻页（电脑每页 8 条，手机前 8 条 + 滑动）。 */
  tabs: {
    all: number;
    checked: number;
    notDrafted: number;
  } | null;
  /** まとめて人脈に追加（E4 后端待授权：只在示例数据里画）。 */
  bulk: number | null;
  /** 名刺・メモから追加：录音（没有语音笔记功能 → 真实数据不画）。 */
  voice: boolean;
  /** 「下書きを作成」（要调 AI 写草稿 → 真实数据不画）。 */
  makeDraft: boolean;
  event: {
    cover: string | null;
    title: string;
    sub: string;
  };
  confirmed: boolean;
  draftOpen: NsAfterDraft | null;
  drafts: NsAfterDraft[];
}
