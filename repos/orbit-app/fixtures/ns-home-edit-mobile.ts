// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/overlays-settings-mobile.html 画板 41 / 42 / 86–90
// 同一份示例数据（const editHome / widgetPage / MW_DEC / MW_WEEK / MW_MEMO / MW.next），只在开发包的 /showcase/ns/home-edit 里用。
// 封面图 = 设计稿引用的同一组 Pexels 图片（COV(id)，w=400；Pexels License），只从网上读，不打进包里。
import type { NsHomeWidgetData } from "../src/ns/pages/home-edit/NsHomeWidgets";
import type { NsHomeOptionalKey } from "../src/ns/pages/home-edit/ns-home-edit-model";

const COV = (id: string) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=400`;
export const nsHomeEditCovers: readonly string[] = ["19020778", "31409472", "29241211"].map(COV);

const noop = () => undefined;
export type NsHomeEditTailState = "full" | "empty" | "sk";

/** 画板 86–89：首页最下方（人脈を増やす 之后）追加的卡与它们的状态。 */
export const nsHomeEditTail: Record<86 | 87 | 88 | 89, { keys: NsHomeOptionalKey[]; state: NsHomeEditTailState }> = {
  86: { keys: ["pending", "week"], state: "full" },
  87: { keys: ["memo", "nextAction"], state: "full" },
  88: { keys: ["pending", "week", "memo", "nextAction"], state: "empty" },
  89: { keys: ["pending", "week", "memo", "nextAction"], state: "sk" },
};

export function nsHomeEditWidgetData(state: NsHomeEditTailState): NsHomeWidgetData {
  if (state === "sk") return { pending: { kind: "loading" }, week: { kind: "loading" }, memo: { kind: "loading" }, nextAction: { kind: "loading" } };
  if (state === "empty") {
    return {
      pending: { kind: "ready", value: { total: 0, rows: [] } },
      week: { kind: "ready", value: { total: 0, rows: [] } },
      memo: { kind: "ready", value: { total: 0, rows: [] } },
      nextAction: { kind: "ready", value: { total: 0, move: { headline: "プロフィールの「求めていること」を書く", line: { icon: "user", text: "イベントの席決めとおすすめに使われます" },
        buttons: [{ key: "later", label: "あとで", onPress: noop }, { key: "primary", label: "書く", icon: "pen", primary: true, onPress: noop }] } } },
    };
  }
  return {
    pending: { kind: "ready", value: { total: 3, rows: [
      { key: "d1", icon: "sparkle", title: "松井さんに伊藤さんを紹介する", sub: "iOrbit の提案 · 共通の関心：製造業の販路", action: { label: "タスクにする", onPress: noop } },
      { key: "d2", icon: "target", title: "高橋さんを「VC・投資家」に入れる", sub: "プランの確認 · Step 3 の候補", action: { label: "確定する", onPress: noop } },
    ] } },
    week: { kind: "ready", value: { total: 3, rows: [
      { key: "w1", icon: "users", title: "高橋 美咲さんと面談", sub: "オンライン", day: "今日", time: "16:00", href: null },
      { key: "w2", icon: "calendar", title: "ピッチ資料の見直し", sub: "オフィス", day: "今日", time: "19:00", href: null },
      { key: "w3", icon: "ticket", title: "スタートアップ勉強会", sub: "渋谷", day: "11/30（日）", time: "14:00", href: null },
    ] } },
    memo: { kind: "ready", value: { total: 48, rows: [
      { key: "m1", icon: "users", title: "高橋さんとの面談", plan: true, excerpt: "ARR 1億円がリードの目安。製造業 DX の案件はほかに 2 件", date: "11/27", href: "/notes/m1" },
      { key: "m2", icon: "users", title: "王 浩然さんとの面談", plan: true, excerpt: "CVC は事業部の推薦が先。年明けに担当を紹介", date: "11/24", href: "/notes/m2" },
      { key: "m3", icon: "note", title: "ピッチの構成", plan: false, excerpt: "課題 → 解決 → 市場 → トラクションの順に組み替える", date: "11/16", href: "/notes/m3" },
    ] } },
    nextAction: { kind: "ready", value: { total: 3, move: { headline: "王 浩然さんに年明けの面談を打診する", paragraph: "11/24 の面談で「年明けに担当を紹介」と言われている",
      buttons: [{ key: "later", label: "あとで", onPress: noop }, { key: "done", label: "完了", icon: "check", onPress: noop }, { key: "primary", label: "下書きを開く", icon: "pen", primary: true, onPress: noop }] } } },
  };
}
