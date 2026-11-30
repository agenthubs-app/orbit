// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/contact-mobile.html 画板同一份示例数据
// （const HEAD / NEXT / NEXT_NP / TL / INFO / suzuki / kobayashi），只在开发包的 /showcase/ns/contact 里用。
// 画板 1 やりとりあり / 2 プランなし / 3 名刺だけ / 4 プランの確認待ち / 5 その他の操作（面板开着）/ 6 コピー直後（Toast）/ 7 読み込み中（null）。
import type { NsKvRow, NsTimelineEntry } from "../src/ns/contact-components";
import type { NsContactData, NsContactMethod } from "../src/ns/pages/contact/ns-contact-model";

const kv = (key: string, icon: NsKvRow["icon"], label: string, value: string | null, src: string | null = null, small?: string): NsKvRow =>
  ({ key, icon, label, value, src, ...(small ? { small } : {}) });

const TL: NsTimelineEntry[] = [
  { id: "t1", icon: "mail", title: "メール：資料のお礼", body: "ピッチ資料を送付。「DD は 10/20 までに」と返信あり。", date: "10/14" },
  { id: "t2", icon: "msg", title: "オンライン面談 · 30 分", body: "シリーズA の進め方。製造業の PoC 実績を聞かれた。次は数字を持って再面談。", date: "9/28" },
  { id: "t3", icon: "ticket", title: "第4回 中日创业交流会で名刺交換", body: "同じテーブル（3 番）。SaaS の投資テーマについて話した。", date: "6/21" },
];
const METHODS: NsContactMethod[] = [
  { kind: "email", value: "m.takahashi@aoba-vc.jp" }, { kind: "phone", value: "090-xxxx-2841" },
  { kind: "lineId", value: "misaki_aoba" }, { kind: "wechatId", value: "misaki_tk" },
];

function takahashi(noplan: boolean): NsContactData {
  return {
    id: "ns-design", name: "高橋 美咲", initial: "高", avatar: null,
    org: "青葉ベンチャーズ · パートナー（VC）", orgShort: "青葉ベンチャーズ · パートナー",
    interactions: 3, mutual: 2, strength: 2, email: "m.takahashi@aoba-vc.jp", phone: "090-xxxx-2841", linked: true, fit: null,
    nudge: {
      cal: { month: "10月", day: "20" }, icon: "flag", title: "次の一手", sub: "面談で約束 · あと 3 日", headline: "DD 資料を送る",
      text: noplan
        ? "シリーズA の投資先を探していて、あなたが求めている「投資家」に当てはまります（SaaS · シリーズA）。第4回の交流会で同じテーブルでした。"
        : "シリーズA の投資先を探していて、あなたのプラン「シリーズA で 3 億円を調達」の Step 3「投資家リスト」に合います。第4回の交流会で同じテーブルでした。",
      tags: [{ label: noplan ? "求めている · 投資家" : "プラン Step 3", tone: "goal" }, { label: "SaaS 投資", tone: "plain" }, { label: "紹介 2", tone: "plain" }],
    },
    timeline: TL,
    profile: [
      kv("offering", "hand", "力になれること", "シード〜シリーズA の資金調達、SaaS の事業計画レビュー", "本人"),
      kv("seeking", "target", "求めていること", "製造業 × SaaS のスタートアップ", "本人"),
      kv("orgRole", "building", "会社 · 役職", "青葉ベンチャーズ · パートナー", "名刺"),
      kv("industry", "brief", "業界", "投資・金融", "本人"),
      kv("link", "link", "つながり", "招待コード K7Q-29M · 2026/6/21", null, "共通の知人：松井 遥、伊藤 直子"),
    ],
    methods: METHODS,
  };
}

function suzuki(): NsContactData {
  return {
    id: "ns-design", name: "鈴木 大輔", initial: "鈴", avatar: null, org: "北辰製作所", orgShort: "北辰製作所",
    interactions: 0, mutual: 0, strength: 1, email: "d.suzuki@hokushin-mfg.co.jp", phone: "03-xxxx-5120", linked: false, fit: null, nudge: null, timeline: [],
    profile: [
      kv("org", "building", "会社", "北辰製作所", "名刺"), kv("role", "user", "役職", null), kv("seeking", "target", "求めていること", null),
      kv("link", "link", "つながり", "名刺交換 · 2026/9/12"),
    ],
    methods: [{ kind: "email", value: "d.suzuki@hokushin-mfg.co.jp" }, { kind: "phone", value: "03-xxxx-5120" }],
  };
}

function kobayashi(): NsContactData {
  return {
    // 画板的动作块四个都可点（ACT() 默认）：示例数据给上邮件 / 电话占位，连絡先卡本画板不画。
    id: "ns-design", name: "小林 誠", initial: "小", avatar: null, org: "K2 パートナーズ", orgShort: "K2 パートナーズ",
    interactions: 1, mutual: 0, strength: 1, email: "-", phone: "-", linked: false,
    fit: { question: "「VC・投資家」に当てはまりますか？", basis: "プラン「シリーズA 資金調達」· 会社と役職から", planId: "p", itemId: "i" },
    nudge: null,
    timeline: [{ id: "t1", icon: "ticket", title: "第4回 中日创业交流会で名刺交換", body: "投資先の探し方について少し話した。", date: "6/21" }],
    profile: [kv("org", "building", "会社", "K2 パートナーズ", "名刺"), kv("seeking", "target", "求めていること", null), kv("link", "link", "つながり", "名刺交換 · 2026/6/21")],
    methods: [],
  };
}

/** 画板 n 的示例数据；7 = 读取中（null）。 */
export function nsContactFixture(board: number): NsContactData | null {
  if (board === 7) return null;
  if (board === 3) return suzuki();
  if (board === 4) return kobayashi();
  return takahashi(board === 2);
}
/** 画板 6 的 Toast。 */
export const nsContactCopiedToast = "LINE ID をコピーしました";
