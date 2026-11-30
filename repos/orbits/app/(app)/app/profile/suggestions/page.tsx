import type { AccountDesignSuggestion } from "../../../../../shared/mock/demo-world/account";
import { SuggestionsPage } from "../../orbit-2026/account/SuggestionsPage";
import { NsSuggestionsScreen } from "../../orbit-ns/add/NsSuggestionsScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";

type SearchParams = { design?: string | string[]; nsfx?: string | string[] };
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export const dynamic = "force-dynamic";

export default async function AppProfileSuggestionsPage({ searchParams }: { searchParams?: Promise<SearchParams> } = {}) {
  // 新风格 NSW4-C：ORBIT_NS 含 suggestions 时走新页面；本机门禁 ns-suggestions：设计稿示例（默认空，?nsfx=few = 2 件）。
  if (nsEnabledPages().includes("suggestions")) {
    if (nsDesignFixtureOn("suggestions")) {
      const { nsSuggestionsFixture } = await import("../../../../../shared/mock/ns-design/add");
      return <NsSuggestionsScreen fixture={nsSuggestionsFixture(first((await searchParams)?.nsfx) === "few")} />;
    }
    return <NsSuggestionsScreen />;
  }
  const value = process.env.NODE_ENV !== "production" ? first((await searchParams)?.design) : undefined;
  let designCards: AccountDesignSuggestion[] | undefined;
  let sampleExample: AccountDesignSuggestion | undefined;
  if (value === "empty" || value === "few" || value === "many") {
    const { demoAccountSuggestions } = await import("../../../../../shared/mock/demo-world/account");
    designCards = value === "empty" ? [] : value === "few" ? demoAccountSuggestions.slice(0, 2) : demoAccountSuggestions;
    if (value === "empty") sampleExample = demoAccountSuggestions[0];
  }
  return <SuggestionsPage designCards={designCards} sampleExample={sampleExample} />;
}
