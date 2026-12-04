// 画板 3「通知の許可」的流程（纯逻辑，设备 / 本机记号 / 面板都从外面传进来，测试直接调）：
//   ask()：已有的「直接弹系统框」处先过面板——系统没问过才出面板；「今はしない」不弹系统框。
//   afterRegistered(n)：名刺登録后累计；满 3 枚、系统没问过、本机没问过才出面板（只问一次）。
import type { NotificationPermission } from "../../../api/contract/reminders";
import { nsNeedsPushPrimer, nsNoteRegistered, nsShouldOfferPush, type PushPromptMemory } from "./ns-app-diff-model";

export interface PushPromptDeps {
  read: () => Promise<NotificationPermission>;
  /** 系统对话框（只在「通知をオンにする」之后调）。 */
  request: () => Promise<NotificationPermission>;
  load: () => Promise<PushPromptMemory>;
  save: (memory: PushPromptMemory) => Promise<void>;
  /** 出面板，等这个人选：on = 通知をオンにする，later = 今はしない / 关掉。 */
  primer: () => Promise<"on" | "later">;
}

async function runPrimer(deps: PushPromptDeps): Promise<NotificationPermission> {
  await deps.save({ ...(await deps.load()), asked: true });
  const choice = await deps.primer();
  if (choice !== "on") return "undetermined";
  return deps.request().catch(() => "denied" as const);
}

export async function pushAsk(deps: PushPromptDeps): Promise<NotificationPermission> {
  const permission = await deps.read().catch(() => "denied" as const);
  return nsNeedsPushPrimer(permission) ? runPrimer(deps) : permission;
}

export async function pushAfterRegistered(deps: PushPromptDeps, n: number): Promise<NotificationPermission | null> {
  if (n <= 0) return null;
  const memory = nsNoteRegistered(await deps.load(), n);
  await deps.save(memory);
  const permission = await deps.read().catch(() => "denied" as const);
  return nsShouldOfferPush(permission, memory) ? runPrimer(deps) : null;
}
