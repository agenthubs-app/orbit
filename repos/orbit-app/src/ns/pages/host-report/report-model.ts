export function visibleAbsentCount(approved: number, checkedIn: number | null, threshold: number): number | null {
  if (checkedIn === null) return null;
  const count = approved - checkedIn;
  return count >= threshold ? count : null;
}
