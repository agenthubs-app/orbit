// はじめの 2 ステップ（NSW4-auth · auth-onboarding 稿 D / auth-host-mobile 稿 D）的界面文字。
// ja = 设计稿原文；zh / en 取 kit/i18n/auth-onboarding-new-style.json；设计稿没有、旧页面 start/ 已有的句子沿用旧页面的三语。
import type { NsText } from "../ns-ui";

export const SX = {
  home: { ja: "ホーム", zh: "首页", en: "Home" },
  title: { ja: "はじめの 2 ステップ", zh: "开始的 2 步", en: "Getting started · 2 steps" },
  progress: { ja: "{n} / 2 完了", zh: "已完成 {n} / 2", en: "{n} / 2 done" },
  either: { ja: "どちらからでも始められます。", zh: "先做哪一步都可以。", en: "Start with either one." },
  eitherM: { ja: "どちらからでも始められます", zh: "先做哪一步都可以", en: "Start with either one" },
  // 两张步骤卡（= 页签）
  stepContacts: { ja: "人脈", zh: "人脉", en: "Network" },
  stepPlan: { ja: "プラン", zh: "计划", en: "Plan" },
  contactsDone: { ja: "3 人確認済み", zh: "已确认 3 人", en: "3 confirmed" },
  contactsCount: { ja: "{n} / 3 人", zh: "{n} / 3 人", en: "{n} / 3 people" },
  optional: { ja: "任意", zh: "选填", en: "Optional" },
  planDone: { ja: "プラン完成", zh: "计划已生成", en: "Plan ready" },
  // 人脈 卡
  contactsTitle: { ja: "人脈を 3 人確認しましょう", zh: "确认 3 位联系人", en: "Confirm 3 contacts" },
  contactsSub: { ja: "名刺をスキャンするか、取り込んだ人を確認します。", zh: "扫描名片，或确认已导入的人。", en: "Scan cards, or confirm people you imported." },
  contactsSubM: { ja: "名刺をスキャンするか、取り込んだ人を確認します", zh: "扫描名片，或确认已导入的人", en: "Scan cards, or confirm people you imported" },
  confirmed: { ja: "確認済み", zh: "已确认", en: "Confirmed" },
  slot: { ja: "人脈 {n}", zh: "人脉 {n}", en: "Network {n}" },
  importContacts: { ja: "人脈を取り込む", zh: "导入人脉", en: "Import contacts" },
  scan: { ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" },
  // プラン 卡
  planTitle: { ja: "最初のプランをつくる", zh: "制定第一份计划", en: "Create your first plan" },
  planSub: { ja: "登録時の目標から、進め方を一緒に考えます。", zh: "从注册时填写的目标出发，一起想怎么推进。", en: "We'll work out the steps from the goal you set at sign-up." },
  planSubM: { ja: "登録時の目標から、進め方を一緒に考えます", zh: "从注册时填写的目标出发，一起想怎么推进", en: "We'll work out the steps from the goal you set at sign-up" },
  planReads: { ja: "プランに使う情報：目標 · 連絡先", zh: "计划用到的信息：目标 · 联系人", en: "Plan uses: goal · contacts" },
  signupGoal: { ja: "登録時の目標", zh: "注册时的目标", en: "Goal from sign-up" },
  noGoal: { ja: "まず目標を一文で書いてください。", zh: "还没有目标，先写一句再问。", en: "No goal yet — write one before asking." },
  planKind: { ja: "プランの種類", zh: "计划类型", en: "Plan type" },
  question: { ja: "質問", zh: "提问", en: "Question" },
  questionText: { ja: "目標と人脈をもとに、どのように進めればよいですか？", zh: "根据我的目标和人脉信息，我该如何实现目标？", en: "Based on my goal and my network, how should I achieve my goal?" },
  later: { ja: "あとで", zh: "稍后", en: "Later" },
  makePlan: { ja: "プランをつくる", zh: "制定计划", en: "Create plan" },
  opening: { ja: "開いています…", zh: "正在打开…", en: "Opening…" },
  planOpenFailed: { ja: "プランを開けませんでした。もう一度お試しください。", zh: "计划暂时无法打开，请重试。", en: "Couldn't open the plan. Please try again." },
  // 完了 / 読み込めない
  doneTitle: { ja: "2 ステップ完了", zh: "2 步已完成", en: "Both steps done" },
  doneSub: { ja: "人脈とプランに、あなたのデータが反映されました。", zh: "人脉和计划已换成你自己的数据。", en: "Your network and plan now use your own data." },
  goHome: { ja: "ホームへ", zh: "回首页", en: "Go home" },
  errTitle: { ja: "ガイドを読み込めません", zh: "引导暂时打不开", en: "The guide can't load right now" },
  errSub: { ja: "進捗を読み込めませんでした。変更は保存されていません。少し待ってから再試行してください。", zh: "没有读到你的进度，什么都没有改动。请稍后再试。", en: "We couldn't read your progress. Nothing was changed — please try again in a moment." },
  backHome: { ja: "ホームへ戻る", zh: "返回首页", en: "Back to home" },
  // 邮箱未验证提醒条（设计稿画在本页上方；见 NsStart 说明）
  vnUnverified: { ja: "メールアドレスが未確認です", zh: "邮箱还没有验证", en: "Your email is not verified" },
  vnSend: { ja: "確認メールを送る", zh: "发送验证邮件", en: "Send verification email" },
  vnResend: { ja: "再送する", zh: "重新发送", en: "Resend" },
  vnLimit: { ja: "今日はこれ以上送れません。明日お試しください", zh: "今天不能再发了，请明天再试", en: "No more emails today. Try again tomorrow" },
} satisfies Record<string, NsText>;

/** プランの種類：设计稿 4 种（資金調達 / 新規顧客開拓 / 採用 / 提携先探し）；产品另有 launch / career，只在按目标自动选中它们时追加一格。 */
export const SX_KIND = {
  fundraising: { icon: "wallet", l: { ja: "資金調達", zh: "融资", en: "Fundraising" } },
  sales: { icon: "building", l: { ja: "新規顧客開拓", zh: "获取客户", en: "Win customers" } },
  hiring: { icon: "user", l: { ja: "採用", zh: "招聘", en: "Hiring" } },
  partnership: { icon: "hand", l: { ja: "提携先探し", zh: "寻找合作伙伴", en: "Find partners" } },
  launch: { icon: "chart", l: { ja: "上市・収益化", zh: "上市与盈利", en: "Launch & revenue" } },
  career: { icon: "brief", l: { ja: "キャリア", zh: "职业发展", en: "Career" } },
} as const satisfies Record<string, { icon: string; l: NsText }>;
