import { CANVAS, FORMATS, boundsOf, layerAreas, layerKind, logoSlot, stackOf, textSlot, upright, type Box, type Format, type Layout, type LogoDef, type LogoSlot, type RankBy, type ResultField, type ShapeStyle, type Template, type TextDef, type TextSlot } from './template';
import { overlap } from './checks';

/** Ready-made layers. Each piece lands in free space on every size, already styled. */
type Bare<T> = T extends unknown ? Omit<T, 'id'> : never;
type PieceLayer = { text: Bare<TextDef>; slot: Partial<TextSlot> & Box } | { logo: Bare<LogoDef>; slot: Partial<LogoSlot> & Box };
export interface Piece { id: string; name: string; group: Group; layers: PieceLayer[] }
export const GROUPS = { words: 'Words', results: 'From match results', pictures: 'Pictures and logos', shapes: 'Shapes' } as const;
type Group = keyof typeof GROUPS;

const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
const words = (name: string, text: string, slot: Partial<TextSlot> & Box): PieceLayer => ({ text: { name, kind: 'text', text }, slot });
const result = (name: string, field: ResultField, slot: Partial<TextSlot> & Box, rank = 1, by: RankBy = 'rank', pattern = '{value}'): PieceLayer => ({ text: { name, kind: 'result', rank, field, pattern, ...(by !== 'rank' && { by }) }, slot });
const shape = (name: string, style: ShapeStyle, slot: Partial<TextSlot> & Box): PieceLayer => ({ text: { name, kind: 'shape' }, slot: { box: style, boxColour: 'accent', ...slot } });
const team = (name: string, slot: Box, rank = 1, by: RankBy = 'rank'): PieceLayer => ({ logo: { name, rank, ...(by !== 'rank' && { by }) }, slot });

const topCard = (title: string, by: RankBy, field: ResultField, pattern: string): PieceLayer[] => [
  shape(`${title} card`, 'solid', { ...box(0, 0, 440, 150), boxColour: 'panel' }),
  team(`${title} logo`, box(18, 23, 104, 104), 1, by),
  words(`${title} label`, title, { ...box(140, 18, 282, 32), size: 26, align: 'left', font: 'Saira Condensed', colour: 'subtitle' }),
  result(`${title} team`, 'team', { ...box(140, 52, 282, 48), size: 44, align: 'left' }, 1, by),
  result(`${title} number`, field, { ...box(140, 102, 282, 32), size: 28, align: 'left', font: 'Saira Condensed', colour: 'title' }, 1, by, pattern),
];

export const PIECES: Piece[] = [
  { id: 'heading', name: 'Big heading', group: 'words', layers: [words('Heading', 'Your heading', { ...box(0, 0, 640, 120), size: 112 })] },
  { id: 'line', name: 'Small line', group: 'words', layers: [words('Small line', 'Add a line of text', { ...box(0, 0, 420, 40), size: 32, font: 'Poppins', upper: false, colour: 'subtitle' })] },
  { id: 'tag', name: 'Tag', group: 'words', layers: [words('Tag', 'Day 3', { ...box(0, 0, 220, 60), size: 40, box: 'slant', colour: 'accentText' })] },
  { id: 'ribbon', name: 'Ribbon', group: 'words', layers: [words('Ribbon', 'Grand finals', { ...box(0, 0, 520, 64), size: 40, box: 'arrow', colour: 'accentText', font: 'Saira Condensed' })] },
  { id: 'hand', name: 'Handwritten', group: 'words', layers: [words('Handwritten line', 'What a final!', { ...box(0, 0, 400, 80), size: 60, font: 'Permanent Marker', upper: false, rotate: -8 })] },
  { id: 'hollow', name: 'Hollow', group: 'words', layers: [words('Hollow heading', 'Champions', { ...box(0, 0, 560, 120), size: 112, effect: 'hollow' })] },
  { id: 'double', name: 'Double', group: 'words', layers: [words('Double heading', 'Game over', { ...box(0, 0, 560, 110), size: 96, effect: 'echo', font: 'Archivo Black' })] },
  { id: 'glow', name: 'Glow', group: 'words', layers: [words('Glowing heading', 'Play loud', { ...box(0, 0, 520, 100), size: 84, effect: 'glow', font: 'Bungee' })] },
  { id: 'upright', name: 'Up the side', group: 'words', layers: [words('Side heading', 'Standings', { ...upright(0, 0, 110, 560), size: 104 })] },

  { id: 'winner', name: 'Winner card', group: 'results', layers: [
    shape('Winner card', 'round', { ...box(0, 0, 460, 170), boxColour: 'panel' }), team('Winner logo', box(20, 25, 120, 120)),
    words('Winner label', 'Champions', { ...box(160, 20, 280, 34), size: 28, align: 'left', font: 'Saira Condensed', colour: 'subtitle' }),
    result('Winner name', 'team', { ...box(160, 56, 280, 56), size: 52, align: 'left' }),
    result('Winner points', 'total', { ...box(160, 114, 280, 36), size: 32, align: 'left', font: 'Saira Condensed' }, 1, 'rank', '{value} points')] },
  { id: 'finishes', name: 'Most finishes', group: 'results', layers: topCard('Most finishes', 'finish', 'finish', '{value} finish points') },
  { id: 'wins', name: 'Most wins', group: 'results', layers: topCard('Most wins', 'wins', 'wins', '{value} wins') },
  { id: 'name', name: 'Winner’s name', group: 'results', layers: [result('Winner’s name', 'team', { ...box(0, 0, 480, 72), size: 66 })] },
  { id: 'points', name: 'Points', group: 'results', layers: [result('Points', 'total', { ...box(0, 0, 300, 64), size: 54 }, 1, 'rank', '{value} points')] },
  { id: 'teamlogo', name: 'Team logo', group: 'results', layers: [team('Team logo', box(0, 0, 170, 170))] },

  { id: 'logo', name: 'Logo space', group: 'pictures', layers: [{ logo: { name: 'Partner logo' }, slot: { ...box(0, 0, 190, 80) } }] },
  { id: 'espotz', name: 'Espotz logo', group: 'pictures', layers: [{ logo: { name: 'Espotz logo', espotz: true }, slot: { ...box(0, 0, 150, 52) } }] },
  { id: 'tile', name: 'Logo on white', group: 'pictures', layers: [{ logo: { name: 'Partner logo' }, slot: { ...box(0, 0, 190, 90), tile: 'square' } }] },

  ...([['solid', 300, 120], ['round', 300, 120], ['circle', 170, 170], ['hexagon', 190, 170], ['ticket', 340, 130], ['tag', 320, 90], ['corner', 260, 260], ['brackets', 320, 200], ['stripes', 320, 110], ['dots', 280, 180], ['fade', 480, 150]] as [ShapeStyle, number, number][])
    .map(([style, w, h]): Piece => { const name = { solid: 'Box', round: 'Round box', circle: 'Circle', hexagon: 'Hexagon', ticket: 'Ticket', tag: 'Flag', corner: 'Corner', brackets: 'Brackets', stripes: 'Stripes', dots: 'Dots', fade: 'Fade' }[style as string]!; return { id: `shape-${style}`, name, group: 'shapes', layers: [shape(name, style, box(0, 0, w, h))] }; }),
  { id: 'shape-line', name: 'Line', group: 'shapes', layers: [shape('Line', 'solid', box(0, 0, 420, 8))] },
];
/** Added by uploading a file, so it is not in the list above. */
export const PICTURE_PIECE: Piece = { id: 'picture', name: 'Picture', group: 'pictures', layers: [{ logo: { name: 'Picture', picture: '' }, slot: { ...box(0, 0, 460, 460), bleed: true } }] };

/** Shown first when adding, because most posters need nothing else. */
export const FIRST_PIECES = ['heading', 'line', 'logo', 'name', PICTURE_PIECE.id, 'shape-solid'];

const SCALE: Record<Format, number> = { story: 1.2, portrait: 1, square: 0.8 };
const grow = <T extends Box>(b: T, k: number): T => {
  const out = { ...b, x: Math.round(b.x * k), y: Math.round(b.y * k), w: Math.round(b.w * k), h: Math.max(6, Math.round(b.h * k)) };
  return 'size' in out ? { ...out, size: Math.round((out.size as number) * k) } : out;
};
export function around(boxes: Box[]): Box {
  const x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y));
  return { x, y, w: Math.max(...boxes.map(b => b.x + b.w)) - x, h: Math.max(...boxes.map(b => b.y + b.h)) - y };
}

/** The first gap big enough, looking from the top. Null when the poster is full. */
export function freeSpot(t: Template, layout: Layout, format: Format, w: number, h: number): { x: number; y: number } | null {
  const c = CANVAS[format];
  const taken = stackOf(t).filter(id => layerKind(t, id) !== 'shape' && (id === 'table' || (layout.texts[id] ?? layout.logos[id])?.visible)).flatMap(id => layerAreas(layout, id));
  const xs = [Math.round((c.w - w) / 2), ...Array.from({ length: Math.max(0, Math.floor((c.w - w - 48) / 24)) + 1 }, (_, i) => 24 + i * 24)];
  for (let y = 24; y + h <= c.h - 24; y += 12) for (const x of xs) if (x >= 0 && !taken.some(b => overlap({ x, y, w, h }, b))) return { x, y };
  return null;
}

/** Adds a piece to every size, on top of the stack. Returns the new layer ids, back to front. */
export function addPiece(t: Template, piece: Piece, newId: () => string, picture?: string): { template: Template; ids: string[]; crowded: Format[] } {
  const ids = piece.layers.map(() => newId());
  const layouts = { ...t.layouts }, crowded: Format[] = [];
  for (const f of FORMATS) {
    const slots = piece.layers.map(l => grow(l.slot, SCALE[f]));
    const all = around(slots.map(s => boundsOf(s, s.rotate)));
    const spot = freeSpot(t, layouts[f], f, all.w, all.h);
    if (!spot) crowded.push(f);
    const at = spot ?? { x: Math.round((CANVAS[f].w - all.w) / 2), y: Math.round(CANVAS[f].h * 0.06) };
    const texts = { ...layouts[f].texts }, logos = { ...layouts[f].logos };
    piece.layers.forEach((l, i) => {
      const s = { ...slots[i], x: slots[i].x - all.x + at.x, y: slots[i].y - all.y + at.y };
      if ('text' in l) texts[ids[i]] = textSlot(s as TextSlot); else logos[ids[i]] = logoSlot(s as LogoSlot);
    });
    layouts[f] = { ...layouts[f], texts, logos };
  }
  const texts = piece.layers.flatMap((l, i) => ('text' in l ? [{ ...l.text, id: ids[i] } as TextDef] : []));
  const logos = piece.layers.flatMap((l, i) => ('logo' in l ? [{ ...l.logo, id: ids[i], ...(picture && { picture }) } as LogoDef] : []));
  // A picture usually belongs behind the words and the table, so it starts at the back.
  const order = piece.id === 'picture' ? [...ids, ...stackOf(t)] : [...stackOf(t), ...ids];
  return { template: { ...t, layouts, texts: [...t.texts, ...texts], logos: [...t.logos, ...logos], order }, ids, crowded: crowded.filter(f => t.formats.includes(f)) };
}

/** Hides layers on some sizes, so a new piece never lands on top of a heading there. */
export function hideOn(t: Template, ids: string[], formats: Format[]): Template {
  const layouts = { ...t.layouts };
  for (const f of formats) {
    const texts = { ...layouts[f].texts }, logos = { ...layouts[f].logos };
    for (const id of ids) { if (texts[id]) texts[id] = { ...texts[id], visible: false }; if (logos[id]) logos[id] = { ...logos[id], visible: false }; }
    layouts[f] = { ...layouts[f], texts, logos };
  }
  return { ...t, layouts };
}
