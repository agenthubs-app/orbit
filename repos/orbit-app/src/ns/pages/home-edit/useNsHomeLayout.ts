// G2b · App 首页布局的读写：GET / PUT /api/home/layout（expectedRevision + mutationId，409 = 别的端改过 → 用回包里的最新布局），
// 本机副本 = home-layout-storage（快照 + 离线草稿）。离线时「完了」把草稿存在本机、首页立刻按新顺序显示，下次在线打开首页时再写。
// 只读 / 写 layout.app（web 原样带回），旧版本回包由 homeLayoutSchema 的读迁移处理（App 端不补键）；没有 NS 键 = 默认布局。
import * as Crypto from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import type { HomeLayoutContract } from '../../../api/contract/home-layout';
import { DEFAULT_HOME_LAYOUT } from '../../../api/schema/home-layout';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { homeLayoutStorage, type HomeLayoutDraft } from '../../../screens/home/home-layout-storage';
import { HOME_LAYOUT_PATH, parseHomeLayout, putNsHomeLayout, replayNsHomeDraft } from './home-layout-put';
import { nsHomeSaveInput, nsHomeSlots, type NsHomeSlot } from './ns-home-edit-model';

export { HOME_LAYOUT_PATH, putNsHomeLayout } from './home-layout-put';
export type NsHomeLayoutSave = { kind: 'saved' } | { kind: 'conflict'; slots: NsHomeSlot[] } | { kind: 'offline' } | { kind: 'failed' };
type Storage = Pick<typeof homeLayoutStorage, 'read' | 'write'>;
const parseLayout = parseHomeLayout;

export function useNsHomeLayout(options: { storage?: Storage; enabled?: boolean } = {}) {
  const storage = options.storage ?? homeLayoutStorage;
  const enabled = options.enabled ?? true;
  const auth = useOrbitAuthSession(); const server = useOrbitApiBaseUrl();
  const actorId = auth.actorId ?? '';
  const client = useOrbitApiClient({ scopeKey: JSON.stringify([auth.actorId, server.baseUrl, auth.cookieHeader]) });
  const [layout, setLayout] = useState<HomeLayoutContract | null>(null);
  const [draft, setDraft] = useState<HomeLayoutDraft | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const scope = useRef(0);
  const ready = enabled && auth.ready && auth.signedIn && server.ready && Boolean(actorId);

  const remember = useCallback(async (next: HomeLayoutContract, nextDraft: HomeLayoutDraft | null) => {
    try { await storage.write(actorId, server.baseUrl, { snapshot: next, fetchedAt: new Date().toISOString(), draft: nextDraft }); } catch { /* 副本写不进不影响页面 */ }
  }, [actorId, server.baseUrl, storage]);

  const load = useCallback(async () => {
    const at = ++scope.current;
    const stored = await storage.read(actorId, server.baseUrl);
    if (at !== scope.current) return;
    if (stored.snapshot) { setLayout(stored.snapshot); setState('ready'); }
    setDraft(stored.draft);
    if (auth.offline) { if (!stored.snapshot) { setLayout(null); setState('error'); } return; }
    const read = await client.get<unknown>(HOME_LAYOUT_PATH);
    if (at !== scope.current) return;
    const fresh = read.success ? parseLayout(read.data) : null;
    if (!fresh) { if (!stored.snapshot) setState('error'); return; }
    // 离线时存下的草稿：在线后写一次（同一 mutationId，重放安全）；别的端先改过（409）= 以服务端为准、丢掉草稿。
    if (stored.draft) {
      const out = await replayNsHomeDraft(client, fresh, stored.draft);
      if (at !== scope.current) return;
      if (!out.keepDraft) { setLayout(out.layout); setDraft(null); setState('ready'); await remember(out.layout, null); return; }
    }
    setLayout(fresh); setState('ready'); await remember(fresh, stored.draft);
  }, [actorId, auth.offline, client, remember, server.baseUrl, storage]);

  useEffect(() => { if (ready) void load(); return () => { scope.current++; }; }, [ready, load]);

  /** 当前首页的槽：离线草稿优先（本机已改好的顺序），其次服务端布局，读不到 = 默认。 */
  const slots = nsHomeSlots(draft ? { ...(layout ?? DEFAULT_HOME_LAYOUT), app: draft.app } : layout);

  const save = useCallback(async (next: readonly NsHomeSlot[]): Promise<NsHomeLayoutSave> => {
    if (saving) return { kind: 'failed' };
    const base = layout ?? DEFAULT_HOME_LAYOUT;
    const mutationId = `ios:home-layout:${Crypto.randomUUID()}`;
    const keepOffline = async (): Promise<NsHomeLayoutSave> => {
      const input = nsHomeSaveInput(base, next, mutationId);
      const stored: HomeLayoutDraft = { baseRevision: base.revision, app: input.app, mutationId, savedAt: new Date().toISOString() };
      try { await storage.write(actorId, server.baseUrl, { snapshot: layout, fetchedAt: null, draft: stored }); } catch { return { kind: 'failed' }; }
      setDraft(stored);
      return { kind: 'offline' };
    };
    if (auth.offline) return keepOffline();
    setSaving(true);
    try {
      const out = await putNsHomeLayout(client, base, next, mutationId);
      if (out.kind === 'saved') { setLayout(out.layout); setDraft(null); setState('ready'); await remember(out.layout, null); return { kind: 'saved' }; }
      if (out.kind === 'conflict') {
        const latest = out.layout ?? (await client.get<unknown>(HOME_LAYOUT_PATH).then((r) => (r.success ? parseLayout(r.data) : null)));
        if (latest) { setLayout(latest); setDraft(null); await remember(latest, null); return { kind: 'conflict', slots: nsHomeSlots(latest) }; }
        return { kind: 'failed' };
      }
      if (out.kind === 'offline') return keepOffline();
      return { kind: 'failed' };
    } finally { setSaving(false); }
  }, [actorId, auth.offline, client, layout, remember, saving, server.baseUrl, storage]);

  return { state, layout, slots, saving, save, refresh: load, revision: layout?.revision ?? 0 };
}
