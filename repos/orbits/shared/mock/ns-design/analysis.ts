// 人脈分析 / 下钻名簿（新风格 NSW4-B）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-analysis / ns-drill，非生产）用。
// 设计稿：network-detail-new-style.html（电脑）A1–A6 / network-detail-mobile.html（手机）同名画板。
// 界面文字（标题、标签）由页面按 AX 画；这里只放设计稿上的数据（人名、AI 句子、示例数字）。
// 设计稿 11-30（61e2f861f）起不再画「地域」（構造小卡 3→2、気づいたこと #2 改为「業界 × 役職層」）。
import type { NsAnalysisBar, NsAnalysisDrillVM, NsAnalysisPerson, NsAnalysisVM } from "../../../app/(app)/app/orbit-ns/analysis/analysis-vm";
import { AX } from "../../../app/(app)/app/orbit-ns/analysis/analysis-copy";

export const NS_ANALYSIS_VARIANTS = ["locked", "ref", "noplan", "error"] as const;
export type NsAnalysisVariant = (typeof NS_ANALYSIS_VARIANTS)[number] | "default";

const bar = (key: string, label: string, n: number, plan = false, kind: NsAnalysisBar["kind"] = null): NsAnalysisBar => ({ key, label, n, plan, kind, href: `/app/contacts/analysis/industry/${key}` });
const sb = (key: string, label: string, n: number, kind: NsAnalysisBar["kind"] = null): NsAnalysisBar => ({ key, label, n, plan: false, kind, href: null });
const who = (initial: string, name: string, org: string, line: string | null = null, extra: Partial<NsAnalysisPerson> = {}): NsAnalysisPerson =>
  ({ id: null, initial, name, org, tag: null, tagKind: "plain", tier: null, touch: null, line, next: null, ...extra });

const IND_MANY = (plan: boolean) => [bar("inv", "投資・金融", 74, true), bar("mfg", "製造業", 57, true), bar("saas", "SaaS・IT", 49), bar("trd", "商社・流通", 31), bar("pro", "士業・コンサル", 22), bar("rest", "その他", 53, false, "other")].map((b) => ({ ...b, plan: plan ? b.plan : b.plan }));
const SEN_MANY = [sb("decision", "経営層", 63), sb("manager", "部長クラス", 88), sb("staff", "担当者", 102), sb("unset", "未設定", 33, "unset")];
const MET_MANY = [sb("event", "イベント", 97), sb("referral", "紹介", 54), sb("visit", "訪問・商談", 61), sb("other", "その他", 74, "other")];
const OBS = [
  { text: "紹介でつながった 54人は、6割が「やりとりあり」以上。イベントでつながった人は 2割にとどまります。", basis: "出会った場所 × 関係の強さ" },
  { text: "投資・金融の 74人のうち、経営層は 9人だけです。部長クラスが中心です。", basis: "業界 × 役職層" },
  { text: "この 3か月で増えた 46人のうち、経営層は 4人だけです。", basis: "月別の追加 × 役職層" },
];
const TIERS: NsAnalysisVM["tiers"] = [{ key: "core", n: 18, pct: 6, delta: "+3" }, { key: "active", n: 64, pct: 22, delta: "+7" }, { key: "new", n: 192, pct: 68, delta: "+21" }, { key: "dormant", n: 12, pct: 4, delta: "+4" }];
const ai = (plan: boolean): NsAnalysisVM["ai"] => ({
  title: AX.aiTitle, asOf: "11/28 時点 · 286人",
  paras: plan
    ? ["投資・金融は **74人** と厚く、プランの Step 3「投資家リスト」は人数としては足りています。足りないのは Step 2 の「事業会社の購買担当」で、いまは 1人だけです。", "役職は部長クラス以下が 66%。決裁者（経営層）とのつながりの 8割は「新しい」のままで、名刺交換から先に進んでいません。"]
    : ["投資・金融は **74人** と厚く、「投資家」を求めるあなたには十分な層があります。もう一つの「見込み顧客」（製造業の購買担当）は 1人だけです。", "役職は部長クラス以下が 66%。決裁者（経営層）とのつながりの 8割は「新しい」のままで、名刺交換から先に進んでいません。"],
  evidence: ["業界の分布（286人）", "役職層", plan ? "プランの必要人脈 4項目" : "あなたの「求めていること」2項目", "関係の強さ"].map((label) => ({ label, personId: null })),
  foot: "このあと 3人増えたら自動で見直します", canRecompute: true,
});

const EMPTY_OPP: NsAnalysisVM["opp"] = { cards: [], todos: [], dormant: null };
const EMPTY_INS: NsAnalysisVM["insight"] = { list: null, trends: [] };

export function nsAnalysisDesignFixture(variant: NsAnalysisVariant): NsAnalysisVM {
  if (variant === "error") {
    return { state: "error", sub: null, ctx: null, hasPlan: false, locked: null, reference: null, ai: null, tiers: null, industry: { bars: [], hint: AX.rowForList, max: 1, total: 0, mode: "pct" }, seniority: null, met: null, sample: null, needs: null, seek: null, observations: [], opp: EMPTY_OPP, insight: EMPTY_INS };
  }
  if (variant === "locked") {
    return { state: "locked", sub: { t: AX.subLocked, p: { n: 10 } }, ctx: null, hasPlan: false, locked: { left: 5, avatars: ["伊", "高", "山", "松", "鈴"], names: { t: AX.lockNamesMore, p: { names: "伊藤 直子、高橋 美咲" } } }, reference: null, ai: null, tiers: null,
      industry: { bars: [], hint: AX.rowForList, max: 1, total: 0, mode: "pct" }, seniority: null, met: null, sample: null, needs: null, seek: null, observations: [], opp: EMPTY_OPP, insight: EMPTY_INS };
  }
  if (variant === "ref") {
    return {
      state: "open", sub: "11/28 更新", ctx: null, hasPlan: false, locked: null,
      reference: { say: "投資・金融がいちばん多く、SaaS・IT と製造業が続きます", total: 14 }, ai: null, tiers: null,
      industry: { bars: [bar("inv", "投資・金融", 5), bar("saas", "SaaS・IT", 3), bar("mfg", "製造業", 3), bar("trd", "商社・流通", 1), bar("unset", "未設定", 2, false, "unset")], hint: AX.tapForList, max: 5, total: 14, mode: "pct" },
      seniority: { bars: [sb("decision", "経営層", 4), sb("manager", "部長クラス", 3), sb("staff", "担当者", 5), sb("unset", "未設定", 2, "unset")], max: 5 },
      met: { bars: [sb("event", "イベント", 8), sb("referral", "紹介", 3), sb("visit", "訪問・商談", 2), sb("other", "その他", 1, "other")], max: 8 },
      sample: [{ initial: "高", name: "高橋 美咲", org: "青葉ベンチャーズ · パートナー" }, { initial: "森", name: "森 恭平", org: "東雲キャピタル · プリンシパル" }, { initial: "王", name: "王 浩然", org: "星海資本 · 投資" }],
      needs: null, seek: null, observations: [], opp: EMPTY_OPP, insight: EMPTY_INS,
    };
  }
  const plan = variant !== "noplan";
  return {
    state: "open", sub: "286人 · 11/28 更新",
    ctx: plan ? { t: AX.ctxPlan, p: { goal: "シリーズA で 3 億円を調達" } } : { t: AX.ctxSeek, p: { seek: "投資家 · 見込み顧客" } },
    hasPlan: plan, locked: null, reference: null, ai: ai(plan), tiers: TIERS,
    industry: { bars: IND_MANY(plan), hint: plan ? AX.hintPlan : AX.hintSeek, max: 74, total: 286, mode: plan ? "plan" : "pct" },
    seniority: { bars: SEN_MANY, max: 102 }, met: { bars: MET_MANY, max: 97 }, sample: null,
    needs: plan ? { rows: [{ title: "VC・投資家", step: "Step 3", have: 5, want: 5 }, { title: "事業会社の購買担当", step: "Step 2", have: 1, want: 3 }, { title: "製造業の経営者", step: "Step 2", have: 1, want: 2 }, { title: "会計士・税理士", step: "Step 4", have: 0, want: 1 }], planHref: "/app/tasks?tab=plan", findHref: "/app/agent" } : null,
    seek: plan ? null : {
      rows: [{ icon: "wallet", title: "投資家", desc: "VC · エンジェル · CVC", n: 74, ind: "投資・金融", acc: true }, { icon: "building", title: "見込み顧客", desc: "製造業の購買担当", n: 1, ind: "製造業 · 購買", acc: true }, { icon: "users", title: "あなたを求めている人", desc: "「日本市場のネットワーク」を探している人", n: 12, ind: "提供できる", acc: false }],
      planHref: "/app/tasks?tab=plan", findHref: "/app/agent",
    },
    observations: OBS,
    opp: {
      cards: [
        { key: "n2", title: "事業会社の購買担当", step: "Step 2", have: 1, want: 3, count: null, href: null,
          body: "いまの人脈に購買担当は 1人だけ。紹介してもらうのが近道です。製造業の 57人のうち、購買・調達とつながっていそうな人が 3人います。",
          sections: [{ title: AX.introFrom, rows: [
            { person: who("伊", "伊藤 直子", "ハルモニア · 事業開発", "「製造業の販路を探している」と話していた。前職は大手部品メーカーの調達部"), action: "intro" },
            { person: who("鈴", "鈴木 大輔", "北辰製作所 · 経営企画", "社内に購買部があり、9/12 の名刺交換でサプライヤー開拓の話をした"), action: "intro" },
          ] }],
          basis: "根拠：伊藤 直子・鈴木 大輔のメモ / 会社の業界 · iOrbit の見立て（11/28）" },
        { key: "n1", title: "VC・投資家", step: "Step 3", have: 5, want: 5, count: null, href: null,
          body: "人数は足りています。次は関係を進める段階です。5人のうち 2人は 60日以上やりとりがありません。",
          sections: [
            { title: AX.fitPending, rows: [{ person: who("小", "小林 誠", "K2 パートナーズ · 代表", "シード〜シリーズA の SaaS に投資。9/30 に面談済み"), action: "fit" }] },
            { title: AX.callOrder, rows: [
              { person: who("陳", "陳 婷", "星海資本 · VP", "第4回 交流会（6/21）以来 161日。シリーズA の時期を聞かれていた"), action: "draft" },
              { person: who("森", "森 恭平", "東雲キャピタル · プリンシパル", "11/02 の面談で「数字が出たらもう一度」と言われている"), action: "schedule" },
            ] },
          ],
          basis: null },
      ],
      todos: [{ text: "伊藤 直子さんに購買担当の紹介を頼む", sub: "Step 2 · 期限 12/3" }, { text: "陳 婷さんへ近況の連絡", sub: "Step 3 · 161日 連絡なし" }, { text: "小林 誠さんをプランに当てはめるか決める", sub: "Step 3 · 確認待ち" }],
      dormant: { total: 12, href: null, paging: { page: 1, pages: 3, from: 1, to: 4, total: 12 }, people: DORMANT, mobilePeople: DORMANT },
    },
    insight: {
      list: { total: 41, sortLabel: "関係の深い順", paging: { page: 1, pages: 5, from: 1, to: 7, total: 41 }, people: INSIGHT, mobilePeople: INSIGHT.slice(0, 5) },
      trends: TRENDS,
    },
  };
}

const DORMANT = [
  who("山", "山本 彩", "", "約束したまま 24日", { strong: true }), who("陳", "陳 婷", "", "161日 やりとりなし"), who("王", "王 浩然", "", "259日 やりとりなし"), who("中", "中村 由美", "", "102日 やりとりなし"),
];
const INSIGHT = [
        ["高", "高橋 美咲", "青葉ベンチャーズ", "Step 3「投資家リスト」の本命。SaaS のシリーズA を担当", "DD 資料を 10/20 までに送る", "コア"],
        ["伊", "伊藤 直子", "ハルモニア", "Step 2 の購買担当につながる一番近い人", "購買担当の紹介を頼む", "やりとりあり"],
        ["陳", "陳 婷", "星海資本", "投資家だが 161日 途切れている。時期を聞かれていた", "近況を送る", "休眠中"],
        ["森", "森 恭平", "東雲キャピタル", "数字が出たら再面談の約束あり", "月次の数字を添えて日程を出す", "やりとりあり"],
        ["鈴", "鈴木 大輔", "北辰製作所", "製造業の経営企画。購買部への紹介ルート候補", "購買部の担当者を聞く", "新しい"],
        ["小", "小林 誠", "K2 パートナーズ", "プランの「VC・投資家」に当てはまりそう（確認待ち）", "当てはまるか決める", "やりとりあり"],
        ["王", "王 浩然", "星海資本", "陳 婷さんの同僚。直接の用件はまだない", "—", "新しい"],
      ].map(([initial, name, org, line, next, tier]) => who(initial!, name!, org!, line!, { next: next!, tier: tier! }));
const TRENDS: NsAnalysisVM["insight"]["trends"] = [
        { kind: "met", title: "出会い方で、進み方が違う", text: "投資・金融の 74人。紹介でつながった人は **58%** が「やりとりあり」以上に進み、イベントだと 21%。", rows: [{ label: "紹介経由", pct: 58, on: true }, { label: "イベント経由", pct: 21, on: false }], basis: "根拠：74人の出会った場所と関係の強さ。相関であり、因果ではありません", action: { label: AX.metSee, href: "/app/contacts/analysis/met/referral" } },
        { kind: "growth", title: "製造業が今月 +9人", text: "Step 2 で必要な業界です。11/22 の交流会で 6人増えました。", months: [2, 3, 2, 5, 4, 9], axis: ["6月", "11月"], basis: "根拠：製造業の月別の追加人数（直近 6か月）" },
];

export function nsAnalysisDrillDesignFixture(): NsAnalysisDrillVM {
  const vm = drill();
  return { ...vm, mobilePeople: vm.people };
}

function drill(): NsAnalysisDrillVM {
  const row = (initial: string, name: string, org: string, tag: string, tagKind: NsAnalysisPerson["tagKind"], tier: string, icon: string, how: string, when: string): NsAnalysisPerson =>
    who(initial, name, org, null, { tag: { ja: tag, zh: tag, en: tag }, tagKind, tier, touch: { icon, how, when } });
  return {
    title: "投資・金融", sub: { t: AX.fromAnalysis, p: { n: 74 } }, backHref: "/app/contacts/dashboard",
    tierTabs: [AX.all, AX.tierCore, AX.tierActive, AX.tierNew, AX.tierDormant], search: AX.searchNameCo,
    sort: { label: AX.sortGoal, value: "goal", options: [{ value: "goal", label: AX.sortGoal }] },
    people: [
      row("高", "高橋 美咲", "青葉ベンチャーズ · パートナー", "プラン", "goal", "コア", "ticket", "第4回 交流会", "6/21"),
      row("山", "山本 彩", "東都キャピタル · シニアアソシエイト", "約束", "todo", "やりとりあり", "mail", "メール", "24日前"),
      row("森", "森 恭平", "東雲キャピタル · プリンシパル", "プラン", "goal", "やりとりあり", "msg", "面談", "11/02"),
      row("陳", "陳 婷", "星海資本 · VP", "プラン", "goal", "休眠中", "ticket", "第4回 交流会", "6/21"),
      row("王", "王 浩然", "星海資本 · 投資", "紹介", "ask", "新しい", "ticket", "第3回 交流会", "3/15"),
      row("佐", "佐藤 健", "青葉ベンチャーズ · アソシエイト", "情報不足", "plain", "新しい", "card", "名刺交換", "10/18"),
      row("中", "中村 由美", "みらい信託 · 法人営業", "提携", "offer", "新しい", "phone", "電話", "1週間前"),
      row("小", "小林 誠", "K2 パートナーズ · 代表", "プラン", "goal", "やりとりあり", "msg", "面談", "9/30"),
    ],
    paging: { page: 1, pages: 4, from: 1, to: 20, total: 74 },
    about: {
      title: { t: AX.about, p: { n: 74 } },
      stack: [["var(--acc)", 8, AX.tierCore, 6], ["color-mix(in oklab,var(--acc) 62%,var(--card))", 24, AX.tierActive, 18], ["var(--acc-2)", 61, AX.tierNew, 45], ["var(--ink-4)", 7, AX.tierDormant, 5]].map(([color, pct, label, n]) => ({ color: color as string, pct: pct as number, label: label as typeof AX.tierCore, n: n as number })),
      obs: { text: "プランの「VC・投資家」に関連づいているのは 5人。ほかに当てはまりそうな人が 3人います。", basis: "根拠：プランの必要人脈 · 役職と会社" },
      listHref: "/app/contacts", review: "3人を確認する",
    },
    mobilePeople: [],
  };
}
