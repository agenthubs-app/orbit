// ホーム一级页（新风格）的视图数据。设计稿：home-new-style-proposal.html 的 homeHtml(o)（电脑）/ home-mobile.html 的 home()（手机）。
// 每个字段对应设计稿上的一处文字 / 数字；数据来源对照见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10 P2。
// 文字一律存日文原文（或带 {参数} 的日文模板），界面用 useNsT 查三语。

export type NsTagKind = "goal" | "offer" | "todo" | "ask" | "plain";
export type NsAvatarTone = "mc1" | "mc2" | "mc3" | "mc4" | "mc5";

/** 一句文字：日文原文；带参数时 = 日文模板 + 参数（{n} 等）；j = 几句用「 · 」连起来。 */
export type NsMsg = string | { k: string; p: Record<string, string | number> } | { j: NsMsg[] };

export type NsHomeKpiKey = "network" | "cards" | "events" | "logs";
export interface NsHomeKpi {
  key: NsHomeKpiKey;
  value: number;
  /** 电脑迷你柱（百分比高度，>0 = 有）；手机 .mw-bars 另存（设计稿两边的示例柱不同）。 */
  spark: number[];
  bars: number[];
  /** 电脑：涨跌胶囊（up = 「↑ n」+ 尾字；flat = 一句）。 */
  pill: { kind: "up"; n: number; tail: NsMsg | null } | { kind: "flat"; text: NsMsg };
  note: NsMsg;
  /** 手机小格最后一行：up 胶囊（可带尾字）或一句文字。 */
  mobileSub: { kind: "up"; n: number; tail: NsMsg | null } | { kind: "text"; text: NsMsg };
}

export interface NsHomeEvent {
  id: string;
  href: string;
  cover: string | null;
  month: number;
  day: number;
  title: string;
  /** 「6/21（土）18:30 · 勝どき」 */
  when: NsMsg;
  organizer: string | null;
  /** 我的状态：past → attended = 参加済み / 其他 = 未参加；upcoming → registered = 参加予定 */
  mine: "attended" | "registered" | "none";
  /** 手机卡第三行（会いたい人 · 知り合い / 参加予定の人数）；没有 → null */
  note: NsMsg | null;
}

export interface NsHomeTodo {
  key: string;
  href: string;
  title: string;
  tag: string | null;
  tagKind: NsTagKind;
  memo: string;
  /** 右侧「人 + 期限」格：有联系人 = 头像；没有 = 图标 */
  lead: { initial: string; tone: NsAvatarTone } | { icon: string };
  who: NsMsg;
  due: NsMsg;
  overdue: boolean;
}

export interface NsHomeNudge {
  key: string;
  href: string;
  ctx: { cover: string | null; title: string; sub: NsMsg } | null;
  headline: string;
  /** 中间一行：头像叠 + 文字段（b = 粗体） */
  np: { avatars: string[]; parts: { b?: string; t?: string }[] } | null;
  /** 「話題を作る」交给 iOrbit 的一句 */
  prompt: NsMsg;
}

export interface NsHomeVM {
  /** 页头：问候（按时间）、称呼（姓）、日期；手机副标题用全名 */
  greeting: "morning" | "day" | "evening";
  surname: string;
  fullName: string;
  date: NsMsg;
  /** KPI：缺数据的格不出现（§10 P2「缺」） */
  kpis: NsHomeKpi[];
  /** 引导横条「はじめの 2 ステップ」：null = 不显示（已完成 / 关掉 / 老用户） */
  guide: { done: 0 | 1 | 2; href: string } | null;
  events: { mode: "upcoming" | "past"; total: number; href: string; items: NsHomeEvent[] };
  /** 手机稿的活动区（设计稿手机画板画的是「これからのイベント」，与电脑画板不同；真实数据下两端相同） */
  mobileEvents: NsHomeVM["events"];
  /** null = 今日やること 空状态；hasContacts 决定空状态是否带「名刺をスキャン」 */
  todo: { total: number; rows: NsHomeTodo[] } | null;
  mobileTodo: NsHomeTodo[];
  hasContacts: boolean;
  me: {
    initial: string;
    name: string;
    /** 电脑：「会社 · 役職」 */
    orgLine: string;
    company: string;
    role: string;
    offering: string | null;
    seeking: string | null;
    contacts: { icon: string; text: string }[];
    /** 紹介カード完成度（%）与还缺的项（日文标签） */
    score: number;
    missing: string[];
    editHref: string;
    missingHref: string;
  };
  nudges: NsHomeNudge[];
  /** 手机：活动当天的会場モード横条；null = 今天没有 */
  venue: { pre: boolean; cover: string | null; sub: NsMsg; href: string } | null;
}

export type NsHomeFixtureVariant = "default" | "fresh" | "noplan" | "pre" | "in";

const IMG = (id: string, w: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

/** 设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-home）用；`?nsfx=` 选画板（新用户 / プランなし / 会場モード）。 */
export function nsHomeDesignFixture(variant: NsHomeFixtureVariant = "default"): NsHomeVM {
  const fresh = variant === "fresh";
  const np = variant === "noplan" || fresh;
  const zeros = Array<number>(12).fill(0);
  const up = (n: number, tail: NsMsg | null) => ({ kind: "up" as const, n, tail });
  const flat = (text: NsMsg) => ({ kind: "flat" as const, text });
  const text = (t: NsMsg) => ({ kind: "text" as const, text: t });
  const kpis: NsHomeKpi[] = [
    { key: "network", value: fresh ? 0 : 5, spark: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 20, 20, 40, 40, 100], bars: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 20, 20, 40, 40, 100],
      pill: fresh ? flat("まだいません") : up(2, "今月"), note: fresh ? "名刺を撮ると、ここに数えられます" : "名刺から 3 人 · イベントで 2 人", mobileSub: fresh ? text("まだいません") : up(2, "今月") },
    { key: "cards", value: 0, spark: zeros, bars: fresh ? zeros : [0, 10, 0, 30, 0, 20, 0, 0, 40, 0, 20, 0],
      pill: flat(fresh ? "先月 0 枚" : "先月 2 枚"), note: "名刺を撮ると、ここに数えられます", mobileSub: text("先月 2 枚") },
    { key: "events", value: fresh ? 0 : 2, spark: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0], bars: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0],
      pill: flat(fresh ? "まだありません" : "最後 6/21"), note: fresh ? "申し込んだイベントが、ここに数えられます" : "第4回 中日创业交流会", mobileSub: text(fresh ? "—" : "最後 6/21") },
    { key: "logs", value: fresh ? 0 : 4, spark: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 100], bars: fresh ? zeros : [0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 100],
      pill: fresh ? flat("まだありません") : up(2, "今月"), note: fresh ? "会った・話したを残すと、ここに数えられます" : "面談 2 · メール 1 · 電話 1", mobileSub: fresh ? text("—") : up(2, null) },
  ];
  const ev = (id: string, img: string, month: number, day: number, title: string, when: string, mine: NsHomeEvent["mine"], note: string | null = null): NsHomeEvent =>
    ({ id, href: "/app/events", cover: img, month, day, title, when, organizer: "日中创新创业协会", mine, note });
  const todo = (key: string, title: string, tag: string, tagKind: NsTagKind, memo: string, initial: string, tone: NsAvatarTone, who: string, due: string, overdue = false): NsHomeTodo =>
    ({ key, href: "/app/tasks?tab=todo", title, tag, tagKind, memo, lead: { initial, tone }, who, due, overdue });
  const TODO = [
    todo("t1", "山本 彩さんに資料を再送", "約束", "todo", "DD 資料の最新版を送ると伝えた", "山", "mc3", "山本 彩", "11/20", true),
    todo("t2", "伊藤 直子さんにお礼を送る", "お礼", "offer", "3 日前の面談 · 下書きあり", "伊", "mc4", "伊藤 直子", "今日"),
    todo("t3", "高橋さんに DD 資料を送る", "プラン", "goal", "Step 3 · 10/20 までと言われている", "高", "mc1", "高橋 美咲", "今日"),
  ];
  const TODO_NP = [TODO[0]!, TODO[1]!, todo("t4", "松井 遥さんに紹介を頼む", "求めている", "goal", "「見込み顧客」を紹介できる人 · 製造業", "松", "mc1", "松井 遥", "今週")];
  const MTODO = [
    todo("t1", "山本 彩さんに資料を再送", "約束", "todo", "DD 資料の最新版を送ると伝えた", "山", "mc3", "山本 彩", "11/20", true),
    todo("t2", "伊藤 直子さんにお礼を送る", "お礼", "plain", "3 日前の面談 · 下書きあり", "伊", "mc4", "伊藤 直子", "今日"),
    todo("t3", "高橋さんに DD 資料を送る", "プラン", "goal", "Step 3 · 10/20 まで", "高", "mc1", "高橋 美咲", "今日"),
  ];
  const MTODO_NP = [MTODO[0]!, MTODO[1]!, TODO_NP[2]!];
  return {
    greeting: "morning",
    surname: "佐藤",
    fullName: "佐藤 健一",
    date: "11月29日（土）",
    kpis,
    guide: fresh ? { done: 0, href: "/app/contacts" } : variant === "noplan" ? { done: 1, href: "/app/tasks?tab=plan" } : null,
    events: { mode: "past", total: 4, href: "/app/events?period=past", items: [
      ev("e4", IMG("19020778", 800), 6, 21, "第4回 中日创业交流会", "6/21（土）18:30 · 勝どき", fresh ? "none" : "attended"),
      ev("e3", IMG("31409472", 800), 5, 24, "第3回 中日创业交流会", "5/24（日）14:00 · 銀座", fresh ? "none" : "attended"),
      ev("e2", IMG("29241211", 800), 4, 25, "第2回 中日创业交流会", "4/25（土）18:30 · 勝どき", "none"),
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
      score: 80, missing: ["求めていること"], editHref: "/app/profile?edit=card", missingHref: "/app/profile?edit=tags",
    },
    nudges: [{
      key: "n1", href: "/app/events",
      ctx: { cover: IMG("31558042", 200), title: "日中創業交流会 Vol.5", sub: "12/6（土）· あと 7 日" },
      headline: np ? "あなたが求めている投資家に、2 人会えます" : "プランに合う投資家に、2 人会えます",
      np: { avatars: ["林", "伊"], parts: [{ b: "林 美和" }, { t: " テーブル 3 · " }, { b: "伊藤 直子" }, { t: " Round 2" }] },
      prompt: { k: "「{title}」で会う人との話題を作って", p: { title: "日中創業交流会 Vol.5" } },
    }, {
      // 「別の話題」の次（home-mobile 画板 2 の ③′ 的文字）
      key: "n2", href: "/app/events",
      ctx: { cover: IMG("19020778", 200), title: "CFO Night Tokyo vol.19", sub: "12/11（木）· あと 12 日" },
      headline: "購買担当は、まだ人脈にいません",
      np: { avatars: [], parts: [{ t: "12/11 CFO Night に " }, { b: "購買・調達の人 4 人" }, { t: "が参加予定" }] },
      prompt: { k: "「{title}」で会う人との話題を作って", p: { title: "CFO Night Tokyo vol.19" } },
    }],
    venue: variant === "pre" || variant === "in"
      ? { pre: variant === "pre", cover: IMG("29241211", 200), sub: variant === "pre" ? "日中創業交流会 Vol.5 · 18:30 開始 · 勝どき" : "日中創業交流会 Vol.5 · Round 1 · 残り 32分", href: "/app/events" }
      : null,
  };
}
