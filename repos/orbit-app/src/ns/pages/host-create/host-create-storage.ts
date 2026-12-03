import { z } from "zod";

import { draftSchema, type EventDraft } from "./host-create-draft";

interface Storage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const tempDraft = z.object({ draft: draftSchema, savedAt: z.string().datetime() });
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

function hasInput(draft: EventDraft): boolean {
  return Boolean(draft.online || draft.templateId || draft.feeKind !== "free" || draft.start !== "19:00" || draft.end !== "21:30"
    || [draft.title, draft.description, draft.venueName, draft.date, draft.capacity, draft.feeAmount, draft.feeUrl,
      draft.wechatId, draft.lineId, draft.contactNote].some(text => text.trim())
    || draft.agenda.some(row => row.at.trim() || row.title.trim() || row.detail.trim()));
}

export function createDraftStorage(storage: Storage, scope: readonly [server: string, actor: string]) {
  const key = `orbit:ns-host-create:${JSON.stringify(scope)}`;
  let pending = Promise.resolve();
  const enqueue = (job: () => Promise<void>) => {
    const write = pending.then(job);
    pending = write.catch(() => {});
    return write.then(() => true, () => false);
  };
  return {
    async read(now: Date) {
      await pending;
      try {
        const raw = await storage.getItem(key);
        if (!raw) return null;
        const parsed = tempDraft.safeParse(JSON.parse(raw));
        if (parsed.success && now.getTime() - Date.parse(parsed.data.savedAt) <= MAX_AGE) return parsed.data;
        await storage.removeItem(key);
      } catch { /* The screen can still open a blank draft. */ }
      return null;
    },
    write(draft: EventDraft, now: Date) {
      return enqueue(() => hasInput(draft)
        ? storage.setItem(key, JSON.stringify({ draft, savedAt: now.toISOString() }))
        : storage.removeItem(key));
    },
    clear: () => enqueue(() => storage.removeItem(key)),
  };
}
