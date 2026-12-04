// 画板 3「通知の許可」只问一次：本机记「问过了」与名刺累计登録枚数（不随账户；系统权限本来就是整台手机一份）。
import AsyncStorage from "@react-native-async-storage/async-storage";

import { EMPTY_PUSH_PROMPT, type PushPromptMemory } from "./ns-app-diff-model";

const KEY = "orbit:ns:push-primer:v1";

export async function readPushPromptMemory(): Promise<PushPromptMemory> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY_PUSH_PROMPT;
    const value = JSON.parse(raw) as Partial<PushPromptMemory>;
    return { asked: value.asked === true, registered: typeof value.registered === "number" && value.registered > 0 ? Math.floor(value.registered) : 0 };
  } catch {
    return EMPTY_PUSH_PROMPT;
  }
}

export async function writePushPromptMemory(memory: PushPromptMemory): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* 记不住只会让面板晚一点再出现一次，不影响通知本身。 */
  }
}
