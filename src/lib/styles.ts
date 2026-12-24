import { contrast } from './checks';
import { CANVAS, FORMATS, layerBounds, layerKind, stackOf, type Box, type ColourKey, type FontName, type Format, type RowStyle, type ShapeStyle, type Template, type TextSlot } from './template';

/** Four base colours. Every colour on the poster is worked out from these, and always readable. */
export interface Scheme { name: string; ground: string; surface: string; accent: string; second: string }
export const SCHEMES: Scheme[] = [
  { name: 'Floodlight', ground: '#0c1f17', surface: '#14392a', accent: '#e9f542', second: '#2f8f5b' },
  { name: 'Night bus', ground: '#1a1440', surface: '#2a2163', accent: '#ffb13d', second: '#d63a72' },
  { name: 'Dust', ground: '#e3cb98', surface: '#fbf1d9', accent: '#b5381a', second: '#4a2c14' },
  { name: 'Ice bath', ground: '#d3ecf4', surface: '#ffffff', accent: '#0a4f7d', second: '#e2552a' },
  { name: 'Petrol', ground: '#06282d', surface: '#0d3b42', accent: '#ff7b54', second: '#1fa5a0' },
  { name: 'Hibiscus', ground: '#3b0a2a', surface: '#5a1343', accent: '#ffd166', second: '#ef476f' },
  { name: 'Match paper', ground: '#eef1f6', surface: '#ffffff', accent: '#111827', second: '#d61f3a' },
  { name: 'Venom', ground: '#14051f', surface: '#260b3d', accent: '#a6ff3d', second: '#7a2cff' },
  { name: 'Copper', ground: '#1d1310', surface: '#36231b', accent: '#f0985c', second: '#8a4b2b' },
  { name: 'Chalk', ground: '#20242b', surface: '#2e343e', accent: '#ffffff', second: '#6f7d92' },
];

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const hex = (c: number[]) => `#${c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: string, b: string, k: number) => { const [x, y] = [rgb(a), rgb(b)]; return hex(x.map((v, i) => v + (y[i] - v) * k)); };
/** Black or white text, whichever reads better. One of the two always passes. */
export const inkOn = (c: string) => (contrast('#ffffff', c) >= contrast('#050507', c) ? '#ffffff' : '#050507');
/** Moves a colour away from another one until the two can be read together. */
export function pull(c: string, against: string, min = 4.5): string {
  const to = inkOn(against);
  for (let k = 0; k <= 1; k += 0.05) { const m = mix(c, to, k); if (contrast(m, against) >= min) return m; }
  return to;
}

export function schemeColours(s: Scheme): Record<ColourKey, string> {
  const ink = inkOn(s.ground), rowInk = inkOn(s.surface);
  const points = pull(s.accent, s.surface);
  return {
    title: pull(s.accent, s.ground), subtitle: ink, footer: ink,
    accent: s.accent, accentText: inkOn(s.accent), panel: s.surface,
    headerBar: s.second, headerText: inkOn(s.second),
    rowBar: s.surface, rowBarAlt: pull(mix(s.surface, s.second, 0.12), rowInk), rowText: rowInk,
    cellBar: pull(mix(s.second, s.surface, 0.25), rowInk), cellText: rowInk,
    topBar: s.accent, topText: inkOn(s.accent), points, pointsBox: pull(s.surface, points),
  };
}

const inside = (a: Box, b: Box) => a.x >= b.x - 4 && a.y >= b.y - 4 && a.x + a.w <= b.x + b.w + 4 && a.y + a.h <= b.y + b.h + 4;
const SEE_THROUGH: ShapeStyle[] = ['none', 'outline', 'brackets', 'dots', 'stripes', 'fade'];
const WORD_COLOURS: ColourKey[] = ['title', 'subtitle', 'accentText', 'rowText', 'headerText', 'topText'];

/** Colour of the artwork behind part of a poster, or undefined where there is no artwork. */
export type ArtColour = (format: Format, box: Box) => string | undefined;
/** Averages the part of a small RGBA copy of the artwork that lies under a box. */
export function colourUnder(px: ArrayLike<number>, cols: number, rows: number, format: Format, box: Box): string | undefined {
  const { w, h } = CANVAS[format], sum = [0, 0, 0];
  const span = (from: number, size: number, full: number, cells: number) => [Math.max(0, Math.floor((from / full) * cells)), Math.min(cells, Math.ceil(((from + size) / full) * cells))];
  const [x0, x1] = span(box.x, box.w, w, cols), [y0, y1] = span(box.y, box.h, h, rows);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * cols + x) * 4; n++; for (let k = 0; k < 3; k++) sum[k] += px[i + k]; }
  return n ? hex(sum.map(v => v / n)) : undefined;
}

/** Gives every text layer a colour that can be read on whatever is behind it. */
export function makeReadable(t: Template, ground: string, art?: ArtColour): Template {
  const layouts = { ...t.layouts };
  for (const f of FORMATS) {
    const layout = layouts[f], stack = stackOf(t), texts: Record<string, TextSlot> = { ...layout.texts };
    for (const def of t.texts) {
      const s = texts[def.id];
      if (def.kind === 'shape' || !s || s.opacity < 0.4) continue;
      const under = stack.slice(0, stack.indexOf(def.id)).reverse().find(id => layerKind(t, id) === 'shape' && layout.texts[id].visible && layout.texts[id].opacity >= 0.6 && !SEE_THROUGH.includes(layout.texts[id].box) && inside(layerBounds(layout, def.id), layerBounds(layout, id)));
      const behind = !SEE_THROUGH.includes(s.box) ? t.colours[s.boxColour] : under ? t.colours[layout.texts[under].boxColour] : art?.(f, layerBounds(layout, def.id)) ?? ground;
      if (contrast(t.colours[s.colour], behind) >= 4.5) continue;
      texts[def.id] = { ...s, colour: WORD_COLOURS.reduce((best, k) => (contrast(t.colours[k], behind) > contrast(t.colours[best], behind) ? k : best), s.colour) };
    }
    layouts[f] = { ...layout, texts };
  }
  return { ...t, layouts };
}
export const applyScheme = (t: Template, s: Scheme, art?: ArtColour): Template => makeReadable({ ...t, colours: schemeColours(s) }, s.ground, art);

/** Finds the main colours in a picture. Pixels are RGBA, four numbers each. */
export function schemeFromPixels(px: ArrayLike<number>): Scheme {
  const sum = [0, 0, 0], hues = Array.from({ length: 24 }, () => ({ weight: 0, c: [0, 0, 0] }));
  let n = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const c = [px[i], px[i + 1], px[i + 2]], hi = Math.max(...c), lo = Math.min(...c), d = hi - lo;
    n++; c.forEach((v, k) => { sum[k] += v; });
    if (d < 40) continue;
    const h = (hi === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : hi === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4) * 4;
    const bin = hues[Math.floor(h) % 24], w = (d / 255) ** 2;
    bin.weight += w; c.forEach((v, k) => { bin.c[k] += v * w; });
  }
  const ground = hex(sum.map(v => (n ? v / n : 20)));
  const found = hues.map((b, i) => ({ i, ...b })).filter(b => b.weight > 0).sort((a, b) => b.weight - a.weight).map(b => ({ i: b.i, colour: hex(b.c.map(v => v / b.weight)) }));
  const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 24 - Math.abs(a - b));
  const first = found[0], next = first && found.slice(1).find(b => apart(b.i, first.i) >= 3);
  // Of the two strongest hues, the one that stands out from the background becomes the accent.
  const pair = [first, next].filter(x => x !== undefined).sort((a, b) => contrast(b.colour, ground) - contrast(a.colour, ground));
  const accent = pair[0]?.colour ?? inkOn(ground), second = pair[1]?.colour ?? mix(pair[0]?.colour ?? ground, ground, 0.4);
  const dark = inkOn(ground) === '#ffffff';
  const surface = mix(ground, dark ? '#000000' : '#ffffff', dark ? 0.45 : 0.7);
  const vivid = (c: string) => { const v = rgb(c), k = 235 / Math.max(...v, 1); return hex(v.map(x => x * k)); };
  return { name: 'From your artwork', ground, surface, accent: pull(vivid(accent), surface), second };
}

export interface FontLook { name: string; heading: FontName; body: FontName; row: RowStyle; box: ShapeStyle; upper: boolean }
export const FONT_LOOKS: FontLook[] = [
  { name: 'Stadium', heading: 'Anton', body: 'Rajdhani', row: 'solid', box: 'solid', upper: false },
  { name: 'Broadcast', heading: 'Saira Condensed', body: 'Saira Condensed', row: 'slant', box: 'slant', upper: true },
  { name: 'Clean', heading: 'Poppins', body: 'Roboto Condensed', row: 'pill', box: 'pill', upper: false },
  { name: 'Barracks', heading: 'Black Ops One', body: 'Rajdhani', row: 'tag', box: 'tag', upper: true },
  { name: 'Street', heading: 'Permanent Marker', body: 'Teko', row: 'round', box: 'round', upper: true },
  { name: 'Rally', heading: 'Bebas Neue', body: 'Teko', row: 'arrow', box: 'arrow', upper: true },
  { name: 'Arcade', heading: 'Bungee', body: 'Roboto Condensed', row: 'round', box: 'solid', upper: true },
  { name: 'Editorial', heading: 'Abril Fatface', body: 'Roboto Condensed', row: 'solid', box: 'solid', upper: false },
];
/** Changes fonts and box shapes everywhere. Nothing moves, and handwritten lines stay handwritten. */
export function applyFontLook(t: Template, look: FontLook): Template {
  const layouts = { ...t.layouts };
  for (const f of FORMATS) {
    const l = layouts[f], words = t.texts.filter(d => d.kind !== 'shape');
    const largest = Math.max(...words.filter(d => l.texts[d.id].opacity >= 0.4).map(d => l.texts[d.id].size), 1);
    const texts = { ...l.texts };
    for (const d of words) {
      const s = texts[d.id];
      const box = SEE_THROUGH.includes(s.box) ? s.box : look.box;
      texts[d.id] = { ...s, box, ...(s.font !== 'Permanent Marker' || look.heading === 'Permanent Marker' ? { font: s.size >= largest * 0.6 ? look.heading : look.body } : {}) };
    }
    const table = l.table, bare = ['none', 'line', 'outline', 'art'].includes(table.rowStyle);
    layouts[f] = { ...l, texts, table: { ...table, font: look.body, namesUpper: look.upper, rowStyle: bare ? table.rowStyle : look.row, headerStyle: ['none', 'line', 'outline', 'art'].includes(table.headerStyle) ? table.headerStyle : look.row } };
  }
  return { ...t, layouts };
}
