/**
 * Espotz poster template, format version 2.
 *
 * A template is artwork WITHOUT any names or scores, plus layers that say where
 * live data goes. The designer decides which layers exist and where they sit, so
 * no two designs need the same arrangement. All positions are pixels on the real
 * canvas, so the editor preview and the exported PNG are the same thing.
 */
export type Format = 'story' | 'portrait' | 'square';

export const CANVAS: Record<Format, { w: number; h: number; label: string }> = {
  story: { w: 1080, h: 1920, label: 'Story' },
  portrait: { w: 1080, h: 1350, label: 'Post 4:5' },
  square: { w: 1080, h: 1080, label: 'Post 1:1' },
};
export const FORMATS: Format[] = ['story', 'portrait', 'square'];

/** Same as TEAMS_PER_PAGE in the webapp. Every design must have room for this many. */
export const TEAMS_PER_POSTER = 16;
export const MAX_ROWS = 24;

export const FONTS = ['Anton', 'Archivo Black', 'Bebas Neue', 'Black Ops One', 'Krona One', 'Permanent Marker', 'Poppins', 'Rajdhani', 'Roboto Condensed', 'Russo One', 'Saira Condensed', 'Teko'] as const;
export type FontName = (typeof FONTS)[number];

export const COLOUR_LABELS = {
  title: 'Title',
  subtitle: 'Smaller text',
  footer: 'Footer text',
  accent: 'Accent boxes',
  accentText: 'Text on accent boxes',
  panel: 'Panels',
  headerBar: 'Table header bar',
  headerText: 'Table header text',
  rowBar: 'Row bar',
  rowBarAlt: 'Row bar, alternate',
  rowText: 'Row text',
  cellBar: 'Tinted columns',
  cellText: 'Tinted column text',
  topBar: 'Top teams bar',
  topText: 'Top teams text',
  points: 'Total points',
  pointsBox: 'Box behind total points',
} as const;
export type ColourKey = keyof typeof COLOUR_LABELS;
export const COLOUR_KEYS = Object.keys(COLOUR_LABELS) as ColourKey[];

export interface Box { x: number; y: number; w: number; h: number }
export type Align = 'left' | 'center' | 'right';

export const BAR_STYLES = { none: 'None', solid: 'Square', round: 'Rounded', pill: 'Pill', slant: 'Slanted', arrow: 'Arrow ends', outline: 'Outline' } as const;
export type BarStyle = keyof typeof BAR_STYLES;
export const ROW_STYLES = { ...BAR_STYLES, line: 'Line below', art: 'Your row artwork' } as const;
export type RowStyle = keyof typeof ROW_STYLES;

/** Numbers a result layer can show. */
export const RESULT_FIELDS = { team: 'Team name', tag: 'Short team name', total: 'Total points', finish: 'Finish points', position: 'Position points', wins: 'Wins' } as const;
export type ResultField = keyof typeof RESULT_FIELDS;

/**
 * text:   the organizer can rewrite it.
 * shape:  a plain box for decoration, no words.
 * result: filled from match results, for example the winner's name. Never editable.
 */
export type TextDef =
  | { id: string; name: string; kind: 'text'; text: string }
  | { id: string; name: string; kind: 'shape' }
  | { id: string; name: string; kind: 'result'; rank: number; field: ResultField; pattern: string };
/** With a rank, the logo is that team's logo. Without one, the organizer uploads it. */
export interface LogoDef { id: string; name: string; rank?: number }

export interface TextSlot extends Box {
  visible: boolean;
  font: FontName; size: number; align: Align; colour: ColourKey; upper: boolean;
  /** Letter spacing in hundredths of the text size. */
  spacing: number;
  /** Degrees. */
  rotate: number; lean: number;
  opacity: number; shadow: boolean;
  box: BarStyle; boxColour: ColourKey;
}
export const TILES = { none: 'None', square: 'White tile', circle: 'White circle' } as const;
export type Tile = keyof typeof TILES;
export interface LogoSlot extends Box { visible: boolean; tile: Tile }

export const COLUMN_KEYS = ['rank', 'logo', 'team', 'matches', 'wins', 'finish', 'position', 'bonus', 'total'] as const;
export type ColumnKey = (typeof COLUMN_KEYS)[number];
/** x is measured from the left edge of the block and always worked out by flowColumns. */
export interface Column { x: number; w: number; label: string; align: Align; visible: boolean; tint: boolean }

export const RANK_STYLES = { plain: '1', zero: '01', dot: '1.', hash: '#1' } as const;
export type RankStyle = keyof typeof RANK_STYLES;
export const WIN_HEADS = { text: 'Words', trophy: 'Trophy icon', drumstick: 'Drumstick icon' } as const;
export type WinHead = keyof typeof WIN_HEADS;

export interface TableSlot {
  x: number; y: number; w: number;
  /** Rank of the first row. A podium design starts at 4 and shows 1 to 3 as result layers. */
  startRank: number;
  rows: number;
  /** 1 = one list, 2 = two lists side by side. */
  split: 1 | 2; splitGap: number;
  emptyRows: boolean;
  headerH: number; rowH: number; gap: number;
  font: FontName; size: number; headerSize: number; totalSize: number;
  headerStyle: RowStyle; rowStyle: RowStyle; rowOpacity: number;
  panel: BarStyle; panelPad: number;
  /** How many of the best teams get the "top teams" colours. */
  highlight: number;
  names: 'full' | 'tag'; namesUpper: boolean;
  rankStyle: RankStyle; winHead: WinHead;
  logoTile: Tile; totalBox: BarStyle;
  order: ColumnKey[];
  columns: Record<ColumnKey, Column>;
}

export interface Layout {
  texts: Record<string, TextSlot>;
  logos: Record<string, LogoSlot>;
  table: TableSlot;
}

/** Which layers exist and where they sit. A starting layout is just one of these. */
export interface Arrangement {
  texts: TextDef[];
  logos: LogoDef[];
  layouts: Record<Format, Layout>;
}

export type Status = 'draft' | 'review' | 'changes' | 'live' | 'removed';

export interface Template extends Arrangement {
  version: 2;
  id: string;
  name: string;
  description: string;
  designer: string;
  priceEc: number;
  status: Status;
  reviewNote: string;
  rightsConfirmed: boolean;
  /** Sizes this design is sold in. */
  formats: Format[];
  colours: Record<ColourKey, string>;
  /** Colours the organizer may change. Everything else about the look is locked. */
  editableColours: ColourKey[];
  art: Record<Format, string | null>;
  rowArt: string | null;
  /** true: row artwork is a shape filled with the row colours. false: shown as uploaded. */
  rowArtTint: boolean;
}

export interface Standing {
  rank: number; team: string; tag?: string; logo: string | null;
  matches: number; wins: number; finish: number; position: number; bonus: number; total: number;
}

/** The only things an organizer can change on a design they bought. */
export interface Customisation {
  colours: Partial<Record<ColourKey, string>>;
  texts: Record<string, string>;
  logos: Record<string, string>;
}
export const EMPTY_CUSTOM: Customisation = { colours: {}, texts: {}, logos: {} };

export const TABLE = 'table';
export const layerName = (t: Arrangement, id: string) => (id === TABLE ? 'Standings table' : t.texts.find(d => d.id === id)?.name ?? t.logos.find(d => d.id === id)?.name ?? id);

const FILLER = /^(team|the|esports?|gaming|official|club)$/i;
/**
 * Short names for one poster. Espotz teams have none yet, so they are made from the full name:
 * initials for three words or more, otherwise the first four letters. Two teams never get the same one.
 */
export function teamTags(standings: Pick<Standing, 'rank' | 'team' | 'tag'>[]): Map<number, string> {
  const out = new Map<number, string>(), taken = new Set<string>();
  for (const s of standings) {
    const all = s.team.trim().split(/\s+/);
    const words = all.filter(w => !FILLER.test(w));
    const use = words.length ? words : all;
    const letters = (w: string, n: number) => [...w].slice(0, n).join('');
    const options = s.tag ? [s.tag] : [
      ...(use.length > 2 ? [use.map(w => letters(w, 1)).join('').slice(0, 4)] : []),
      letters(use[0], 4), letters(use[0], 3) + letters(use[1] ?? '', 1), letters(use[0], 2) + letters(use[1] ?? '', 2),
    ].map(x => x.toUpperCase());
    let tag = options.find(o => !taken.has(o));
    for (let n = 2; !tag; n++) { const next = `${letters(options[0], 3)}${n}`; if (!taken.has(next)) tag = next; }
    taken.add(tag);
    out.set(s.rank, tag);
  }
  return out;
}

export function resultText(def: Extract<TextDef, { kind: 'result' }>, standings: Standing[]): string | null {
  const row = standings.find(s => s.rank === def.rank);
  if (!row) return null;
  return def.pattern.replace('{value}', String(def.field === 'tag' ? teamTags(standings).get(row.rank) : row[def.field]));
}

export function rankText(rank: number, style: RankStyle): string {
  return style === 'zero' ? String(rank).padStart(2, '0') : style === 'dot' ? `${rank}.` : style === 'hash' ? `#${rank}` : String(rank);
}

export const perBlock = (t: TableSlot) => Math.ceil(t.rows / t.split);
export const blockWidth = (t: TableSlot) => Math.floor((t.w - t.splitGap * (t.split - 1)) / t.split);
export const tableHeight = (t: TableSlot) => (t.headerH ? t.headerH + t.gap : 0) + perBlock(t) * (t.rowH + t.gap) - t.gap;
export const shownColumns = (t: TableSlot) => t.order.filter(k => t.columns[k].visible);

export function layerBox(layout: Layout, id: string): Box {
  if (id === TABLE) return { x: layout.table.x, y: layout.table.y, w: layout.table.w, h: tableHeight(layout.table) };
  return layout.texts[id] ?? layout.logos[id];
}

/** Colours that show up somewhere on the design, so nobody is offered one that does nothing. */
export function usedColours(t: Template): ColourKey[] {
  const used = new Set<ColourKey>();
  for (const f of t.formats) {
    const { texts, table } = t.layouts[f];
    for (const def of t.texts) {
      const s = texts[def.id];
      if (!s?.visible) continue;
      if (def.kind !== 'shape') used.add(s.colour);
      if (s.box !== 'none') used.add(s.boxColour);
    }
    const cols = shownColumns(table);
    used.add('rowText').add('points');
    if (table.panel !== 'none') used.add('panel');
    if (table.headerH) { used.add('headerText'); if (table.headerStyle !== 'none') used.add('headerBar'); }
    if (table.rowStyle !== 'none' && !(table.rowStyle === 'art' && !t.rowArtTint)) used.add('rowBar').add('rowBarAlt');
    if (table.highlight) used.add('topBar').add('topText');
    if (table.totalBox !== 'none') used.add('pointsBox');
    if (cols.some(k => table.columns[k].tint)) used.add('cellBar').add('cellText');
  }
  return COLOUR_KEYS.filter(k => used.has(k));
}

/** Colours actually used: organizer choices only count where the designer allowed them. */
export function resolveColours(t: Template, c: Customisation): Record<ColourKey, string> {
  const out = { ...t.colours };
  for (const key of t.editableColours) {
    const chosen = c.colours[key];
    if (chosen && /^#[0-9a-f]{6}$/i.test(chosen)) out[key] = chosen;
  }
  return out;
}

export const MIN_COLUMN = 34;

/** Lays visible columns side by side in their chosen order. The team column takes whatever width is left. */
export function flowColumns(table: TableSlot): TableSlot {
  const shown = shownColumns(table);
  const others = shown.filter(k => k !== 'team').reduce((sum, k) => sum + table.columns[k].w, 0);
  const columns = { ...table.columns };
  let x = 0;
  for (const k of shown) {
    const w = k === 'team' ? Math.max(MIN_COLUMN, blockWidth(table) - others) : columns[k].w;
    columns[k] = { ...columns[k], x, w };
    x += w;
  }
  return { ...table, columns };
}

/** Moves the line between a visible column and the next one. */
export function moveDivider(table: TableSlot, key: ColumnKey, delta: number): TableSlot {
  const shown = shownColumns(table);
  const next = shown[shown.indexOf(key) + 1];
  if (!next) return table;
  const a = table.columns[key], b = table.columns[next];
  const d = Math.max(MIN_COLUMN - a.w, Math.min(b.w - MIN_COLUMN, delta));
  return flowColumns({ ...table, columns: { ...table.columns, [key]: { ...a, w: a.w + d }, [next]: { ...b, w: b.w - d } } });
}

/** Swaps a column with its visible neighbour. */
export function moveColumn(table: TableSlot, key: ColumnKey, by: -1 | 1): TableSlot {
  const shown = shownColumns(table);
  const other = shown[shown.indexOf(key) + by];
  if (!other || !shown.includes(key)) return table;
  return flowColumns({ ...table, order: table.order.map(k => (k === key ? other : k === other ? key : k)) });
}

const SPLIT_WIDTHS: Record<ColumnKey, number> = { rank: 54, logo: 56, team: 160, matches: 52, wins: 50, finish: 54, position: 54, bonus: 52, total: 68 };
const SPLIT_LABELS: Partial<Record<ColumnKey, string>> = { matches: 'M', wins: 'W', finish: 'FP', position: 'PP', bonus: 'BP' };
/** Dropped first when two lists would leave no room for names. */
const LEAST_IMPORTANT: ColumnKey[] = ['bonus', 'matches', 'wins', 'position', 'finish'];

/** Switches between one and two lists. The table keeps its height, and names keep enough room to be read. */
export function setSplit(table: TableSlot, split: 1 | 2): TableSlot {
  if (split === table.split) return table;
  const height = tableHeight(table);
  const columns = Object.fromEntries(COLUMN_KEYS.map(k => [k, { ...table.columns[k], w: split === 2 ? SPLIT_WIDTHS[k] : Math.round(SPLIT_WIDTHS[k] * 1.85), ...(split === 2 && SPLIT_LABELS[k] && { label: SPLIT_LABELS[k] }) }])) as Record<ColumnKey, Column>;
  let next = flowColumns(fitRows({ ...table, split, columns }, height));
  const roomy = table.names === 'tag' ? 90 : SPLIT_WIDTHS.team;
  for (const k of LEAST_IMPORTANT) {
    if (split === 1 || next.columns.team.w >= roomy) break;
    next = flowColumns({ ...next, columns: { ...next.columns, [k]: { ...next.columns[k], visible: false } } });
  }
  return next;
}

/** Picks the row height that fills a given table height. */
export function fitRows(table: TableSlot, height: number): TableSlot {
  const n = perBlock(table);
  const room = height - (table.headerH ? table.headerH + table.gap : 0) + table.gap;
  const rowH = Math.max(20, Math.floor(room / n) - table.gap);
  return { ...table, rowH, size: Math.min(table.size, Math.floor(rowH * 0.72)) };
}

/** Keeps a box inside the poster. */
export function clampBox<T extends Box>(b: T, format: Format): T {
  const c = CANVAS[format];
  const w = Math.round(Math.min(Math.max(b.w, 24), c.w)), h = Math.round(Math.min(Math.max(b.h, 6), c.h));
  return { ...b, w, h, x: Math.round(Math.min(Math.max(b.x, 0), c.w - w)), y: Math.round(Math.min(Math.max(b.y, 0), c.h - h)) };
}

/** Moves or resizes any layer, applying each layer's own rules. */
export function placeLayer(layout: Layout, id: string, box: Box, format: Format): Layout {
  const b = clampBox(box, format);
  if (layout.texts[id]) return { ...layout, texts: { ...layout.texts, [id]: { ...layout.texts[id], x: b.x, y: b.y, w: b.w, h: b.h } } };
  if (layout.logos[id]) return { ...layout, logos: { ...layout.logos, [id]: { ...layout.logos[id], x: b.x, y: b.y, w: b.w, h: b.h } } };
  if (id !== TABLE) return layout;
  const old = layout.table;
  const moved = { ...old, x: b.x, y: b.y, w: Math.max(400, b.w) };
  return { ...layout, table: flowColumns(b.h === Math.round(tableHeight(old)) ? moved : fitRows(moved, b.h)) };
}

export const textSlot = (s: Partial<TextSlot> & Box): TextSlot => ({
  visible: true, font: 'Anton', size: 40, align: 'center', colour: 'title', upper: true, spacing: 0, rotate: 0, lean: 0, opacity: 1, shadow: false, box: 'none', boxColour: 'accent', ...s,
});
export const logoSlot = (s: Partial<LogoSlot> & Box): LogoSlot => ({ visible: true, tile: 'none', ...s });

/** Adds a layer to every format, in the middle of the poster, ready to be dragged into place. */
export function addLayer(t: Template, def: { text: TextDef } | { logo: LogoDef }): Template {
  const layouts = { ...t.layouts };
  for (const f of FORMATS) {
    const { w, h } = CANVAS[f], l = layouts[f];
    if ('text' in def) {
      const shape = def.text.kind === 'shape';
      layouts[f] = { ...l, texts: { ...l.texts, [def.text.id]: textSlot({ x: w / 2 - 250, y: Math.round(h * 0.06), w: 500, h: shape ? 120 : 70, size: 52, ...(shape && { box: 'solid', boxColour: 'panel' }) }) } };
    } else layouts[f] = { ...l, logos: { ...l.logos, [def.logo.id]: logoSlot({ x: w / 2 - 70, y: Math.round(h * 0.06), w: 140, h: 140 }) } };
  }
  return 'text' in def ? { ...t, layouts, texts: [...t.texts, def.text] } : { ...t, layouts, logos: [...t.logos, def.logo] };
}

export function removeLayer(t: Template, id: string): Template {
  const drop = <V,>(r: Record<string, V>) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== id));
  const layouts = { ...t.layouts };
  for (const f of FORMATS) layouts[f] = { ...layouts[f], texts: drop(layouts[f].texts), logos: drop(layouts[f].logos) };
  return { ...t, layouts, texts: t.texts.filter(d => d.id !== id), logos: t.logos.filter(d => d.id !== id) };
}
