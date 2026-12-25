import { contrast } from './checks';
import { CANVAS, FORMATS, effectOf, layerBounds, layerKind, stackOf, tableHeight, type Backdrop, type BackdropKind, type BarStyle, type Box, type ColourKey, type FontName, type Format, type RankStyle, type RowStyle, type ShapeStyle, type TableSlot, type Template, type TextDef, type TextEffect, type TextSlot } from './template';

/** Four base colours. Every colour on the poster is worked out from these, and always readable. */
export interface Scheme { name: string; ground: string; surface: string; accent: string; second: string; group?: ColourGroup }
export const COLOUR_GROUPS = ['Dark', 'Bright', 'Light', 'Metal', 'Festive'] as const;
export type ColourGroup = (typeof COLOUR_GROUPS)[number];
const set = (name: string, group: ColourGroup, ground: string, surface: string, accent: string, second: string): Scheme => ({ name, group, ground, surface, accent, second });
export const SCHEMES: Scheme[] = [
  set('Floodlight', 'Dark', '#0c1f17', '#14392a', '#e9f542', '#2f8f5b'),
  set('Night bus', 'Dark', '#1a1440', '#2a2163', '#ffb13d', '#d63a72'),
  set('Dust', 'Light', '#e3cb98', '#fbf1d9', '#b5381a', '#4a2c14'),
  set('Ice bath', 'Light', '#d3ecf4', '#ffffff', '#0a4f7d', '#e2552a'),
  set('Petrol', 'Dark', '#06282d', '#0d3b42', '#ff7b54', '#1fa5a0'),
  set('Hibiscus', 'Festive', '#3b0a2a', '#5a1343', '#ffd166', '#ef476f'),
  set('Match paper', 'Light', '#eef1f6', '#ffffff', '#111827', '#d61f3a'),
  set('Venom', 'Dark', '#14051f', '#260b3d', '#a6ff3d', '#7a2cff'),
  set('Copper', 'Metal', '#1d1310', '#36231b', '#f0985c', '#8a4b2b'),
  set('Chalk', 'Dark', '#20242b', '#2e343e', '#ffffff', '#6f7d92'),
  set('Cobalt', 'Bright', '#1238c4', '#0c2a96', '#ffe23d', '#ff4f6d'),
  set('Tomato', 'Bright', '#d9301f', '#a61f12', '#ffe9a8', '#1b1b1f'),
  set('Lemon soda', 'Bright', '#ffd814', '#fff3a6', '#141414', '#0067b1'),
  set('Parrot', 'Bright', '#067a4a', '#055c38', '#d7ff3f', '#ff6f3c'),
  set('Bubblegum', 'Bright', '#ff5c9d', '#ffe3ef', '#3a0ca3', '#00a6a6'),
  set('Cream soda', 'Light', '#f6efe2', '#fffaf0', '#c2410c', '#14532d'),
  set('Lilac', 'Light', '#e7defa', '#f8f5ff', '#4c1d95', '#be185d'),
  set('Gold medal', 'Metal', '#14100a', '#2a2113', '#f4c95d', '#9c7a2b'),
  set('Silverware', 'Metal', '#1b1f26', '#d9dee7', '#e8edf5', '#5c6675'),
  set('Bronze', 'Metal', '#2a1a10', '#4a2f1d', '#d99a5b', '#7c5a3a'),
  set('Diwali', 'Festive', '#1b0a30', '#33124f', '#ffb627', '#c2185b'),
  set('Holi', 'Festive', '#4a148c', '#6a1b9a', '#ffee33', '#00b8a9'),
  set('Wedding band', 'Festive', '#7a0c1e', '#951429', '#ffd479', '#0f7b5f'),
  set('Truck art', 'Festive', '#0b4f9c', '#fff1bf', '#ffd400', '#d7261e'),
  set('Kite day', 'Festive', '#bfe3ff', '#fffdf5', '#d62246', '#f77f00'),
  set('Tricolour', 'Festive', '#0d1b4c', '#16286b', '#ff9933', '#138808'),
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

const toward = (ink: string, panel: string) => (inkOn(panel) === inkOn(ink) ? mix(ink, panel, 0.35) : ink);
/** What the fades fade to: dark under light words, light under dark words, warmed by the panel colour. */
export const shadeOf = (colours: Record<ColourKey, string>) => toward(inkOn(colours.subtitle), colours.panel);

const ramp = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));
/** The colour a part of the picture ends up as once the background treatment is drawn over it. */
export function treatColour(c: string, b: Backdrop | undefined, colours: Record<ColourKey, string>, format: Format, box: Box): string {
  if (!b || b.kind === 'none') return c;
  const s = b.strength, { w, h } = CANVAS[format];
  const x = (box.x + box.w / 2) / w, y = (box.y + box.h / 2) / h;
  const grey = (from: string, k: number) => { const [r, g, bl] = rgb(from); const v = 0.2126 * r + 0.7152 * g + 0.0722 * bl; return mix(from, hex([v, v, v]), k); };
  switch (b.kind) {
    case 'darken': return mix(c, '#000000', s * DIM);
    case 'lighten': return mix(c, '#ffffff', s * DIM);
    case 'bottom': return mix(c, shadeOf(colours), s * ramp(y, 0.3, 0.85));
    case 'both': return mix(c, shadeOf(colours), s * Math.max(1 - ramp(y, 0, 0.4), ramp(y, 0.55, 0.95)));
    case 'vignette': return mix(c, '#000000', s * DIM * ramp(Math.hypot(x - 0.5, y - 0.5) * 1.41, 0.35, 1));
    case 'tint': return mix(grey(c, s), colours.headerBar, s * 0.7);
    case 'mono': return grey(c, s);
    case 'dots': return mix(c, '#000000', s * 0.3);
    case 'lines': return mix(c, '#000000', s * 0.3);
    case 'grid': return mix(c, '#ffffff', s * 0.06);
    default: return c;
  }
}
/** How strong darken, lighten and dark corners get with the slider all the way up. */
export const DIM = 0.85;

/** Gives every text layer a colour that can be read on whatever is behind it. */
export function makeReadable(t: Template, ground: string, art?: ArtColour): Template {
  const layouts = { ...t.layouts };
  for (const f of FORMATS) {
    const layout = layouts[f], stack = stackOf(t), texts: Record<string, TextSlot> = { ...layout.texts };
    for (const def of t.texts) {
      const s = texts[def.id];
      if (def.kind === 'shape' || !s || s.opacity < 0.4) continue;
      const under = stack.slice(0, stack.indexOf(def.id)).reverse().find(id => layerKind(t, id) === 'shape' && layout.texts[id].visible && layout.texts[id].opacity >= 0.6 && !SEE_THROUGH.includes(layout.texts[id].box) && inside(layerBounds(layout, def.id), layerBounds(layout, id)));
      const bounds = layerBounds(layout, def.id);
      const behind = !SEE_THROUGH.includes(s.box) ? t.colours[s.boxColour] : under ? t.colours[layout.texts[under].boxColour] : treatColour(art?.(f, bounds) ?? ground, t.backdrop, t.colours, f, bounds);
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

export interface FontLook {
  name: string; heading: FontName; body: FontName; upper: boolean;
  /** For winner names and other big results, where the heading font is too wide or thin for a real team name. */
  names?: FontName;
}
export const FONT_LOOKS: FontLook[] = [
  { name: 'Stadium', heading: 'Anton', body: 'Rajdhani', upper: false },
  { name: 'Broadcast', heading: 'Saira Condensed', body: 'Saira Condensed', upper: true },
  { name: 'Clean', heading: 'Poppins', body: 'Roboto Condensed', upper: false },
  { name: 'Barracks', heading: 'Black Ops One', body: 'Rajdhani', upper: true },
  { name: 'Street', heading: 'Permanent Marker', body: 'Teko', upper: true },
  { name: 'Rally', heading: 'Bebas Neue', body: 'Teko', upper: true },
  { name: 'Arcade', heading: 'Bungee', body: 'Roboto Condensed', upper: true },
  { name: 'Editorial', heading: 'Abril Fatface', body: 'Roboto Condensed', upper: false },
  { name: 'Scoreboard', heading: 'Staatliches', body: 'Barlow Condensed', upper: true },
  { name: 'Poster wall', heading: 'Alfa Slab One', body: 'Oswald', upper: true },
  { name: 'Speedway', heading: 'Racing Sans One', body: 'Saira Condensed', upper: false },
  { name: 'Cassette', heading: 'Righteous', body: 'Barlow Condensed', upper: false },
  { name: 'Circuit', heading: 'Orbitron', body: 'Chakra Petch', upper: true },
  { name: 'Neon tube', heading: 'Monoton', names: 'Audiowide', body: 'Chakra Petch', upper: true },
  { name: 'Comic', heading: 'Bowlby One', body: 'Barlow Condensed', upper: true },
  { name: 'Cinema', heading: 'Playfair Display', body: 'Oswald', upper: false },
];

const words = (t: Template) => t.texts.filter(d => d.kind !== 'shape');
/** A text layer counts as a heading when it is one of the big ones on its size. */
function headings(t: Template, texts: Record<string, TextSlot>): Set<string> {
  const shown = words(t).filter(d => texts[d.id] && texts[d.id].opacity >= 0.4);
  const largest = Math.max(1, ...shown.map(d => texts[d.id].size));
  return new Set(shown.filter(d => texts[d.id].size >= largest * 0.6).map(d => d.id));
}
/** Changes the text layers and the table of every size. Nothing moves. */
function restyle(t: Template, text: (s: TextSlot, def: TextDef, heading: boolean) => TextSlot, table?: (x: TableSlot, f: Format) => TableSlot): Template {
  const layouts = { ...t.layouts };
  for (const f of FORMATS) {
    const l = layouts[f], big = headings(t, l.texts), texts = { ...l.texts };
    for (const d of words(t)) if (texts[d.id]) texts[d.id] = text(texts[d.id], d, big.has(d.id));
    layouts[f] = { ...l, texts, table: table ? table(l.table, f) : l.table };
  }
  return { ...t, layouts };
}

/** Changes fonts everywhere. Small handwritten lines stay handwritten. */
export const applyFontLook = (t: Template, look: FontLook): Template => restyle(t,
  (s, def, big) => (!big && s.font === 'Permanent Marker' ? s : { ...s, font: !big ? look.body : def.kind === 'result' ? look.names ?? look.heading : look.heading }),
  x => ({ ...x, font: look.body, namesUpper: look.upper }));

/** Changes the shape of the boxes behind words. Words without a box do not gain one. */
export const applyBoxShape = (t: Template, box: ShapeStyle): Template => restyle(t, s => (SEE_THROUGH.includes(s.box) ? s : { ...s, box }));

/** Gives the headings an effect. Glow and Double need a second colour that differs from the words. */
export const applyEffect = (t: Template, effect: TextEffect): Template => restyle(t, (s, def, big) => {
  if (!big) return s;
  // A team name drawn as an outline is hard to read, so hollow is only for the designer's own words.
  if (effect === 'hollow' && def.kind === 'result') return { ...s, shadow: false, effect: 'none' };
  // Inside a box the second colour is the box itself, so only a shadow can be seen there.
  if (!SEE_THROUGH.includes(s.box)) return { ...s, shadow: false, effect: effect === 'shadow' ? 'shadow' : 'none' };
  const second = effect === 'glow' || effect === 'echo' ? (['accent', 'headerBar', 'panel', 'accentText'] as ColourKey[]).reduce((best, k) => (contrast(t.colours[k], t.colours[s.colour]) > contrast(t.colours[best], t.colours[s.colour]) ? k : best), 'headerBar') : s.boxColour;
  return { ...s, shadow: false, effect, boxColour: second };
});

export interface TableStyle {
  name: string; row: RowStyle; header: RowStyle; panel: BarStyle; pad: number; opacity: number;
  highlight: number; totalBox: BarStyle; meter: boolean; rank: RankStyle;
}
const table = (name: string, row: RowStyle, header: RowStyle, more: Partial<TableStyle> = {}): TableStyle => ({ name, row, header, panel: 'none', pad: 0, opacity: 1, highlight: 0, totalBox: 'none', meter: false, rank: 'plain', ...more });
export const TABLE_STYLES: TableStyle[] = [
  table('Plain bars', 'solid', 'solid'),
  table('Broadcast', 'slant', 'slant', { highlight: 3, totalBox: 'slant', rank: 'zero' }),
  table('Soft pills', 'pill', 'pill', { totalBox: 'pill', highlight: 1, opacity: 0.95 }),
  table('Line sheet', 'line', 'solid', { panel: 'solid', pad: 12, highlight: 1, rank: 'dot' }),
  table('Glass', 'glass', 'glass', { highlight: 3, totalBox: 'round' }),
  table('Points bars', 'glass', 'solid', { meter: true, highlight: 1 }),
  table('Trophy', 'bevel', 'bevel', { highlight: 3, totalBox: 'bevel', rank: 'hash' }),
  table('Ribbons', 'ribbon', 'ribbon', { highlight: 3 }),
  table('Signboard', 'double', 'double', { panel: 'double', pad: 10, totalBox: 'solid', rank: 'zero' }),
  table('Comic blocks', 'block', 'block', { highlight: 1, totalBox: 'block', rank: 'hash' }),
  table('Jersey', 'stripe', 'slant', { highlight: 3, totalBox: 'notch', rank: 'zero' }),
  table('Cut corners', 'notch', 'notch', { totalBox: 'notch', highlight: 3 }),
  table('Fade away', 'wash', 'wash', { highlight: 1, opacity: 0.95 }),
  table('Paper slips', 'zigzag', 'zigzag', { highlight: 1, rank: 'dot' }),
];
/** A new look for the table. Columns, rows and place stay as they are. */
export const applyTableStyle = (t: Template, s: TableStyle): Template => restyle(t, x => x, (x, f) => {
  // A panel must not spill off the poster.
  const room = Math.max(0, Math.floor(Math.min(x.x, x.y, CANVAS[f].w - x.x - x.w, CANVAS[f].h - x.y - tableHeight(x))));
  return {
    ...x,
    // The designer's own row artwork is kept.
    rowStyle: x.rowStyle === 'art' ? 'art' : s.row, headerStyle: x.headerStyle === 'art' ? 'art' : s.header,
    panel: s.panel, panelPad: s.panel === 'none' ? x.panelPad : Math.min(s.pad, room), rowOpacity: s.opacity,
    // A qualifying zone of more than three teams was set on purpose.
    highlight: x.highlight > 3 ? x.highlight : s.highlight,
    totalBox: s.totalBox, meter: s.meter, rankStyle: s.rank,
  };
});

export const LOOK_GROUPS = ['Bold', 'Clean', 'Retro', 'Desi', 'Night'] as const;
export type LookGroup = (typeof LOOK_GROUPS)[number];
export interface Look {
  name: string; group: LookGroup; /** The real thing the look comes from. */ from: string;
  scheme: Scheme; fonts: FontLook; table: TableStyle; box: ShapeStyle; effect: TextEffect; backdrop: Backdrop;
}
const look = (name: string, group: LookGroup, from: string, colours: [string, string, string, string], fonts: string, rows: Partial<TableStyle> & Pick<TableStyle, 'row' | 'header'>, box: ShapeStyle, effect: TextEffect, kind: BackdropKind, strength = 0): Look => ({
  name, group, from, box, effect, backdrop: { kind, strength },
  scheme: { name, ground: colours[0], surface: colours[1], accent: colours[2], second: colours[3] },
  fonts: FONT_LOOKS.find(f => f.name === fonts)!,
  table: table(name, rows.row, rows.header, rows),
});
export const LOOKS: Look[] = [
  look('Floodlit final', 'Bold', 'Stadium scoreboard at night', ['#07183a', '#10265a', '#ffd21f', '#e8383d'], 'Stadium', { row: 'slant', header: 'slant', totalBox: 'slant', highlight: 3, rank: 'zero' }, 'slant', 'shadow', 'bottom', 0.8),
  look('Comic page', 'Bold', 'A printed comic panel', ['#ffe14a', '#ffffff', '#e10600', '#16161d'], 'Comic', { row: 'block', header: 'block', totalBox: 'block', highlight: 1, rank: 'hash' }, 'block', 'echo', 'dots', 0.55),
  look('Team jersey', 'Bold', 'Stitched match shirt', ['#0a1a5c', '#14277a', '#ff9933', '#f4f4f8'], 'Speedway', { row: 'stripe', header: 'slant', totalBox: 'notch', highlight: 3, rank: 'zero' }, 'stitched', 'echo', 'tint', 0.6),
  look('Supply drop', 'Bold', 'Stencilled army crate', ['#232a17', '#39422a', '#ffb000', '#6b7a45'], 'Barracks', { row: 'notch', header: 'notch', meter: true, highlight: 1, totalBox: 'notch' }, 'notch', 'shadow', 'grain', 0.7),
  look('Trophy night', 'Bold', 'Engraved gold cup', ['#140f07', '#2b2111', '#f4c95d', '#8a6a22'], 'Cinema', { row: 'bevel', header: 'bevel', totalBox: 'bevel', highlight: 3, rank: 'hash' }, 'bevel', 'shadow', 'vignette', 0.85),
  look('Match report', 'Clean', 'Morning newspaper', ['#ece7da', '#fbf8ef', '#161616', '#2b2b2b'], 'Editorial', { row: 'line', header: 'solid', panel: 'solid', pad: 14, highlight: 1, rank: 'dot' }, 'solid', 'none', 'mono', 1),
  look('Gallery white', 'Clean', 'Museum wall card', ['#f4f5f8', '#ffffff', '#1f35d1', '#10131f'], 'Clean', { row: 'round', header: 'round', totalBox: 'round' }, 'pill', 'none', 'lighten', 0.6),
  look('Frosted night', 'Clean', 'Phone glass panel', ['#10142b', '#232a52', '#7ef0d0', '#5561c9'], 'Circuit', { row: 'glass', header: 'glass', highlight: 3, totalBox: 'round' }, 'glass', 'none', 'blur', 0.6),
  look('Blueprint', 'Clean', "Architect's drawing sheet", ['#0d3b8c', '#12479f', '#ffffff', '#6fb1ff'], 'Circuit', { row: 'line', header: 'solid', panel: 'outline' }, 'outline', 'hollow', 'grid', 0.8),
  look('Cricket board', 'Retro', 'Hand-painted cricket scoreboard', ['#0f2c1c', '#17402b', '#f5efd9', '#0b0b0b'], 'Scoreboard', { row: 'solid', header: 'solid', panel: 'double', pad: 12, totalBox: 'solid', rank: 'plain' }, 'double', 'none', 'darken', 0.55),
  look('Cassette sleeve', 'Retro', 'Old mixtape cover', ['#241b3a', '#f6ead0', '#ff6b35', '#14807a'], 'Cassette', { row: 'wash', header: 'wash', highlight: 1 }, 'wash', 'echo', 'lines', 0.6),
  look('Chalkboard', 'Retro', 'Classroom slate and chalk', ['#1f2e27', '#2b3f35', '#fdfbf0', '#c9826b'], 'Street', { row: 'line', header: 'stitched', panel: 'stitched', pad: 12, rank: 'dot' }, 'stitched', 'none', 'mono', 1),
  look('Film poster', 'Retro', 'Painted cinema hoarding', ['#1a0d0a', '#241411', '#f5c16c', '#a3231f'], 'Cinema', { row: 'wash', header: 'solid', highlight: 1, opacity: 0.92 }, 'solid', 'shadow', 'both', 0.9),
  look('Railway board', 'Desi', 'Station name sign', ['#f6c500', '#ffd61f', '#111111', '#1c1c1c'], 'Rally', { row: 'double', header: 'solid', totalBox: 'solid', rank: 'zero' }, 'double', 'none', 'tint', 0.85),
  look('Truck art', 'Desi', 'Painted truck tail board', ['#0b4f9c', '#fff1bf', '#ffd400', '#d7261e'], 'Poster wall', { row: 'ribbon', header: 'ribbon', panel: 'double', pad: 12, highlight: 3 }, 'ribbon', 'echo', 'vignette', 0.5),
  look('Diwali lamps', 'Desi', 'Clay lamps on a festival night', ['#1b0830', '#3a1152', '#ffb627', '#b3164f'], 'Cinema', { row: 'pill', header: 'pill', totalBox: 'pill', highlight: 3 }, 'pill', 'glow', 'vignette', 0.8),
  look('Rangoli', 'Desi', 'Coloured powder on the doorstep', ['#fff1e0', '#fffaf3', '#d6176b', '#00796b'], 'Cassette', { row: 'pill', header: 'ribbon', highlight: 3, totalBox: 'round' }, 'ribbon', 'shadow', 'lighten', 0.45),
  look('Matchbox', 'Desi', 'Old matchbox label', ['#c8261b', '#ffe9ad', '#ffd21f', '#0f5e5a'], 'Poster wall', { row: 'zigzag', header: 'zigzag', highlight: 1, rank: 'dot' }, 'ticket', 'echo', 'grain', 0.8),
  look('Neon sign', 'Night', 'Shop sign after dark', ['#0a0614', '#1a0f30', '#ff4fd8', '#27d5cc'], 'Neon tube', { row: 'outline', header: 'solid', panel: 'glass', pad: 12, totalBox: 'outline' }, 'outline', 'glow', 'darken', 0.75),
  look('Arcade cabinet', 'Night', 'Coin machine screen', ['#0b0b1e', '#16163a', '#39ff6a', '#e5309b'], 'Arcade', { row: 'notch', header: 'solid', totalBox: 'solid', highlight: 1, rank: 'zero' }, 'solid', 'echo', 'lines', 0.9),
  look('Monsoon street', 'Night', 'Wet road under street lights', ['#0b2229', '#123944', '#ffd54a', '#2aa6a0'], 'Scoreboard', { row: 'glass', header: 'wash', meter: true, highlight: 1 }, 'round', 'shadow', 'rain', 0.75),
];

export const applyBackdrop = (t: Template, backdrop: Backdrop, art?: ArtColour): Template => makeReadable({ ...t, backdrop }, shadeOf(t.colours), art);

/** Everything at once: colours, fonts, shapes, heading effect and background. Nothing moves. */
export function applyLook(t: Template, l: Look, art?: ArtColour): Template {
  const next = applyBoxShape(applyTableStyle(applyFontLook({ ...t, colours: schemeColours(l.scheme), backdrop: l.backdrop }, l.fonts), l.table), l.box);
  return applyEffect(makeReadable(next, l.scheme.ground, art), l.effect);
}

/** How strong each background treatment starts. */
export const STRENGTH: Record<BackdropKind, number> = { none: 0, darken: 0.45, lighten: 0.45, bottom: 0.8, both: 0.75, tint: 0.65, mono: 1, blur: 0.4, vignette: 0.7, dots: 0.5, grain: 0.6, lines: 0.5, grid: 0.6, rain: 0.6 };

/** A random mix that still reads well: gentle background treatments, and glow only on dark colours. */
export function surpriseLook(random: () => number = Math.random): Look {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const scheme = pick(SCHEMES), fonts = pick(FONT_LOOKS), rows = pick(TABLE_STYLES);
  const dark = inkOn(scheme.ground) === '#ffffff';
  const kind = pick((Object.keys(STRENGTH) as BackdropKind[]).filter(k => dark || k !== 'vignette'));
  return {
    name: `${fonts.name} fonts, ${scheme.name} colours, ${rows.name.toLowerCase()}`, group: 'Bold', from: 'A random mix',
    scheme, fonts, table: rows, box: rows.row === 'line' || rows.row === 'outline' ? 'solid' : (rows.row as ShapeStyle),
    effect: pick<TextEffect>(dark ? ['none', 'shadow', 'glow', 'echo'] : ['none', 'shadow', 'echo']),
    backdrop: { kind, strength: Math.round(STRENGTH[kind] * 0.8 * 100) / 100 },
  };
}

/** The parts of a design each kind of choice changes, so the panel can mark what is chosen now. */
const tablePart = (t: Template) => FORMATS.map(f => { const x = t.layouts[f].table; return [x.rowStyle, x.headerStyle, x.panel, x.rowOpacity, x.highlight, x.totalBox, !!x.meter, x.rankStyle]; });
const fontPart = (t: Template) => FORMATS.map(f => [t.layouts[f].table.font, t.layouts[f].table.namesUpper, words(t).map(d => t.layouts[f].texts[d.id]?.font)]);
const boxPart = (t: Template) => FORMATS.map(f => words(t).map(d => { const s = t.layouts[f].texts[d.id]; return s && [s.box, effectOf(s)]; }));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sameColours = (t: Template, s: Scheme) => same(Object.entries(schemeColours(s)).sort(), Object.entries(t.colours).sort());
export const isScheme = sameColours;
export const isFontLook = (t: Template, l: FontLook) => same(fontPart(t), fontPart(applyFontLook(t, l)));
export const isTableStyle = (t: Template, s: TableStyle) => same(tablePart(t), tablePart(applyTableStyle(t, s)));
export function isLook(t: Template, l: Look): boolean {
  if (!sameColours(t, l.scheme) || (t.backdrop?.kind ?? 'none') !== l.backdrop.kind) return false;
  const next = applyLook(t, l);
  return same([tablePart(t), fontPart(t), boxPart(t)], [tablePart(next), fontPart(next), boxPart(next)]);
}
