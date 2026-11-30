// はじめの 2 ステップ（新风格 · auth-onboarding 稿 D / auth-host-mobile 稿 D）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-start，非生产）用。
// `?nsfx=` 选画板：contacts（人脈を 3 人確認）/ plan（最初のプラン）/ done（2 ステップ完了）/ error（ガイドを読み込めません）。人名、公司、目标是数据（string）。
import type { NsStartBanner, NsStartFixtureVariant, NsStartVM } from "../../../app/(app)/app/orbit-ns/start/start-vm";

const GOAL = "シリーズAで3億円を調達する。まずは製造業に強い VC 5 社と面談する。";
const base: NsStartVM = { contactsDone: false, planDone: false, confirmed: 1, people: [], goal: GOAL, goalRaw: GOAL, view: "contacts", cardScan: true };

export function parseNsStartFixtureVariant(raw: string | string[] | undefined): NsStartFixtureVariant {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === "plan" || v === "done" || v === "error" ? v : "contacts";
}

/** vm = null → 读不到进度；banner = 画板上的邮箱提醒条状态。 */
export function nsStartDesignFixture(variant: NsStartFixtureVariant): { vm: NsStartVM | null; banner: NsStartBanner } {
  if (variant === "error") return { vm: null, banner: "unverified" };
  if (variant === "contacts") return { vm: { ...base, people: [{ a: "林", name: "林 俊介", sub: "林電機工業 · 代表取締役" }] }, banner: "unverified" };
  const people = [{ a: "林", name: "林 俊介", sub: "" }, { a: "森", name: "森田 恵", sub: "" }, { a: "山", name: "山口 大樹", sub: "" }];
  if (variant === "plan") return { vm: { ...base, contactsDone: true, confirmed: 3, people, view: "plan" }, banner: "limit" };
  return { vm: { ...base, contactsDone: true, planDone: true, confirmed: 3, people, view: "done" }, banner: "unverified" };
}
