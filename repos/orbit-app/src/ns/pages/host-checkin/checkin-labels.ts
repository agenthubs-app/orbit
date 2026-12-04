import type { HostT } from "../../../screens/host/host-model";
import type { peopleCopy } from "../host-people/people-copy";
import type { CheckInLabels } from "./NsHostCheckInView";

export function operationCheckInLabels(copy: ReturnType<typeof peopleCopy>, t: HostT): CheckInLabels {
  return {
    title: copy("hostNs.checkin.title"),
    online: t("kOnline"),
    offline: t("kOffline"),
    checked: copy("hostNs.people.checked"),
    pending: copy("hostNs.checkin.pending"),
    waiting: copy("hostNs.checkin.waiting"),
    cells: (n) => copy("hostNs.people.cells", { n }),
    disconnected: t("kOfflineTitle"),
    saved: copy("hostNs.checkin.saved"),
    retry: t("kRetry"),
    search: t("kSearchPh"),
    onsite: copy("hostNs.checkin.onsite"),
    qr: copy("hostNs.checkin.qr"),
    recent: t("kStream"),
    first: t("kStreamEmpty"),
    firstBody: copy("hostNs.checkin.firstBody"),
    scan: t("kScan"),
  };
}
