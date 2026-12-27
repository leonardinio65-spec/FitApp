/** Lines of a pace chart in steps of 10, 20 or 30 seconds. Values are minutes. */
export function paceTicks(low: number, high: number): number[] {
  const first = Math.floor(low * 6 + 1e-9);
  const last = Math.max(first + 1, Math.ceil(high * 6 - 1e-9));
  const step = last - first > 6 ? 3 : last - first > 3 ? 2 : 1;
  return Array.from({ length: Math.ceil((last - first) / step) + 1 }, (_, i) => (first + i * step) / 6);
}

/** Round numbers for the lines of a chart that cover low to high: 60 to 80 gives 60, 70, 80. */
export function ticksFor(low: number, high: number): number[] {
  const rough = (high - low) / 3 || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(n => n * power).find(n => n >= rough - 1e-9)!;
  const first = Math.floor(low / step + 1e-9);
  const last = Math.max(first + 1, Math.ceil(high / step - 1e-9));
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(4)));
}
