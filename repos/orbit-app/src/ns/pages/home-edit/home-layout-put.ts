// G2b · PUT /api/home/layout 一次（纯流程，测试直接调；不依赖 React / 原生模块）：按回包分 saved / conflict / offline / failed。
// 409 = 别的端改过（回包 context.currentLayout = 最新布局）；MUTATION_REUSED 不算冲突；status 0 = 网络不通（离线草稿）。
import type { OrbitApiClient } from '../../../api/client';
import type { HomeLayoutContract } from '../../../api/contract/home-layout';
import { homeLayoutSchema } from '../../../api/schema/home-layout';
import { conflictLayout, nsHomeSaveInput, nsHomeSlots, type NsHomeSlot } from './ns-home-edit-model';

export const HOME_LAYOUT_PATH = '/api/home/layout';
export const parseHomeLayout = (value: unknown): HomeLayoutContract | null => { const r = homeLayoutSchema.safeParse(value); return r.success ? r.data : null; };

export async function putNsHomeLayout(client: Pick<OrbitApiClient, 'put'>, layout: HomeLayoutContract, slots: readonly NsHomeSlot[], mutationId: string):
  Promise<{ kind: 'saved'; layout: HomeLayoutContract } | { kind: 'conflict'; layout: HomeLayoutContract | null } | { kind: 'offline' } | { kind: 'failed' }> {
  const result = await client.put<unknown>(HOME_LAYOUT_PATH, { body: nsHomeSaveInput(layout, slots, mutationId) });
  if (result.success) { const next = parseHomeLayout(result.data); return next ? { kind: 'saved', layout: next } : { kind: 'failed' }; }
  if (result.status === 409 && result.error.context?.reason !== 'MUTATION_REUSED') return { kind: 'conflict', layout: conflictLayout(result.error.context, parseHomeLayout) };
  if (result.status === 0) return { kind: 'offline' };
  return { kind: 'failed' };
}

/** 离线时存下的草稿（app 数组 + 当时的 revision + mutationId）：在线后用同一个 mutationId 写一次（重放安全）。
 *  写成 = 用新布局、丢草稿；409（别的端先改过）= 以服务端为准、丢草稿；仍然不通 / 失败 = 先显示服务端布局，草稿留着下次再写。 */
export async function replayNsHomeDraft(client: Pick<OrbitApiClient, 'put'>, fresh: HomeLayoutContract, draft: { baseRevision: number; app: HomeLayoutContract['app']; mutationId: string }):
  Promise<{ layout: HomeLayoutContract; keepDraft: boolean }> {
  const base: HomeLayoutContract = { ...fresh, revision: draft.baseRevision };
  const out = await putNsHomeLayout(client, base, nsHomeSlots({ ...fresh, app: draft.app }), draft.mutationId);
  if (out.kind === 'saved') return { layout: out.layout, keepDraft: false };
  if (out.kind === 'conflict') return { layout: out.layout ?? fresh, keepDraft: false };
  return { layout: fresh, keepDraft: true };
}
