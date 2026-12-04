export type CoverSize = { width: number; height: number };

export function dragFocus(startFocus: number, dy: number, box: CoverSize, natural: CoverSize): number {
  if (!natural.width || !natural.height || !box.width) return startFocus;
  const shown = (box.width * natural.height) / natural.width;
  const overflow = shown - box.height;
  if (overflow <= 0) return startFocus;
  return Math.max(0, Math.min(1, startFocus - dy / overflow));
}
