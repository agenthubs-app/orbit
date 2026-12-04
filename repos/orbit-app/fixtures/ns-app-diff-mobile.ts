// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/app-diff-mobile.html 画板同一份示例数据，
// 只在开发包的 /showcase/ns/app-diff 里用。
import type { NsNetworkRow } from "../src/ns/pages/network/NsNetworkView";

/** 画板 1：连拍 3 张。 */
export const nsAppDiffCameraFixture = { photos: 3 };

/** 画板 7：交换完成的对方与「どこで会いましたか」（当天有活动时自动填活动名）。 */
export const nsAppDiffNfcDoneFixture = {
  person: { initial: "林", name: "林 俊介", sub: "林電機工業 · 代表取締役" },
  place: "日中創業交流会 Vol.5",
};

/** 画板 8：读取待ち 3 枚。 */
export const nsAppDiffPendingFixture = { cards: 3 };

/** 面板背后的人脈名单（netBg：伊藤 / 高橋 / 山本 / 松井）。 */
export const nsAppDiffNetRows: NsNetworkRow[] = [
  { id: "p1", initial: "伊", name: "伊藤 直子", org: "ハルモニア · 事業開発", when: "3日前", how: "面談" },
  { id: "p2", initial: "高", name: "高橋 美咲", org: "青葉ベンチャーズ · VC", when: "6/21", how: "交流会" },
  { id: "p3", initial: "山", name: "山本 彩", org: "東都キャピタル", when: "24日前", how: "メール" },
  { id: "p4", initial: "松", name: "松井 遥", org: "ソラノテ · 代表", when: "6/21", how: "交流会" },
];
