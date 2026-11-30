"use client";

// 11-30 外壳 G · 人像头像（NEW-STYLE-SPEC §7.7；设计稿 kit/ns.js 末尾）。
// 设计稿把 `.avM` / `.avL` 里的首字换成人像（4 男 4 女 × 8 底色），类加 `hum`、title = 首字。产品输出同一段 DOM：
//   - 有 seed（联系人 ID / 用户 ID）→ 按 seed 固定挑一张（没注册的名片联系人 = 联系人 ID 固定随机；本人 = 用户 ID，
//     「プロフィール画像」字段做好之前的临时规则，见 WEB-1TO1-PLAN §11 头像字段方案）；
//   - 没有 seed，或本机门禁 / 预览的设计稿示例数据模式（NsAvatarMode design）→ 与设计稿同一规则：
//     hash((self ? "self:" : "") + 首字 + "|" + 底色类)，保证像素门禁里每个头像与设计稿同一张。
// 不是「首字」的头像（空、超过 2 字、+3 / 数字 / …）照原样画字，与设计稿一致。
import Link from "next/link";
import { useSession } from "next-auth/react";
import { createContext, useContext, type ReactNode } from "react";

import { NS_AV_BG, NS_HUMAN_TPL } from "./kit/avatars.generated";

const NsAvatarDesign = createContext(false);

/** layout 用：本机设计稿示例数据模式下，头像按设计稿规则（首字 + 底色类）挑选。 */
export function NsAvatarMode({ design, children }: { design: boolean; children: ReactNode }) {
  return <NsAvatarDesign.Provider value={design}>{children}</NsAvatarDesign.Provider>;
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
export function Av({ cls, t, seed, href }: { cls: string; t: string; seed?: string | null; href?: string }) {
  const design = useContext(NsAvatarDesign);
  const text = t.trim();
  if (!isInitial(text)) return href ? <Link className={cls} href={href}>{t}</Link> : <span className={cls}>{t}</span>;
  const [i, b] = nsAvatarPick(text, cls, seed, design);
  const props = { className: `${cls} hum`, title: text, dangerouslySetInnerHTML: { __html: nsHuman(i, b) } };
  return href ? <Link href={href} {...props} /> : <span {...props} />;
}

/** 本人头像的 seed（用户 ID）。「プロフィール画像」字段做好之前的临时规则。 */
export function useNsSelfSeed(): string | null {
  const id = useSession().data?.user?.id;
  return id ? `user:${id}` : null;
}
