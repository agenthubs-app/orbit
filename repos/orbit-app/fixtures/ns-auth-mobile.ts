import { nsVerifyState, type NsAuthLanguage, type NsAuthSheetState, type NsVerifyState } from "../src/ns/pages/auth/ns-auth-model";

const EMAIL = "k.sato@minatolink.co.jp";
const PASSWORD = "Sample1234";

// These emails, password lengths and error messages are the auth-host-mobile boards.
const errors = {
  credentials: {
    ja: "メールアドレスまたはパスワードが正しくありません。",
    zh: "邮箱或密码不正确。",
    en: "The email address or password is incorrect.",
  },
  taken: {
    ja: "このメールアドレスは登録済みです。ログインしてください。",
    zh: "此邮箱已注册。请登录。",
    en: "This email is already registered. Sign in.",
  },
  mismatch: {
    ja: "パスワードが一致しません。",
    zh: "两次输入的密码不一致。",
    en: "The passwords don't match.",
  },
};
interface Board {
  state: "landing" | NsAuthSheetState | NsVerifyState;
  email?: string;
  password?: string;
  confirmation?: string;
  focus?: "email" | "password";
  error?: string;
  signupRefused?: boolean;
  confirmationError?: string;
  mailLink?: string;
}

export function nsAuthFixture(board: number, locale: NsAuthLanguage = "ja"): Board {
  const boards: readonly Board[] = [
    { state: "landing" },
    { state: "login" },
    { state: "login", email: EMAIL, password: PASSWORD, error: errors.credentials[locale] },
    { state: "signup", email: EMAIL, password: PASSWORD, focus: "password" },
    { state: "signup", email: EMAIL, password: PASSWORD, signupRefused: true, error: errors.taken[locale] },
    { state: "signup-sent", email: EMAIL, mailLink: "orbit.app/verify-email?token=…" },
    { state: "forgot", email: EMAIL, focus: "email" },
    { state: "forgot-sent", email: EMAIL, mailLink: "orbit.app/app/account/reset?token=…" },
    { state: "reset", password: PASSWORD, confirmation: "Sample", focus: "password", confirmationError: errors.mismatch[locale] },
    { state: "reset-done" },
    { state: "reset-invalid" },
    { state: nsVerifyState({ outcome: "verified" }) },
    { state: nsVerifyState({ outcome: "expired" }) },
    { state: nsVerifyState(null) },
  ];
  return boards[board - 1] ?? boards[0]!;
}

export const nsLandingEventFixtures = [
  {
    image: "https://images.pexels.com/photos/31558042/pexels-photo-31558042.jpeg?auto=compress&cs=tinysrgb&w=800",
    month: { ja: "12月", zh: "12月", en: "Dec" }, day: "6",
    title: "日中創業交流会 Vol.5 · 東京",
    detail: { ja: "投資家 4人 · あなたの業界の人 12人", zh: "4 位投资人 · 12 位同行", en: "4 investors · 12 in your industry" },
  },
  {
    image: "https://images.pexels.com/photos/19020778/pexels-photo-19020778.jpeg?auto=compress&cs=tinysrgb&w=800",
    month: { ja: "12月", zh: "12月", en: "Dec" }, day: "11",
    title: "CFO Night Tokyo vol.19",
    detail: { ja: "投資家 9人 · 知り合い 1人", zh: "9 位投资人 · 1 位熟人", en: "9 investors · 1 acquaintance" },
  },
] as const;
