// 認証（新风格 · auth-onboarding 稿 A / B + auth-host 手机稿 A / B）的设计稿示例数据。只在本机门禁 / 预览
// （ORBIT_REDESIGN_MOCK 含 ns-authLanding / ns-authLogin / ns-authSignup / ns-authForgot / ns-authReset / ns-verifyEmail，非生产）用。
// ?nsfx= 选画板：login = bad；signup = taken / sent；forgot = forgotSent；reset = resetDone / invalid（默认 = 两次不一致）；
// verify-email = done（默认）/ expired / fail。界面文字写成 { ja, zh, en }（ja = 设计稿原文）；活动标题等数据是 string。
import type { NsAuthFixture, NsAuthFixtureState, NsAuthView, NsLandingEventCard, NsVerifyState } from "../../../app/(app)/app/orbit-ns/auth/auth-vm";

const PX = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;
const month12 = { ja: "12月", zh: "12月", en: "Dec" };

/** 设计稿落地页 / 手机横滑的两张活动卡（landing() 的 [31558042, …] / [19020778, …]）。 */
export const nsAuthDesignEvents: NsLandingEventCard[] = [
  { id: null, img: PX(31558042), month: month12, day: "6", title: "日中創業交流会 Vol.5 · 東京", line: { ja: "投資家 4人 · あなたの業界の人 12人", zh: "投资人 4 位 · 同行业 12 位", en: "4 investors · 12 in your industry" } },
  { id: null, img: PX(19020778), month: month12, day: "11", title: "CFO Night Tokyo vol.19", line: { ja: "投資家 9人 · 知り合い 1人", zh: "投资人 9 位 · 认识的人 1 位", en: "9 investors · 1 you know" } },
];

const EMAIL = "k.sato@minatolink.co.jp";
/** 设计稿 pw('••••••••••') = 10 位、pw('••••••') = 6 位：只决定画几个 ●。 */
const PW10 = "abcdefghij";
const PW6 = "abcdef";

const pick = <T extends string>(raw: string | undefined, allowed: readonly T[], fallback: T): T => (allowed.includes(raw as T) ? (raw as T) : fallback);

/** 认证弹窗各画板的示例状态。 */
export function nsAuthDesignFixture(view: NsAuthView, nsfx?: string): NsAuthFixture {
  const base = { host: "orbit.app", verifyPath: "/verify-email?token=…", resetPath: "/app/account/reset?token=…", googleEnabled: true, events: nsAuthDesignEvents };
  if (view === "login") {
    const state = pick<NsAuthFixtureState>(nsfx, ["bad"], "default");
    return { ...base, state, email: state === "bad" ? EMAIL : "", password: state === "bad" ? PW10 : "", confirmation: "", focus: null };
  }
  if (view === "register") {
    const state = pick<NsAuthFixtureState>(nsfx, ["taken", "sent"], "default");
    return { ...base, state, email: EMAIL, password: PW10, confirmation: "", focus: "password" };
  }
  if (view === "forgot") {
    const state = pick<NsAuthFixtureState>(nsfx, ["forgotSent"], "default");
    return { ...base, state, email: EMAIL, password: "", confirmation: "", focus: "email" };
  }
  const state = pick<NsAuthFixtureState>(nsfx, ["resetDone", "invalid"], "default");
  return { ...base, state, email: "", password: PW10, confirmation: PW6, focus: "newPassword" };
}

/** /verify-email 的示例状态。 */
export function nsVerifyDesignFixture(nsfx?: string): NsVerifyState {
  return pick<NsVerifyState>(nsfx, ["expired", "fail"], "done");
}
