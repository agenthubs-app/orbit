import { withFixtureLocales, type LocalizedFixture } from "./fixture-locales";
import dictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/home-new-style-proposal.json";
// ホーム一级页（新风格）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-home）用。
// 设计稿：home-new-style-proposal.html（电脑）/ home-mobile.html（手机）。界面文字写成 { ja, zh, en }（ja = 设计稿原文）；数据（人名、标题…）是 string。
// 从 app/(app)/app/orbit-ns/home/home-vm.ts 移来（11-30：app/ 下不放写死的示例文字）。
import type { NsMsg, NsText } from "../../../app/(app)/app/orbit-ns/ns-text";
import type { NsAvatarTone, NsHomeEvent, NsHomeFixtureVariant, NsHomeKpi, NsHomeTodo, NsHomeVM, NsTagKind } from "../../../app/(app)/app/orbit-ns/home/home-vm";

const IMG = (id: string, w: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

/** `?nsfx=` 选画板（新用户 / プランなし / 会場モード）。 */
export function nsHomeDesignFixture(variant: NsHomeFixtureVariant = "default"): LocalizedFixture<NsHomeVM> {
  const fresh = variant === "fresh";
  const np = variant === "noplan" || fresh;
  const zeros = Array<number>(12).fill(0);
  const up = (n: number, tail: NsMsg | null) => ({ kind: "up" as const, n, tail });
  const flat = (text: NsMsg) => ({ kind: "flat" as const, text });
  const text = (t: NsMsg) => ({ kind: "text" as const, text: t });
  const kpis: NsHomeKpi[] = [
    { key: "network", value: fresh ? 0 : 5, spark: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 20, 20, 40, 40, 100], bars: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 20, 20, 40, 40, 100],
      pill: fresh ? flat({ ja: "まだいません", zh: "还没有", en: "None yet" }) : up(2, { ja: "今月", zh: "本月", en: "This month" }), note: fresh ? { ja: "名刺を撮ると、ここに数えられます", zh: "拍下名片后会计入这里", en: "Photograph a card and it's counted here" } : { ja: "名刺から 3 人 · イベントで 2 人", zh: "来自名片 3 人 · 来自活动 2 人", en: "3 from cards · 2 from events" }, mobileSub: fresh ? text({ ja: "まだいません", zh: "还没有", en: "None yet" }) : up(2, { ja: "今月", zh: "本月", en: "This month" }) },
    { key: "cards", value: 0, spark: zeros, bars: fresh ? zeros : [0, 10, 0, 30, 0, 20, 0, 0, 40, 0, 20, 0],
      pill: flat(fresh ? { ja: "先月 0 枚", zh: "上月 0 张", en: "0 last month" } : { ja: "先月 2 枚", zh: "上月 2 张", en: "2 last month" }), note: { ja: "名刺を撮ると、ここに数えられます", zh: "拍下名片后会计入这里", en: "Photograph a card and it's counted here" }, mobileSub: text({ ja: "先月 2 枚", zh: "上月 2 张", en: "2 last month" }) },
    { key: "events", value: fresh ? 0 : 2, spark: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0], bars: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0],
      pill: flat(fresh ? { ja: "まだありません", zh: "还没有", en: "Not provided" } : { ja: "最後 6/21", zh: "最近 6/21", en: "Last 6/21" }), note: fresh ? { ja: "申し込んだイベントが、ここに数えられます", zh: "报名的活动会计入这里", en: "Events you sign up for are counted here" } : "第4回 中日创业交流会", mobileSub: text(fresh ? "—" : { ja: "最後 6/21", zh: "最近 6/21", en: "Last 6/21" }) },
    { key: "logs", value: fresh ? 0 : 4, spark: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 100], bars: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 100],
      pill: fresh ? flat({ ja: "まだありません", zh: "还没有", en: "Not provided" }) : up(2, { ja: "今月", zh: "本月", en: "This month" }), note: fresh ? { ja: "会った・話したを残すと、ここに数えられます", zh: "记下见面和交流，会计入这里", en: "Logged meetings and conversations are counted here" } : { ja: "面談 2 · メール 1 · 電話 1", zh: "面谈 2 · 邮件 1 · 电话 1", en: "Meetings 2 · Email 1 · Calls 1" }, mobileSub: fresh ? text("—") : up(2, null) },
  ];
  const ev = (id: string, img: string, month: number, day: number, title: string, when: NsMsg, mine: NsHomeEvent["mine"], note: NsMsg | null = null): NsHomeEvent =>
    ({ id, href: "/app/events", cover: img, month, day, title, when, organizer: "日中创新创业协会", mine, note });
  const todo = (key: string, title: string, tag: NsText, tagKind: NsTagKind, memo: string, initial: string, tone: NsAvatarTone, who: NsMsg, due: NsMsg, overdue = false): NsHomeTodo =>
    ({ key, href: "/app/tasks?tab=todo", title, tag, tagKind, memo, lead: { initial, tone }, who, due, overdue });
  const TODO = [
    todo("t1", "山本 彩さんに資料を再送", { ja: "約束", zh: "约定", en: "Promise" }, "todo", "DD 資料の最新版を送ると伝えた", "山", "mc3", "山本 彩", "11/20", true),
    todo("t2", "伊藤 直子さんにお礼を送る", { ja: "お礼", zh: "感谢", en: "Thanks" }, "offer", "3 日前の面談 · 下書きあり", "伊", "mc4", "伊藤 直子", { ja: "今日", zh: "今天", en: "Today" }),
    todo("t3", "高橋さんに DD 資料を送る", { ja: "プラン", zh: "计划", en: "Plan" }, "goal", "Step 3 · 10/20 までと言われている", "高", "mc1", "高橋 美咲", { ja: "今日", zh: "今天", en: "Today" }),
  ];
  const TODO_NP = [TODO[0]!, TODO[1]!, todo("t4", "松井 遥さんに紹介を頼む", { ja: "求めている", zh: "在找", en: "Looking for" }, "goal", "「見込み顧客」を紹介できる人 · 製造業", "松", "mc1", "松井 遥", { ja: "今週", zh: "本周", en: "This week" })];
  const MTODO = [
    todo("t1", "山本 彩さんに資料を再送", { ja: "約束", zh: "约定", en: "Promise" }, "todo", "DD 資料の最新版を送ると伝えた", "山", "mc3", "山本 彩", "11/20", true),
    todo("t2", "伊藤 直子さんにお礼を送る", { ja: "お礼", zh: "感谢", en: "Thanks" }, "plain", "3 日前の面談 · 下書きあり", "伊", "mc4", "伊藤 直子", { ja: "今日", zh: "今天", en: "Today" }),
    todo("t3", "高橋さんに DD 資料を送る", { ja: "プラン", zh: "计划", en: "Plan" }, "goal", "Step 3 · 10/20 まで", "高", "mc1", "高橋 美咲", { ja: "今日", zh: "今天", en: "Today" }),
  ];
  const MTODO_NP = [MTODO[0]!, MTODO[1]!, TODO_NP[2]!];
  return withFixtureLocales<NsHomeVM>({
    greeting: "morning",
    surname: "佐藤",
    fullName: "佐藤 健一",
    date: { ja: "11月29日（土）", zh: "11月29日（周六）", en: "Sat, Nov 29" },
    kpis,
    guide: fresh ? { done: 0, href: "/app/contacts" } : variant === "noplan" ? { done: 1, href: "/app/tasks?tab=plan" } : null,
    events: { mode: "past", total: 4, href: "/app/events?period=past", items: [
      ev("e4", IMG("19020778", 800), 6, 21, "第4回 中日创业交流会", { ja: "6/21（土）18:30 · 勝どき", zh: "6/21（周六）18:30 · 勝どき", en: "6/21 (Sat) 18:30 · Kachidoki" }, fresh ? "none" : "attended"),
      ev("e3", IMG("31409472", 800), 5, 24, "第3回 中日创业交流会", { ja: "5/24（日）14:00 · 銀座", zh: "5/24（周日）14:00 · 银座", en: "5/24 (Sun) 14:00 · Ginza" }, fresh ? "none" : "attended"),
      ev("e2", IMG("29241211", 800), 4, 25, "第2回 中日创业交流会", { ja: "4/25（土）18:30 · 勝どき", zh: "4/25（周六）18:30 · 勝どき", en: "4/25 (Sat) 18:30 · Kachidoki" }, "none"),
    ] },
    mobileEvents: { mode: "upcoming", total: 2, href: "/app/events", items: [
      ev("e5", IMG("31558042", 800), 12, 6, "日中創業交流会 Vol.5", "12/6（土）18:30 · 勝どき", "registered", "会いたい人 6 · 知り合い 2"),
      ev("e6", IMG("19020778", 800), 12, 11, "CFO Night Tokyo vol.19", "12/11（木）19:00 · 丸の内", "none", "投資家 9 人が参加予定"),
    ] },
    todo: fresh ? null : { total: 3, rows: variant === "noplan" ? TODO_NP : TODO },
    mobileTodo: fresh ? [] : variant === "noplan" ? MTODO_NP : MTODO,
    hasContacts: !fresh,
    me: {
      initial: "佐", name: "佐藤 健一", orgLine: "Orbit 株式会社 · 代表", company: "Orbit 株式会社", role: "代表取締役",
      offering: "事業開発 · 資金調達の壁打ち", seeking: np ? "投資家との面談 · 製造業の見込み顧客" : null,
      contacts: [{ icon: "mail", text: "k.sato@orbit.example" }, { icon: "msg", text: "LINE ken_sato" }],
      score: 80, missing: [{ ja: "求めていること", zh: "在寻找", en: "Looking for" }], editHref: "/app/profile?edit=card", missingHref: "/app/profile?edit=tags",
    },
    nudges: [{
      key: "n1", href: "/app/events",
      ctx: { cover: IMG("31558042", 200), title: "日中創業交流会 Vol.5", sub: { ja: "12/6（土）· あと 7 日", zh: "12/6（周六）· 还有 7 天", en: "Sat, Dec 6 · in 7 days" } },
      headline: np ? "あなたが求めている投資家に、2 人会えます" : "プランに合う投資家に、2 人会えます",
      np: { avatars: ["林", "伊"], parts: [{ b: "林 美和" }, { t: " テーブル 3 · " }, { b: "伊藤 直子" }, { t: " Round 2" }] },
      prompt: { t: { ja: "「{title}」で会う人との話題を作って", zh: "帮我准备在「{title}」上和人聊的话题", en: "Help me prepare topics for the people I'll meet at \"{title}\"" }, p: { title: "日中創業交流会 Vol.5" } },
    }, {
      // 「別の話題」の次（home-mobile 画板 2 の ③′ 的文字）
      key: "n2", href: "/app/events",
      ctx: { cover: IMG("19020778", 200), title: "CFO Night Tokyo vol.19", sub: "12/11（木）· あと 12 日" },
      headline: "購買担当は、まだ人脈にいません",
      np: { avatars: [], parts: [{ t: "12/11 CFO Night に " }, { b: "購買・調達の人 4 人" }, { t: "が参加予定" }] },
      prompt: { t: { ja: "「{title}」で会う人との話題を作って", zh: "帮我准备在「{title}」上和人聊的话题", en: "Help me prepare topics for the people I'll meet at \"{title}\"" }, p: { title: "CFO Night Tokyo vol.19" } },
    }],
    venue: variant === "pre" || variant === "in"
      ? { pre: variant === "pre", cover: IMG("29241211", 200), sub: variant === "pre" ? "日中創業交流会 Vol.5 · 18:30 開始 · 勝どき" : "日中創業交流会 Vol.5 · Round 1 · 残り 32分", href: "/app/events" }
      : null,
    // 12-06 hA / mobile #7：活動終了後 横条（おすすめの 5人がまだ人脈にいません）
    after: variant === "after" ? { eventId: "fx-event", title: "日中創業交流会 Vol.5", cover: IMG("29241211", 200), href: "/app/events/fx-event/after", sample: { source: "recs", n: 5 } } : null,
  }, dictionary);
}
