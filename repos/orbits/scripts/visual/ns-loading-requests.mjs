// Request.response() resolves to null when a read is cancelled. Waiting only
// for a response event leaves superseded Strict Mode reads pending forever.
export async function settleLoadingRead(request) {
  try {
    const response = await request.response();
    if (!response) {
      const failure = request.failure()?.errorText ?? 'no response';
      return { kind: failure.includes('ERR_ABORTED') ? 'cancelled' : 'failed', failure };
    }
    await response.finished();
    const failure = request.failure()?.errorText;
    if (failure) return { kind: failure.includes('ERR_ABORTED') ? 'cancelled' : 'failed', failure };
    const status = response.status();
    return { kind: response.ok() || status === 304 ? 'ok' : 'failed', status };
  } catch (error) {
    const failure = request.failure()?.errorText ?? String(error).split('Call log:')[0].trim();
    return { kind: failure.includes('ERR_ABORTED') ? 'cancelled' : 'failed', failure };
  }
}
