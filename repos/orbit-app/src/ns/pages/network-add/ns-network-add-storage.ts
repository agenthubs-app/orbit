import AsyncStorage from "@react-native-async-storage/async-storage";
const activeKey = (server: string, actorId: string) =>
  `orbit:ns:scan:active:v1:${encodeURIComponent(server)}:${encodeURIComponent(actorId)}`;
export async function readNsActiveBatch(
  server: string,
  actorId: string,
): Promise<string | null> {
  try {
    return (
      (await AsyncStorage.getItem(activeKey(server, actorId)))?.trim() || null
    );
  } catch {
    return null;
  }
}
export async function writeNsActiveBatch(
  server: string,
  actorId: string,
  batchId: string | null,
): Promise<void> {
  try {
    if (batchId)
      await AsyncStorage.setItem(activeKey(server, actorId), batchId);
    else await AsyncStorage.removeItem(activeKey(server, actorId));
  } catch {
    /* A hint is never authoritative for batch progress. */
  }
}
