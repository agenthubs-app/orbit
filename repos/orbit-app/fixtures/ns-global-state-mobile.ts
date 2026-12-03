import type { OrbitTranslator } from "../src/i18n/messages";

export function nsGlobalStateFixture(board: number, t: OrbitTranslator) {
  return {
    meInitial: "佐",
    signedIn: board === 36,
    maintenance: board === 38,
    untilText: t("publicInfo.maintenanceUntil", { month: "12", day: "2", time: "06:00" }),
  };
}
