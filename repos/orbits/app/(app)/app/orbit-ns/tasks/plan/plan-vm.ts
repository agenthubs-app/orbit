// Task › プラン · 新风格（NSW4-E part 2）的视图数据与文字。界面只画这里给的东西；live（plan-live.ts）与设计稿示例数据
// （shared/mock/ns-design/tasks-plan.ts）都产出同一个 NsPlanVM，所以同一份 DOM 既过像素门禁也接真实数据。
// 字段来源（AI 可填 · 计划页规则：骨架固定、随目标自适应；缺的不编造）：
//   進み具合     = PlanV2Detail.score（系统算）+ content.steps[当前]（AI 写的 title / doneCriteria）；条 = skipped / talked 占满分的比例
//   先做的 3 件  = PlanV2Detail.home.actions（v3 计划才有；AI 从系统候选挑 ≤3；没有 = 不画这张卡）；活动日期 = recommendedEvents 里同一场
//   知り合いたい人 = content.personTypes（AI 写名字 / 役割×状況，人数与配点用户确定）+ score.segments（系统算的得分）+ home.seats（计过分的人）
//   判断待ち     = PlanV2Detail.pending（memo 计分提议 / 候补）+ stepSuggestions（系统规则）；空 = 一行 + 淡色サンプル + スコアのしくみ
import type { NsMsg, NsText } from "../../ns-text";
import type { NsTasksVM } from "../tasks-vm";

export type NsPlanSeat = "f" | "k" | "o";
export type NsPlanLead = { kind: "av"; t: string; seed?: string | null } | { kind: "date"; m: NsMsg; d: string } | { kind: "lt"; letter: string };

export interface NsPlanPrep {
  name: string;
  sub: string;
  rows: { label: NsText; value: string; note?: NsMsg }[];
  hook: { label: string; reason: string };
  draft: { text: string; marks: readonly { start: number; end: number }[] };
  contactId: string | null;
  actionKey: string;
}
export interface NsPlanAction {
  /** Board-specific mobile label for a demonstration action. */
  mobileTag?: NsText;
  key: string;
  kind: "contact" | "event" | "intro";
  lead: NsPlanLead;
  title: string;
  sub: NsMsg;
  /** 手机副行（设计稿手机与电脑同句）。 */
  prep: NsPlanPrep | null;
  /** 活动的「このイベントの準備」去处（库内活动 /app/events/<id>/prep）；没有 = 不画按钮。 */
  eventHref: string | null;
}
export interface NsPlanTypeRow {
  itemId: string | null;
  letter: string;
  name: string;
  sub: NsMsg;
  seats: string;
  seatsText: NsMsg;
  allocation: number;
  earned: number;
}
export interface NsPlanDecision {
  id: string;
  kind: "candidate" | "memo" | "step";
  icon: string;
  src: NsMsg;
  title: NsMsg;
  sub: NsMsg;
  /** The mobile board joins source and rationale into one translated sentence. */
  mobileSub?: NsMsg;
  no: NsText;
  yes: NsText;
  /** 候补：「候補にする」去类型页。 */
  href?: string | null;
  manualQuestions?: readonly string[] | null;
  stepKey?: string;
}
export interface NsPlanGoalItem { planId: string; goal: string; total: number; current: boolean }
export interface NsPlanAward { key: string; label: string; who: NsMsg; points: NsMsg; at: string }

export interface NsPlanBody {
  planId: string;
  revision: number;
  goal: string;
  /** Full board sentence for the design fixture; live goals use goalSel. */
  goalSelector?: NsMsg;
  goalKind: string;
  goalIndex: number;
  goalCount: number;
  score: number;
  total: number;
  todayDelta: number;
  /** 今天刚确定（分数 0）：pill「今日確定」。 */
  fresh: boolean;
  stepIndex: number;
  stepCount: number;
  stepTitle: string;
  criteria: string;
  bar: { k: number; t: number };
  history: NsPlanAward[];
  actionsState: "ready" | "pending" | "failed" | "none";
  actions: NsPlanAction[];
  /** 「人脈にまだ合う人がいません…」横幅（先做的事里没有人脉里的人）。 */
  noPeople: boolean;
  types: NsPlanTypeRow[];
  found: number;
  need: number;
  decisions: NsPlanDecision[];
  goals: { active: NsPlanGoalItem[]; achieved: NsPlanGoalItem[] };
  quota: { reviewLeft: number; reviewLimit: number; activeGoals: number; activeLimit: number; manual: boolean };
  /** 「目標を達成した」：話した人（目标列表的 talkedPeople；读不到 = null 不写）与开始日。 */
  talkedPeople: number | null;
  /** 设计稿示例：达成弹窗里的分数（稿内页身 52、弹窗 82）；live 不给 = score。 */
  achieveScore?: number;
  startsOn: string;
  /** 「方案を見直す」：前回の確定（日期）与之后的记录。 */
  confirmedOn: string | null;
  since: { talked: number; events: number; steps: number } | null;
  goalNote: string | null;
}

export interface NsPlanVM {
  side: Pick<NsTasksVM, "head" | "openTotal"> | null;
  designOnly: boolean;
  state: "loading" | "error" | "none" | "plan";
  /** プラン · まだない：注册时的目标（profile.relationshipGoal）、本月还能建几个目标、同时进行上限。 */
  none: { savedGoal: string | null; newGoalsLeft: number | null; activeLimit: number } | null;
  plan: NsPlanBody | null;
  /** 设计稿示例的「现在」（见直し的周数、恢复日按这个算）；live 不给 = 浏览器现在。 */
  now?: string;
  /** 设计稿示例：以前のプラン 行（读到 /legacy 才画）。 */
  legacy?: boolean;
}

export type NsPlanOverlay = "prep" | "switch" | "edit" | "review" | "used" | "achieve" | "history" | null;

// ——— 文字（ja = 设计稿原文；zh / en = kit/i18n/task-detail-new-style.json，旧句取 copy/plan.ts）———
export const PX = {
  progress: { ja: "進み具合", zh: "进度", en: "Progress" },
  history: { ja: "加点の履歴", zh: "加分记录", en: "Points history" },
  of100: { ja: "/ {n} 点", zh: "/ {n} 分", en: "/ {n} pts" },
  confirmedToday: { ja: "今日確定", zh: "今天确定", en: "Confirmed today" },
  todayUp: { ja: "今日 +{n}", zh: "今天 +{n}", en: "Today +{n}" },
  todayDown: { ja: "今日 −{n}", zh: "今天 −{n}", en: "Today −{n}" },
  stepOf: { ja: "Step {n} / {m} · {title}", zh: "Step {n} / {m} · {title}", en: "Step {n} / {m} · {title}" },
  criteria: { ja: "完了の目安：{c}", zh: "完成标准：{c}", en: "Done when: {c}" },
  first3: { ja: "まずはこの 3 件から", zh: "先从这 3 项开始", en: "Start with these 3" },
  stepShort: { ja: "Step {n} · {title}", zh: "Step {n} · {title}", en: "Step {n} · {title}" },
  early: { ja: "Step {n} · 先にやってもよい", zh: "Step {n} · 可以提前做", en: "Step {n} · OK to do early" },
  tagContact: { ja: "連絡", zh: "联系", en: "Contact" },
  tagEvent: { ja: "参加", zh: "参加", en: "Attend" },
  tagIntro: { ja: "紹介", zh: "引荐", en: "Intro" },
  prepBtn: { ja: "連絡の準備", zh: "准备联系", en: "Prepare to reach out" },
  eventPrep: { ja: "このイベントの準備", zh: "准备这场活动", en: "Prepare for this event" },
  prepShort: { ja: "準備", zh: "准备", en: "Prep" },
  draftShort: { ja: "下書き", zh: "草稿", en: "Draft" },
  introDraft: { ja: "依頼文を下書き", zh: "写请求草稿", en: "Draft a request" },
  noPeople: { ja: "人脈にまだ合う人がいません。下の「知り合いたい人」から始めましょう。", zh: "人脉里还没有合适的人，先从下面的「想认识的人」开始。", en: "No one in your network fits yet. Start with \"People to meet\" below." },
  homePending: { ja: "先にやることをまとめています…", zh: "正在整理要先做的事…", en: "Putting together what to do first…" },
  homeFailed: { ja: "先にやることを作れませんでした。下の「知り合いたい人」から始められます。", zh: "没能生成要先做的事。可以从下面的「想认识的人」开始。", en: "Couldn't put together what to do first. You can start from \"People to meet\" below." },
  people: { ja: "知り合いたい人", zh: "想认识的人", en: "People to meet" },
  inNetwork: { ja: "人脈にいる {n} / {m} 人", zh: "人脉中有 {n} / {m} 人", en: "In network {n} / {m}" },
  colType: { ja: "タイプ · 役割 × 状況", zh: "类型 · 角色 × 情况", en: "Type · Role × Situation" },
  colIn: { ja: "人脈にいる", zh: "人脉中有", en: "In network" },
  colPts: { ja: "配点", zh: "分值", en: "Points", enShort: "Pts" },
  details: { ja: "詳細", zh: "详情", en: "Details" },
  seatsN: { ja: "{n} / {m} 人 · 1人 {p}点", zh: "{n} / {m} 人 · 每人 {p} 分", en: "{n} / {m} · {p} pts each" },
  skippedFull: { ja: "習熟済み · スキップ（満額）", zh: "已熟悉 · 跳过（满分）", en: "Known · Skipped (full points)" },
  alloc: { ja: "配点 {n}", zh: "分值 {n}", en: "{n} pts" },
  pts: { ja: "{n} 点", zh: "{n} 分", en: "{n} pts", enShort: "{n}" },
  decisions: { ja: "あなたの判断待ち", zh: "等你决定", en: "Needs your decision" },
  noPointsYet: { ja: "選ぶまで点は入りません", zh: "选定前不计分", en: "No points until you pick" },
  noDecisions: { ja: "判断待ちはありません · 面談メモを書くと、ここで加点を確認します", zh: "没有待决定的事项 · 写了面谈笔记后，会在这里确认加分", en: "Nothing to decide · Write meeting notes and you'll confirm points here" },
  noDecisionsM: { ja: "判断待ちはありません · 面談メモを書くと、ここで加点を確認します", zh: "没有待决定的事项 · 写了面谈笔记后，会在这里确认加分", en: "Nothing to decide · Write meeting notes and you'll confirm points here" },
  sample: { ja: "サンプル", zh: "示例", en: "Sample" },
  sampleMemoSrc: { ja: "面談メモ", zh: "面谈笔记", en: "Meeting notes" },
  sampleMemo: { ja: "高橋さんとの面談で 3 問中 2 問を話せた", zh: "和高橋面谈时聊到了 3 个问题中的 2 个", en: "Covered 2 of 3 questions with Takahashi" },
  plusPts: { ja: "+{n} 点", zh: "+{n} 分", en: "+{n} pts" },
  how: { ja: "スコアのしくみ", zh: "得分的规则", en: "How the score works" },
  how1: { ja: "話した人で加点", zh: "按聊过的人加分", en: "Points for people you talk to" },
  how1s: { ja: " · 面談の記録か「オフラインで話した」の自己申告", zh: " · 面谈记录，或自报「线下聊过」", en: " · A meeting record or a self-reported offline talk" },
  how2: { ja: "タイプごとに目標人数", zh: "每种类型有目标人数", en: "A target count per type" },
  how2s: { ja: " · 超えた分は半分ずつ、上限なしで加算", zh: " · 超出部分按一半计分，不设上限", en: " · Extra people count half, no cap" },
  how3: { ja: "詳しい分野はスキップ", zh: "熟悉的领域可以跳过", en: "Skip areas you know well" },
  how3s: { ja: " · 満点として斜線で表示。いつでも取り消せます", zh: " · 按满分计，用斜线显示，随时可撤销", en: " · Counts as full points, shown struck through. Undo anytime" },
  disclaimer: { ja: "Orbit は目標の達成を保証しません。このタイプの目標が一般にどう進むかと、各ステップで話すとよい人を示します。", zh: "Orbit 不保证目标一定达成。它会说明这类目标通常如何推进，以及每一步适合找谁聊。", en: "Orbit does not promise you will reach the goal. It shows how goals like this usually go and who is worth talking to at each step." },
  remove: { ja: "外す", zh: "移除", en: "Remove" },
  shortlist: { ja: "候補にする", zh: "设为候选", en: "Shortlist" },
  noAward: { ja: "加点しない", zh: "不加分", en: "Don't add" },
  award: { ja: "加点する", zh: "加分", en: "Add points" },
  notYet: { ja: "まだ", zh: "还没", en: "Not yet" },
  done: { ja: "完了", zh: "完成", en: "Done" },
  srcCandidate: { ja: "人脈 · {d}", zh: "人脉 · {d}", en: "Network · {d}" },
  srcMemo: { ja: "面談メモ · {d}", zh: "面谈笔记 · {d}", en: "Meeting notes · {d}" },
  srcStep: { ja: "Step {n} の目安", zh: "Step {n} 标准", en: "Step {n} target" },
  candTitle: { ja: "{name}さんを「{type}」の候補にする", zh: "把{name}设为「{type}」候选", en: "Make {name} a \"{type}\" candidate" },
  memoTitle: { ja: "{name}さんとの面談で 3 問中 {n} 問を話せた", zh: "和{name}面谈时聊到了 3 个问题中的 {n} 个", en: "Covered {n} of 3 questions with {name}" },
  memoTitleBare: { ja: "面談で 3 問中 {n} 問を話せた", zh: "面谈时聊到了 3 个问题中的 {n} 个", en: "Covered {n} of 3 questions in a meeting" },
  memoManual: { ja: "面談メモ：話せた問を 2 つ以上選んでください", zh: "面谈笔记：请选出聊到的 2 个以上问题", en: "Meeting notes: pick 2 or more questions you covered" },
  stepTitle: { ja: "「{title}」を完了にする", zh: "把「{title}」标为完成", en: "Mark \"{title}\" as done" },
  goalSel: { ja: "目標 {n} / {m}：{goal}", zh: "目标 {n} / {m}：{goal}", en: "Goal {n} / {m}: {goal}" },
  // まだない
  noneTitle: { ja: "プランはまだありません", zh: "还没有计划", en: "No Plan yet" },
  noneBody: { ja: "登録時の目標「{goal}」から、話すべき人のタイプと進め方を一緒に作ります。", zh: "从注册时的目标「{goal}」出发，一起定出该聊的人的类型和推进方式。", en: "Starting from your sign-up goal \"{goal}\", we'll work out who to talk to and how to proceed." },
  noneBodyBare: { ja: "目標から、話すべき人のタイプと進め方を一緒に作ります。", zh: "从你的目标出发，一起定出该聊的人的类型和推进方式。", en: "From your goal, we'll work out who to talk to and how to proceed." },
  make: { ja: "プランをつくる", zh: "制定计划", en: "Create plan" },
  sampleHead: { ja: "確定すると、ここに進み具合が出ます", zh: "确定后，这里会显示进度", en: "Progress shows here once you confirm" },
  typesHow: { ja: "人物タイプは、こう具体的になります", zh: "人物类型会具体成这样", en: "Person types get this specific" },
  typesEx: { ja: "例 · 資金調達", zh: "示例 · 融资", en: "Example · Fundraising" },
  typesNote: { ja: "肩書きではなく「役割 × 状況」で示します · 話した人のタイプで加点 · 満点 100 · 上限なし", zh: "不看头衔，用「角色 × 情况」描述 · 按聊过的人的类型加分 · 满分 100 · 不封顶", en: "Role × situation, not job titles · Points by type of person you talk to · 100 is full · No cap" },
  flow: { ja: "このあとの流れ", zh: "接下来的流程", en: "What happens next" },
  flowLimits: { ja: "回数の上限つき", zh: "有次数上限", en: "With set limits" },
  month: { ja: "今月の上限", zh: "本月上限", en: "This month's limit" },
  newLeft: { ja: "新しい目標：今月あと {n} 件", zh: "新目标：本月还能建 {n} 个", en: "New goals: {n} left this month" },
  activeLimit: { ja: "同時に進められる目標は {n} つまでです。", zh: "最多同时推进 {n} 个目标。", en: "Up to {n} goals can be active at once." },
  loadFailed: { ja: "プランを読み込めませんでした", zh: "没能读取计划", en: "Couldn't load the plan" },
  retry: { ja: "再読み込み", zh: "重新加载", en: "Reload" },
} satisfies Record<string, NsText>;

/** まだない 的示例人物类型（设计稿原文 = 产品 sampleTitle 示例，界面文字）。 */
export const PX_SAMPLE_TYPES: [string, NsText, NsText][] = [
  ["A", { ja: "シリーズA のリードを取れる VC のパートナー", zh: "能领投 A 轮的 VC 合伙人", en: "A VC partner who can lead a Series A" }, { ja: "人脈の候補 · 会える活動 · 紹介ルート", zh: "人脉候选 · 可见面的活动 · 引荐路径", en: "From network · Events · Intros" }],
  ["B", { ja: "自分で事業を売却し、いまは同じ分野の創業者に出資しているエンジェル", zh: "自己卖过公司、现在投资同领域创始人的天使", en: "An angel who sold a company and now backs founders in the same field" }, { ja: "人脈の候補 · 会える活動", zh: "人脉候选 · 可见面的活动", en: "From network · Events" }],
  ["C", { ja: "製造業 DX に出資している、事業会社 CVC の投資担当", zh: "投资制造业 DX 的企业 CVC 投资负责人", en: "A corporate VC investor backing manufacturing DX" }, { ja: "人脈の候補 · 紹介ルート", zh: "人脉候选 · 引荐路径", en: "From network · Intros" }],
];
export const PX_SAMPLE_STEP: NsText = { ja: "Step 2 / 3 · 投資家と会う", zh: "Step 2 / 3 · 见投资人", en: "Step 2 / 3 · Meet investors" };
export const PX_SAMPLE_CRIT: NsText = { ja: "完了の目安：リード候補 2 社と条件の話ができた", zh: "完成标准：和 2 家领投候选谈到条款", en: "Done when: you've discussed terms with 2 possible leads" };
export const PX_FLOW: [NsText, NsText][] = [
  [{ ja: "背景の確認", zh: "确认背景", en: "Background" }, { ja: "わたし · チーム · 目的を AI がまとめて下書き → 順に確認", zh: "AI 一次写好 我 · 团队 · 目的 → 依次确认", en: "AI drafts you · team · purpose at once → confirm in order" }],
  [{ ja: "質問 5つまで", zh: "最多 5 个问题", en: "Up to 5 questions" }, { ja: "背景でわからないことだけ、一度に聞きます", zh: "只问背景里不清楚的，一次问完", en: "Only what the background leaves open, all at once" }],
  [{ ja: "AI の初版", zh: "AI 初稿", en: "AI first draft" }, { ja: "ステップ · 話すべき人のタイプ · 業界の現状", zh: "步骤 · 该聊的人的类型 · 行业现状", en: "Steps · types of people to talk to · industry facts" }],
  [{ ja: "AI 修正 3回まで", zh: "AI 修改最多 3 次", en: "Up to 3 AI revisions" }, { ja: "変更点だけを表示 · 変更なしも 1回", zh: "只显示改动 · 没改也算 1 次", en: "Only the changes · No change still counts" }],
  [{ ja: "人数と配点を調整", zh: "调整人数和分值", en: "Adjust people and points" }, { ja: "合計 100 にして確定", zh: "凑满 100 分后确定", en: "Confirm once it totals 100" }],
];
/** 手机类型方块的图标（设计稿 LTI：A 钱包 / B 公文包 / C 大楼 / D 灯泡 / E 图表），按方案顺序轮转。 */
export const PX_TYPE_ICONS = ["wallet", "brief", "building", "bulb", "chart"] as const;
export const typeIcon = (letter: string) => PX_TYPE_ICONS[Math.max(0, letter.charCodeAt(0) - 65) % PX_TYPE_ICONS.length]!;
/** 「12月」类月份字（日期方块）。 */
export const monthText = (m: number): NsMsg => ({ t: { ja: "{m}月", zh: "{m}月", en: "{mn}" }, p: { m, mn: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1] ?? "" } });
