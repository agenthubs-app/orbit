import type { NsShell } from "./NsShell";
import type { NsPageKey } from "./ns-routes";

type Active = Parameters<typeof NsShell>[0]["active"];

const USERS = new Set<NsPageKey>(["network", "contact", "analysis", "drill", "scan", "scanBatch", "add", "import", "importBatch", "suggestions"]);

/** 页面键 → 外壳高亮；null = 这个页面没有 NsShell 外壳（认证、引导、公开页等），读取中留空。 */
export function nsLoadingActive(key: NsPageKey): Active | null {
  if (key.startsWith("host")) return "host";
  if (key === "home") return "home";
  if (USERS.has(key)) return "users";
  if (key === "agent" || key === "planGoal" || key === "planFlow" || key === "planReview" || key === "planEdit") return "sparkle";
  if (key === "events" || key.startsWith("event")) return "calendar";
  if (key === "tasks" || key.startsWith("task") || key === "planType" || key === "planDone") return "task";
  if (key === "inbox" || key === "inboxSource") return "inbox";
  if (key === "profile" || key.startsWith("settings")) return "settings";
  return null;
}

