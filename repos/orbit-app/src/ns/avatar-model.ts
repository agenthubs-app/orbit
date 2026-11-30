// プロフィール画像（第一期：8 人像 × 8 底色；Web 契约 3e60554b4）的纯数据规则，App 端。
//   - 读：资料 publicProfile.avatar（GET /api/profile 的 profile.avatar，self-profile 副本）与 ContactCardDTO.avatar（已连上的 Orbit 用户）
//     一律经 readProfileAvatar 宽容读取——不认识 / 不合法的值 = 没有，回退按 ID 稳定挑一张（./human.tsx nsAvatarPick）。
//   - 写：PUT /api/profile { avatar, mutationId }（同 Web NsAvatarPicker：只带头像；null = 清除，第一期界面不提供清除）。
//     回执 = 资料页响应（accountScreenResponseSchema），回执里的头像与提交的一致才算存上。
import type { ProfileAvatarContract } from "../api/contract/profile";
import { PROFILE_AVATAR_STYLES, readProfileAvatar } from "../api/schema/profile-account";
import { accountScreenResponseSchema, type AccountProfileData } from "../screens/me/account-response";
import { NS_AV_BG, NS_AVATAR_STYLES, nsAvatarPick, type NsAvatarChoice } from "./human";

/** 契约值 → 画图用的选择；不合法 / 没有 = null。 */
export function nsAvatarChoiceOf(value: unknown): NsAvatarChoice | null {
  const avatar = readProfileAvatar(value);
  return avatar ? { style: avatar.style, bg: avatar.bg } : null;
}

/** 联系人卡（本机镜像的卡未经 schema 校验，这里再宽容读一次）。 */
export function nsContactAvatarChoice(card: { avatar?: unknown } | null | undefined): NsAvatarChoice | null {
  return nsAvatarChoiceOf(card?.avatar);
}

/** 自己：self-profile 副本（GET /api/profile 的整份响应）里的 profile.avatar。 */
export function nsSelfAvatarFromAccount(data: unknown): NsAvatarChoice | null {
  if (!data || typeof data !== "object") return null;
  const profile = (data as { profile?: unknown }).profile;
  return profile && typeof profile === "object" ? nsAvatarChoiceOf((profile as { avatar?: unknown }).avatar) : null;
}

/** 抽屉里的 [人像下标, 底色下标] → 选择（下标越界时取第一张 / 第一色）。 */
export function nsAvatarChoiceAt(style: number, bg: number): NsAvatarChoice {
  return { style: NS_AVATAR_STYLES[style] ?? "m1", bg: Number.isInteger(bg) && bg >= 0 && bg < NS_AV_BG.length ? bg : 0 };
}

/** 本人现在显示的那张：选过的；没选过 = 按 "user:<账号 ID>" 挑的（同壳层头像，抽屉打开时从这张开始）。 */
export function nsSelfAvatarShown(chosen: NsAvatarChoice | null, actorId: string | null | undefined, name: string): NsAvatarChoice {
  if (chosen) return chosen;
  const [i, b] = nsAvatarPick([...name.trim()][0] ?? "", actorId ? `user:${actorId}` : null, true, null);
  return nsAvatarChoiceAt(i, b);
}

export function nsAvatarContract(choice: NsAvatarChoice): ProfileAvatarContract {
  return { kind: "portrait", style: PROFILE_AVATAR_STYLES.includes(choice.style) ? choice.style : "m1", bg: choice.bg };
}

/** PUT /api/profile 的请求体：只带头像（与 Web 一致）+ 幂等键。 */
export function nsAvatarSaveBody(choice: NsAvatarChoice, mutationId: string): { avatar: ProfileAvatarContract; mutationId: string } {
  return { avatar: nsAvatarContract(choice), mutationId };
}

/** 回执核对：是资料页响应、成功、（回了 mutationId 时）是这次提交、且存下的头像就是提交的那张。通过 = 可以写进 self-profile 副本。 */
export function nsAvatarSaveReceipt(data: unknown, choice: NsAvatarChoice, mutationId: string): AccountProfileData | null {
  const parsed = accountScreenResponseSchema.safeParse(data);
  if (!parsed.success || parsed.data.state !== "success" || !parsed.data.profile) return null;
  if (parsed.data.mutationId !== undefined && parsed.data.mutationId !== mutationId) return null;
  const saved = parsed.data.profile.avatar;
  const sent = nsAvatarContract(choice);
  return saved && saved.style === sent.style && saved.bg === sent.bg ? parsed.data : null;
}
