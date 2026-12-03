import type { StartGuide } from "../src/ns/pages/start/ns-start-model";

const people = [
  { displayName: "林 俊介", organization: "林電機工業", role: "代表取締役" },
  { displayName: "森田 恵", organization: null, role: null },
  { displayName: "山口 大樹", organization: null, role: null },
];
const text = "シリーズAで3億円を調達する。まずは製造業に強い VC 5 社と面談する。";

export function nsStartFixture(board: number): StartGuide | null {
  if (board === 27) return null;
  const view = board === 25 ? "plan" : board === 26 ? "done" : "contacts";
  return {
    view, people: view === "contacts" ? people.slice(0, 1) : people,
    confirmed: view === "contacts" ? 1 : 3, completed: board - 24,
    contactsDone: view !== "contacts", planDone: view === "done",
    goal: text, planGoal: { text, suggestedKind: "fundraising" },
  };
}
