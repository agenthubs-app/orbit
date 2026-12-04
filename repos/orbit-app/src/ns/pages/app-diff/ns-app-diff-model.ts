// F · App 独有画面（app-diff-mobile.html 画板 1–8）的纯逻辑：入口参数、相机权限面板、推送权限的首个触发点、
// 推送 / 本地提醒的内容规则与三类落点。不碰 React / 设备，测试直接调。
import ja from "../../../i18n/ja/appDiffNs";
import zh from "../../../i18n/zh/appDiffNs";
import en from "../../../i18n/en/appDiffNs";
import type { CameraAccess } from "../../../screens/add/scan-media";

export type AppDiffCopyKey = keyof typeof ja extends `appDiffNs.${infer K}` ? K : never;
export function adCopy(language: "ja" | "zh" | "en", key: AppDiffCopyKey, p: Record<string, string | number> = {}): string {
  const text = ({ ja, zh, en }[language] as Record<string, string>)[`appDiffNs.${key}`] ?? "";
  return text.replace(/\{(\w+)\}/gu, (all, k: string) => (p[k] === undefined ? all : String(p[k])));
}

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/**
 * `/contacts/new/scan` 的入口：默认 = 原生相机（画板 1）；`?mode=photos` = A3 选照片页；`?from=legacy` = 旧批次链接
 * （batchRoutePath）仍落旧页并显示「之前读取的名片已加入人脉」。
 */
export type ScanEntry = "camera" | "photos" | "legacy";
export function nsScanEntry(params: { from?: string | string[] | undefined; mode?: string | string[] | undefined }): ScanEntry {
  if (first(params.from) === "legacy") return "legacy";
  return first(params.mode) === "photos" ? "photos" : "camera";
}

/** 选照片页的地址（相机页「写真から選ぶ」、权限被拒时）：带上 returnTo。 */
export function nsPhotosHref(returnTo: string | null): string {
  return `/contacts/new/scan?mode=photos${returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""}`;
}

/**
 * 画板 2：相机权限三态 → 画什么。unknown = 还在读（只画黑底）；ask = 自家说明面板（「続ける」才弹系统框）；
 * denied = 「設定でカメラを許可してください」+「設定を開く」；granted = 相机。
 */
export type CameraPanel = "loading" | "explain" | "denied" | "camera";
export function nsCameraPanel(access: CameraAccess): CameraPanel {
  return access === "granted" ? "camera" : access === "ask" ? "explain" : access === "denied" ? "denied" : "loading";
}

/** 画板 3：名刺累计登録满 3 枚后第一次问（不在启动时问）。 */
export const NS_PUSH_PROMPT_AFTER_CARDS = 3;
export type PushPermissionState = "granted" | "provisional" | "denied" | "undetermined";

export interface PushPromptMemory { asked: boolean; registered: number }
export const EMPTY_PUSH_PROMPT: PushPromptMemory = { asked: false, registered: 0 };

/** 自动触发点（名刺登録）：系统还没问过、本机没问过、累计满 3 枚才出面板。 */
export function nsShouldOfferPush(permission: PushPermissionState, memory: PushPromptMemory): boolean {
  return permission === "undetermined" && !memory.asked && memory.registered >= NS_PUSH_PROMPT_AFTER_CARDS;
}

/** 名刺登録了 n 枚：累计（只增）。 */
export function nsNoteRegistered(memory: PushPromptMemory, n: number): PushPromptMemory {
  return { ...memory, registered: memory.registered + Math.max(0, n) };
}

/**
 * 主动请求（タスクのリマインダー）：系统还没问过就先出面板（不看本机记号——是这个人自己要提醒）；
 * 问过（允许 / 拒绝）就照旧直接走系统结果，不再出面板。
 */
export function nsNeedsPushPrimer(permission: PushPermissionState): boolean {
  return permission === "undetermined";
}

/** 画板 4：标题 = 人名或事件，正文一句（本地提醒按这个规则拼）。 */
export function nsReminderContent(subject: string, line: string): { title: string; body: string } {
  const title = subject.trim() || line.trim();
  return { title, body: title === line.trim() ? "" : line.trim() };
}

/** 画板 4 三类推送点开的落点（deep link）：连络先的消息 → 对话、面談前 → 予定、次の一手 → 提案详情。 */
export type PushKind = "message" | "meeting" | "suggestion";
export function nsPushDeepLink(kind: PushKind, id: string): string {
  const safe = encodeURIComponent(id);
  return kind === "message" ? `/inbox/${safe}` : kind === "meeting" ? `/schedule/events/${safe}` : `/tasks/${safe}`;
}

/** 画板 5：「内容を隠す」时锁屏只写「新しい通知があります」（标题 Orbit）。 */
export function nsLockScreenContent(mode: "private" | "full", language: "ja" | "zh" | "en", content: { title: string; body: string }): { title: string; body: string } {
  return mode === "full" ? content : { title: "Orbit", body: adCopy(language, "pushHidden") };
}
