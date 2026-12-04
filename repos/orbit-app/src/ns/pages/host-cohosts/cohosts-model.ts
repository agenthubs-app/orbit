import type { HostCohostMember, HostCohostRole } from "../../../api/contract/host-cohosts";
import { REASON_MAX } from "../../../screens/host/HostCohostsSheet";

export const cohostRoles = ["manager", "check_in", "read_only_analyst"] as const;
export const roleLabels = { ...{ manager: "rManager", check_in: "rCheckIn", read_only_analyst: "rReadOnly" }, owner: "rOwnerFixed" } as const;

export function memberWrite(member: Pick<HostCohostMember, "actorId" | "role" | "revision">, role: HostCohostRole | "remove", text: string) {
  const reason = text.trim();
  if (member.role === "owner" || !reason || [...reason].length > REASON_MAX) return null;
  return { actorId: member.actorId, expectedRevision: member.revision, role, reason };
}
