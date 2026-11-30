"use client";

// 11-30 外壳 G · 人像头像（NEW-STYLE-SPEC §7.7；设计稿 kit/ns.js 末尾）。
// 设计稿把 `.avM` / `.avL` 里的首字换成人像（4 男 4 女 × 8 底色），类加 `hum`、title = 首字。产品输出同一段 DOM：
//   - 有 seed（联系人 ID / 用户 ID）→ 按 seed 固定挑一张（没注册的名片联系人 = 联系人 ID 固定随机；本人 = 用户 ID，
//     「プロフィール画像」字段做好之前的临时规则，见 WEB-1TO1-PLAN §11 头像字段方案）；
//   - 没有 seed，或本机门禁 / 预览的设计稿示例数据模式（NsAvatarMode design）→ 与设计稿同一规则：
//     hash((self ? "self:" : "") + 首字 + "|" + 底色类)，保证像素门禁里每个头像与设计稿同一张。
// 不是「首字」的头像（空、超过 2 字、+3 / 数字 / …）照原样画字，与设计稿一致。
//   - 2026-11-30 プロフィール画像（第一期）：有存下的头像（本人 = GET /api/profile 的 avatar；已连上的 Orbit 用户 = 人脈卡片的 avatar）
//     就画那一张（style → AV_SET 下标，bg → AV_BG 下标），没有再按上面的规则挑。设计稿示例数据模式不读存下的头像。
import Link from "next/link";
import { SessionContext } from "next-auth/react";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { z } from "zod";

import { PROFILE_AVATAR_STYLES, profileAvatarReadSchema } from "../../../../shared/api-schema/profile-account";
import type { ProfileAvatarContract } from "../../../../shared/contract/profile";
import { useHomeResource } from "../orbit-2026/home/use-home-resource";
import { NS_AV_BG, NS_HUMAN_TPL } from "./kit/avatars.generated";

const NsAvatarDesign = createContext(false);

/** 本人头像：登录用户的 seed（user:<id>）+ 刚保存、还没重读到的值（乐观更新；undefined = 没有覆盖）。 */
type NsSelfAvatarState = { seed: string | null; override: ProfileAvatarContract | null | undefined; setOverride: (avatar: ProfileAvatarContract | null | undefined) => void };
const NsSelfAvatar = createContext<NsSelfAvatarState>({ seed: null, override: undefined, setOverride: () => undefined });

/** layout 用：本机设计稿示例数据模式下，头像按设计稿规则（首字 + 底色类）挑选；同时提供本人头像（プロフィール画像）。 */
export function NsAvatarMode({ design, children }: { design: boolean; children: ReactNode }) {
  // 直接读 context：没有 SessionProvider 的地方（测试、静态渲染）就是没登录。
  const id = useContext(SessionContext)?.data?.user?.id;
  const [override, setOverride] = useState<ProfileAvatarContract | null | undefined>(undefined);
  const self = useMemo(() => ({ seed: id ? `user:${id}` : null, override, setOverride }), [id, override]);
  return <NsAvatarDesign.Provider value={design}><NsSelfAvatar.Provider value={self}>{children}</NsSelfAvatar.Provider></NsAvatarDesign.Provider>;
}

/** 选头像弹窗保存时用：先把本人头像换成新值（乐观），失败时传 undefined 撤回。 */
export function useNsSelfAvatarOverride(): (avatar: ProfileAvatarContract | null | undefined) => void {
  return useContext(NsSelfAvatar).setOverride;
}

/** 存下的头像 → [人像下标, 底色下标]。 */
export function nsAvatarIndex(avatar: ProfileAvatarContract): [number, number] {
  return [Math.max(0, PROFILE_AVATAR_STYLES.indexOf(avatar.style)), ((avatar.bg % NS_AV_BG.length) + NS_AV_BG.length) % NS_AV_BG.length];
}

// 与ホーム等共用 /api/profile 的同一份缓存（use-home-resource 按路径共享；写后自动重读）。只取 avatar。
const selfAvatarSchema = z.object({ profile: z.object({ avatar: profileAvatarReadSchema }).passthrough().nullable() }).passthrough();

/** 本人现在的头像（保存中的乐观值优先，其次 GET /api/profile）。没有登录或没选过 = null。 */
export function useNsSelfAvatar(): ProfileAvatarContract | null {
  const self = useContext(NsSelfAvatar);
  const resource = useHomeResource("/api/profile", selfAvatarSchema);
  if (self.override !== undefined) return self.override;
  return resource.kind === "ready" ? resource.data.profile?.avatar ?? null : null;
}

/** 设计稿 ns.js 的 hash（FNV-1a，按码点）。 */
function fnv(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
}

/** 设计稿 NS.human(i, b) 同一段 SVG。 */
export function nsHuman(i: number, b: number): string {
  return (NS_HUMAN_TPL[i] ?? "").split("__BG__").join(NS_AV_BG[b % NS_AV_BG.length]).split("__ID__").join(`hc${i}${b}`);
}

/** 是否换成人像（设计稿：只换「首字」头像；组头像、+3 之类不动）。 */
function isInitial(text: string): boolean {
  return Boolean(text) && [...text].length <= 2 && !/^[+\d…]/u.test(text);
}

export function nsAvatarPick(text: string, cls: string, seed: string | null | undefined, design: boolean): [number, number] {
  const classes = cls.split(/\s+/u).filter(Boolean);
  const h = !design && seed
    ? fnv(`id:${seed}`)
    : fnv((classes.includes("self") ? "self:" : "") + text + "|" + classes.filter((c) => /^mc\d|^[btpa]$/u.test(c)).join(""));
  return [h % 8, (h >>> 4) % 8];
}

/**
 * 头像（设计稿 `<span class="avM …">首字</span>`，ns.js 换成人像后的 DOM）。
 * cls = 完整类名（含 avM / avL、尺寸、底色类、self）；t = 首字；seed = 联系人 ID / 用户 ID（没有就按设计稿规则）。
 */
export function Av({ cls, t, seed, href, avatar }: { cls: string; t: string; seed?: string | null; href?: string; avatar?: ProfileAvatarContract | null }) {
  const design = useContext(NsAvatarDesign);
  const self = useContext(NsSelfAvatar);
  const text = t.trim();
  if (!isInitial(text)) return href ? <Link className={cls} href={href}>{t}</Link> : <span className={cls}>{t}</span>;
  if (!design && !avatar && seed && seed === self.seed) return <SelfAv cls={cls} text={text} seed={seed} href={href} />;
  const [i, b] = !design && avatar ? nsAvatarIndex(avatar) : nsAvatarPick(text, cls, seed, design);
  return <AvFace cls={cls} text={text} i={i} b={b} href={href} />;
}

function AvFace({ cls, text, i, b, href }: { cls: string; text: string; i: number; b: number; href?: string }) {
  const props = { className: `${cls} hum`, title: text, dangerouslySetInnerHTML: { __html: nsHuman(i, b) } };
  return href ? <Link href={href} {...props} /> : <span {...props} />;
}

/** 本人头像：选过就画选的那张，否则按用户 ID 挑。 */
function SelfAv({ cls, text, seed, href }: { cls: string; text: string; seed: string; href?: string }) {
  const avatar = useNsSelfAvatar();
  const [i, b] = avatar ? nsAvatarIndex(avatar) : nsAvatarPick(text, cls, seed, false);
  return <AvFace cls={cls} text={text} i={i} b={b} href={href} />;
}

/** 本人头像的 seed（`user:<用户 ID>`）。带这个 seed 的 `<Av>` 自动画本人选的头像（没选过按 ID 挑）。 */
export function useNsSelfSeed(): string | null {
  const id = useContext(SessionContext)?.data?.user?.id;
  return id ? `user:${id}` : null;
}
