// 人脈分析（/app/contacts/dashboard）与下钻名簿（/app/contacts/analysis/[dimension]/[bucketId]）· 新风格的视图数据（NSW4-B）。
// 设计稿：network-detail-new-style.html（电脑）A1–A6 / network-detail-mobile.html（手机）同名画板。
// 每个字段对应设计稿上的一处文字 / 数字；没有数据的块 = null（不画），来源对照见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10 NSW4-B。
// 界面文字 = NsText / NsMsg；数据（人名、公司、AI 句子、接口给的已按语言排好的字）= string。
// 设计稿示例数据在 shared/mock/ns-design/analysis.ts。
export type NsText = string | { ja: string; zh: string; en: string };
export type NsMsg = NsText | { t: string; p?: Record<string, string | number> };

export type NsAnalysisTab = "structure" | "opportunities" | "insight";
export type NsTierKey = "core" | "active" | "new" | "dormant";

/** 一根横条：电脑 .nw2-bar（業界：small = 占比或「プラン」标）/ 手机 .mw-hb。href = 点了去的名簿页（null = 不可点）。 */
export interface NsAnalysisBar {
  key: string;
  label: NsMsg;
  n: number;
  /** 未設定 / その他（rest）：淡色（电脑 bars 两种都淡、sbars 只淡 未設定；手机 hb 两种都淡） */
  kind: "unset" | "other" | null;
  /** プラン（或 求めている）需要的业界：主色 */
  plan: boolean;
  href: string | null;
}

/** 名单里的一人（下钻名簿 / 機会候选 / 休眠 / 一人ひとりの見立て 共用字段，各处只用到其中几项）。 */
export interface NsAnalysisPerson {
  id: string | null;
  initial: string;
  name: string;
  /** 「会社 · 役職」或只会社 */
  org: string;
  tag: NsText | null;
  tagKind: "goal" | "offer" | "todo" | "ask" | "plain";
  /** 关系档（コア / やりとりあり / 新しい / 休眠中，或旧段階 知り合い / 関係構築） */
  tier: NsMsg | null;
  /** 最終接点：图标 + 方式 + 时间 */
  touch: { icon: string; how: NsMsg; when: NsMsg } | null;
  /** 一句（候选理由 / プランとの関係 / 休眠天数） */
  line: NsMsg | null;
  /** 次の一手 */
  next: NsMsg | null;
  /** 休眠行：约定未完成 → 深色字 */
  strong?: boolean;
}

export interface NsAnalysisPaging { page: number; pages: number; from: number; to: number; total: number }

/** iOrbit の見立て（快照 diagnosis）。 */
export interface NsAnalysisAi {
  title: NsMsg;
  asOf: NsMsg;
  /** 段落；`**…**` = 粗体（纯数字 → .num） */
  paras: NsMsg[];
  evidence: { label: NsMsg; personId: string | null }[];
  foot: NsMsg | null;
  /** 見直す（重算，现有接口；按钮在快照可用时才出现） */
  canRecompute: boolean;
}

export interface NsAnalysisNeedRow { title: string; step: NsMsg | null; have: number; want: number }

/** 機会 · 每个必要人脉一张卡（电脑 .card + .nw2-cd 候选；手机 .mw-big + .mw-pips）。 */
export interface NsAnalysisOppCard {
  key: string;
  title: NsMsg;
  step: NsMsg | null;
  /** 1 / 3 人（有定额时）；没有定额的机会卡 = 只写人数 */
  have: number | null;
  want: number | null;
  count: number | null;
  body: NsMsg;
  sections: { title: NsMsg; rows: { person: NsAnalysisPerson; action: "intro" | "fit" | "draft" | "schedule" }[] }[];
  basis: NsMsg | null;
  /** 名簿页（机会卡有下钻） */
  href: string | null;
}

export interface NsAnalysisVM {
  state: "locked" | "open" | "error";
  /** 页名下一句（人数 · 更新日） */
  sub: NsMsg | null;
  /** 页签行右侧：プラン「…」に対して / 求めていること「…」と業界に対して */
  ctx: NsMsg | null;
  hasPlan: boolean;
  locked: { left: number; avatars: string[]; names: NsMsg | null } | null;
  /** 10–29 人：摘要带（構造 · 参考値 + 人数刻度） */
  reference: { say: NsMsg | null; total: number } | null;
  ai: NsAnalysisAi | null;
  /** 关系强度 4 档；delta（30 天变化）只有示例数据有 */
  tiers: { key: NsTierKey; n: number; pct: number; delta: string | null }[] | null;
  industry: { bars: NsAnalysisBar[]; hint: NsMsg; max: number; total: number; mode: "pct" | "plan" };
  /** 役職層 / 出会った場所（「地域」按用户 11-29 规则不出现） */
  seniority: { bars: NsAnalysisBar[]; max: number } | null;
  met: { bars: NsAnalysisBar[]; max: number } | null;
  /** 参考値页右侧「名簿」：未选时 3 行淡色サンプル + 一句 */
  sample: { initial: string; name: string; org: string }[] | null;
  /** プランに必要な人（有 プラン） */
  needs: { rows: NsAnalysisNeedRow[]; planHref: string | null; findHref: string | null } | null;
  /** あなたが求めている人（没有 プラン；只示例数据有） */
  seek: { rows: { icon: string; title: NsMsg; desc: NsMsg; n: number; ind: NsMsg; acc: boolean }[]; planHref: string | null; findHref: string | null } | null;
  observations: { text: NsMsg; basis: NsMsg }[];
  /** 機会 */
  opp: {
    cards: NsAnalysisOppCard[];
    todos: { text: NsMsg; sub: NsMsg | null }[];
    dormant: { total: number; people: NsAnalysisPerson[]; mobilePeople: NsAnalysisPerson[]; paging: NsAnalysisPaging; href: string | null } | null;
  };
  /** インサイト */
  insight: {
    list: { total: number; people: NsAnalysisPerson[]; mobilePeople: NsAnalysisPerson[]; paging: NsAnalysisPaging; sortLabel: NsMsg } | null;
    trends: NsAnalysisTrend[];
  };
}

export type NsAnalysisTrend =
  | { kind: "met"; title: NsMsg; text: NsMsg; rows: { label: NsMsg; pct: number; on: boolean }[]; basis: NsMsg; action: { label: NsMsg; href: string } | null }
  | { kind: "growth"; title: NsMsg; text: NsMsg | null; months: number[]; axis: [NsMsg, NsMsg]; basis: NsMsg };

/** 下钻名簿页。 */
export interface NsAnalysisDrillVM {
  title: NsMsg;
  sub: NsMsg | null;
  backHref: string;
  /** 页签 すべて / コア / … （只示例数据有；接口不能按档筛 → null） */
  tierTabs: NsMsg[] | null;
  /** 搜索框（只示例数据有；接口不支持搜索 → null） */
  search: NsMsg | null;
  sort: { label: NsMsg; value: string; options: { value: string; label: NsMsg }[] } | null;
  people: NsAnalysisPerson[];
  paging: NsAnalysisPaging;
  /** 右侧「この N人について」 */
  about: {
    title: NsMsg;
    stack: { color: string; pct: number; label: NsMsg; n: number }[];
    obs: { text: NsMsg; basis: NsMsg } | null;
    listHref: string | null;
    review: NsMsg | null;
  };
  /** 手机名单（滑到底一直往下加） */
  mobilePeople: NsAnalysisPerson[];
}
