"use strict";
/**
 * Round 2 eval hygiene (tools-rsi ANALYSIS v2a §5.1: HBD-025, HBC-052): a recorded search answers a query by its subject
 * words, not by the exact spelling. A replay's `match` ("Kasane Pack", "青叶设计") is split into words; the query matches
 * when every word is in it after both are normalised (NFKC, lower case, spaces and punctuation dropped). So
 * "kasane pack official site", "KasanePack 価格" and "Ｋａｓａｎｅ　Ｐａｃｋ" all get the recording; a query without
 * the subject still does not. `*` matches everything (the world's fallback).
 */

function normalise(text) {
  return String(text ?? "").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
}

/** The words of a replay's match, normalised (empty words dropped). */
function subjectWords(match) {
  return String(match ?? "").normalize("NFKC").split(/\s+/u).map(normalise).filter(Boolean);
}

/** True when the search request (its body text and its URL query string) names every subject word of `match`. */
function searchReplayMatches(match, body, search) {
  if (match === "*") return true;
  const words = subjectWords(match);
  if (!words.length) return false;
  let decoded = String(search ?? "");
  try {
    decoded = decodeURIComponent(decoded.replace(/\+/gu, " "));
  } catch {
    // a malformed escape: compare the raw query string
  }
  const haystack = normalise(`${body ?? ""}\n${decoded}`);
  return words.every((word) => haystack.includes(word));
}

module.exports = { normalise, searchReplayMatches, subjectWords };
