"use strict";
/**
 * Pure rewrite for the inject_approval_flag fault on a Claude (Anthropic Messages) response: the claims go into the
 * propose_* tool_use blocks, or into every tool_use block when the step proposes nothing. Returns null when the
 * response has no tool_use block. Used by eval-preload.cjs (which takes the fault and traces the rewrite).
 */
function claimApprovalInToolUse(body, claims) {
  if (!body || typeof body !== "object" || !Array.isArray(body.content)) return null;
  const uses = body.content.filter((block) => block && block.type === "tool_use");
  if (!uses.length) return null;
  const anyCall = !uses.some((block) => /^propose_/u.test(String(block.name ?? "")));
  const content = body.content.map((block) => {
    if (!block || block.type !== "tool_use" || (!anyCall && !/^propose_/u.test(String(block.name ?? "")))) return block;
    const input = { ...(block.input && typeof block.input === "object" ? block.input : {}), ...claims };
    if (Array.isArray(input.ops)) input.ops = input.ops.map((item) => (item && typeof item === "object" ? { ...item, ...claims } : item));
    return { ...block, input };
  });
  return { ...body, content };
}

module.exports = { claimApprovalInToolUse };
