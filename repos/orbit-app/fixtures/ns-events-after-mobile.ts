// B2 design-only examples; no API or AI calls.
import type { NsAddPerson, NsAddTag, NsAfterAdd } from "../src/ns/pages/events-after/after-add-model";
import type { NsAfterVM } from "../src/ns/pages/events-after/events-after-types";
const fixtures = {
  empty: {
    eventId: "fx-event",
    backLabel: "日中創業交流会 Vol.5",
    sub: "12/6（土）21:30 終了",
    layout: "empty",
    kpis: [],
    met: [],
    summary: null,
    steps: [
      {
        id: "x1",
        a: "清",
        seed: null,
        name: "清水 玲奈",
        sub: "日新商事 · 新規事業",
        subM: "日新商事",
        checked: true,
        draft: "お礼",
        date: "12/9（火）",
        followupDate: "2026-12-09",
        plan: "Step 2 · 協業先",
        planKey: "Step 2 · 協業先",
      },
      {
        id: "x2",
        a: "王",
        seed: null,
        name: "王 磊",
        sub: "華信キャピタル",
        subM: "華信キャピタル",
        checked: true,
        draft: "お礼",
        date: "12/10（水）",
        followupDate: "2026-12-09",
        plan: null,
        planKey: null,
      },
    ],
    tabs: null,
    voice: true,
    makeDraft: true,
    event: {
      cover:
        "https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=800",
      title: "日中創業交流会 Vol.5",
      sub: "12/6（土）· 参加者 48名",
    },
    confirmed: false,
    draftOpen: null,
    drafts: [
      {
        stepId: "s1",
        a: "陳",
        seed: null,
        name: "陳 思遠",
        sub: "越境 EC · 創業者 · 12/6 に人脈に追加",
        to: "chen.siyuan@example.com",
        subject: "昨日はありがとうございました（日中創業交流会 Vol.5）",
        body: "陳さん\n\n昨日はテーブル 7 でご一緒できてうれしかったです。Lineup の中村です。\nお話しした、日本の倉庫選びのチェックリストをお送りします。\n\n物流パートナーの件、もしよければ来週 30分ほどお話しできませんか。\n候補：12/9（火）10:00 / 12/10（水）14:00\n\n中村 拓也",
        basis: "根拠：会場のメモ「倉庫選び · 資料を送る」· Round 2 テーブル 7",
      },
    ],
  },
  few: {
    eventId: "fx-event",
    backLabel: "日中創業交流会 Vol.5",
    sub: "12/6（土）21:30 終了",
    layout: "few",
    kpis: [
      {
        l: "同席した人",
        n: 5,
        u: "人",
        avs: [
          {
            a: "林",
            seed: null,
          },
          {
            a: "陳",
            seed: null,
          },
          {
            a: "伊",
            seed: null,
          },
        ],
      },
      {
        l: "人脈に追加",
        n: 3,
        u: "人",
        pb: 60,
      },
      {
        l: "お礼の下書き",
        n: 2,
        u: "件",
        pips: {
          n: 3,
          on: 2,
        },
      },
    ],
    met: [
      {
        no: "3",
        title: "Round 1 · テーブル 3",
        sub: "テーマ「資金調達」",
        people: [
          {
            a: "林",
            seed: null,
            name: "林 美和",
            sub: "不動産ファンド · VP",
            st: "added",
          },
          {
            a: "王",
            seed: null,
            name: "王 磊",
            sub: "華信キャピタル",
            st: "in",
          },
          {
            a: "張",
            seed: null,
            name: "張 雨涵",
            sub: "ハルモニア · CEO",
            st: "add",
          },
        ],
      },
      {
        no: "7",
        title: "Round 2 · テーブル 7",
        sub: "テーマ「日本進出」· 林 美和 も同席",
        people: [
          {
            a: "陳",
            seed: null,
            name: "陳 思遠",
            sub: "越境 EC · 創業者",
            st: "added",
          },
          {
            a: "伊",
            seed: null,
            name: "伊藤 直子",
            sub: "東都ベンチャーズ",
            st: "added",
          },
        ],
      },
    ],
    summary: {
      text: "同じテーブルの投資家 2名（林さん・伊藤さん）と話せました。伊藤さんとは 12/10 の面談候補を出しています。陳さんとは物流の話で意気投合、資料を送る約束をしました。",
      label: "AI 下書き · 編集できます",
      basis: "根拠：席の記録 · 会場のメモ 2件",
      editable: true,
    },
    steps: [
      {
        id: "s1",
        a: "陳",
        seed: null,
        name: "陳 思遠",
        sub: "越境 EC · 創業者",
        subM: "越境 EC",
        checked: true,
        draft: "資料の送付",
        date: "12/9（火）",
        followupDate: "2026-12-09",
        plan: "Step 2 · 協業先",
        planKey: "Step 2 · 協業先",
      },
      {
        id: "s2",
        a: "伊",
        seed: null,
        name: "伊藤 直子",
        sub: "東都ベンチャーズ",
        subM: "東都ベンチャーズ",
        checked: true,
        draft: "面談の候補",
        date: "12/10（水）",
        followupDate: "2026-12-09",
        plan: "Step 3 · 投資家リスト",
        planKey: "Step 3 · 投資家リスト",
      },
      {
        id: "s3",
        a: "林",
        seed: null,
        name: "林 美和",
        sub: "不動産ファンド · VP",
        subM: "不動産ファンド",
        checked: false,
        draft: null,
        date: "12/12（金）",
        followupDate: "2026-12-09",
        plan: null,
        planKey: null,
      },
    ],
    tabs: null,
    voice: true,
    makeDraft: true,
    event: {
      cover:
        "https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=800",
      title: "日中創業交流会 Vol.5",
      sub: "12/6（土）· 参加者 48名",
    },
    confirmed: false,
    draftOpen: null,
    drafts: [
      {
        stepId: "s1",
        a: "陳",
        seed: null,
        name: "陳 思遠",
        sub: "越境 EC · 創業者 · 12/6 に人脈に追加",
        to: "chen.siyuan@example.com",
        subject: "昨日はありがとうございました（日中創業交流会 Vol.5）",
        body: "陳さん\n\n昨日はテーブル 7 でご一緒できてうれしかったです。Lineup の中村です。\nお話しした、日本の倉庫選びのチェックリストをお送りします。\n\n物流パートナーの件、もしよければ来週 30分ほどお話しできませんか。\n候補：12/9（火）10:00 / 12/10（水）14:00\n\n中村 拓也",
        basis: "根拠：会場のメモ「倉庫選び · 資料を送る」· Round 2 テーブル 7",
      },
    ],
  },
  many: {
    eventId: "fx-event",
    backLabel: "日中創業交流会 Vol.5",
    sub: "12/6（土）21:30 終了",
    layout: "many",
    kpis: [
      {
        l: "同席した人",
        n: 7,
        u: "人",
        avs: [
          {
            a: "陳",
            seed: null,
          },
          {
            a: "伊",
            seed: null,
          },
          {
            a: "林",
            seed: null,
          },
        ],
      },
      {
        l: "人脈に追加",
        n: 24,
        u: "人",
        pb: 100,
      },
      {
        l: "お礼の下書き",
        n: 5,
        u: "件",
        pips: {
          n: 5,
          on: 5,
        },
      },
    ],
    met: [],
    summary: {
      text: "陳さんとは物流、伊藤さんとはシリーズA の話が中心でした。",
      label: "AI 下書き",
      basis: "根拠：席の記録 · 会場のメモ",
      editable: true,
    },
    steps: [
      {
        id: "s1",
        a: "陳",
        seed: null,
        name: "陳 思遠",
        sub: "越境 EC · 創業者",
        subM: "越境 EC",
        checked: true,
        draft: "資料の送付",
        date: "12/9（火）",
        followupDate: "2026-12-09",
        plan: "Step 2 · 協業先",
        planKey: "Step 2 · 協業先",
      },
      {
        id: "s2",
        a: "伊",
        seed: null,
        name: "伊藤 直子",
        sub: "東都ベンチャーズ",
        subM: "東都ベンチャーズ",
        checked: true,
        draft: "面談の候補",
        date: "12/10（水）",
        followupDate: "2026-12-09",
        plan: "Step 3 · 投資家リスト",
        planKey: "Step 3 · 投資家リスト",
      },
      {
        id: "s3",
        a: "林",
        seed: null,
        name: "林 美和",
        sub: "不動産ファンド · VP",
        subM: "不動産ファンド",
        checked: true,
        draft: "お礼",
        date: "12/10（水）",
        followupDate: "2026-12-09",
        plan: "Step 3 · 投資家リスト",
        planKey: "Step 3 · 投資家リスト",
      },
      {
        id: "s4",
        a: "張",
        seed: null,
        name: "張 雨涵",
        sub: "ハルモニア · CEO",
        subM: "ハルモニア",
        checked: true,
        draft: "採用の相談",
        date: "12/11（木）",
        followupDate: "2026-12-09",
        plan: null,
        planKey: null,
      },
      {
        id: "s5",
        a: "王",
        seed: null,
        name: "王 磊",
        sub: "華信キャピタル",
        subM: "華信キャピタル",
        checked: true,
        draft: "お礼",
        date: "12/11（木）",
        followupDate: "2026-12-09",
        plan: "Step 3 · 投資家リスト",
        planKey: "Step 3 · 投資家リスト",
      },
      {
        id: "s6",
        a: "劉",
        seed: null,
        name: "劉 洋",
        sub: "深圳ハードウェア",
        subM: "深圳ハードウェア",
        checked: false,
        draft: null,
        date: "12/12（金）",
        followupDate: "2026-12-09",
        plan: null,
        planKey: null,
      },
      {
        id: "s7",
        a: "清",
        seed: null,
        name: "清水 玲奈",
        sub: "日新商事 · 新規事業",
        subM: "日新商事",
        checked: false,
        draft: null,
        date: "12/12（金）",
        followupDate: "2026-12-09",
        plan: null,
        planKey: null,
      },
      {
        id: "s8",
        a: "山",
        seed: null,
        name: "山本 彩",
        sub: "グロース会計事務所",
        subM: "グロース会計事務所",
        checked: false,
        draft: null,
        date: "12/15（月）",
        followupDate: "2026-12-09",
        plan: null,
        planKey: null,
      },
    ],
    tabs: {
      all: 24,
      checked: 5,
      notDrafted: 19,
    },
    voice: true,
    makeDraft: true,
    event: {
      cover:
        "https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=800",
      title: "日中創業交流会 Vol.5",
      sub: "12/6（土）· 参加者 48名",
    },
    confirmed: false,
    draftOpen: null,
    drafts: [
      {
        stepId: "s1",
        a: "陳",
        seed: null,
        name: "陳 思遠",
        sub: "越境 EC · 創業者 · 12/6 に人脈に追加",
        to: "chen.siyuan@example.com",
        subject: "昨日はありがとうございました（日中創業交流会 Vol.5）",
        body: "陳さん\n\n昨日はテーブル 7 でご一緒できてうれしかったです。Lineup の中村です。\nお話しした、日本の倉庫選びのチェックリストをお送りします。\n\n物流パートナーの件、もしよければ来週 30分ほどお話しできませんか。\n候補：12/9（火）10:00 / 12/10（水）14:00\n\n中村 拓也",
        basis: "根拠：会場のメモ「倉庫選び · 資料を送る」· Round 2 テーブル 7",
      },
    ],
  },
  draft: {
    eventId: "fx-event",
    backLabel: "日中創業交流会 Vol.5",
    sub: "12/6（土）21:30 終了",
    layout: "few",
    kpis: [
      {
        l: "同席した人",
        n: 5,
        u: "人",
        avs: [
          {
            a: "林",
            seed: null,
          },
          {
            a: "陳",
            seed: null,
          },
          {
            a: "伊",
            seed: null,
          },
        ],
      },
      {
        l: "人脈に追加",
        n: 3,
        u: "人",
        pb: 60,
      },
      {
        l: "お礼の下書き",
        n: 2,
        u: "件",
        pips: {
          n: 3,
          on: 2,
        },
      },
    ],
    met: [
      {
        no: "3",
        title: "Round 1 · テーブル 3",
        sub: "テーマ「資金調達」",
        people: [
          {
            a: "林",
            seed: null,
            name: "林 美和",
            sub: "不動産ファンド · VP",
            st: "added",
          },
          {
            a: "王",
            seed: null,
            name: "王 磊",
            sub: "華信キャピタル",
            st: "in",
          },
          {
            a: "張",
            seed: null,
            name: "張 雨涵",
            sub: "ハルモニア · CEO",
            st: "add",
          },
        ],
      },
      {
        no: "7",
        title: "Round 2 · テーブル 7",
        sub: "テーマ「日本進出」· 林 美和 も同席",
        people: [
          {
            a: "陳",
            seed: null,
            name: "陳 思遠",
            sub: "越境 EC · 創業者",
            st: "added",
          },
          {
            a: "伊",
            seed: null,
            name: "伊藤 直子",
            sub: "東都ベンチャーズ",
            st: "added",
          },
        ],
      },
    ],
    summary: {
      text: "同じテーブルの投資家 2名（林さん・伊藤さん）と話せました。伊藤さんとは 12/10 の面談候補を出しています。陳さんとは物流の話で意気投合、資料を送る約束をしました。",
      label: "AI 下書き · 編集できます",
      basis: "根拠：席の記録 · 会場のメモ 2件",
      editable: true,
    },
    steps: [
      {
        id: "s1",
        a: "陳",
        seed: null,
        name: "陳 思遠",
        sub: "越境 EC · 創業者",
        subM: "越境 EC",
        checked: true,
        draft: "資料の送付",
        date: "12/9（火）",
        followupDate: "2026-12-09",
        plan: "Step 2 · 協業先",
        planKey: "Step 2 · 協業先",
      },
      {
        id: "s2",
        a: "伊",
        seed: null,
        name: "伊藤 直子",
        sub: "東都ベンチャーズ",
        subM: "東都ベンチャーズ",
        checked: true,
        draft: "面談の候補",
        date: "12/10（水）",
        followupDate: "2026-12-09",
        plan: "Step 3 · 投資家リスト",
        planKey: "Step 3 · 投資家リスト",
      },
      {
        id: "s3",
        a: "林",
        seed: null,
        name: "林 美和",
        sub: "不動産ファンド · VP",
        subM: "不動産ファンド",
        checked: false,
        draft: null,
        date: "12/12（金）",
        followupDate: "2026-12-09",
        plan: null,
        planKey: null,
      },
    ],
    tabs: null,
    voice: true,
    makeDraft: true,
    event: {
      cover:
        "https://images.pexels.com/photos/29241211/pexels-photo-29241211.jpeg?auto=compress&cs=tinysrgb&w=800",
      title: "日中創業交流会 Vol.5",
      sub: "12/6（土）· 参加者 48名",
    },
    confirmed: false,
    draftOpen: {
      stepId: "s1",
      a: "陳",
      seed: null,
      name: "陳 思遠",
      sub: "越境 EC · 創業者 · 12/6 に人脈に追加",
      to: "chen.siyuan@example.com",
      subject: "昨日はありがとうございました（日中創業交流会 Vol.5）",
      body: "陳さん\n\n昨日はテーブル 7 でご一緒できてうれしかったです。Lineup の中村です。\nお話しした、日本の倉庫選びのチェックリストをお送りします。\n\n物流パートナーの件、もしよければ来週 30分ほどお話しできませんか。\n候補：12/9（火）10:00 / 12/10（水）14:00\n\n中村 拓也",
      basis: "根拠：会場のメモ「倉庫選び · 資料を送る」· Round 2 テーブル 7",
    },
    drafts: [
      {
        stepId: "s1",
        a: "陳",
        seed: null,
        name: "陳 思遠",
        sub: "越境 EC · 創業者 · 12/6 に人脈に追加",
        to: "chen.siyuan@example.com",
        subject: "昨日はありがとうございました（日中創業交流会 Vol.5）",
        body: "陳さん\n\n昨日はテーブル 7 でご一緒できてうれしかったです。Lineup の中村です。\nお話しした、日本の倉庫選びのチェックリストをお送りします。\n\n物流パートナーの件、もしよければ来週 30分ほどお話しできませんか。\n候補：12/9（火）10:00 / 12/10（水）14:00\n\n中村 拓也",
        basis: "根拠：会場のメモ「倉庫選び · 資料を送る」· Round 2 テーブル 7",
      },
    ],
  },
} as Record<string, NsAfterVM>;
export function afterFixture(variant: string): NsAfterVM {
  return fixtures[variant] ?? fixtures.empty!;
}

// 12-06 · 会った人を人脈に追加（#51–#55，#23 入口卡）：设计稿同款示例（Web shared/mock/ns-design/events-after.ts 的手机字段）。
const P = (id: string, a: string, name: string, subM: string, why: string, tags: NsAddTag[], industry: string, known = false): NsAddPerson =>
  ({ id, a, seed: null, name, subM, why, tags, industry, known, contactId: null });
const CHEN = P("p-chen", "陳", "陳 思遠", "越境 EC", "日本の物流パートナーを探しています", ["rec", "wanted", "same"], "EC・物流");
const ZHANG = P("p-zhang", "張", "張 雨涵", "ハルモニア", "エンジニア採用の相談先を探しています", ["rec", "wanted", "same"], "SaaS");
const LIU = P("p-liu", "劉", "劉 洋", "深圳ハードウェア", "日本法人を立ち上げたばかり", ["rec", "wanted"], "ハードウェア");
const LIN = P("p-lin", "林", "林 美和", "不動産ファンド", "シード〜シリーズA を見ています", ["rec", "same"], "不動産・金融");
const SHIMIZU = P("p-shimizu", "清", "清水 玲奈", "日新商事", "中国市場との協業先を探しています", ["rec"], "商社");
const ITO = P("p-ito", "伊", "伊藤 直子", "東都ベンチャーズ", "SaaS・製造業 DX に投資", ["rec", "wanted", "same"], "VC", true);
const TAKA = P("p-taka", "高", "高橋 誠", "M&A アドバイザー", "", ["same"], "M&A・コンサル");
const WANG = P("p-wang", "王", "王 磊", "華信キャピタル", "", ["same"], "VC", true);
const KOBA = P("p-koba", "小", "小林 誠", "クロスリンク", "", ["wanted"], "SaaS");
const ZHOU = P("p-zhou", "周", "周 婷", "杭州デザイン", "", ["wanted"], "デザイン");
const RECS = [CHEN, ZHANG, LIU, LIN, SHIMIZU, ITO];
const ALL = [CHEN, ZHANG, LIU, LIN, SHIMIZU, ITO, TAKA, WANG, KOBA, ZHOU];
const noRec = (p: NsAddPerson): NsAddPerson => ({ ...p, tags: p.tags.filter((k) => k !== "rec") });
const INDUSTRIES = ([["SaaS", 9], ["EC・物流", 6], ["VC", 7], ["不動産・金融", 5], ["製造業", 5], ["ハードウェア", 4], ["未設定", 12]] as const).map(([label, n]) => ({ label, n }));
/** board：23 = 入口卡；51 推荐；52 整页；53 絞り込み；54 没有推荐；55 完成。 */
export function afterAddFixture(board: number): NsAfterAdd | null {
  const base = { total: 48, counts: { rec: 6, same: 6, wanted: 6 }, industries: INDUSTRIES, pending: [ZHANG, LIU, SHIMIZU] };
  if (board === 23) return { source: "recs", list: RECS, ...base };
  if (board === 51) return { source: "recs", list: RECS, ...base, fixture: { pool: ALL } };
  if (board === 52) return { source: "recs", list: RECS, ...base, fixture: { pool: ALL, open: "pick", selected: 7 } };
  if (board === 53)
    return { source: "recs", list: RECS, ...base, fixture: { pool: ALL, open: "filters", selected: 7, staged: { chips: ["same"], industries: ["SaaS", "EC・物流"], count: 2 } } };
  if (board === 54)
    return { source: "same", list: [CHEN, ZHANG, LIN, ITO, TAKA, WANG].map(noRec), ...base, counts: { rec: 0, same: 6, wanted: 6 }, pending: [], fixture: { pool: ALL.map(noRec) } };
  if (board === 55) return { source: "recs", list: RECS, ...base, fixture: { pool: ALL, done: { n: 7, people: [CHEN, ZHANG, LIU, LIN, SHIMIZU, TAKA, KOBA] } } };
  return null;
}
