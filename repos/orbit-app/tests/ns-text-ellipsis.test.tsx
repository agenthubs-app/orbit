import assert from "node:assert/strict";
import test from "node:test";
import { Children, createElement, isValidElement, type ReactNode } from "react";

import { ellipsisBoundaries, nextEllipsisProbe, takeTextPrefix } from "../src/ns/ns-text-ellipsis";

test("ellipsis candidates end at grapheme boundaries", () => {
  assert.deepEqual(ellipsisBoundaries("日e\u0301👩‍💻本"), [0, 1, 3, 8, 9]);
});

test("prefix search returns the longest candidate that fits, including an ellipsis by itself", () => {
  function search(fitsThrough: number) {
    let probe = nextEllipsisProbe({ low: 0, high: 7, best: null });
    while (probe.kind === "measure") {
      probe = nextEllipsisProbe(probe, probe.index <= fitsThrough);
    }
    return probe.index;
  }
  assert.equal(search(4), 4);
  assert.equal(search(0), 0);
  assert.equal(search(-1), null);
});

test("slicing a mixed prefix preserves the style of a partial run", () => {
  function Run({ children }: { children: ReactNode; color: string }) {
    return children;
  }
  const prefix = takeTextPrefix(["A", createElement(Run, { key: "jp", color: "navy", children: "日本語" }), "Z"], 3);
  const children = Children.toArray(prefix);
  assert.equal(children[0], "A");
  assert.ok(isValidElement<{ children: ReactNode; color: string }>(children[1]));
  assert.equal(children[1].props.color, "navy");
  assert.equal(children[1].props.children, "日本");
  assert.equal(children.length, 2);
});
