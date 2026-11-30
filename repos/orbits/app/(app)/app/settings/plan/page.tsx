import { NsPlanLive, NsPlanFixtureScreen } from "../../orbit-ns/settings/plan/NsPlanScreen";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../../orbit-ns/ns-routes";
import LegacyPlanSettingsPage from "./LegacyPlanSettingsPage";

export default async function PlanSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  if (nsEnabledPages().includes("settingsPlan") && !nsKeepsOld("settingsPlan", params)) {
    if (nsDesignFixtureOn("settingsPlan")) {
      const { nsSettingsPlanFixture } = await import("../../../../../shared/mock/ns-design/settings-plan");
      return <NsPlanFixtureScreen fixture={nsSettingsPlanFixture(typeof params.nsfx === "string" ? params.nsfx : undefined)} />;
    }
    return <NsPlanLive />;
  }
  return <LegacyPlanSettingsPage />;
}
