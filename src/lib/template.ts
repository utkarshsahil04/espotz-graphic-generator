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

export const FONTS = ['Abril Fatface', 'Alfa Slab One', 'Anton', 'Archivo Black', 'Audiowide', 'Barlow Condensed', 'Bebas Neue', 'Black Ops One', 'Bowlby One', 'Bungee', 'Chakra Petch', 'Krona One', 'Monoton', 'Orbitron', 'Oswald', 'Permanent Marker', 'Playfair Display', 'Poppins', 'Press Start 2P', 'Racing Sans One', 'Rajdhani', 'Righteous', 'Roboto Condensed', 'Russo One', 'Saira Condensed', 'Staatliches', 'Teko'] as const;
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
  cellBar: 'Coloured columns and points bars',
  cellText: 'Coloured column text',
  topBar: 'Top teams bar',
  topText: 'Top teams text',
  points: 'Total points',
  pointsBox: 'Box behind total points',
} as const;
export type ColourKey = keyof typeof COLOUR_LABELS;
export const COLOUR_KEYS = Object.keys(COLOUR_LABELS) as ColourKey[];

export interface Box { x: number; y: number; w: number; h: number }
export type Align = 'left' | 'center' | 'right';

export const BAR_STYLES = { none: 'None', solid: 'Square', round: 'Rounded', pill: 'Pill', slant: 'Slanted', arrow: 'Arrow ends', tag: 'Flag end', outline: 'Outline', notch: 'Cut corners', ribbon: 'Ribbon ends', bevel: 'Raised', glass: 'Frosted glass', wash: 'Colour fade', double: 'Double frame', zigzag: 'Torn edge', stitched: 'Stitched', block: 'Drop block', stripe: 'Side stripe' } as const;
export type BarStyle = keyof typeof BAR_STYLES;
/** Everything a box or decoration can look like. */
export const SHAPES = { ...BAR_STYLES, circle: 'Circle', hexagon: 'Hexagon', ticket: 'Ticket', corner: 'Corner triangle', brackets: 'Corner brackets', stripes: 'Stripes', dots: 'Dots', fade: 'Fade out' } as const;
export type ShapeStyle = keyof typeof SHAPES;
export const EFFECTS = { none: 'Plain', shadow: 'Shadow', glow: 'Glow', hollow: 'Hollow', echo: 'Double' } as const;
export type TextEffect = keyof typeof EFFECTS;
export const ROW_STYLES = { ...BAR_STYLES, line: 'Line below', art: 'Your row artwork' } as const;
export type RowStyle = keyof typeof ROW_STYLES;

/** Numbers a result layer can show. */
export const RESULT_FIELDS = { team: 'Team name', tag: 'Short team name', total: 'Total points', finish: 'Finish points', position: 'Position points', wins: 'Wins' } as const;
export type ResultField = keyof typeof RESULT_FIELDS;
/** Which list a "team at place 1" is taken from, so a design can show the team with the most finishes. */
export const RANK_BY = { rank: 'Final standings', finish: 'Most finish points', wins: 'Most wins', position: 'Most position points' } as const;
export type RankBy = keyof typeof RANK_BY;

/**
 * text:   the organizer can rewrite it.
 * shape:  a plain box for decoration, no words.
 * result: filled from match results, for example the winner's name. Never editable.
 */
export type TextDef =
  | { id: string; name: string; kind: 'text'; text: string }
  | { id: string; name: string; kind: 'shape' }
  | { id: string; name: string; kind: 'result'; rank: number; by?: RankBy; field: ResultField; pattern: string };
/**
 * With a rank, the logo is that team's logo. With a picture, it is the designer's own cut-out art,
 * which stays locked (an empty string is a space still waiting for one). Otherwise the organizer uploads it.
 */
export interface LogoDef { id: string; name: string; rank?: number; by?: RankBy; picture?: string; /** The Espotz logo. Nobody uploads it, and organizers cannot change it. */ espotz?: true }

/** Where "Powered by Espotz" and the logo under it go, given the left edge. */
export const CREDIT: Record<Format, { y: number; text: { w: number; h: number }; logo: { w: number; h: number; down: number } }> = {
  story: { y: 1806, text: { w: 420, h: 40 }, logo: { w: 150, h: 52, down: 46 } },
  portrait: { y: 1278, text: { w: 340, h: 26 }, logo: { w: 101, h: 35, down: 29 } },
  square: { y: 1022, text: { w: 300, h: 22 }, logo: { w: 81, h: 28, down: 24 } },
};

export interface TextSlot extends Box {
  visible: boolean;
  font: FontName; size: number; align: Align; colour: ColourKey; upper: boolean;
  /** Letter spacing in hundredths of the text size. */
  spacing: number;
  /** Degrees. */
  rotate: number; lean: number;
  opacity: number; shadow: boolean;
  /** Replaces shadow, which older designs still use. Glow and Double use boxColour. */
  effect?: TextEffect;
  box: ShapeStyle; boxColour: ColourKey;
}
export const TILES = { none: 'None', square: 'White tile', circle: 'White circle' } as const;
export type Tile = keyof typeof TILES;
export interface LogoSlot extends Box {
  visible: boolean; tile: Tile;
  rotate?: number; opacity?: number; flip?: boolean;
  /** Pictures may run off the edge of the poster. */
  bleed?: boolean;
}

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
  /** Draws a bar behind each row, as long as the team's share of the winner's points. */
  meter?: boolean;
  /** Pixels each row moves sideways from the one above it. */
  stagger?: number;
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
  /** Layer ids from back to front, the table included. */
  order?: string[];
  /** Layers that cannot be dragged on the poster by accident. */
  locked?: string[];
}

/** How one uploaded picture is placed on a size of another shape. x and y (0 to 1) say which part matters most. */
export interface ArtFit { mode: 'crop' | 'extend'; x: number; y: number }
/** Set on designs where the designer makes one size and Espotz makes the others from it. */
export interface AutoSizes {
  /** The size the designer works on. */
  main: Format;
  /** The uploaded picture, kept large, so every size is cut from the original. */
  source: string | null;
  fits: Partial<Record<Format, ArtFit>>;
  /** Sizes with their own uploaded background. */
  ownArt: Format[];
  /** Sizes the designer arranged by hand. They no longer follow the main size. */
  ownLayout: Format[];
}

/** A treatment on top of the background picture, so names stay readable on busy art. */
export const BACKDROPS = { none: 'As uploaded', darken: 'Darken', lighten: 'Lighten', bottom: 'Fade at the bottom', both: 'Fade top and bottom', tint: 'Colour wash', mono: 'Black and white', blur: 'Soft blur', vignette: 'Dark corners', dots: 'Halftone dots', grain: 'Grain', lines: 'Fine lines', grid: 'Graph paper', rain: 'Rain' } as const;
export type BackdropKind = keyof typeof BACKDROPS;
export interface Backdrop { kind: BackdropKind; /** 0 to 1. */ strength: number }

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
  auto?: AutoSizes;
  backdrop?: Backdrop;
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

export const effectOf = (s: TextSlot): TextEffect => s.effect ?? (s.shadow ? 'shadow' : 'none');

export type LayerKind = 'table' | 'text' | 'result' | 'shape' | 'logo' | 'team' | 'picture' | 'espotz';
export function layerKind(t: Pick<Arrangement, 'texts' | 'logos'>, id: string): LayerKind {
  if (id === TABLE) return 'table';
  const logo = t.logos.find(d => d.id === id);
  if (logo) return logo.espotz ? 'espotz' : logo.picture !== undefined ? 'picture' : logo.rank ? 'team' : 'logo';
  return t.texts.find(d => d.id === id)?.kind ?? 'shape';
}

/** Every layer from back to front. Layers missing from the saved order go on top. */
export function stackOf(t: Pick<Arrangement, 'texts' | 'logos' | 'order'>): string[] {
  const shapes = t.texts.filter(d => d.kind === 'shape').map(d => d.id), words = t.texts.filter(d => d.kind !== 'shape').map(d => d.id);
  const all = [...shapes, TABLE, ...t.logos.map(d => d.id), ...words];
  if (!t.order) return all;
  const kept = t.order.filter((id, i) => all.includes(id) && t.order!.indexOf(id) === i);
  return [...kept, ...all.filter(id => !kept.includes(id))];
}

/** Puts a layer at a place in the stack: 0 is the back. */
export function restack<T extends Arrangement>(t: T, id: string, to: number): T {
  const rest = stackOf(t).filter(x => x !== id);
  rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id);
  return { ...t, order: rest };
}

/** The team at a place in the final standings, or in a list such as most finish points. Ties go to the better final rank. */
export const teamAt = (standings: Standing[], rank: number, by: RankBy = 'rank'): Standing | undefined =>
  by === 'rank' ? standings.find(s => s.rank === rank) : [...standings].sort((a, b) => b[by] - a[by] || a.rank - b.rank)[rank - 1];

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
  const row = teamAt(standings, def.rank, def.by);
  if (!row) return null;
  return def.pattern.replace('{value}', String(def.field === 'tag' ? teamTags(standings).get(row.rank) : row[def.field]));
}

export function rankText(rank: number, style: RankStyle): string {
  return style === 'zero' ? String(rank).padStart(2, '0') : style === 'dot' ? `${rank}.` : style === 'hash' ? `#${rank}` : String(rank);
}

export const perBlock = (t: TableSlot) => Math.ceil(t.rows / t.split);
/** Distance from the start of one list to the start of the next. */
export const blockPitch = (t: TableSlot) => Math.floor((t.w - t.splitGap * (t.split - 1)) / t.split) + t.splitGap;
export const blockWidth = (t: TableSlot) => blockPitch(t) - t.splitGap - Math.abs(t.stagger ?? 0) * (perBlock(t) - 1);
/** How far a row is moved sideways, always inside the table. */
export const rowShift = (t: TableSlot, i: number) => { const s = t.stagger ?? 0; return s >= 0 ? s * i : -s * (perBlock(t) - 1 - i); };
export const tableHeight = (t: TableSlot) => (t.headerH ? t.headerH + t.gap : 0) + perBlock(t) * (t.rowH + t.gap) - t.gap;
export const shownColumns = (t: TableSlot) => t.order.filter(k => t.columns[k].visible);

export function layerBox(layout: Layout, id: string): Box {
  if (id === TABLE) return { x: layout.table.x, y: layout.table.y, w: layout.table.w, h: tableHeight(layout.table) };
  return layout.texts[id] ?? layout.logos[id];
}

/** The space a layer really takes up once it is turned. Small tilts are ignored, because they hang over on purpose. */
export function boundsOf(b: Box, rotate = 0): Box {
  const a = (rotate * Math.PI) / 180, sin = Math.abs(Math.sin(a)), cos = Math.abs(Math.cos(a));
  if (sin < 0.25) return { x: b.x, y: b.y, w: b.w, h: b.h };
  const w = Math.round(b.w * cos + b.h * sin), h = Math.round(b.w * sin + b.h * cos);
  return { x: Math.round(b.x + (b.w - w) / 2), y: Math.round(b.y + (b.h - h) / 2), w, h };
}
export const layerBounds = (layout: Layout, id: string): Box => boundsOf(layerBox(layout, id), layout.texts[id]?.rotate ?? layout.logos[id]?.rotate);
/** The parts of the poster a layer really fills. Two lists leave a free gap between them. */
export function layerAreas(layout: Layout, id: string): Box[] {
  const all = layerBounds(layout, id), t = layout.table;
  if (id !== TABLE || t.split === 1) return [all];
  return [0, 1].map(i => ({ ...all, x: t.x + i * blockPitch(t), w: blockWidth(t) }));
}
/** A box that covers the given area once turned a quarter, for headings that run up the side. */
export const upright = (x: number, y: number, w: number, h: number) => ({ x: x + (w - h) / 2, y: y + (h - w) / 2, w: h, h: w, rotate: -90 });

/** Colours that show up somewhere on the design, so nobody is offered one that does nothing. */
export function usedColours(t: Template): ColourKey[] {
  const used = new Set<ColourKey>();
  for (const f of t.formats) {
    const { texts, table } = t.layouts[f];
    for (const def of t.texts) {
      const s = texts[def.id];
      if (!s?.visible) continue;
      if (def.kind !== 'shape') used.add(s.colour);
      if (s.box !== 'none' || (def.kind !== 'shape' && ['glow', 'echo'].includes(effectOf(s)))) used.add(s.boxColour);
    }
    const cols = shownColumns(table);
    used.add('rowText').add('points');
    if (table.panel !== 'none') used.add('panel');
    if (table.headerH) { used.add('headerText'); if (table.headerStyle !== 'none') used.add('headerBar'); }
    if (table.rowStyle !== 'none' && !(table.rowStyle === 'art' && !t.rowArtTint)) used.add('rowBar').add('rowBarAlt');
    if (table.highlight) used.add('topBar').add('topText');
    if (table.totalBox !== 'none') used.add('pointsBox');
    if (table.meter) used.add('cellBar');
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
  let next = flowColumns(fitRows({ ...table, split, columns, stagger: 0 }, height));
  const cramped = () => split === 2 && next.columns.team.w < (next.names === 'tag' ? 90 : SPLIT_WIDTHS.team);
  for (const k of LEAST_IMPORTANT) if (cramped()) next = flowColumns({ ...next, columns: { ...next.columns, [k]: { ...next.columns[k], visible: false } } });
  // A narrow table has no room for two sets of full names.
  if (cramped()) next = { ...next, names: 'tag' };
  if (cramped()) next = flowColumns({ ...next, columns: { ...next.columns, logo: { ...next.columns.logo, visible: false } } });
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
export function clampBox<T extends Box>(b: T, format: Format, rotate = 0, bleed = false): T {
  const c = CANVAS[format];
  const onSide = Math.abs(Math.sin((rotate * Math.PI) / 180)) > 0.7, over = bleed ? 1.6 : 1;
  const w = Math.round(Math.min(Math.max(b.w, 24), (onSide ? c.h : c.w) * over)), h = Math.round(Math.min(Math.max(b.h, 6), (onSide ? c.w : c.h) * over));
  const seen = boundsOf({ x: b.x, y: b.y, w, h }, rotate);
  const keep = (at: number, size: number, limit: number) => (bleed ? Math.min(Math.max(at, 60 - size), limit - 60) : Math.min(Math.max(at, 0), Math.max(0, limit - size)));
  return { ...b, w, h, x: Math.round(b.x + keep(seen.x, seen.w, c.w) - seen.x), y: Math.round(b.y + keep(seen.y, seen.h, c.h) - seen.y) };
}

/** Moves or resizes any layer, applying each layer's own rules. */
export function placeLayer(layout: Layout, id: string, box: Box, format: Format): Layout {
  const b = clampBox(box, format, layout.texts[id]?.rotate ?? layout.logos[id]?.rotate, layout.logos[id]?.bleed);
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

export function removeLayer(t: Template, id: string): Template {
  const drop = <V,>(r: Record<string, V>) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== id));
  const layouts = { ...t.layouts };
  for (const f of FORMATS) layouts[f] = { ...layouts[f], texts: drop(layouts[f].texts), logos: drop(layouts[f].logos) };
  return { ...t, layouts, texts: t.texts.filter(d => d.id !== id), logos: t.logos.filter(d => d.id !== id), ...(t.order && { order: t.order.filter(x => x !== id) }), ...(t.locked && { locked: t.locked.filter(x => x !== id) }) };
}

/** Swaps the arrangement but keeps words and pictures the designer already put in layers with the same job. */
export function applyArrangement(t: Template, next: Arrangement): Template {
  return {
    ...t, order: undefined, locked: undefined, ...next,
    texts: next.texts.map(d => { const old = t.texts.find(x => x.id === d.id); return d.kind === 'text' && old?.kind === 'text' ? { ...d, text: old.text } : d; }),
    logos: next.logos.map(d => { const old = d.picture !== undefined && t.logos.find(x => x.picture); return old ? { ...d, picture: old.picture } : d; }),
  };
}

/** What a design is good for, worked out from its layers, so the filters are never wrong. */
export const TRAITS = { winner: 'Shows the winner', stats: 'Top performers', picture: 'Big picture', many: '24 teams', simple: 'Simple' } as const;
export type Trait = keyof typeof TRAITS;
export function traitsOf(t: Arrangement): Trait[] {
  const results = t.texts.filter(d => d.kind === 'result');
  const table = t.layouts.portrait.table;
  const has: Record<Trait, boolean> = {
    winner: results.some(d => d.rank === 1 && (d.by ?? 'rank') === 'rank'),
    stats: results.some(d => (d.by ?? 'rank') !== 'rank'),
    picture: t.logos.some(d => d.picture !== undefined),
    many: table.startRank - 1 + table.rows >= 24,
    simple: results.length === 0 && t.texts.length + t.logos.length <= 8,
  };
  return (Object.keys(TRAITS) as Trait[]).filter(k => has[k]);
}
