import type { HostReportAll, HostReportMine } from "../src/api/contract/host-console";
import type { ReportSample } from "../src/ns/pages/host-report/NsHostReportView";
import { consoleFixture } from "./ns-host-console-mobile";

const show = consoleFixture(47);
export const reportPastTitle = "第4回 中日創業交流会";
export const reportTitle = show.data.event.title;
export const BeforeWhen = show.sample.when;
export const AfterWhen = "6/21（土）18:30 · 勝どきサンスクエア 3F";
const base: HostReportAll = {
  state: "before", applied: 48, capacity: 60, daysToStart: 7, daysSincePublish: 17, daysPublishToEvent: 24,
  trend: show.data.trend, trendStartDate: "2025-11-16", trendLabels: [], checkInRate: null, checkedIn: null, exchanges: null,
  exchangesPerPerson: null, exchangeRate: null, followups: null, followupRate: null, followupWindowDays: 7,
  funnel: { exchanged: null, drafted: null, followed: null, meetings: null }, tables: [],
  tableNote: null, standingQuestion: null, standing: [], suppressedBelow: 3,
};
export const beforeReport = base;
export const afterReport: HostReportAll = {
  ...base, state: "after", applied: 41, checkedIn: 36, checkInRate: 88, exchanges: 74, exchangesPerPerson: 4.1, exchangeRate: 83,
  funnel: { exchanged: 30, drafted: 21, followed: 15, meetings: 4 },
  tables: [16, 11, 14, 9, 13, 11].map((exchanges, i) => ({ exchanges, round: 1, table: String(i + 1) })),
  standing: [
    { label: "創業者", percent: 39 }, { label: "事業会社", percent: 25 }, { label: "投資家", percent: 17 },
    { label: "士業", percent: 11 }, { label: "学生・研究者", percent: 8 }, { label: "その他", percent: null },
  ],
};
export const mineReport: HostReportMine = {
  met: 9, exchanged: 9, followed: 4, followTotal: 9, contributionLabel: "VC・投資家", contributionDelta: 2, contributionScore: null,
  contributionHave: 3, contributionTarget: 7, contributionGoal: "Step 3 投資家リスト", contributionDetail: null,
  daysSinceExchange: 3, logSuggestion: null,
  unfollowed: [
    ["王", "王 浩然", "星海資本", "投資", "2"], ["伊", "伊藤 直子", "ハルモニア", "事業開発", "2"],
    ["張", "張 亮", "深圳智造", "海外事業", "5"], ["鈴", "鈴木 大輔", "北辰製作所", "DX 推進", "5"],
    ["周", "周 静", "上海言川", "マーケティング", "1"],
  ].map(([initial = "", name = "", org = "", role = "", table = ""], i) => ({ initial, name, org, role, table, standing: null, contactId: String(i) })),
};
export const beforeReportSample: ReportSample = { steps: ["いま ", "申込受付", " · 11/12 公開", "レポート 開催後"] };
export const afterReportSample: ReportSample = {
  summary: ["来場者の 8割以上が名刺を交換。会後にフォローしたのは、交換した人の", "半分", "です"],
  checked: "来場 36名", standingCounts: [14, 9, 6, 4, 3, 0], standing: ["創業者がいちばん多く ", "4割"],
};
export const mineReportSample: ReportSample = { planRows: [
  { title: "VC・投資家 +2名", detail: "Step 3 投資家リスト · 3 / 7人" },
  { title: "事業会社の購買担当 +1名", detail: "Step 2 販路づくり · 1 / 3人" },
] };
export const noPlanReportSample: ReportSample = { noPlanRows: [
  { title: "投資家 +2名", detail: "王 浩然 · 伊藤 直子 · 投資・金融" },
  { title: "見込み顧客 +1名", detail: "鈴木 大輔 · 製造業の購買担当" },
  { title: "あなたを求めている人 +3名", detail: "「日本市場のネットワーク」を探している" },
] };
