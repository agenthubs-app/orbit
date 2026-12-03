import type { HostSetupQuestion, HostSetupResponse } from "../src/api/contract/host-console";
import type { SetupSample } from "../src/ns/pages/host-setup/NsHostSetupView";
import { consoleFixture } from "./ns-host-console-mobile";

const { data: { event }, sample: { when } } = consoleFixture(47);
export const setupWhen = when;
const single = (id: string, prompt: string, choices: string): HostSetupQuestion =>
  ({ id, prompt, kind: "single", required: true, options: choices.split(" / ") });
const double = (id: string, prompt: string, choices: string, required = false): HostSetupQuestion =>
  ({ id, prompt, kind: "multiple", required, options: choices.split(" / ") });
const free = (id: string, prompt: string): HostSetupQuestion =>
  ({ id, prompt, kind: "free", required: false, options: [] });
const position = single("role", "あなたの立場に近いものを選んでください", "創業者 / 投資家 / 事業会社 / 士業 / 学生・研究者");
const theme = double("topic", "今回いちばん話したいテーマ（2つまで）", "資金調達 / 日本の販路 / 採用 / 会社設立 / 中国からの調達", true);
const seek = free("seek", "会いたい人の条件があれば教えてください");
const offer = double("offer", "提供できること", "投資 / 販路 / 技術 / 採用 / 専門知識");
export const setupQuestions = [position, theme, seek, offer];
const description = [
  "## こんな方に", "- 日本で事業を始めた・始めたい中国出身の起業家",
  "- 日中のスタートアップに投資する方、組みたい事業会社の方", "## 当日の流れ",
  "受付・ネットワーキングのあと、**テーブルトークを 2ラウンド**。席は申込回答をもとに主催者が決めます。",
].join("\n");
export const questionLibrarySample = {
  categories: ["all", "role", "motivation", "industry", "logistics"] as const,
  rows: [
    { ...position, options: [...position.options.slice(0, 4), "学生"] },
    { ...theme, options: theme.options.slice(0, 4) },
    single("industry", "あなたの業界を選んでください", "製造 / IT / 消費財 / 金融 / 物流 / その他"),
    single("stage", "会社のフェーズ", "構想 / シード / シリーズA以降 / 事業会社"),
    offer, seek, free("challenge", "いまいちばんの課題"),
    single("attendance", "参加は何回目ですか？", "初めて / 2〜3回目 / 4回以上"),
    single("wechat", "WeChat グループに参加済みですか？", "参加済み / まだ"),
    free("diet", "食事の配慮が必要な場合はご記入ください"),
  ],
};
export function setupFixture(empty: boolean): { data: HostSetupResponse; sample: SetupSample } {
  return {
    data: {
      event, formPublished: !empty, description: empty ? "" : description, questions: empty ? [] : setupQuestions,
      capacity: 60, registrationClosesAt: null, admissionMode: "first_come", applyPath: "/e/nicchu-vol5",
      unpublishedChanges: empty ? 0 : 1, savedAt: null, suggestion: null, notices: [], hostNote: empty ? null : "ひとこと", revision: 1,
    },
    sample: {
      headline: empty ? ["テンプレートを選ぶと、説明文と質問が入ります", "", ""] : ["未公開の変更が ", "1件", "あります（Q4）"],
      detail: empty ? "公開すると申込ページが開きます" : "2分前に自動保存 · 公開するまで申込ページは前の内容です",
      progress: empty ? [true, false, true, false] : [true, true, true, true],
      left: empty ? ["いま ", "説明文", ""] : ["いま ", "公開", " · 11/12 公開"],
      ...(empty ? { right: "受付の設定 済み" } : { descriptionCount: 412 }),
      groupValue: "開始 1時間前", groupDetail: "グループとおすすめは開始 1時間前に参加者へ公開 · マッチングから早めることもできます",
      settingsLink: "orbit.app/e/nicchu-vol5", previewWhen: "12/6（土）18:30 · 勝どき · 参加費 2,000円",
      previewDescription: empty ? "" : "中日の起業家・投資家・事業会社が、テーブルを囲んで話す交流会です。",
      previewQuestion: "Q1 あなたの立場に近いもの", prefillSummary: "定型 4種 · ひとこと あり",
      noticeDetail: "申込の確認・グループとおすすめの公開・参加の取り消し・プロフィール未完了",
      contact: "WeChat · LINE", agenda: "18:30 受付 · 19:20 第1ラウンド · 20:10 第2ラウンド ほか",
    },
  };
}
