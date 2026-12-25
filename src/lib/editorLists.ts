import { carry, detach } from './autosize';
import type { Check } from './checks';
import { CANVAS, COLOUR_KEYS, FORMATS, TABLE, layerBounds, layerBox, layerKind, placeLayer, stackOf, type Box, type ColourKey, type Format, type LayerKind, type Layout, type Template } from './template';

/** The plain lists the editor shows, worked out from the design. */

/** Who fills a layer in, which is how the list of text and logos is grouped. */
export const LAYER_GROUPS = { types: 'Organizer types these', adds: 'Organizer adds these', results: 'Filled from match results', pictures: 'Your pictures', decoration: 'Decoration' } as const;
export type LayerGroup = keyof typeof LAYER_GROUPS;
const GROUP_OF: Record<LayerKind, LayerGroup> = { text: 'types', logo: 'adds', table: 'results', result: 'results', team: 'results', picture: 'pictures', shape: 'decoration', espotz: 'decoration' };

/** Front-most first in each group, with the standings table always at the top of its own. Empty groups are left out. */
export function groupLayers(t: Template): { group: LayerGroup; ids: string[] }[] {
  const front = stackOf(t).reverse();
  const ids = [TABLE, ...front.filter(id => id !== TABLE)];
  return (Object.keys(LAYER_GROUPS) as LayerGroup[])
    .map(group => ({ group, ids: ids.filter(id => GROUP_OF[layerKind(t, id)] === group) }))
    .filter(g => g.ids.length > 0);
}

export const shorten = (text: string, max = 26) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** One swatch for each different colour in the design. The chosen name keeps its own swatch, so picking never relinks it by surprise. */
export function swatchKeys(colours: Record<ColourKey, string>, current: ColourKey): ColourKey[] {
  const seen = new Map<string, ColourKey>();
  for (const k of COLOUR_KEYS) {
    const hex = colours[k].toLowerCase();
    if (!seen.has(hex) || k === current) seen.set(hex, k);
  }
  return [...seen.values()];
}

/** Where clicking a checklist message should take the designer. */
export type CheckTarget = 'name' | 'price' | 'rights' | 'picture' | 'style' | 'layer' | null;
export interface CheckItem { check: Check; text: string; target: CheckTarget }

const ADVICE: [RegExp, string][] = [
  [/ overlaps /, 'Move or shrink one of them.'],
  [/past the edge/, 'Move it inwards or make it smaller.'],
  [/team column is narrow/, 'Make the column wider, or use short names.'],
  [/taller than the row/, 'Make the text smaller or the rows taller.'],
  [/hard to read/, 'Change the colours in Style.'],
];
function targetOf(c: Check): CheckTarget {
  if (c.slot) return 'layer';
  if (/a name of/.test(c.message)) return 'name';
  if (/price/.test(c.message)) return 'price';
  if (/right to sell/.test(c.message)) return 'rights';
  if (/at least one poster size/.test(c.message) || (c.format && /background/.test(c.message))) return 'picture';
  if (/hard to read/.test(c.message)) return 'style';
  return null;
}
function words(c: Check): string {
  // The size is the heading above the message, and layers are now ordered under "Change what is in front".
  const bare = (c.format ? c.message.replace(`${CANVAS[c.format].label}: `, '') : c.message).replace(/ in Layers\./, '.').replace('There is no text', 'Add a text the organizer can change. There is no text');
  const extra = !/Pick |Move it|Widen|Hide or|Use \d/.test(bare) && ADVICE.find(([re]) => re.test(c.message))?.[1];
  const full = extra ? `${bare} ${extra}` : bare;
  return full.charAt(0).toUpperCase() + full.slice(1);
}

/** Messages under plain headings: the design's details first, then each size, then colours. */
export function groupChecks(checks: Check[]): { title: string; items: CheckItem[] }[] {
  const item = (check: Check): CheckItem => ({ check, text: words(check), target: targetOf(check) });
  // Errors come before warnings inside a group.
  const group = (title: string, list: Check[]) => ({ title, items: [...list].sort((a, b) => Number(a.level === 'warning') - Number(b.level === 'warning')).map(item) });
  const general = checks.filter(c => !c.format);
  return [
    group('About your design', general.filter(c => !/hard to read/.test(c.message))),
    ...FORMATS.map(f => group(`${CANVAS[f].label} size`, checks.filter(c => c.format === f))),
    group('Colours', general.filter(c => /hard to read/.test(c.message))),
  ].filter(g => g.items.length > 0);
}

/**
 * Keeps the other sizes right after an edit made while looking at one size. On the main size the edit is repeated on
 * the sizes that follow. On another size, a change to that size alone stops it following.
 */
export function settle(before: Template, after: Template, format: Format): Template {
  const main = after.auto?.main;
  if (!main) return after;
  if (format === main) return carry(before, after, format);
  const changed = FORMATS.filter(f => before.layouts[f] !== after.layouts[f]);
  return changed.length === 1 && changed[0] === format ? detach(after, format) : after;
}

const within = (a: Box, b: Box) => a.x >= b.x - 6 && a.y >= b.y - 6 && a.x + a.w <= b.x + b.w + 6 && a.y + a.h <= b.y + b.h + 6;
/**
 * The layers that move as one. A box takes everything standing on it along, and words that fill their box take the
 * box along. The box leads, so nothing on it is ever pushed off the poster.
 */
export function together(t: Template, format: Format, id: string): { lead: string; riders: string[] } {
  const layout = t.layouts[format], alone = { lead: id, riders: [] };
  const stack = stackOf(t).filter(x => (x === TABLE || (layout.texts[x] ?? layout.logos[x])?.visible) && !t.locked?.includes(x));
  const kind = layerKind(t, id), on = layerBounds(layout, id);
  if (kind === 'shape') return { lead: id, riders: stack.slice(stack.indexOf(id) + 1).filter(x => within(layerBounds(layout, x), on)) };
  if (kind !== 'text' && kind !== 'result') return alone;
  const plate = stack.slice(0, Math.max(0, stack.indexOf(id))).reverse().find(x => {
    const b = layerBounds(layout, x);
    return layerKind(t, x) === 'shape' && layout.texts[x].opacity >= 0.4 && within(on, b) && b.h <= on.h * 2.2 && b.w <= on.w * 1.8;
  });
  return plate ? together(t, format, plate) : alone;
}
/** Puts the leading layer somewhere and moves the rest by the same amount. */
export function moveTogether(from: Layout, { lead, riders }: { lead: string; riders: string[] }, to: Box, format: Format): Layout {
  const old = layerBox(from, lead), first = placeLayer(from, lead, to, format), now = layerBox(first, lead);
  return riders.reduce((l, id) => { const b = layerBox(from, id); return placeLayer(l, id, { ...b, x: b.x + now.x - old.x, y: b.y + now.y - old.y }, format); }, first);
}
