/** Round numbers for an axis from 0 to at least `max`: niceTicks(87) → [0, 20, 40, 60, 80, 100]. */
export function niceTicks(max: number, target = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

/** Keep the biggest `keep` entries and fold the rest into one "others" entry. */
export function topWithOthers<T>(
  entries: readonly [T, number][],
  keep: number,
): { top: [T, number][]; others: number } {
  const sorted = [...entries].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (sorted.length <= keep + 1) return { top: sorted, others: 0 };
  return {
    top: sorted.slice(0, keep),
    others: sorted.slice(keep).reduce((s, [, v]) => s + v, 0),
  };
}

/** Change from `before` to `now` as a signed whole percentage, or null when there is no base. */
export function percentChange(now: number, before: number): number | null {
  if (before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}
