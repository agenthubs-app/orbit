// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/network-mobile.html 画板同一份示例数据
// （const P / NOPLAN / net(many, sheet, noplan)），只在开发包的 /showcase/ns/network 里用。
import type { NsNetworkRow } from "../src/ns/pages/network/NsNetworkView";

type Raw = [string, string, string, string, "plain" | "goal" | "todo", string, string, string];
const P: Raw[] = [
  ["伊", "伊藤 直子", "ハルモニア · 事業開発", "提携", "plain", "「製造業の販路を探している」と話していた", "面談", "3日前"],
  ["高", "高橋 美咲", "青葉ベンチャーズ · VC", "プラン", "goal", "Step 3 の候補 · SaaS に投資", "第4回 交流会", "6/21"],
  ["山", "山本 彩", "東都キャピタル · アソシエイト", "約束", "todo", "DD 資料の最新版を送ると伝えた", "メール", "24日前"],
  ["松", "松井 遥", "ソラノテ · 代表", "紹介", "plain", "紹介できる人 2 · 共通の知人", "第4回 交流会", "6/21"],
  ["鈴", "鈴木 大輔", "北辰製作所", "情報不足", "plain", "役職と「求めていること」が未入力", "名刺交換", "9/12"],
  ["陳", "陳 婷", "星海資本 · VP", "プラン", "goal", "Step 3 の候補 · 投資", "第4回 交流会", "6/21"],
  ["王", "王 浩然", "星海資本 · 投資", "紹介", "plain", "共通の知人が 3 人", "第3回 交流会", "3/15"],
  ["中", "中村 由美", "みらい信託 · 法人営業", "提携", "plain", "販路を探していると話していた", "電話", "1週間前"],
];
const NOPLAN: Record<string, [string, "goal", string]> = {
  "高橋 美咲": ["求めている", "goal", "投資家 · SaaS に投資"],
  "陳 婷": ["求めている", "goal", "投資家 · 製造業 DX"],
  "中村 由美": ["提供できる", "goal", "販路を探している · あなたの「日本市場のネットワーク」"],
};

const row = (r: Raw, noplan: boolean, i: number): NsNetworkRow => {
  const np = noplan ? NOPLAN[r[1]] : undefined;
  return { id: `p${i + 1}`, initial: r[0], name: r[1], org: r[2], tag: { label: np ? np[0] : r[3], tone: np ? np[1] : r[4] }, memo: np ? np[2] : r[5], how: r[6], when: r[7] };
};

/** board：1 = 少量 5 人，2 = 大量 286 人，3 = プランなし，4 = 絞り込み面板（背景同 2）。 */
export function nsNetworkFixture(board: number) {
  const many = board !== 1;
  return {
    total: many ? 286 : 5,
    addedThisMonth: many ? 24 : 2,
    monthly: many ? [30, 42, 25, 38, 55, 40, 62, 48, 70, 58, 90, 100] : [0, 0, 0, 0, 0, 0, 0, 20, 20, 40, 40, 100],
    firstMonth: 12,
    lastMonth: 11,
    strength: many ? { core: 18, active: 64, fresh: 192, dormant: 12 } : null,
    unlockRemaining: many ? null : 5,
    unlockAt: 10,
    rows: (many ? P : P.slice(0, 5)).map((r, i) => row(r, board === 3, i)),
    loadingMore: many,
    filterCount: board === 4 ? 3 : 0,
    meInitial: "佐",
  };
}

/** 画板 4 的絞り込み面板（选中：すべて / 投資・金融 / 製造業；該当 41 / 286；11-30 设计删了「地域」「要点」两组）。 */
export const nsNetworkFilterFixture = {
  groups: [
    { key: "show", label: "表示", single: true, options: [{ key: "all", label: "すべて", count: 286 }, { key: "goal", label: "目標に関係", count: 41 }, { key: "followUp", label: "要フォロー", count: 12 }] },
    { key: "strength", label: "関係", options: [{ key: "core", label: "コア" }, { key: "active", label: "やりとりあり" }, { key: "new", label: "新しい" }, { key: "dormant", label: "休眠中" }] },
    { key: "industry", label: "業界", options: [{ key: "finance", label: "投資・金融", count: 74 }, { key: "mfg", label: "製造業", count: 57 }, { key: "saas", label: "SaaS・IT", count: 49 }, { key: "trade", label: "商社・流通", count: 31 }, { key: "pro", label: "士業・コンサル", count: 22 }, { key: "other", label: "その他", count: 53 }] },
    { key: "met", label: "出会った場所", options: [{ key: "event", label: "イベント" }, { key: "referral", label: "紹介" }, { key: "visit", label: "訪問・商談" }, { key: "invite", label: "招待コード" }] },
  ],
  selected: { show: ["all"], industry: ["finance", "mfg"] } as Record<string, string[]>,
  matched: 41,
  total: 286,
};
