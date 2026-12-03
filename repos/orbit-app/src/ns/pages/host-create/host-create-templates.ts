import { templateLibraryQuestions, type HostQuestionTemplate } from "../../../api/domain/host-question-library";
import type { HostLanguage } from "../host-center/host-copy";

export type TemplateId = "mixer" | "study" | "roundtable";

// The three creation templates, read from the Web question library (synced byte-identically into src/api/domain).
const LIBRARY_TEMPLATE: Record<TemplateId, HostQuestionTemplate> = { mixer: "mixer", study: "study", roundtable: "round" };

export function templateQuestions(template: TemplateId | null, language: HostLanguage) {
  return template ? templateLibraryQuestions(LIBRARY_TEMPLATE[template], language).map(question => ({ ...question, options: [...question.options] })) : [];
}
