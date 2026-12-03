/**
 * v2 fix (answer hygiene): tool-call markup the model wrote as text never reaches the user. A model sometimes writes a
 * function call as text — beside a real call (the "aside" v2 core keeps as the conclusion), as its whole output, or inside
 * a reply block — in one of several shapes: pseudo-XML (<function_calls>, <invoke name=…>, <parameter …>, with or without
 * a namespace prefix such as "antml:"), <tool_call> / <tool_use> tags, DeepSeek's special tokens (<｜tool▁calls▁begin｜> …),
 * Mistral's [TOOL_CALLS], or a JSON tool-use object ({"type":"tool_use", …}, {"name": "<function>", "arguments": …}).
 * `hasToolMarkup` tells such text apart; `stripToolMarkup` takes the markup out (a call block with everything inside it)
 * and keeps the words around it.
 */

/** Tag names of call markup (any namespace prefix, e.g. "antml:"). */
const TAG = "(?:[a-z][\\w-]*:)?(?:function_calls|function_call|invoke|parameter|tool_calls?|tool_use|tool_result|function_results?|tool_code)";
/** Tags whose whole content is the call: removed with what is inside (to the end of the text when not closed). */
const BLOCK = "(?:[a-z][\\w-]*:)?(?:function_calls|function_call|tool_calls?|tool_use|tool_result|function_results?|tool_code)";

const ANY_TAG = new RegExp(`</?${TAG}\\b[^>]*>`, "giu");
const BLOCK_OPEN = new RegExp(`<(${BLOCK})\\b[^>]*>`, "iu");
const INVOKE_BLOCK = /<((?:[a-z][\w-]*:)?invoke)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/giu;
/** DeepSeek's call tokens (full-width or ASCII bars): the call section from its begin token to its end token. */
const DS_SECTION = /<[|｜]tool[▁_]calls?[▁_]begin[|｜]>[\s\S]*?(?:<[|｜]tool[▁_]calls?[▁_]end[|｜]>|$)/giu;
const DS_TOKEN = /<[|｜][^|｜<>\n]{1,40}[|｜]>/gu;
const MISTRAL = /\[TOOL_CALLS\][\s\S]*$/u;
/** A JSON object that is a tool call: its "type" is tool_use / function, or it holds tool_calls, or a name with arguments / input / parameters. */
const JSON_CALL_HINT = /"type"\s*:\s*"(?:tool_use|function|tool_call)"|"tool_calls"\s*:|"(?:name|tool|function)"\s*:\s*"[a-z_]+"\s*,\s*"(?:arguments|input|parameters|args)"\s*:|"(?:arguments|input|parameters)"\s*:\s*[{"][\s\S]*"(?:name|tool)"\s*:\s*"[a-z_]+"/u;

/** The balanced JSON object starting at `start` ("{"), or null (strings and escapes are respected). */
function objectAt(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  for (let index = start; index < text.length; index += 1) {
    const ch = text[index];
    if (inString) {
      if (ch === "\\") index += 1;
      else if (ch === "\"") inString = false;
      continue;
    }
    if (ch === "\"") inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }
  return null;
}

/** The JSON tool-call objects in the text (outermost only), as [start, end) spans. */
function jsonCalls(text: string): [number, number][] {
  const spans: [number, number][] = [];
  for (let index = text.indexOf("{"); index >= 0; ) {
    const object = objectAt(text, index);
    if (object && JSON_CALL_HINT.test(object)) {
      spans.push([index, index + object.length]);
      index = text.indexOf("{", index + object.length);
    } else {
      index = text.indexOf("{", index + 1);
    }
  }
  return spans;
}

/** True when the text holds tool-call markup in any of the shapes above. */
export function hasToolMarkup(text: string): boolean {
  if (!text) return false;
  ANY_TAG.lastIndex = 0;
  DS_TOKEN.lastIndex = 0;
  return ANY_TAG.test(text) || DS_TOKEN.test(text) || MISTRAL.test(text) || jsonCalls(text).length > 0;
}

/** The text with every piece of tool-call markup taken out (a call block with its content); the words around it stay. */
export function stripToolMarkup(text: string): string {
  if (!text || !hasToolMarkup(text)) return text;
  let out = text.replace(DS_SECTION, " ").replace(DS_TOKEN, " ").replace(MISTRAL, " ");
  // a call block with its content; an unclosed one runs to the end of the text
  for (let match = out.match(BLOCK_OPEN); match && match.index !== undefined; match = out.match(BLOCK_OPEN)) {
    const close = new RegExp(`</${match[1].replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}\\s*>`, "iu");
    const rest = out.slice(match.index + match[0].length);
    const end = rest.search(close);
    out = `${out.slice(0, match.index)} ${end >= 0 ? rest.slice(end).replace(close, "") : ""}`;
  }
  out = out.replace(INVOKE_BLOCK, " ").replace(ANY_TAG, " ");
  for (const [start, end] of jsonCalls(out).reverse()) out = `${out.slice(0, start)} ${out.slice(end)}`;
  // a code fence left empty by a removed call
  out = out.replace(/```[a-z]*\s*```/giu, " ");
  return out
    .split("\n")
    .map((line) => line.replace(/[ \t]{2,}/gu, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}
