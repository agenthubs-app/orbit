import { Children, cloneElement, isValidElement, type ReactNode } from "react";

export function ellipsisBoundaries(text: string): number[] {
  if (typeof Intl.Segmenter === "function") {
    return [0, ...Array.from(new Intl.Segmenter().segment(text), ({ index, segment }) => index + segment.length)];
  }

  // Older Hermes builds lack Segmenter. Keep joined emoji and combining marks intact.
  const ends = [0];
  let offset = 0;
  let previous = "";
  let regional = false;
  for (const character of text) {
    const isRegional = /\p{Regional_Indicator}/u.test(character);
    const joinsPrevious = previous === "\u200d" || (previous === "\r" && character === "\n") ||
      /[\p{Mark}\p{Emoji_Modifier}\u200d\u{E0020}-\u{E007F}]/u.test(character) || (regional && isRegional);
    offset += character.length;
    if (ends.length > 1 && joinsPrevious) ends[ends.length - 1] = offset;
    else ends.push(offset);
    regional = isRegional && !regional;
    previous = character;
  }
  return ends;
}

type Interval = { low: number; high: number; best: number | null };
type Measure = Interval & { kind: "measure"; index: number };
export type EllipsisProbe = Measure | { kind: "done"; index: number | null };

export function nextEllipsisProbe(previous: Interval | Measure, fits?: boolean): EllipsisProbe {
  let { low, high, best } = previous;
  if ("index" in previous && fits !== undefined) {
    if (fits) {
      best = previous.index;
      low = previous.index + 1;
    } else {
      high = previous.index - 1;
    }
  }
  return low > high
    ? { kind: "done", index: best }
    : { kind: "measure", low, high, best, index: Math.floor((low + high) / 2) };
}

export function takeTextPrefix(children: ReactNode, end: number): ReactNode {
  let remaining = end;
  function slice(nodes: ReactNode): ReactNode {
    return Children.map(nodes, (child) => {
      if (remaining <= 0) return null;
      if (typeof child === "string" || typeof child === "number") {
        const prefix = String(child).slice(0, remaining);
        remaining -= prefix.length;
        return prefix;
      }
      if (isValidElement<{ children?: ReactNode }>(child)) {
        const sliced = slice(child.props.children);
        const single = Array.isArray(sliced) && sliced.length === 1 ? sliced[0] : sliced;
        return cloneElement(child, undefined, single);
      }
      return child;
    });
  }
  return slice(children);
}
