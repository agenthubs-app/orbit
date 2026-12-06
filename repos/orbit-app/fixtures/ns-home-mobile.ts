// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/home-mobile.html 画板同一份示例数据
// （const EV / TODO / TODO_NP / NUDGES / home(fresh, live, o)），只在开发包的 /showcase/ns/home 里用。
// 封面图 = 设计稿引用的同一组 Pexels 图片（Pexels License：可免费使用，无需署名），只从网上读，不打进包里。
import type { NsMiniStat, NsNudgeData } from "../src/ns/home-components";
import type { NsHomeTodoItem, NsHomeViewProps } from "../src/ns/pages/home/NsHomeView";

const PX = "https://images.pexels.com/photos";
const IMG = {
  ev1: `${PX}/31558042/pexels-photo-31558042.jpeg?auto=compress&cs=tinysrgb&w=800`,
  ev2: `${PX}/19020778/pexels-photo-19020778.jpeg?auto=compress&cs=tinysrgb&w=800`,
  ev1s: `${PX}/31558042/pexels-photo-31558042.jpeg?auto=compress&cs=tinysrgb&w=200`,
  ev2s: `${PX}/19020778/pexels-photo-19020778.jpeg?auto=compress&cs=tinysrgb&w=200`,
  live: `${PX}/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=200`,
};

const TODO: NsHomeTodoItem[] = [
  { key: "t1", title: "山本 彩さんに資料を再送", tag: { label: "約束", tone: "todo" }, memo: "DD 資料の最新版を送ると伝えた", due: "11/20", overdue: true },
  { key: "t2", title: "伊藤 直子さんにお礼を送る", tag: { label: "お礼", tone: "plain" }, memo: "3 日前の面談 · 下書きあり", due: "今日", overdue: false },
  { key: "t3", title: "高橋さんに DD 資料を送る", tag: { label: "プラン", tone: "goal" }, memo: "Step 3 · 10/20 まで", due: "今日", overdue: false },
];
const TODO_NP: NsHomeTodoItem[] = [TODO[0]!, TODO[1]!, { key: "t4", title: "松井 遥さんに紹介を頼む", tag: { label: "求めている", tone: "goal" }, memo: "「見込み顧客」を紹介できる人 · 製造業", due: "今週", overdue: false }];

const kpis = (fresh: boolean): NsMiniStat[] => {
  const z = (a: number[]) => (fresh ? a.map(() => 0) : a);
  return [
    { key: "network", label: "人脈", value: fresh ? 0 : 5, unit: "人", bars: z([0, 0, 0, 0, 0, 0, 0, 20, 20, 40, 40, 100]), sub: fresh ? { kind: "text", text: "まだいません" } : { kind: "up", n: 2, tail: "今月" } },
    { key: "cards", label: "今月の名刺交換", value: 0, unit: "枚", bars: z([0, 10, 0, 30, 0, 20, 0, 0, 40, 0, 20, 0]), sub: { kind: "text", text: "先月 2 枚" } },
    { key: "events", label: "参加イベント", value: fresh ? 0 : 2, unit: "回", bars: z([0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0]), sub: { kind: "text", text: fresh ? "—" : "最後 6/21" } },
    { key: "logs", label: "交流の記録", value: fresh ? 0 : 4, unit: "回", bars: z([0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 100]), sub: fresh ? { kind: "text", text: "—" } : { kind: "up", n: 2, tail: "" } },
  ];
};

const NUDGE_EVENT = (noplan: boolean): NsNudgeData => ({
  key: "n1", thumb: { kind: "cover", uri: IMG.ev1s }, title: "日中創業交流会 Vol.5", sub: "12/6（土）· あと 7 日",
  headline: noplan ? "あなたが求めている投資家に、2 人会えます" : "プランに合う投資家に、2 人会えます",
  middle: { kind: "people", initials: ["林", "伊"], parts: [{ b: "林 美和" }, { t: " テーブル 3 · " }, { b: "伊藤 直子" }, { t: " Round 2" }] },
  primary: "話題を作る",
});

export type NsHomeFixture = Omit<NsHomeViewProps, "shell" | `on${string}` | "ownTabBar" | "initialOffset" | "refreshing"> & { meInitial: string };

/** board：1 = 使用中，3 = 活動当日 受付前，4 = 受付後，5 = 新用户，6 = プランなし（引導 1 / 2）。 */
export function nsHomeFixture(board: number): NsHomeFixture {
  const fresh = board === 5;
  const live = board === 3 ? "pre" : board === 4 ? "in" : null;
  const noplan = board === 6;
  return {
    meInitial: "佐",
    greeting: "おはようございます",
    sub: "11月29日（土）· 佐藤 健一さん",
    after: board === 7 ? { cover: IMG.live, title: "会った人を人脈に追加", sub: "日中創業交流会 Vol.5 · おすすめ 5人" } : null,
    venue: live ? { pre: live === "pre", cover: IMG.live, sub: live === "pre" ? "日中創業交流会 Vol.5 · 18:30 開始 · 勝どき" : "日中創業交流会 Vol.5 · Round 1 · 残り 32分" } : null,
    guide: fresh ? { done: 0 } : noplan ? { done: 1 } : null,
    kpis: kpis(fresh),
    todo: fresh ? { count: 0, rows: [] } : { count: 3, rows: noplan ? TODO_NP : TODO },
    hasContacts: !fresh,
    events: { past: fresh, total: fresh ? 4 : 2, items: [
      { id: "e1", cover: IMG.ev1, month: "12月", day: "6", title: "日中創業交流会 Vol.5", when: "12/6（土）18:30 · 勝どき", status: "参加予定", note: "会いたい人 6 · 知り合い 2" },
      { id: "e2", cover: IMG.ev2, month: "12月", day: "11", title: "CFO Night Tokyo vol.19", when: "12/11（木）19:00 · 丸の内", note: "投資家 9 人が参加予定" },
    ] },
    nudge: NUDGE_EVENT(noplan || fresh),
    moreNudges: true,
    card: {
      score: 80,
      paper: { company: "Orbit 株式会社", role: "代表取締役", name: "佐藤 健一", line: "事業開発 · 資金調達の壁打ち",
        contacts: [{ icon: "mail", text: "k.sato@orbit.example" }, { icon: "msg", text: "LINE ken_sato" }] },
      missing: "あと 1 項目：求めていること",
    },
  };
}

/** 画板 2「iOrbit からの提案 · 3 种」：区标题 + 提醒卡。 */
export const nsHomeNudgeBoard: { title: string; note: string; nudge: NsNudgeData }[] = [
  { title: "① イベント", note: "近いイベントで会える人", nudge: NUDGE_EVENT(false) },
  { title: "② 人", note: "約束・お礼などのフォロー", nudge: {
    key: "n2", thumb: { kind: "card" }, title: "山本 彩 · 東都キャピタル", sub: "名刺 · 約束から 9 日", headline: "DD 資料の最新版、まだ送っていません",
    middle: { kind: "note", text: "11/20 の面談メモ「最新版を来週までに」· 下書きあり" }, primary: "下書きを開く" } },
  { title: "③ プラン", note: "次の Step へ", nudge: {
    key: "n3", thumb: { kind: "steps", fills: [100, 100, 100] }, title: "Step 3 · 投資家リスト", sub: "VC・投資家 5 / 5 人", headline: "VC がそろいました。次はリード候補と条件の話を",
    middle: { kind: "people", initials: ["高", "森", "小"], parts: [{ t: "人脈にいるリード候補 " }, { b: "3 人" }] }, primary: "タスクにする" } },
  { title: "③″ プランがないとき", note: "求めていること × 業界", nudge: {
    key: "n4", thumb: { kind: "card" }, title: "求めていること · 見込み顧客", sub: "製造業 · 購買担当", headline: "製造業の購買担当が、人脈に 3 人います",
    middle: { kind: "people", initials: ["鈴", "森", "王"], parts: [{ t: "鈴木 大輔 · 森田 恵 · 王 硯 · 名刺交換済み" }] }, primary: "タスクにする" } },
  { title: "③′ プラン · 0 人のとき", note: "候補がまだいない", nudge: {
    key: "n5", thumb: { kind: "steps", fills: [100, 0, 0] }, title: "Step 2 · 購買担当と会う", sub: "事業会社の購買担当 0 / 3 人", headline: "購買担当は、まだ人脈にいません",
    middle: { kind: "cover", uri: IMG.ev2s, parts: [{ t: "12/11 CFO Night に " }, { b: "購買・調達の人 4 人" }, { t: "が参加予定" }] }, primary: "イベントを見る" } },
];
