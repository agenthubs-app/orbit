// 11-30 外壳 G：人像头像 + 轨道 Logo（NEW-STYLE-SPEC 第七节 5、7 条）。
// 图形逐项照抄设计稿 kit/ns.js 末尾的 human(i, b) 与 GLYPH（Web 端由 scripts/design/sync-ns-kit.mjs 生成同一段 SVG：
// repos/orbits/app/(app)/app/orbit-ns/kit/avatars.generated.ts）。改图形先改 ns.js，再两端一起同步。
//
// 挑哪一张（与 Web ns-avatar.tsx 的 nsAvatarPick 同一规则）：
//   - 有 seed（联系人 ID；本人 = "user:<用户 ID>"）→ fnv("id:" + seed)；
//   - 没有 seed（门禁 showcase 的设计稿示例数据）→ 设计稿规则 fnv((self ? "self:" : "") + 首字 + "|" + 底色类)，
//     App 没有底色类（mc* / b t p a），所以是 fnv(首字 + "|")。
//   i = h % 8（4 男 4 女），底色 = (h >>> 4) % 8。
// 只有「首字」头像换成人像（空、超过 2 字、+3 / 数字 / … 照原样画字）。
// 用户自选（{ style: "m1"…"f4", bg: 0–7 }，存 publicProfile.avatar；Web 契约 3e60554b4，读取见 ./avatar-model.ts）优先；按 ID 稳定取值只是「没选过」时的回退。
import { useId } from "react";
import { View } from "react-native";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from "../components/ui/svg";
import { ORBIT_LOGO_FILL, ORBIT_LOGO_PATH, ORBIT_LOGO_VIEWBOX } from "./orbit-logo-path";

export const NS_AV_BG = ["#F6E3D3", "#DCEBD8", "#DCE5F4", "#F3DDE3", "#E9E2F4", "#F5ECCB", "#D5EBE7", "#EDE2D4"] as const;
const AV_SET = [
  { id: "m1", g: "m", hair: "#2B2420", shirt: "#4F5BD5" },
  { id: "m2", g: "m", hair: "#4A3426", shirt: "#2F6F5E" },
  { id: "m3", g: "m", hair: "#1F1F25", shirt: "#C4573F" },
  { id: "m4", g: "m", hair: "#5B3E2A", shirt: "#3B3A42" },
  { id: "f1", g: "f", hair: "#2B2420", shirt: "#B4597A" },
  { id: "f2", g: "f", hair: "#7A5236", shirt: "#4F5BD5" },
  { id: "f3", g: "f", hair: "#3A2A22", shirt: "#2F6F5E" },
  { id: "f4", g: "f", hair: "#1F1F25", shirt: "#B48A3C" },
] as const;

/** 设计稿 ns.js 的 hash（FNV-1a，按码点）。 */
export function nsFnv(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
}

/** 是否换成人像：只换「首字」头像（≤ 2 字，不以 + / 数字 / … 开头）。 */
export function nsIsInitial(text: string): boolean {
  const t = text.trim();
  return Boolean(t) && [...t].length <= 2 && !/^[+\d…]/u.test(t);
}

/** 用户自选人像（第一期，publicProfile.avatar = ProfileAvatarContract 的 style / bg）：style m1–m4 / f1–f4 ↔ human(i, b) 的 i = 0–3 / 4–7
 *  （AV_SET 顺序：m1 短发 / m2 侧分 / m3 卷发 / m4 寸头胡子 / f1 长直 / f2 波波 / f3 马尾 / f4 丸子头），bg 0–7 ↔ b（NS_AV_BG 下标）。 */
export type NsAvatarStyle = "m1" | "m2" | "m3" | "m4" | "f1" | "f2" | "f3" | "f4";
export interface NsAvatarChoice { style: NsAvatarStyle; bg: number }
export const NS_AVATAR_STYLES: readonly NsAvatarStyle[] = AV_SET.map((a) => a.id);

/** [人像序号 0–7, 底色序号 0–7]。用户选过（choice）就用选的；没选过才按 seed / 设计稿规则稳定取值（见文件头）。 */
export function nsAvatarPick(text: string, seed: string | null | undefined, self = false, choice?: NsAvatarChoice | null): [number, number] {
  const chosen = choice ? NS_AVATAR_STYLES.indexOf(choice.style) : -1;
  if (choice && chosen >= 0 && Number.isInteger(choice.bg) && choice.bg >= 0 && choice.bg < NS_AV_BG.length) return [chosen, choice.bg];
  const h = seed ? nsFnv(`id:${seed}`) : nsFnv(`${self ? "self:" : ""}${text.trim()}|`);
  return [h % 8, (h >>> 4) % 8];
}

const SKIN = "#F4D1B5";
const EYE = "#2A211C";

/** ns.js human(i, b)：40 × 40 画布，按 size 缩放。 */
export function NsHuman({ i, b, size }: { i: number; b: number; size: number }) {
  const a = AV_SET[i % 8]!;
  const bg = NS_AV_BG[b % NS_AV_BG.length]!;
  const H = a.hair;
  const clip = `hc${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const back = a.id === "f1" ? <Path d="M9.4 35V19.6C9.4 13 14 8.6 20 8.6s10.6 4.4 10.6 11V35Z" fill={H} />
    : a.id === "f2" ? <Path d="M9.6 27.6C9 25 8.8 22.4 8.8 19.6 8.8 13.2 13.6 8.8 20 8.8s11.2 4.4 11.2 10.8c0 2.8-.2 5.4-.8 8Z" fill={H} />
      : a.id === "f3" ? <Path d="M27.4 12.6c4.4.4 6.6 3.8 6 8.6-.4 3.6-1.8 6.2-3.8 7.6.8-3 1-6.2-.2-9.2Z" fill={H} />
        : a.id === "f4" ? <Circle cx={20} cy={8.2} r={4.4} fill={H} /> : null;
  const front = a.id === "m1" ? <Path d="M11.2 19.6c-.7-6.4 3.4-10.2 8.8-10.2s9.5 3.8 8.8 10.2c-1.2-2.8-3.8-4.6-8.8-4.6s-7.6 1.8-8.8 4.6Z" fill={H} />
    : a.id === "m2" ? <Path d="M11 20.2c-1-6.8 3.4-11 9.2-11 5.4 0 9.8 3.4 8.8 10.4-.6-2.2-1.6-3.8-3-4.8-3.4.6-7.6-.2-10.4-2.6-.6 2.6-2.2 5.4-4.6 8Z" fill={H} />
      : a.id === "m3" ? <>{([[13, 14.2, 3.4], [16.4, 11.4, 3.6], [20.4, 10.4, 3.8], [24.4, 11.4, 3.6], [27.4, 14.4, 3.3], [11.5, 18, 2.4], [28.6, 18, 2.4]] as const).map(([x, y, r]) => <Circle key={`${x}`} cx={x} cy={y} r={r} fill={H} />)}</>
        : a.id === "m4" ? <>
          <Path d="M11.6 17.8c.6-5 4-7.8 8.4-7.8s7.8 2.8 8.4 7.8c-2.2-1.4-5-2.2-8.4-2.2s-6.2.8-8.4 2.2Z" fill={H} opacity={0.9} />
          <Path d="M12.2 23c.8 5 4 7.4 7.8 7.4s7-2.4 7.8-7.4c-1 1.8-2.4 2.8-3.8 3-1.2.1-2.4-.7-4-.7s-2.8.8-4 .7c-1.4-.2-2.8-1.2-3.8-3Z" fill={H} />
        </>
          : a.id === "f1" ? <Path d="M11.2 19.4c.2-5.6 3.8-8.8 8.8-8.8s8.6 3.2 8.8 8.8c-2.8-.4-5.6-2.2-7.4-4.6-1.8 2.8-5.4 4.4-10.2 4.6Z" fill={H} />
            : a.id === "f2" ? <Path d="M11.2 18.6c.4-5.2 4-8.4 8.8-8.4s8.4 3.2 8.8 8.4c-1.6-.6-2.6-1.6-3.2-2.8-1.4 1.6-3.4 2.4-5.6 2.4s-4.2-.8-5.6-2.4c-.6 1.2-1.6 2.2-3.2 2.8Z" fill={H} />
              : a.id === "f3" ? <>
                <Path d="M11.2 19.8c-.6-6.4 3.6-10.4 8.8-10.4 5 0 9.2 3.6 8.8 9.8-1.6-2-3.6-3.4-6-3.8-2.6 2-6.6 3.4-11.6 4.4Z" fill={H} />
                <Circle cx={28.2} cy={13.6} r={1.5} fill="#E9564C" />
              </>
                : <>
                  <Path d="M11.2 19.6c-.4-6.2 3.8-10 8.8-10s9.2 3.8 8.8 10c-1.4-3.2-4.6-5-8.8-5s-7.4 1.8-8.8 5Z" fill={H} />
                  <Path d="M11.4 19.4c-.6 2-.4 4.2.4 5.8M28.6 19.4c.6 2 .4 4.2-.4 5.8" stroke={H} strokeWidth={1.2} fill="none" strokeLinecap="round" />
                </>;
  const mouth = a.id === "m4"
    ? <Path d="M18.2 25.6c1 .7 2.6.7 3.6 0" fill="none" stroke="#F4E1D2" strokeWidth={1} strokeLinecap="round" />
    : <Path d="M18 25.2c1.1 1 2.9 1 4 0" fill="none" stroke={EYE} strokeWidth={1} strokeLinecap="round" />;
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs><ClipPath id={clip}><Circle cx={20} cy={20} r={20} /></ClipPath></Defs>
      <Circle cx={20} cy={20} r={20} fill={bg} />
      <G clipPath={`url(#${clip})`}>
        {back}
        <Path d="M6.4 42c.8-7.2 6.4-10.8 13.6-10.8S32.8 34.8 33.6 42Z" fill={a.shirt} />
        <Rect x={17.3} y={26.4} width={5.4} height={6} rx={2.2} fill="#E8BE9E" />
        <Ellipse cx={20} cy={20.4} rx={8.8} ry={9.8} fill={SKIN} />
        <Ellipse cx={11.4} cy={21.2} rx={1.4} ry={2} fill={SKIN} />
        <Ellipse cx={28.6} cy={21.2} rx={1.4} ry={2} fill={SKIN} />
        {front}
        <Ellipse cx={16.6} cy={21} rx={1.15} ry={1.4} fill={EYE} />
        <Ellipse cx={23.4} cy={21} rx={1.15} ry={1.4} fill={EYE} />
        {a.g === "f" ? <>
          <Ellipse cx={14.6} cy={23.8} rx={1.8} ry={1} fill="#EE8E8E" opacity={0.4} />
          <Ellipse cx={25.4} cy={23.8} rx={1.8} ry={1} fill="#EE8E8E" opacity={0.4} />
        </> : null}
        {mouth}
      </G>
    </Svg>
  );
}

/**
 * 顶栏 Logo（.mw-shell .lg）：28 圆角 8 的白色块（深色 = 加细线）+ 官方 Orbit logo 原件（品牌蓝，在 62% 的框里等比居中）。
 * 2026-12-03 用户换新 logo：形状只用 ./orbit-logo-path 里从原件提取的路径，不重画；设计稿 kit/ns.js 的 GLYPH 同源。
 */
export function NsBrandMark({ bg, ring, size = 28 }: { bg: string; ring?: string | undefined; size?: number }) {
  const glyph = size * 0.62;
  return (
    <View style={{ width: size, height: size, borderRadius: size * (8 / 28), backgroundColor: bg, alignItems: "center", justifyContent: "center", ...(ring ? { boxShadow: ring } : {}) }}>
      <Svg width={glyph} height={glyph} viewBox={ORBIT_LOGO_VIEWBOX} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Path d={ORBIT_LOGO_PATH} fill={ORBIT_LOGO_FILL} />
      </Svg>
    </View>
  );
}
