"use client";

import type { CSSProperties, ReactNode } from "react";

// Kit .ptabs .seg3 span is a descendant selector; neutralise its button layout.
const line: CSSProperties = { height: "auto", minWidth: 0, padding: 0, margin: 0, gap: 0, borderRadius: 0, font: "inherit", color: "inherit" };

/** Keep the count's line box in both states; the enclosing kit chip owns its shape.
 * sample reserves the loading width only, including translated text for count pills.
 */
export function NsCountSkeleton({ loading, sample = "0", children }: { loading: boolean; sample?: string; children?: ReactNode }) {
  return <span data-ns-count-slot="" aria-busy={loading || undefined} style={{ ...line, display: "inline-grid", verticalAlign: "baseline" }}>
    {loading ? <span aria-hidden="true" style={{ ...line, gridArea: "1 / 1", visibility: "hidden" }}>{sample}</span> : null}
    <span style={{ ...line, gridArea: "1 / 1", display: "inline-flex", alignItems: "center" }}>{loading ? <span aria-hidden="true" className="bone" style={{ ...line, display: "inline-block", width: "100%", height: "1em", borderRadius: 3 }} /> : children}</span>
  </span>;
}
