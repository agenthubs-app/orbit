import type { OrbitTranslator } from "../../../i18n/messages";
import { filterPublicFaq } from "../../../view-models/public-faq-search";

const FAQ = ["send", "gmail", "card"] as const;

export function searchHelpFaq(t: OrbitTranslator, query: string) {
  return filterPublicFaq(FAQ.map((id) => ({
    id,
    question: t(`publicInfo.${id}Question`),
    answer: t(`publicInfo.${id}Answer`),
    searchKeywords: t(`publicInfo.${id}SearchKeywords`).split("|"),
  })), query);
}
