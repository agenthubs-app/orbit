import { useEffect, useMemo, useRef, useState } from 'react';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { usePageCopyResource } from '../../../hooks/usePageCopyResource';
import { decodeRelationshipTaskPage } from '../../../view-models/relationship-task-pages';
import type { RelationshipTaskPageDTO } from '../../../api/contract/relationship-lifecycle';

const path = '/api/relationship-tasks/page?mode=open&limit=30';
type Window = Pick<RelationshipTaskPageDTO, 'items' | 'nextCursor' | 'hasMore' | 'total'>;

/** Same owned page copy as the old task list; later windows load only on scroll. */
export function useNsTaskFollowups(scopeKey: string, ready: boolean) {
  const auth = useOrbitAuthSession();
  const readerScope = JSON.stringify([scopeKey, auth.actorId, auth.cookieHeader, auth.notificationSessionRevision]);
  const client = useOrbitApiClient({ scopeKey: readerScope });
  const actorId = auth.actorId ?? '';
  const first = usePageCopyResource<unknown>(path, () => false, {
    scopeKey: readerScope, enabled: ready && Boolean(actorId), copy: { id: 'relationship-tasks', variant: 'open' },
    accept: value => decodeRelationshipTaskPage(value, actorId, 'open') !== null,
  });
  const data = first.kind === 'success' || first.kind === 'empty' ? first.data : null;
  const page = useMemo(() => decodeRelationshipTaskPage(data, actorId, 'open'), [data, actorId]);
  const key = JSON.stringify([readerScope, page?.asOf, page?.nextCursor]);
  const [later, setLater] = useState<{ key: string; window: Window } | null>(null);
  const current = later?.key === key ? later.window : page;
  const state = useRef({ key, current }); state.current = { key, current };
  const lock = useRef(false), epoch = useRef(0), controller = useRef(new AbortController());
  useEffect(() => { controller.current = new AbortController(); return () => { epoch.current++; controller.current.abort(); }; }, [readerScope]);
  const refresh = () => { epoch.current++; setLater(null); first.refresh(); };
  async function loadMore(): Promise<boolean> {
    const before = state.current, cursor = before.current?.nextCursor;
    if (lock.current || !ready || auth.offline || first.copy?.offline || !cursor) return false;
    const requestEpoch = epoch.current;
    lock.current = true;
    try {
      const result = await client.get<unknown>(`${path}&cursor=${encodeURIComponent(cursor)}`, { signal: controller.current.signal });
      const next = result.success ? decodeRelationshipTaskPage(result.data, actorId, 'open') : null;
      if (controller.current.signal.aborted || requestEpoch !== epoch.current || before.key !== state.current.key || cursor !== state.current.current?.nextCursor ||
          !next || next.nextCursor === cursor) return false;
      const seen = new Set(before.current!.items.map(item => item.itemKey));
      setLater({ key: before.key, window: { ...next, items: [...before.current!.items, ...next.items.filter(item => !seen.has(item.itemKey))] } });
      return true;
    } catch { return false; } finally { lock.current = false; }
  }
  return { items: current?.items ?? null, total: current?.total ?? null, hasMore: Boolean(current?.hasMore), refresh, loadMore };
}
