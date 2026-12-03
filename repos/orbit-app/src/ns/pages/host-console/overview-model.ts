import type { HostOverviewResponse } from "../../../api/contract/host-console";
import { parseSeg } from "../../../screens/host/host-model";

export function operationsPresentation(seg: unknown): "overview" | "matching" | "legacy" {
  const parsed = parseSeg(seg);
  return parsed === "overview" || parsed === "matching" ? parsed : "legacy";
}

export function overviewTrend({ trend: values, trendStartDate }: Pick<HostOverviewResponse, "trend" | "trendStartDate">) {
  if (!values.length) return null;
  const start = Date.parse(trendStartDate ?? "");
  const dateAt = (index: number) => {
    if (!Number.isFinite(start)) return "";
    const date = new Date(start + index * 86_400_000);
    return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
  };
  const peak = Math.max(...values);
  return {
    values,
    previous: values.slice(0, -7).reduce((sum, value) => sum + value, 0),
    week: values.slice(-7).reduce((sum, value) => sum + value, 0),
    from: dateAt(0),
    to: dateAt(values.length - 1),
    peak,
    peakDate: dateAt(values.indexOf(peak)),
  };
}
