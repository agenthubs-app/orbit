import { redirect } from "next/navigation";
import { NsProfileScreen } from "../orbit-ns/settings/profile/NsProfileScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../orbit-ns/ns-routes";

import { AccountProfilePage } from "../orbit-2026/account/AccountProfilePage";
import { profileLegacyDestination } from "../orbit-2026/account/profile-routes";

type SearchParams = { view?: string | string[]; onboarding?: string | string[]; next?: string | string[]; design?: string | string[]; edit?: string | string[]; nsfx?: string | string[] };
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export const dynamic = "force-dynamic";

export default async function AppProfilePage({ searchParams }: { searchParams?: Promise<SearchParams> } = {}) {
  const params = await searchParams;
  const destination = profileLegacyDestination({
    view: first(params?.view), onboarding: first(params?.onboarding), next: first(params?.next),
  });
  if (destination) redirect(destination);

  // G1a: new read boards are fixture-only until the shared settings editor variants are supplied.
  if (nsEnabledPages().includes("profile") && nsDesignFixtureOn("profile") && params?.edit === undefined && params?.design === undefined) {
    const fixture = await import("../../../../shared/mock/ns-design/settings-profile");
    return <NsProfileScreen vm={fixture.nsSettingsProfileFixture(first(params?.nsfx) === "empty")} />;
  }

  const designValue = process.env.NODE_ENV === "production" ? undefined : first(params?.design);
  const design = designValue === "25" || designValue === "50" || designValue === "100" ? designValue : undefined;
  const edit = first(params?.edit);
  const fixture = design ? await import("../../../../shared/mock/demo-world/account") : null;
  const suggestions = design === "50" ? fixture?.demoAccountSeekCandidates : undefined;
  const eventSummary = fixture
    ? design === "100" ? fixture.demoAccountEventSummary : { hosted: 0, active: 0, attending: 0 }
    : undefined;
  return <AccountProfilePage {...(design ? { design } : {})} {...(edit ? { edit } : {})} {...(suggestions ? { suggestions } : {})} {...(eventSummary ? { eventSummary } : {})} />;
}
