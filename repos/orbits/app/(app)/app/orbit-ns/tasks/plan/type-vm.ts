// プラン › タイプ詳細 · 新风格（NSW4-E part 2）的视图数据与文字。live（type-live.ts）与示例数据（shared/mock/ns-design/tasks-plan-type.ts）产出同一个 NsPlanTypeVM。
// 字段来源（缺的不编造）：页头 = PlanPersonTypeDetail（letter / shortLabel / roleSituation / allocation / targetCount / unitPoints / earned / metCount，系统算）；
//   なぜこの人か = detail.why（AI）；候補 = detail.candidates（系统 + AI 推薦度）；会える活動 = detail.events（系统）；紹介ルート = detail.introRoutes；
//   聞くこと = detail.questions（AI 3 問）；話した人 = detail.talked；人物像 / 開口一番 / 見分け方 = persona / opener / recognizeHints（AI，空 = 不画那张卡）。
import type { NsMsg, NsText } from "../../ns-text";

export interface NsPlanCand { contactId: string; initial: string; name: string; company: string; tag: "goal" | "plain"; tagText: NsText; why: string; lastIcon: string; lastLabel: NsMsg; lastDate: string; talked: boolean; isOrbitUser: boolean }
export interface NsPlanEventRow { eventId: string; m: NsMsg; d: string; title: string; where: NsMsg; whereM: NsMsg; tag: "goal" | "ask" | "plain"; tagText: NsText; why: string; day: NsMsg; time: NsMsg; href: string | null }
export interface NsPlanRoute { contactId: string; initial: string; name: string; why: string }
export interface NsPlanTalked { key: string; initial: string; name: string | null; kind: NsText; at: string; seed: string | null }

export interface NsPlanTypeVM {
  /** Mobile board uses a distinct full sentence from the desktop header. */
  mobileSubtitle?: NsMsg;
  planId: string;
  itemId: string;
  letter: string;
  name: string;
  stepN: number | null;
  role: string;
  per: number;
  earned: number;
  allocation: number;
  met: number;
  target: number;
  seats: string;
  skipped: boolean;
  next: number;
  why: string;
  whyBasis: { label: NsMsg; refs: string[] } | null;
  candidates: NsPlanCand[];
  events: NsPlanEventRow[];
  eventPer: number;
  routes: NsPlanRoute[];
  questions: string[];
  talked: NsPlanTalked[];
  persona: string | null;
  opener: string | null;
  openerWhy: string | null;
  hints: { label: NsMsg | null; value: string }[];
  designOnly: boolean;
}
export type NsPlanTypeOverlay = "record" | "propose" | "skip" | null;

export const TX = {
  back: { ja: "プラン", zh: "计划", en: "Plan" },
  typeSub: { ja: "タイプ {l} · 役割 × 状況 · {role}", zh: "类型 {l} · 角色 × 情况 · {role}", en: "Type {l} · Role × Situation · {role}" },
  typeSubM: { ja: "タイプ {l} · 役割 × 状況 · {role} · 1人あたり {p} 点", zh: "类型 {l} · 角色 × 情况 · {role} · 每人 {p} 分", en: "Type {l} · Role × Situation · {role} · {p} pts each" },
  talkedOffline: { ja: "オフラインで話した", zh: "线下聊过", en: "Talked offline" },
  earned: { ja: "獲得", zh: "已得", en: "Earned" },
  ofPts: { ja: "/ {n} 点", zh: "/ {n} 分", en: "/ {n} pts" },
  people: { ja: "話した人", zh: "聊过的人", en: "People talked to" },
  ofPeople: { ja: "/ {n} 人", zh: "/ {n} 人", en: "/ {n} people" },
  per: { ja: "1人あたり", zh: "每人", en: "Per person" },
  pt: { ja: "点", zh: "分", en: "pts", enShort: "" },
  cands: { ja: "人脈の候補", zh: "人脉中的候选", en: "In your network" },
  nin: { ja: "人", zh: "人", en: " people", enShort: " people" },
  events: { ja: "会える活動", zh: "能见到的活动", en: "Events to meet" },
  ken: { ja: "件", zh: "场", en: "" },
  why: { ja: "なぜこの人か", zh: "为什么是 TA", en: "Why this person" },
  candTitle: { ja: "あなたの人脈の候補", zh: "你人脉中的候选", en: "Candidates in your network" },
  byReco: { ja: "推薦度順", zh: "按推荐度", en: "By recommendation" },
  colName: { ja: "名前", zh: "姓名", en: "Name" },
  colWhy: { ja: "理由 · 切り出し方", zh: "理由 · 开场方式", en: "Reason · opener" },
  colLast: { ja: "最終接点", zh: "最近往来", en: "Last contact" },
  colPick: { ja: "候補にする", zh: "设为候选", en: "Shortlist" },
  reco: { ja: "おすすめ", zh: "推荐", en: "Recommended" },
  ok: { ja: "可", zh: "可", en: "OK" },
  cond: { ja: "条件付き", zh: "有条件", en: "Depends" },
  skipEv: { ja: "見送り", zh: "不推荐", en: "Skip" },
  talkedTag: { ja: "話した", zh: "已聊过", en: "Talked" },
  pick: { ja: "候補にする", zh: "设为候选", en: "Shortlist" },
  picked: { ja: "選択中", zh: "已选", en: "Picked" },
  nPicked: { ja: "{n} 人を選択中", zh: "已选 {n} 人", en: "{n} selected" },
  propose: { ja: "面談を提案", zh: "提议见面", en: "Suggest a meeting" },
  eventPlus: { ja: "参加でイベント枠 +{n}", zh: "参加可得活动分 +{n}", en: "Attending adds +{n} event points" },
  details: { ja: "詳細", zh: "详情", en: "Details" },
  routes: { ja: "紹介ルート", zh: "引荐路径", en: "Intro routes" },
  routesSub: { ja: "このタイプとつながっている人", zh: "和这类人有联系的人", en: "People connected to this type" },
  via: { ja: "{name}さん経由", zh: "经由{name}", en: "Via {name}" },
  introDraft: { ja: "依頼文を下書き", zh: "写请求草稿", en: "Draft a request" },
  introCopied: { ja: "依頼文をコピーしました", zh: "已复制请求草稿", en: "Request draft copied" },
  ask: { ja: "聞くこと", zh: "要问的", en: "What to ask" },
  talkedSub: { ja: "面談メモ · 自己申告", zh: "面谈笔记 · 自报", en: "Meeting notes · Self-reported" },
  noTalked: { ja: "まだ記録はありません", zh: "还没有记录", en: "No records yet" },
  judge: { ja: "話せたの判定", zh: "怎样算聊过", en: "What counts" },
  judge1: { ja: "3問のうち 2つ以上を聞けた面談メモがある", zh: "面谈笔记里问到了 3 个问题中的至少 2 个", en: "A meeting note shows you asked at least 2 of the 3 questions" },
  judge2: { ja: "{n}人目を超えた分は半分ずつ、上限なし", zh: "第 {n} 人以后按一半计分，不设上限", en: "Beyond the {n} person counts half, no cap" },
  judge3: { ja: "名前なしの自己申告は、目標の {n}人まで", zh: "不留名的自报最多计到目标的 {n} 人", en: "Unnamed self-reports count up to the target of {n}" },
  judge4: { ja: "同じ人は同じタイプで 1回だけ数えます", zh: "同一个人在同一类型里只算 1 次", en: "Each person counts once per type" },
  memo: { ja: "面談メモ", zh: "面谈笔记", en: "Meeting notes" },
  self: { ja: "自己申告", zh: "自报", en: "Self-reported" },
  talkedKind: { ja: "話した", zh: "已聊过", en: "Talked" },
  skipKind: { ja: "スキップ", zh: "跳过", en: "Skip" },
  noName: { ja: "名前なし", zh: "不留名", en: "No name" },
  notIn: { ja: "人脈にまだいません", zh: "人脉中还没有这类人", en: "Not in your network yet" },
  notInSub: { ja: "どんな人か · 何から話すか · どこで会えるかをまとめました", zh: "整理了是什么样的人 · 从什么聊起 · 在哪能见到", en: "Who they are · how to open · where to meet them" },
  persona: { ja: "人物像", zh: "人物画像", en: "Who they are" },
  opener: { ja: "開口一番", zh: "开场白", en: "Opening line" },
  hints: { ja: "見分け方", zh: "怎么辨认", en: "How to spot them" },
  lastContact: { ja: "最終接点", zh: "最近往来", en: "Last contact" },
  none: { ja: "なし", zh: "无", en: "None" },
  knowWell: { ja: "この分野はもう詳しい", zh: "这个领域我已经很熟", en: "I already know this area" },
  unskip: { ja: "スキップを取り消す", zh: "取消跳过", en: "Undo skip" },
  skipTitle: { ja: "この分野をスキップしますか？", zh: "要跳过这个领域吗？", en: "Skip this area?" },
  skipBody: { ja: "「{name}」をスキップすると満点（{n}点）を記録します。あとで取り消せます。話した人の点とは分けて、斜線で表示します。", zh: "跳过「{name}」会按满分（{n} 分）记录，之后可撤销。与聊过的人的得分分开，用斜线显示。", en: "Skipping \"{name}\" records full points ({n}). You can undo it later. It's shown struck through, separate from points for people you talked to." },
  allocN: { ja: "配点 {n}", zh: "分值 {n}", en: "{n} pts" },
  skipGo: { ja: "スキップする", zh: "跳过", en: "Skip" },
  cancel: { ja: "キャンセル", zh: "取消", en: "Cancel" },
  recTitle: { ja: "話したことを記録", zh: "记录交流", en: "Log a conversation" },
  recHow: { ja: "記録のしかた", zh: "记录方式", en: "How to record" },
  recPerson: { ja: "話した人", zh: "聊过的人", en: "People talked to" },
  recName: { ja: "名前で記録", zh: "按名字记录", en: "By name" },
  recAnon: { ja: "名前なし", zh: "不留名", en: "No name" },
  recSearch: { ja: "人脈から探す", zh: "在人脉中查找", en: "Search your network" },
  recNameLabel: { ja: "名前", zh: "姓名", en: "Name" },
  recWhen: { ja: "いつ", zh: "时间", en: "When" },
  today: { ja: "今日", zh: "今天", en: "Today" },
  yesterday: { ja: "昨日", zh: "昨天", en: "Yesterday" },
  pickDate: { ja: "日付を選ぶ", zh: "选日期", en: "Pick a date" },
  reflect: { ja: "プランに反映：{type} +{n}", zh: "计入计划：{type} +{n}", en: "Added to plan: {type} +{n}" },
  reaches: { ja: "これで目標人数に届きます", zh: "这样就达到目标人数了", en: "This reaches the target number" },
  noPoints: { ja: "この記録では点は増えません", zh: "这次记录不加分", en: "This record adds no points" },
  onceRule: { ja: "同じ人は同じタイプで 1回だけ数えます", zh: "同一个人在同一类型里只算 1 次", en: "Each person counts once per type" },
  record: { ja: "記録する", zh: "记录", en: "Log" },
  stepPer: { ja: "Step {s} · 1人 {p}点", zh: "Step {s} · 每人 {p} 分", en: "Step {s} · {p} pts each" },
  perOnly: { ja: "1人 {p}点", zh: "每人 {p} 分", en: "{p} pts each" },
  propSub: { ja: "{type}の候補から", zh: "从{type}候选中选", en: "From {type} candidates" },
  pick3: { ja: "候補の日時を 3 つ選んでください。", zh: "请选 3 个候选时间。", en: "Pick 3 possible times." },
  slotDate: { ja: "候補 {n} · 日付", zh: "候选 {n} · 日期", en: "Option {n} · Date" },
  slotTime: { ja: "時間", zh: "时间", en: "Time" },
  draft: { ja: "下書き", zh: "草稿", en: "Draft" },
  subject: { ja: "件名", zh: "主题", en: "Subject" },
  body: { ja: "本文", zh: "正文", en: "Body" },
  copy: { ja: "コピー", zh: "复制", en: "Copy" },
  copied: { ja: "コピーしました", zh: "已复制", en: "Copied" },
  mail: { ja: "メールアプリで開く", zh: "用邮件应用打开", en: "Open in mail app" },
  awarded: { ja: "{n} 点を加えました", zh: "已加 {n} 分", en: "Added {n} pts" },
  notCounted: { ja: "記録しました（点は増えません）", zh: "已记录（不加分）", en: "Logged (no points added)" },
  skipped: { ja: "スキップしました", zh: "已跳过", en: "Skipped" },
  unskipped: { ja: "スキップを取り消しました", zh: "已取消跳过", en: "Skip undone" },
  undo: { ja: "元に戻す", zh: "撤销", en: "Undo" },
  failed: { ja: "保存できませんでした", zh: "没能保存", en: "Couldn't save" },
  loadFailed: { ja: "読み込めませんでした", zh: "没能读取", en: "Couldn't load" },
  retry: { ja: "再読み込み", zh: "重新加载", en: "Reload" },
  matches: { ja: "この人ですか？", zh: "是这个人吗？", en: "Is this the person?" },
} satisfies Record<string, NsText>;

/** Numeric parameter in Japanese/Chinese; grammatical ordinal in English. */
export function personOrdinal(n: number) {
  const suffix = { one: "st", two: "nd", few: "rd", other: "th", zero: "th", many: "th" }[new Intl.PluralRules("en", { type: "ordinal" }).select(n)];
  return { ja: String(n), zh: String(n), en: `${n}${suffix}` };
}
