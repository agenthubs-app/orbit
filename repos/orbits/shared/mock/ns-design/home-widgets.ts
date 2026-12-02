// W1 local design fixture: global overlays desktop #45–49 / mobile #86–90.
import type { HomeOptionalKey, HomeWidgetState } from "../../../app/(app)/app/orbit-ns/home/home-widgets-model";
import { homeFallbackMoves } from "../../../app/(app)/app/orbit-ns/home/home-widgets-model";
import type { NsDecision } from "../../../app/(app)/app/orbit-ns/tasks/tasks-vm";
const decision = (key: string, icon: string, mobileIcon: string, src: NsDecision["src"], title: string, sub: string, yes: NsDecision["yes"], no: NsDecision["no"]): NsDecision => ({ key, icon, mobileIcon, src, title, sub, yes, no });
export function homeWidgetsFixture(variant: string): Record<HomeOptionalKey, HomeWidgetState> {
  if (variant === "loading") return { pending: { kind: "loading" }, week: { kind: "loading" }, memo: { kind: "loading" }, nextAction: { kind: "loading" } };
  const empty = variant === "empty";
  return {
    pending: { kind: "ready", value: { key: "pending", total: empty ? 0 : 3, items: empty ? [] : [
      decision("task_suggestion:w1", "sparkle", "sparkle", { ja: "iOrbit の提案", zh: "iOrbit 的建议", en: "iOrbit suggestion" }, "松井さんに伊藤さんを紹介する", "共通の関心：製造業の販路", { label: { ja: "タスクにする", zh: "设为任务", en: "Make a task" }, action: "accept", href: null }, { label: { ja: "見送る", zh: "跳过", en: "Skip" }, action: "dismiss" }),
      decision("plan_pending:w2", "flag", "target", { ja: "プランの確認", zh: "计划确认", en: "Plan check" }, "高橋さんを「VC・投資家」に入れる", "Step 3 の候補", { label: { ja: "確定する", zh: "确认", en: "Confirm" }, action: "accept", href: null }, { label: { ja: "違う", zh: "不对", en: "Not right" }, action: "dismiss" }),
    ] } },
    week: { kind: "ready", value: { key: "week", total: empty ? 0 : 3, items: empty ? [] : [
      { key: "w1", title: "高橋 美咲さんと面談", sub: "オンライン", icon: "users", date: { ja: "今日", zh: "今天", en: "Today" }, time: "16:00", href: "/app/tasks?tab=calendar&mode=week" },
      { key: "w2", title: "ピッチ資料の見直し", sub: "オフィス", icon: "calendar", date: { ja: "今日", zh: "今天", en: "Today" }, time: "19:00", href: "/app/tasks?tab=calendar&mode=week" },
      { key: "w3", title: "スタートアップ勉強会", sub: "渋谷", icon: "ticket", date: { ja: "11/30（日）", zh: "11/30（周日）", en: "11/30 (Sun)" }, time: "14:00", href: "/app/events" },
    ] } },
    memo: { kind: "ready", value: { key: "memo", total: empty ? 0 : 48, items: empty ? [] : [
      { key: "m1", title: "高橋さんとの面談", body: "ARR 1億円がリードの目安。製造業 DX の案件はほかに 2 件", plan: true, date: "11/27", relation: { icon: "users", name: "高橋 美咲" }, href: "/app/tasks?tab=memo" },
      { key: "m2", title: "王 浩然さんとの面談", body: "CVC は事業部の推薦が先。年明けに担当を紹介", plan: true, date: "11/24", relation: { icon: "users", name: "王 浩然" }, href: "/app/tasks?tab=memo" },
      { key: "m3", title: "ピッチの構成", body: "課題 → 解決 → 市場 → トラクションの順に組み替える", plan: false, date: "11/16", relation: { icon: "note", name: { ja: "関連なし", zh: "无关联", en: "No relation" } }, href: "/app/tasks?tab=memo" },
    ] } },
    nextAction: { kind: "ready", value: { key: "nextAction", total: empty ? 0 : 3, items: empty ? homeFallbackMoves({ completeness: { card: { items: [{ key: "seeking", done: false }] } } }, null, null, new Date()) : [
      { key: "next", title: "王 浩然さんに年明けの面談を打診する", reason: "11/24 の面談で「年明けに担当を紹介」と言われている", reasonIcon: "msg", draft: null, primary: { kind: "draft" }, taskId: "fixture-task", ctx: null, fallback: false },
    ] } },
  };
}
