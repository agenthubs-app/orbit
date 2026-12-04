// G2b · 首页「判断待ち」的主动作：与 タスク「あなたの判断待ち」同一个请求（todo-actions 的 accept 构造器，一次幂等键），只是在首页按下。
import type { TodoDecisionItem } from '../../../api/contract/todo-page';
import type { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { todoNativeDecisionReceipt, todoNativeDecisionRequest, todoSuggestionDecisionReceipt, todoSuggestionDecisionRequest } from '../../../screens/todo/todo-actions';

/** 'ok' = 服务端确认；'unavailable' = 这一条现在不能处理（构造不出请求或回执不对）。 */
export async function acceptHomeDecision(client: Pick<ReturnType<typeof useOrbitApiClient>, 'post'>, item: TodoDecisionItem, idempotencyKey: string): Promise<'ok' | 'unavailable'> {
  const request = item.source === 'task_suggestion' ? todoSuggestionDecisionRequest(item, 'accept', idempotencyKey) : todoNativeDecisionRequest(item, 'accept', idempotencyKey);
  if (!request) return 'unavailable';
  const result = await client.post<unknown>(request.path, { body: request.body });
  const ok = result.success && result.status >= 200 && result.status < 300
    && (item.source === 'task_suggestion' ? todoSuggestionDecisionReceipt(result.data, item.sourceId, 'accept') : todoNativeDecisionReceipt(result.data, item, 'accept'));
  return ok ? 'ok' : 'unavailable';
}
