export type Measure = (text: string, size: number) => number;

/**
 * Makes text fit its slot: shrink to a share of the designed size (60% unless told otherwise), then cut with "…".
 * This is what keeps a 30-letter team name from breaking the design.
 */
export function fitText(text: string, size: number, width: number, measure: Measure, smallest = 0.6): { text: string; size: number } {
  const full = measure(text, size);
  if (full <= width || !text) return { text, size };
  const min = size * smallest;
  const shrunk = Math.floor((size * width) / full * 10) / 10;
  if (shrunk >= min && measure(text, shrunk) <= width) return { text, size: shrunk };
  const chars = [...text];
  while (chars.length > 1 && measure(chars.join('').trimEnd() + '…', min) > width) chars.pop();
  return { text: chars.join('').trimEnd() + '…', size: min };
}
