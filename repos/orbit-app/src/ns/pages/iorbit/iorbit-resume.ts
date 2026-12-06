// iOrbit 全屏层「下次打开回哪」（纯状态，可单测）：生成中或有未发文字的会话 / 新会话页的未发文字。
type Resume = { kind: "session"; id: string; draft: string } | { kind: "home"; draft: string };
let resume: Resume | null = null;

/** 打开时读（iorbit-layer）。 */
export const peekIOrbitResume = (): Resume | null => resume;

/** 会话页：生成中或有未发文字时记住它，否则清掉（下次打开 = 新会话）。新会话页只记未发文字。 */
export function rememberIOrbitResume(next: { session: string | null; generating: boolean; draft: string }): void {
  if (next.session && next.session !== "new" && (next.generating || next.draft.trim())) resume = { kind: "session", id: next.session, draft: next.draft };
  else if (!next.session && next.draft.trim()) resume = { kind: "home", draft: next.draft };
  else if (resume && (resume.kind === "home" ? !next.session : resume.id === next.session)) resume = null;
}

/** 回到那一页时带回的未发文字（只取一次）。session = null 表示新会话页。 */
export function takeIOrbitResumeDraft(session: string | null): string | null {
  const r = resume;
  if (!r || (session ? r.kind !== "session" || r.id !== session : r.kind !== "home")) return null;
  resume = null;
  return r.draft || null;
}

export const iorbitResumeForTest = { reset: () => { resume = null; }, peek: () => resume };

