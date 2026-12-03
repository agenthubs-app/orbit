import {HOST_QUESTION_CATEGORY_IDS,hostQuestionCategoryLabel,searchLibrary,entryQuestion,remainingQuestionSlots,addLibraryQuestions} from "../../../../../../shared/domain/host-question-library";
import type {OrbitLanguage} from "../../../../../../shared/contract/language";
import type {SetupQuestionVM,LibraryQuestionVM} from "./setup-vm";
import {SX} from "./setup-copy";
export const libraryCategories=(language:OrbitLanguage)=>[{id:"all",label:SX.all},...HOST_QUESTION_CATEGORY_IDS.map(id=>({id,label:hostQuestionCategoryLabel(id,language)}))];
export function libraryRows(query:string,category:string,questions:readonly SetupQuestionVM[],language:OrbitLanguage):LibraryQuestionVM[] {
 const ids=new Set(questions.map(q=>q.id));return searchLibrary(query,"all").filter(e=>category==="all"||e.category===category).map(e=>{const q=entryQuestion(e,language);return {id:e.id,prompt:q.prompt,summary:q.options.length?{j:[SX[q.kind],q.options.join(" / ")]}:SX[q.kind],category:e.category,added:ids.has(e.id)};});
}
export const libraryRoom=(questions:readonly SetupQuestionVM[])=>remainingQuestionSlots(questions);
export const insertLibrary=(questions:readonly SetupQuestionVM[],picked:readonly string[],language:OrbitLanguage)=>addLibraryQuestions(questions,picked,language).questions.map(q=>({...q,options:[...q.options]}));
