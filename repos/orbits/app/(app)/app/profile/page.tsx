import { redirect } from "next/navigation";
import { NsProfileLive } from "../orbit-ns/settings/profile/NsProfileLive";
import { NsProfileFixtureEditor } from "../orbit-ns/settings/profile/NsProfileFixtureEditor";
import { NsProfileFixtureRead } from "../orbit-ns/settings/profile/NsProfileFixtureEditor";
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

  // G1b: the fixture editor has a separate key; real ?edit= links retain their legacy editor.
  const fixtureVariant = first(params?.nsfx);
  if (nsEnabledPages().includes("settingsProfileEditor") && nsDesignFixtureOn("settingsProfileEditor") &&
      params?.edit !== undefined && params?.design === undefined && ["edit", "error", "discard"].includes(fixtureVariant ?? "")) {
    const fixture = await import("../../../../shared/mock/ns-design/settings-profile");
    return <NsProfileFixtureEditor vm={fixture.nsSettingsProfileFixture(false)} variant={fixtureVariant!} longBio={fixture.NS_PROFILE_LONG_BIO} />;
  }

  // 新风格 設定 › プロフィール（NSW4-G1a）：?edit= / ?design= 仍走旧页（编辑抽屉 G1b 未换新）。示例数据只在本机门禁。
  if (nsEnabledPages().includes("profile") && params?.edit === undefined && params?.design === undefined) {
    if (!nsDesignFixtureOn("profile")) return <NsProfileLive />;
    const fixture = await import("../../../../shared/mock/ns-design/settings-profile");
    return <NsProfileFixtureRead vm={fixture.nsSettingsProfileFixture(first(params?.nsfx) === "empty")} />;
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
