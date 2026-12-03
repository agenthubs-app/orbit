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

/* ── v3 exit: internals out of what the user sees ─────────────────────── */

/** A record ref as functions return it ("contact:contact:…", "todo:task:…", "memo:note:…", "event:evt_…", "memory:memory:…"). */
const REF = /(?<![\w/@.#-])((?:contact|memo|todo|schedule|event|memory|rule):[A-Za-z0-9_][A-Za-z0-9_:.-]*[A-Za-z0-9_])/gu;
/** A ref has an id part with a digit: a word and a separator first ("contact:", "evt_", "manual-v1:"), or an id of 8+ characters. */
const isRef = (value: string) => {
  const rest = value.slice(value.indexOf(":") + 1);
  return /\d/u.test(rest) && (/^[a-z][a-z_-]*[:_-][A-Za-z0-9]/u.test(rest) || /^[A-Za-z0-9]{8,}/u.test(rest));
};

/** The record refs written in a text (in order, each once). */
export function refsIn(text: string): string[] {
  const out: string[] = [];
  for (const match of text.matchAll(REF)) if (isRef(match[1]) && !out.includes(match[1])) out.push(match[1]);
  return out;
}

/** Code-made annotations a model may copy into its answer: "[records in this message: …]", "[what this turn read …]". */
const ANNOTATION = /\[(?:records in this message|records shown|what this turn read|cards shown|orbit'?s code)[^\]\n]*\]?/giu;
/** Names of the reply function's fields (and the function itself) a model may write as tags around or inside its words. */
const REPLY_FIELD = "(?:[a-z][\\w-]*:)?(?:reply|text|answer|language|records?|refs?|blocks?|conclusion|ask|question|options?|kind|br)";
/** A <language>zh</language> element: the field's value is not answer words. */
const LANGUAGE_ELEMENT = /<((?:[a-z][\w-]*:)?language)\b[^<>\n]{0,80}>\s*(?:zh|ja|en)?\s*<\/\1\s*>/giu;
/**
 * Markup a model writes around refs or around the whole answer: <records>…</records>, <refs>, <br>, and (v3b2) the
 * reply's own field tags — <reply>…</reply>, <text>, </text>, <answer>, opened, closed, nested, with attributes or a
 * namespace prefix, or cut off at the end of the text ("…<reply", "</repl").
 */
const REF_TAGS = new RegExp(`<\\/?${REPLY_FIELD}\\b[^<>\\n]{0,80}(?:>|$)`, "giu");
/** A tag cut off at the very end of the text ("…<repl", "…</tex"): kept only when it is not the start of a field's tag. */
const CUT_TAG_AT_END = /<\/?(?:[a-z][\w-]*:)?([a-z]{1,10})$/iu;
const FIELD_NAMES = ["reply", "text", "answer", "language", "records", "refs", "blocks", "conclusion", "ask", "question", "options", "kind"];

/** v3b2: the text without a reply field's tag cut off at its very end. */
function withoutCutTag(text: string): string {
  const cut = text.match(CUT_TAG_AT_END);
  return cut && cut.index !== undefined && FIELD_NAMES.some((name) => name.startsWith(cut[1].toLowerCase())) ? text.slice(0, cut.index) : text;
}
/** A line that only names a reply field ("records", "refs:", "blocks"). */
const FIELD_LINE = /^\s*[-・•*]?\s*(?:records?|refs?|blocks?|conclusion|ask|language)\s*[:：]?\s*$/iu;

/**
 * v3 exit: what a user must never see — record refs, the code-made history annotations, ref markup — taken out of a
 * text the model wrote. The words around them stay; a line left with nothing but punctuation is dropped. Returns the
 * text and the refs it held (so an answer that wrote refs inline still gets its cards).
 */
export function stripInternals(text: string): { text: string; refs: string[] } {
  if (!text) return { refs: [], text };
  const refs = refsIn(text);
  // a removed piece leaves a mark: nothing between two CJK characters, a space elsewhere
  const GAP = "\u0001";
  let out = withoutCutTag(text.trimEnd()).replace(ANNOTATION, GAP).replace(LANGUAGE_ELEMENT, "\n").replace(REF_TAGS, "\n");
  out = out.replace(REF, (match: string) => (isRef(match) ? GAP : match));
  // brackets left empty by a removed ref: "（）", "()", "[]", "(, )", and a refs array left with empty strings ["", ""]
  out = out.replace(/[(（[【][\s\u0001"'“”‘’,，、;；]*[)）\]】]/gu, GAP);
  out = out.replace(/(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef])[ \t]*\u0001[ \t\u0001]*(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef])/gu, "").replace(/\u0001/gu, " ");
  const lines = out.split("\n").map((line) => line.replace(/[ \t]{2,}/gu, " ").replace(/\s+([,，、。.;；:：])/gu, "$1").trimEnd());
  const kept = lines.filter((line) => !FIELD_LINE.test(line) && !/^\s*[-・•*,，、;；:：.。]*\s*$/u.test(line) || line.trim() === "");
  return { refs, text: kept.join("\n").replace(/\n{3,}/gu, "\n\n").trim() };
}

/** The balanced JSON object that starts at `start`, parsed; null when it is not one. */
function parsedObjectAt(text: string, start: number): { value: Record<string, unknown>; end: number } | null {
  const raw = objectAt(text, start);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? { end: start + raw.length, value: value as Record<string, unknown> } : null;
  } catch {
    return null;
  }
}

const REPLY_KEYS = ["blocks", "text", "conclusion", "answer", "refs"];

/**
 * v3 exit: an answer written as plain text that is really the reply function's arguments ({"conclusion": …, "blocks":
 * […]}, possibly in a code fence): the arguments, and the words written around them. Null when the text holds none.
 */
export function replyArgsInText(text: string): { args: Record<string, unknown>; around: string } | null {
  if (!text || !text.includes("{")) return null;
  for (let index = text.indexOf("{"); index >= 0; index = text.indexOf("{", index + 1)) {
    const found = parsedObjectAt(text, index);
    if (!found || !REPLY_KEYS.some((key) => key in found.value)) continue;
    const around = `${text.slice(0, index)}\n${text.slice(found.end)}`.replace(/```[a-z]*\s*```|```[a-z]*|```/giu, " ").trim();
    return { args: found.value, around };
  }
  return null;
}

/** A function-call parameter tag written inside a reply field: <parameter name="refs">, <parameter name='ask'>. */
const PARAM_OPEN = /<(?:[a-z][\w-]*:)?parameter\s+name\s*=\s*["']?([A-Za-z_][\w-]*)["']?\s*>/giu;
/** Where a leaked parameter's value ends: its closing tag, the call's closing tags, or the next parameter. */
const PARAM_END = /<\/(?:[a-z][\w-]*:)?(?:parameter|invoke|function_calls)\s*>|<(?:[a-z][\w-]*:)?parameter\s+name\s*=/iu;

/**
 * v3b2: a reply field whose string runs on into the call's own markup — the model closes the field as a tag and writes
 * the next parameters inside it ("…the answer</text>\n<parameter name=\"refs\">[\"todo:task:…\"]"). Returns the field's
 * own words (everything before the first parameter tag) and the parameters written after it, by name (raw strings).
 * Null when the text holds no parameter tag.
 */
export function replyParamsInText(text: string): { text: string; params: Record<string, string> } | null {
  if (!text) return null;
  const matches = [...text.matchAll(PARAM_OPEN)];
  if (!matches.length) return null;
  const params: Record<string, string> = {};
  for (const match of matches) {
    const start = (match.index ?? 0) + match[0].length;
    const rest = text.slice(start);
    const end = rest.search(PARAM_END);
    const value = (end >= 0 ? rest.slice(0, end) : rest).trim();
    if (value && !(match[1] in params)) params[match[1]] = value;
  }
  return { params, text: text.slice(0, matches[0].index ?? 0).trim() };
}
