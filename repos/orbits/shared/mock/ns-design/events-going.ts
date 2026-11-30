// イベント二级 · 参加イベント / 評価（NSW4-D）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-eventGoing / ns-eventAssess）用。
// 设计稿：events-detail-new-style.html（电脑）/ events-detail-mobile.html（手机）同名画板。界面文字 { ja, zh, en }（ja = 设计稿原文）；数据是 string。
import type { NsAssessFixtureVariant, NsAssessRow, NsAssessVM, NsGoingFixtureVariant, NsGoingVM, NsEventsHead } from "../../../app/(app)/app/orbit-ns/events/going/going-vm";
import { nsEventsDesignFixture } from "./events";

const PX = (id: number, w = 800) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

function head(fresh: boolean): NsEventsHead {
  const base = nsEventsDesignFixture("default");
  return fresh ? { going: 0, attended: 0, next: null, tabCount: 0 } : { ...base.head, tabCount: base.tabCount };
}

/** `?nsfx=fresh`（空 · 新用户）/ `code`（参加コードを入力：错误状态）。 */
export function nsGoingDesignFixture(variant: NsGoingFixtureVariant = "default"): NsGoingVM {
  if (variant !== "default") {
    return { head: head(true), upcoming: [], past: [], prep: null, emptyPlain: variant === "code", codeInit: variant === "code" ? { value: "K7Q2 9M", error: true } : null };
  }
  return {
    head: head(false),
    upcoming: [{
      id: "e5", href: "/app/events", month: 12, day: 6, past: false, title: "日中創業交流会 Vol.5", sub: "12/6（土）18:30 · 勝どき · あと 7 日",
      tag: { k: "offer", l: { ja: "参加確定", zh: "已确认参加", en: "Confirmed" } }, mm: { ja: "席は開始 1 時間前に公開", zh: "座位开始前 1 小时公布", en: "Seats out 1 hour before" },
      people: { initials: ["王", "佐"], label: { ja: "知り合い 2", zh: "认识的人 2", en: "People you know 2" } }, act: { label: { ja: "会う準備", zh: "见面准备", en: "Prep" }, href: "/app/events" },
    }],
    past: [
      { id: "e4", href: "/app/events", month: 6, day: 21, past: true, title: "第4回 中日创业交流会", sub: "6/21（土）· 勝どき", tag: { k: "plain", l: { ja: "参加した", zh: "参加了", en: "Attended" } },
        mm: { ja: "次の一手 2 / 3", zh: "下一步 2 / 3", en: "Next step 2 / 3" }, people: { initials: ["王", "高", "清"], label: { ja: "会った人 3", zh: "见过的人 3", en: "People met 3" } }, act: { label: { ja: "ふりかえり", zh: "回顾", en: "Recap" }, href: "/app/events" } },
      { id: "e3", href: "/app/events", month: 5, day: 24, past: true, title: "第3回 中日创业交流会", sub: "5/24（日）· 銀座", tag: { k: "plain", l: { ja: "参加した", zh: "参加了", en: "Attended" } },
        mm: { ja: "次の一手 確定済み", zh: "下一步 已确定", en: "Next step done" }, people: { initials: ["伊", "佐"], label: { ja: "会った人 2", zh: "见过的人 2", en: "People met 2" } }, act: { label: { ja: "ふりかえり", zh: "回顾", en: "Recap" }, href: "/app/events" } },
    ],
    // 一级稿的准备清单末行是旧句「当日の席（前日に決まります）」；events-detail 稿是新句（开始 1 小时前公开）。
    prep: (() => { const p = nsEventsDesignFixture("default").prep; return p ? { ...p, checks: p.checks?.map((c) => (c.state === "wait" ? { ...c, label: { ja: "席とおすすめ（開始 1 時間前に公開）", zh: "座位和推荐（开始前 1 小时公开）", en: "Seats & picks (shown 1 hour before)" } } : c)) ?? null } : null; })(),
  };
}

const ROWS: NsAssessRow[] = [
  { id: "a1", month: 12, day: 12, title: "シリーズA 実務勉強会 #12", sub: "12/12（金）19:00 · オンライン · ¥3,000", subM: "12/12（金）· オンライン · テーマが近い",
    tag: { k: "goal", l: { ja: "投資家", zh: "投资人", en: "Investors" } }, mm: "VC 2名（登壇）· テーマが近い",
    source: { icon: "link", label: "peatix.com", when: { t: { ja: "{d} に調べた", zh: "{d} 查过", en: "Checked {d}" }, p: { d: "11/27" } } } },
  { id: "a2", month: 12, day: 18, title: "製造業 DX カンファレンス 大阪", sub: "12/18（木）· グランフロント大阪 · 無料", subM: "12/18（木）· 大阪 · 移動が長い",
    tag: { k: "goal", l: { ja: "テーマ", zh: "主题", en: "Theme" } }, mm: "製造業 DX 責任者 · 移動が長い",
    source: { icon: "link", label: "connpass.com", when: { t: { ja: "{d} に調べた", zh: "{d} 查过", en: "Checked {d}" }, p: { d: "11/24" } } } },
  { id: "a3", month: 12, day: 3, title: "丸の内スタートアップ朝会 #42", sub: "12/3（水）8:00 · 丸の内 · ¥1,000", subM: "同じ時間に予定があります",
    tag: { k: "ask", l: { ja: "予定", zh: "日程", en: "Schedule" } }, mm: { ja: "同じ時間に予定があります", zh: "同一时间已有安排", en: "You have plans at that time" },
    source: { icon: "image", label: { ja: "ポスターから", zh: "来自海报", en: "From poster" }, when: { t: { ja: "{d} に調べた", zh: "{d} 查过", en: "Checked {d}" }, p: { d: "11/20" } } } },
];

/** `?nsfx=reading`（読み取り中）/ `failed`（URL 読み取り失敗 · ログインが必要）/ `fill`（ポスター補完）。 */
export function nsAssessDesignFixture(variant: NsAssessFixtureVariant = "default"): NsAssessVM {
  const base: NsAssessVM = {
    head: head(false),
    band: { total: 3, clash: 1, groups: [{ cls: "a1", label: { ja: "URL", zh: "网址", en: "URL" }, n: 2 }, { cls: "a3", label: { ja: "ポスター", zh: "海报", en: "Poster" }, n: 1 }] },
    rows: ROWS, selected: "a1", url: "", busy: false, aiRead: true, fill: null,
    panel: {
      kind: "result", id: "a1", src: { t: { ja: "{v} から読み取りました · {d}", zh: "已从 {v} 读取 · {d}", en: "Read from {v} · {d}" }, p: { v: "peatix.com", d: "11/27" } }, url: "https://peatix.com",
      month: 12, day: 12, title: "シリーズA 実務勉強会 #12", org: "スタートアップ CFO 会",
      kv: [
        { l: { ja: "日時", zh: "日期", en: "Date" }, v: "12/12（金）19:00–21:00", r: { ja: "予定は空いています", zh: "当天日程空着", en: "You're free then" } },
        { l: { ja: "場所", zh: "地点", en: "Place" }, v: "オンライン" },
        { l: { ja: "参加費", zh: "费用", en: "Fee" }, v: "¥3,000" },
        { l: { ja: "登壇", zh: "演讲", en: "Talk" }, v: "3名", s: "VC 2 · 弁護士 1", desktopOnly: true },
      ],
      rel: [
        { icon: "users", main: "会いたい人 · VC 2名", basis: "登壇者より · 参加者は非公開", warn: false },
        { icon: "target", main: "目標の「資金調達」に近いテーマ", basis: "イベント説明より", warn: false },
      ],
      relM: [{ icon: "target", main: "目標の「資金調達」に近いテーマ", basis: "イベント説明より", warn: false }],
      note: { t: { ja: "読み取れなかった項目：{v}", zh: "没读到的项目：{v}", en: "Couldn't read: {v}" }, p: { v: { ja: "参加者の構成", zh: "参加者构成", en: "who's attending" } } },
      decision: null,
    },
  };
  if (variant === "reading") return { ...base, selected: null, url: "https://connpass.com/event/339812/", busy: true, panel: { kind: "reading", host: "connpass.com", step: 1, firstSeconds: "2" } };
  if (variant === "failed") return { ...base, url: "https://members.example-club.jp/events/1204", panel: { kind: "failed", id: "f1", host: "members.example-club.jp", reason: "login_required", candidates: [] } };
  if (variant === "fill") {
    return {
      ...base, panel: { kind: "posterReading" },
      fill: { id: "p1", poster: PX(31409472), blurry: true, title: "東京 Founders Night 2026 冬", organizer: "Founders Tokyo", when: "2026-12-13T19:00", whenText: "12/13（土）19:00", venue: "", fee: "unknown", amount: "",
        basis: { organizer: "guessed", startsAt: "guessed", venue: "missing" }, whenHint: "ポスターの「12.13 SAT」から", focusVenue: true },
    };
  }
  return base;
}
