// 自己的プロフィール画像：壳层右上等处显示用（读 self-profile 页面副本里的 publicProfile.avatar，只读本机、不发请求），
// 与「プロフィール画像」抽屉的保存（PUT /api/profile，沿用 App 资料保存的写法：在线才写、幂等键、核对回执，成功后写回 self-profile 副本）。
// 保存时先换上新头像（乐观，同 Web NsAvatarPicker 的 override）；失败撤回。换上的值只在内存里，App 重开后以副本为准（成功的保存已写进副本）。
import * as Crypto from "expo-crypto";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { useOrbitAuthSession } from "../api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../api/ApiBaseUrlProvider";
import { useOrbitApiClient } from "../hooks/useOrbitApiClient";
import { usePageCopySession } from "../hooks/usePageCopySession";
import { accountProfilePath } from "../screens/me/account-api";
import { nsAvatarSaveBody, nsAvatarSaveReceipt, nsSelfAvatarFromAccount } from "./avatar-model";
import type { NsAvatarChoice } from "./human";

const SELF_PROFILE_COPY = { id: "self-profile", variant: "main" } as const;

// 乐观换上的头像（键 = 服务器 + 账号）。undefined = 没有换（看副本）。
const overrides = new Map<string, NsAvatarChoice>();
const listeners = new Set<() => void>();
let version = 0;
function bump() { version += 1; for (const listener of [...listeners]) listener(); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
const getVersion = () => version;

export function setNsSelfAvatarOverride(key: string, choice: NsAvatarChoice | undefined): void {
  if (choice) overrides.set(key, choice); else overrides.delete(key);
  bump();
}

function useSelfKey(): string | null {
  const auth = useOrbitAuthSession();
  const { baseUrl } = useOrbitApiBaseUrl();
  return auth.ready && auth.signedIn && auth.actorId ? JSON.stringify([baseUrl.trim().replace(/\/+$/u, ""), auth.actorId]) : null;
}

/** 自己选过的头像（没选过 / 没登录 / 副本还没有 = null，调用方按 "user:<ID>" 回退）。页面回到前台时重读一次副本。 */
export function useNsSelfAvatar(): NsAvatarChoice | null {
  const key = useSelfKey();
  const { whenReady } = usePageCopySession(key !== null);
  const changes = useSyncExternalStore(subscribe, getVersion, getVersion);
  const [fromCopy, setFromCopy] = useState<{ key: string; choice: NsAvatarChoice | null }>({ key: "", choice: null });
  // 页面回到前台时只重读本机副本（不发请求；别的页面可能刚把服务器的新资料写进副本）。
  const [focusTick, setFocusTick] = useState(0);
  useFocusEffect(useCallback(() => { setFocusTick((n) => n + 1); }, []));
  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    void whenReady().then((ready) => (ready ? ready.readPageCopy(SELF_PROFILE_COPY.id, SELF_PROFILE_COPY.variant) : null)).then((copy) => {
      if (live) setFromCopy({ key, choice: nsSelfAvatarFromAccount(copy?.data) });
    }).catch(() => undefined);
    return () => { live = false; };
  }, [key, whenReady, changes, focusTick]);
  if (!key) return null;
  return overrides.get(key) ?? (fromCopy.key === key ? fromCopy.choice : null);
}

/** 保存自己的头像：成功 = true（回执核对通过、已写回 self-profile 副本）；离线 / 失败 = false（乐观换上的已撤回）。 */
export function useNsSaveSelfAvatar(): (choice: NsAvatarChoice) => Promise<boolean> {
  const key = useSelfKey();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const client = useOrbitApiClient({ scopeKey: JSON.stringify([auth.actorId, server.baseUrl, auth.cookieHeader]) });
  const { whenReady } = usePageCopySession(key !== null);
  return useCallback(async (choice: NsAvatarChoice) => {
    if (!key) return false;
    const mutationId = Crypto.randomUUID();
    setNsSelfAvatarOverride(key, choice);
    try {
      const result = await client.put<unknown>(accountProfilePath(undefined, false), { body: nsAvatarSaveBody(choice, mutationId) });
      const receipt = result.success ? nsAvatarSaveReceipt(result.data, choice, mutationId) : null;
      if (!receipt) { setNsSelfAvatarOverride(key, undefined); return false; }
      await whenReady().then((ready) => ready?.savePageCopy(SELF_PROFILE_COPY.id, SELF_PROFILE_COPY.variant, receipt)).catch(() => undefined);
      bump();
      return true;
    } catch {
      setNsSelfAvatarOverride(key, undefined);
      return false;
    }
  }, [client, key, whenReady]);
}
