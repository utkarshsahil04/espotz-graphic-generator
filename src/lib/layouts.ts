import { COLUMN_KEYS, CREDIT, FORMATS, TABLE, fitRows, flowColumns, logoSlot, textSlot, upright, type Align, type Arrangement, type Box, type Column, type ColumnKey, type Format, type Layout, type LogoDef, type LogoSlot, type RankBy, type ResultField, type TableSlot, type TextDef, type TextSlot } from './template';

/**
 * Starting layouts. Each one is a genuinely different arrangement, drawn for all three
 * sizes. Designers pick one and then move, add or remove anything they like.
 */

const DEFAULT_LABEL: Record<ColumnKey, string> = { rank: '#', logo: '', team: 'Team', matches: 'Matches', wins: 'Wins', finish: 'FP', position: 'PP', bonus: 'Bonus', total: 'Total' };

type ColSpec = { key: ColumnKey; w?: number; label?: string; align?: Align; tint?: boolean };
/** Listed columns are shown in the order given. The rest are hidden but keep sensible settings. */
export function columns(specs: ColSpec[]): Pick<TableSlot, 'order' | 'columns'> {
  const cols = Object.fromEntries(COLUMN_KEYS.map(k => [k, { x: 0, w: 90, label: DEFAULT_LABEL[k], align: k === 'team' ? 'left' : 'center', visible: false, tint: false }])) as Record<ColumnKey, Column>;
  for (const { key, ...s } of specs) cols[key] = { ...cols[key], ...s, visible: true };
  const listed = specs.map(s => s.key);
  return { order: [...listed, ...COLUMN_KEYS.filter(k => !listed.includes(k))], columns: cols };
}

/** end is the bottom edge. Row height is worked out so the rows fill the space. */
export function makeTable(p: Partial<TableSlot> & { y: number; end: number; headerH: number; textScale?: number }, cols: ColSpec[]): TableSlot {
  const { end, textScale = 0.52, ...rest } = p;
  const base: TableSlot = {
    x: 50, w: 980, startRank: 1, rows: 16, split: 1, splitGap: 20, emptyRows: false, rowH: 40, gap: 6,
    font: 'Rajdhani', size: 999, headerSize: 20, totalSize: 30, headerStyle: 'solid', rowStyle: 'solid', rowOpacity: 1, panel: 'none', panelPad: 0,
    highlight: 0, names: 'full', namesUpper: false, rankStyle: 'plain', winHead: 'text', logoTile: 'none', totalBox: 'none',
    ...columns(cols), ...rest,
  };
  const t = fitRows(base, end - p.y);
  const size = Math.max(18, Math.round(t.rowH * textScale));
  return flowColumns({ ...t, size, totalSize: p.totalSize ?? Math.round(size * 1.12), headerSize: p.headerSize ?? Math.max(16, Math.round(t.headerH * 0.52)) });
}

class Build {
  texts: Record<string, TextSlot> = {};
  logos: Record<string, LogoSlot> = {};
  table!: TableSlot;
  constructor(readonly f: Format, private textDefs: Map<string, TextDef>, private logoDefs: Map<string, LogoDef>) {}
  /** Chooses the value for this size: story, 4:5, 1:1. */
  pick<T>(story: T, portrait: T, square: T): T { return { story, portrait, square }[this.f]; }
  box(story: number[], portrait: number[], square: number[]): Box { const [x, y, w, h] = this.pick(story, portrait, square); return { x, y, w, h }; }
  text(id: string, name: string, text: string, s: Partial<TextSlot> & Box) { this.textDefs.set(id, { id, name, kind: 'text', text }); this.texts[id] = textSlot(s); }
  shape(id: string, name: string, s: Partial<TextSlot> & Box) { this.textDefs.set(id, { id, name, kind: 'shape' }); this.texts[id] = textSlot({ box: 'solid', boxColour: 'panel', ...s }); }
  result(id: string, name: string, rank: number, field: ResultField, s: Partial<TextSlot> & Box, pattern = '{value}', by: RankBy = 'rank') { this.textDefs.set(id, { id, name, kind: 'result', rank, field, pattern, ...(by !== 'rank' && { by }) }); this.texts[id] = textSlot(s); }
  logo(id: string, name: string, s: Partial<LogoSlot> & Box, rank?: number, by: RankBy = 'rank') { this.logoDefs.set(id, { id, name, ...(rank && { rank }), ...(by !== 'rank' && { by }) }); this.logos[id] = logoSlot(s); }
  /** "Powered by Espotz" at the bottom left, with the Espotz logo right below it. */
  credit(x: number, s: Partial<TextSlot>, at: { y?: number; w?: number } = {}) {
    const c = CREDIT[this.f], y = at.y ?? c.y;
    this.text('footer', 'Footer text', FOOT, { colour: 'footer', align: 'left', ...s, x, y, ...c.text, ...(at.w && { w: at.w }) });
    this.logoDefs.set('espotz', { id: 'espotz', name: 'Espotz logo', espotz: true });
    this.logos.espotz = logoSlot({ x, y: y + c.logo.down, w: c.logo.w, h: c.logo.h });
  }
  /** A space for the designer's own cut-out art. */
  picture(id: string, name: string, s: Partial<LogoSlot> & Box) { this.logoDefs.set(id, { id, name, picture: '' }); this.logos[id] = logoSlot({ bleed: true, ...s }); }
}

function arrange(draw: (b: Build) => void): Arrangement {
  const texts = new Map<string, TextDef>(), logos = new Map<string, LogoDef>();
  const layouts = {} as Record<Format, Layout>;
  for (const f of FORMATS) { const b = new Build(f, texts, logos); draw(b); layouts[f] = { texts: b.texts, logos: b.logos, table: b.table }; }
  return { texts: [...texts.values()], logos: [...logos.values()], layouts };
}

const TITLE = 'Final standings', CUP = 'Harbour Winter Cup 2026', STAGE = 'Grand finals', FOOT = 'Powered by Espotz';

const classic = () => arrange(b => {
  b.logo('org', 'Organizer logo', b.box([60, 60, 110, 110], [50, 44, 104, 104], [50, 40, 96, 96]));
  b.logo('game', 'Game logo', b.box([910, 60, 110, 110], [926, 44, 104, 104], [934, 40, 96, 96]));
  b.text('title', 'Title', TITLE, { ...b.box([90, 190, 900, 150], [180, 40, 720, 112], [190, 34, 700, 96]), size: b.pick(130, 96, 82) });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([90, 350, 900, 56], [180, 156, 720, 42], [190, 132, 700, 36]), size: b.pick(44, 34, 28), font: 'Rajdhani', colour: 'subtitle' });
  b.text('stage', 'Stage', STAGE, { ...b.box([290, 412, 500, 40], [290, 200, 500, 32], [290, 168, 500, 28]), size: b.pick(30, 26, 22), font: 'Rajdhani', colour: 'subtitle' });
  b.table = makeTable({ y: b.pick(490, 256, 212), end: b.pick(1730, 1270, 998), headerH: b.pick(52, 40, 34), gap: b.pick(10, 7, 5), rowOpacity: 0.88 },
    [{ key: 'rank', w: 100 }, { key: 'logo', w: 80 }, { key: 'team' }, { key: 'wins', w: 100 }, { key: 'finish', w: 100 }, { key: 'position', w: 100 }, { key: 'total', w: 140 }]);
  b.credit(50, { size: b.pick(28, 24, 21), font: 'Rajdhani' }, { w: 340 });
  b.logo('sponsor', 'Sponsor logo', b.box([430, 1812, 220, 56], [850, 1286, 180, 44], [850, 1016, 180, 44]));
});

/** Three stacked headings with a boxed middle line, and the table inside one frame. */
const framed = () => arrange(b => {
  b.logo('org', 'Organizer logo', b.box([70, 70, 140, 140], [56, 48, 124, 124], [48, 34, 104, 104]));
  b.logo('sponsor', 'Sponsor logo', b.box([870, 105, 150, 70], [884, 78, 140, 60], [898, 56, 130, 56]));
  b.text('tournament', 'Tournament name', CUP, { ...b.box([90, 236, 900, 120], [200, 46, 660, 92], [170, 28, 700, 72]), size: b.pick(100, 72, 56) });
  b.text('stage', 'Stage', `${STAGE} - Day 3`, { ...b.box([190, 372, 700, 106], [240, 148, 600, 74], [280, 106, 520, 52]), size: b.pick(72, 50, 36), box: 'solid', colour: 'accentText' });
  b.text('title', 'Title', 'Overall standings', { ...b.box([140, 494, 800, 96], [200, 232, 680, 70], [240, 164, 600, 46]), size: b.pick(82, 60, 40) });
  b.table = makeTable({ x: b.pick(80, 130, 150), w: b.pick(920, 820, 780), y: b.pick(628, 330, 232), end: b.pick(1770, 1240, 994), headerH: b.pick(60, 46, 38), gap: 0, rowStyle: 'line', panel: 'round', panelPad: b.pick(14, 12, 10), winHead: 'trophy', textScale: 0.48 },
    [{ key: 'rank', w: 64 }, { key: 'logo', w: 78 }, { key: 'team' }, { key: 'wins', w: 66 }, { key: 'matches', w: 96 }, { key: 'finish', w: 80, label: 'Fin. pts' }, { key: 'position', w: 80, label: 'Pos. pts' }, { key: 'total', w: 90, label: 'Total' }]);
  b.credit(b.pick(80, 130, 150), { size: b.pick(30, 24, 20), upper: false, font: 'Poppins' });
  b.text('social', 'Social handle', '@harbouresports', { ...b.box([560, 1826, 440, 50], [550, 1282, 400, 40], [560, 1024, 370, 34]), size: b.pick(34, 28, 24), align: 'right', colour: 'footer', upper: false, font: 'Poppins' });
});

/** Logo left, heading pushed to the right corner, table with coloured column blocks. */
const corner = () => arrange(b => {
  const m = b.pick(70, 75, 70), w = 1080 - m * 2;
  b.logo('org', 'Tournament logo', { ...b.box([0, 90, 230, 230], [0, 40, 140, 140], [0, 30, 110, 110]), x: m });
  b.text('title', 'Title', 'Overall standings', { ...b.box([0, 120, 640, 130], [0, 40, 640, 94], [0, 30, 600, 74]), x: 1080 - m - b.pick(640, 640, 600), size: b.pick(116, 92, 72), align: 'right', font: 'Bebas Neue' });
  b.text('stage', 'Stage', 'End of match 18', { ...b.box([0, 256, 560, 54], [0, 136, 560, 40], [0, 104, 520, 32]), x: 1080 - m - b.pick(560, 560, 520), size: b.pick(44, 34, 27), align: 'right', font: 'Saira Condensed', colour: 'subtitle' });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([0, 352, 940, 56], [0, 1284, 500, 40], [0, 1026, 520, 32]), x: m + b.pick(0, 236, 230), size: b.pick(44, 28, 23), align: b.pick<Align>('left', 'right', 'right'), font: 'Saira Condensed', colour: b.pick('subtitle' as const, 'footer', 'footer') });
  b.table = makeTable({ x: m, w, y: b.pick(440, 200, 156), end: b.pick(1780, 1262, 1006), headerH: b.pick(56, 42, 34), gap: b.pick(8, 6, 4), font: 'Saira Condensed', namesUpper: true, textScale: 0.62 },
    [{ key: 'rank', w: 105, tint: true }, { key: 'logo', w: 105 }, { key: 'team', tint: true, align: 'center' }, { key: 'wins', w: 100, label: 'WWCD' }, { key: 'finish', w: 110, label: 'Fin. pts' }, { key: 'position', w: 110, label: 'Pos. pts' }, { key: 'total', w: 120, label: 'Tot. pts' }]);
  b.credit(m, { size: b.pick(34, 25, 21), font: 'Saira Condensed' }, { w: b.pick(420, 225, 220) });
  b.logo('sponsor', 'Sponsor logo', { ...b.box([0, 1816, 200, 56], [0, 1280, 170, 46], [0, 1020, 150, 42]), x: 1080 - m - b.pick(200, 170, 150) });
});

/** A big winner banner on top, then two short lists side by side. */
const spotlight = () => arrange(b => {
  const hero = b.box([60, 350, 960, 560], [60, 206, 960, 410], [50, 142, 980, 322]);
  const pad = b.pick(56, 44, 34);
  b.shape('hero', 'Winner banner', { ...hero, box: 'solid', opacity: 0.86 });
  b.text('ghost', 'Big background word', '#One', { x: hero.x + 360, y: hero.y + b.pick(110, 40, 20), w: hero.w - 380, h: b.pick(340, 320, 270), size: b.pick(330, 310, 260), opacity: 0.14, align: 'right', font: 'Anton' });
  b.logo('org', 'Tournament logo', b.box([60, 90, 200, 200], [60, 36, 146, 146], [50, 22, 104, 104]));
  b.text('stage', 'Stage', STAGE, { ...b.box([420, 90, 330, 56], [470, 40, 280, 44], [500, 22, 260, 36]), size: b.pick(42, 34, 27), align: 'right', font: 'Krona One', colour: 'subtitle' });
  b.text('match', 'Match tag', 'After M10', { ...b.box([770, 90, 250, 56], [770, 40, 250, 44], [780, 22, 250, 36]), size: b.pick(34, 28, 24), font: 'Krona One', box: 'solid', colour: 'accentText' });
  b.text('title', 'Title', 'Overall standings', { ...b.box([320, 164, 700, 130], [320, 92, 700, 96], [330, 62, 700, 68]), size: b.pick(116, 88, 64), align: 'right' });
  b.logo('winnerLogo', 'Winner logo', { x: hero.x + pad, y: hero.y + pad, w: b.pick(240, 180, 140), h: b.pick(240, 180, 140) }, 1);
  b.result('winnerName', 'Winner name', 1, 'team', { x: hero.x + pad, y: hero.y + b.pick(316, 236, 184), w: 620, h: b.pick(100, 80, 62), size: b.pick(92, 74, 58), align: 'left' });
  b.text('winnerTag', 'Winner tag', '#1 overall', { x: hero.x + pad, y: hero.y + b.pick(438, 330, 258), w: b.pick(270, 230, 200), h: b.pick(62, 48, 40), size: b.pick(38, 30, 25), box: 'solid', colour: 'accentText' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { x: hero.x + hero.w - pad - 300, y: hero.y + b.pick(420, 322, 252), w: 300, h: b.pick(90, 64, 50), size: b.pick(76, 58, 44), align: 'right' }, '{value} points');
  b.table = makeTable({ x: b.pick(60, 60, 50), w: b.pick(960, 960, 980), y: b.pick(960, 640, 484), end: b.pick(1780, 1258, 1010), headerH: b.pick(46, 38, 32), gap: b.pick(8, 6, 4), split: 2, splitGap: 16, headerStyle: 'none', rowOpacity: 0.78, highlight: 1, names: 'tag', font: 'Krona One', textScale: b.pick(0.29, 0.34, 0.36), headerSize: b.pick(20, 18, 16) },
    [{ key: 'rank', w: 52 }, { key: 'logo', w: 60 }, { key: 'team' }, { key: 'wins', w: 44, label: 'W' }, { key: 'position', w: 60, label: 'PP' }, { key: 'finish', w: 60, label: 'FP' }, { key: 'total', w: 78, label: 'Pts' }]);
  b.logo('sponsor', 'Sponsor logo', b.box([330, 1822, 220, 56], [270, 1289, 190, 44], [230, 1029, 160, 38]));
  b.credit(b.pick(60, 60, 50), { size: b.pick(24, 18, 16), font: 'Krona One' }, { w: b.pick(250, 200, 170) });
  b.text('slogan', 'Slogan', 'Go beyond', { ...b.box([620, 1816, 400, 56], [620, 1284, 400, 44], [630, 1026, 400, 38]), size: b.pick(40, 32, 27), align: 'right', colour: 'footer' });
});

/** One huge heading, an arrow ribbon, every points column, and a coloured qualification zone. */
const zones = () => arrange(b => {
  b.logo('org', 'Tournament logo', b.box([60, 70, 260, 170], [50, 34, 200, 130], [40, 24, 150, 100]));
  b.text('broughtBy', 'Small label', 'Brought to you by', { ...b.box([760, 80, 260, 32], [790, 40, 240, 28], [800, 26, 240, 24]), size: b.pick(24, 22, 19), font: 'Poppins', colour: 'subtitle' });
  b.logo('sponsor', 'Main sponsor logo', b.box([790, 124, 200, 90], [810, 76, 200, 72], [830, 54, 180, 60]));
  b.text('title', 'Title', 'Overall standings', { ...b.box([60, 280, 960, 190], [110, 172, 860, 140], [210, 22, 580, 100]), size: b.pick(168, 134, 88) });
  b.text('stage', 'Ribbon', 'Super weekend standings, day 3', { ...b.box([110, 490, 860, 72], [170, 318, 740, 52], [180, 136, 720, 42]), size: b.pick(42, 32, 26), font: 'Poppins', box: 'arrow', colour: 'accentText' });
  b.table = makeTable({ x: b.pick(50, 70, 50), w: b.pick(980, 940, 980), y: b.pick(604, 394, 196), end: b.pick(1660, 1190, 966), headerH: b.pick(70, 54, 44), gap: 2, highlight: 6, winHead: 'drumstick', font: 'Saira Condensed', namesUpper: true, textScale: 0.6, headerSize: b.pick(24, 20, 17) },
    [{ key: 'rank', w: 76, label: 'Rank' }, { key: 'logo', w: 90, tint: true }, { key: 'team', label: 'Teams' }, { key: 'matches', w: 92, label: 'Matches played' }, { key: 'wins', w: 76 }, { key: 'finish', w: 92, label: 'Finishes' }, { key: 'position', w: 92, label: 'Position pts' }, { key: 'bonus', w: 76, label: 'Bonus pts' }, { key: 'total', w: 96, label: 'Total points' }]);
  b.text('next', 'Next match line', 'Action continues 31 August | 3:30 PM', { ...b.box([110, 1692, 860, 54], [170, 1206, 740, 42], [40, 976, 600, 36]), size: b.pick(38, 30, 25), font: 'Poppins', colour: 'footer', align: b.pick<Align>('center', 'center', 'left') });
  b.credit(b.pick(50, 50, 40), { size: b.pick(24, 24, 20), font: 'Poppins' }, { w: b.pick(184, 250, 300) });
  b.logo('partner1', 'Partner logo 1', b.box([250, 1776, 240, 76], [320, 1262, 200, 56], [690, 992, 160, 54]));
  b.logo('partner2', 'Partner logo 2', b.box([590, 1776, 240, 76], [560, 1262, 200, 56], [870, 992, 160, 54]));
});

/** Room for a big illustration on top and up to 24 teams in two lists. */
const twin = () => arrange(b => {
  b.logo('org', 'Organizer logo', b.box([50, 60, 110, 110], [40, 30, 90, 90], [40, 24, 80, 80]));
  b.logo('sponsor', 'Sponsor logo', b.box([190, 80, 180, 70], [150, 46, 150, 58], [140, 36, 130, 54]));
  b.logo('game', 'Game logo', b.box([920, 60, 110, 110], [950, 30, 90, 90], [960, 24, 80, 80]));
  b.logo('cup', 'Tournament logo', { ...b.box([400, 230, 280, 280], [430, 90, 220, 220], [300, 24, 84, 84]), visible: b.f !== 'square' });
  b.text('tagline', 'Handwritten line', 'Rise above all', { ...b.box([720, 400, 310, 90], [730, 240, 300, 80], [670, 36, 270, 56]), size: b.pick(52, 46, 36), font: 'Permanent Marker', colour: 'title', upper: false, rotate: -9, shadow: true });
  b.text('title', 'Title', 'Overall standings', { ...b.box([40, 560, 1000, 180], [60, 336, 960, 150], [60, 118, 960, 104]), size: b.pick(164, 140, 96), shadow: true });
  b.table = makeTable({ x: b.pick(30, 30, 30), w: 1020, y: b.pick(780, 510, 240), end: b.pick(1770, 1244, 998), headerH: b.pick(54, 40, 36), gap: b.pick(8, 6, 5), rows: 24, split: 2, splitGap: 16, emptyRows: true, rankStyle: 'zero', winHead: 'drumstick', font: 'Teko', namesUpper: true, rowStyle: 'round', textScale: 0.58, logoTile: 'square' },
    [{ key: 'rank', w: 60, tint: true }, { key: 'logo', w: 60 }, { key: 'team' }, { key: 'wins', w: 46 }, { key: 'position', w: 48, label: 'Pos' }, { key: 'finish', w: 48, label: 'Fin' }, { key: 'total', w: 62 }]);
  b.shape('bar', 'Bottom bar', { ...b.box([0, 1794, 1080, 126], [0, 1268, 1080, 82], [0, 1014, 1080, 66]), boxColour: 'accent' });
  b.credit(40, { size: b.pick(26, 19, 16), font: 'Krona One', colour: 'accentText' }, { y: b.pick(1808, 1277, 1021), w: b.pick(250, 200, 170) });
  b.text('slogan', 'Slogan', '#RiseAboveAll', { ...b.box([310, 1826, 360, 64], [260, 1285, 380, 48], [230, 1026, 390, 42]), size: b.pick(40, 32, 27), font: 'Krona One', colour: 'accentText' });
  b.text('social', 'Social handle', '@harbouresports', { ...b.box([690, 1826, 350, 64], [660, 1285, 380, 48], [640, 1026, 400, 42]), size: b.pick(34, 28, 23), font: 'Krona One', colour: 'accentText', align: 'right', upper: false });
});

/** Rounded rows, a clean logo banner, and total points in their own pill. */
const pills = () => arrange(b => {
  b.shape('banner', 'Logo banner', { ...b.box([60, 70, 960, 240], [50, 40, 980, 170], [50, 26, 980, 112]), box: 'round' });
  b.logo('org', 'Organizer logo', b.box([100, 110, 160, 160], [84, 66, 118, 118], [80, 40, 84, 84]));
  b.logo('game', 'Game logo', b.box([820, 110, 160, 160], [878, 66, 118, 118], [916, 40, 84, 84]));
  b.text('tournament', 'Tournament name', CUP, { ...b.box([290, 130, 500, 120], [240, 80, 600, 90], [200, 46, 680, 72]), size: b.pick(62, 56, 48), font: 'Poppins', colour: 'accentText', upper: false });
  b.text('title', 'Title', STAGE, { ...b.box([90, 344, 900, 120], [140, 222, 800, 88], [90, 146, 480, 58]), size: b.pick(112, 82, 54), font: 'Poppins', align: b.pick<Align>('center', 'center', 'left') });
  b.text('dates', 'Dates', '15, 16 and 20 December', { ...b.box([190, 466, 700, 50], [240, 308, 600, 38], [590, 152, 400, 46]), size: b.pick(38, 30, 26), font: 'Poppins', colour: 'subtitle', upper: false, align: b.pick<Align>('center', 'center', 'right') });
  b.table = makeTable({ x: b.pick(60, 60, 60), w: 960, y: b.pick(550, 366, 222), end: b.pick(1790, 1268, 1014), headerH: b.pick(62, 44, 38), gap: b.pick(8, 6, 4), headerStyle: 'pill', rowStyle: 'pill', highlight: 3, rankStyle: 'dot', logoTile: 'square', totalBox: 'pill', font: 'Poppins', textScale: 0.44 },
    [{ key: 'rank', w: 92, align: 'right', label: '' }, { key: 'logo', w: 84 }, { key: 'team' }, { key: 'matches', w: 104 }, { key: 'wins', w: 84 }, { key: 'position', w: 110, label: 'Place' }, { key: 'finish', w: 90, label: 'Elims' }, { key: 'total', w: 140 }]);
  b.credit(80, { size: b.pick(28, 23, 20), font: 'Poppins', upper: false });
});

/** Heading on a tilted plate, a second tilted tag, and a light results sheet. */
const tilt = () => arrange(b => {
  b.logo('org', 'Tournament logo', b.box([60, 70, 220, 150], [44, 32, 190, 120], [36, 24, 140, 92]));
  b.text('broughtBy', 'Small label', 'Presented by', { ...b.box([800, 76, 220, 32], [820, 34, 220, 28], [850, 22, 200, 24]), size: b.pick(24, 21, 18), font: 'Poppins', colour: 'subtitle' });
  b.logo('sponsor', 'Sponsor logo', b.box([810, 116, 200, 76], [830, 68, 200, 64], [870, 50, 160, 50]));
  b.text('title', 'Title', STAGE, { ...b.box([120, 270, 840, 170], [160, 166, 760, 122], [210, 32, 600, 92]), size: b.pick(120, 92, 66), font: 'Russo One', box: 'solid', colour: 'accentText', rotate: -3, lean: -10 });
  b.text('dates', 'Dates', '4 to 6 September', { ...b.box([200, 466, 520, 56], [250, 306, 460, 44], [230, 142, 440, 38]), size: b.pick(42, 34, 28), font: 'Poppins', colour: 'subtitle' });
  b.text('day', 'Day tag', 'Day 1', { ...b.box([780, 452, 230, 84], [820, 292, 200, 62], [840, 134, 180, 50]), size: b.pick(58, 44, 36), font: 'Russo One', box: 'solid', boxColour: 'headerBar', colour: 'headerText', rotate: -3, lean: -10 });
  b.table = makeTable({ x: b.pick(60, 50, 50), w: b.pick(960, 980, 980), y: b.pick(576, 378, 206), end: b.pick(1740, 1232, 994), headerH: b.pick(62, 46, 38), gap: 0, rowStyle: 'line', panel: 'round', panelPad: b.pick(12, 10, 8), rankStyle: 'dot', font: 'Saira Condensed', textScale: 0.54, totalSize: b.pick(46, 36, 30) },
    [{ key: 'rank', w: 76 }, { key: 'logo', w: 76 }, { key: 'team' }, { key: 'matches', w: 108 }, { key: 'wins', w: 92, label: 'WWCD' }, { key: 'position', w: 116, label: 'Placements' }, { key: 'finish', w: 106, label: 'Finishes' }, { key: 'total', w: 120 }]);
  b.shape('bar', 'Bottom bar', { ...b.box([60, 1790, 960, 118], [50, 1262, 980, 80], [50, 1010, 980, 62]), box: 'round' });
  b.credit(b.pick(90, 76, 74), { size: b.pick(27, 22, 19), font: 'Poppins', colour: 'rowText', upper: false }, { y: b.pick(1799, 1269, 1015), w: b.pick(260, 210, 190) });
  b.text('web', 'Website', 'harbouresports.example', { ...b.box([370, 1823, 320, 52], [310, 1282, 350, 40], [290, 1025, 350, 32]), size: b.pick(30, 25, 21), font: 'Poppins', colour: 'rowText', upper: false });
  b.text('social', 'Social handle', '@harbouresports', { ...b.box([710, 1823, 280, 52], [690, 1282, 314, 40], [670, 1025, 336, 32]), size: b.pick(30, 25, 21), font: 'Poppins', colour: 'rowText', upper: false, align: 'right' });
});

/** Top three on a podium, everyone else in the table below. */
const podium = () => arrange(b => {
  b.logo('org', 'Organizer logo', b.box([60, 70, 120, 120], [50, 34, 96, 96], [40, 22, 80, 80]));
  b.logo('sponsor', 'Sponsor logo', b.box([840, 96, 180, 66], [870, 54, 160, 56], [890, 34, 150, 54]));
  b.text('title', 'Title', TITLE, { ...b.box([200, 70, 620, 100], [170, 28, 680, 76], [150, 18, 720, 58]), size: b.pick(78, 64, 48), font: 'Archivo Black' });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([200, 176, 620, 44], [170, 104, 680, 34], [150, 76, 720, 28]), size: b.pick(34, 28, 23), font: 'Saira Condensed', colour: 'subtitle' });
  const base = b.pick(790, 510, 374);
  for (const [rank, x, w, h] of [[2, 60, 300, b.pick(230, 146, 98)], [1, 380, 320, b.pick(300, 190, 130)], [3, 720, 300, b.pick(190, 120, 80)]] as const) {
    const top = base - h, logo = b.pick(rank === 1 ? 200 : 160, rank === 1 ? 150 : 124, rank === 1 ? 104 : 90);
    const nameH = b.pick(56, 42, 32), ptsH = b.pick(66, 46, 34);
    b.shape(`step${rank}`, `Podium step ${rank}`, { x, y: top, w, h, boxColour: rank === 1 ? 'accent' : 'panel' });
    b.logo(`logo${rank}`, `Team logo, rank ${rank}`, { x: x + (w - logo) / 2, y: top - logo - b.pick(14, 8, 5), w: logo, h: logo }, rank);
    b.result(`name${rank}`, `Team name, rank ${rank}`, rank, 'team', { x: x + 12, y: top + b.pick(14, 8, 5), w: w - 24, h: nameH, size: b.pick(38, 32, 26), font: 'Saira Condensed', colour: rank === 1 ? 'accentText' : 'title' });
    b.result(`points${rank}`, `Points, rank ${rank}`, rank, 'total', { x: x + 12, y: top + b.pick(74, 52, 38), w: w - 24, h: ptsH, size: b.pick(66, 48, 35), font: 'Archivo Black', colour: rank === 1 ? 'accentText' : 'title' });
  }
  b.table = makeTable({ x: 60, w: 960, y: b.pick(840, 544, 398), end: b.pick(1770, 1264, 1012), startRank: 4, rows: 13, headerH: b.pick(50, 38, 32), gap: b.pick(8, 6, 4), headerStyle: 'none', rowStyle: 'slant', rankStyle: 'hash', font: 'Saira Condensed', textScale: 0.58, winHead: 'trophy' },
    [{ key: 'rank', w: 110 }, { key: 'logo', w: 80 }, { key: 'team' }, { key: 'total', w: 130 }, { key: 'wins', w: 100 }, { key: 'finish', w: 110, label: 'Finishes' }, { key: 'position', w: 110, label: 'Place' }]);
  b.credit(50, { size: b.pick(30, 25, 21), font: 'Saira Condensed' });
});

/** Heading runs up the left side, so the whole height is free for the table. */
const sidebar = () => arrange(b => {
  const strip = b.pick([40, 90, 190, 1740], [34, 60, 140, 1230], [28, 40, 104, 1000]);
  b.text('title', 'Side heading', 'Overall standings', { ...upright(strip[0], strip[1], strip[2], strip[3]), size: b.pick(200, 146, 106), font: 'Bungee', effect: 'glow', boxColour: 'headerBar' });
  const x = b.pick(262, 200, 154), w = 1080 - x - b.pick(50, 44, 40);
  b.logo('org', 'Tournament logo', { ...b.box([0, 90, 150, 150], [0, 50, 112, 112], [0, 34, 84, 84]), x });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([0, 98, 0, 76], [0, 54, 0, 58], [0, 36, 0, 44]), x: x + b.pick(174, 132, 100), w: w - b.pick(174, 132, 100), size: b.pick(62, 50, 38), align: 'left', font: 'Saira Condensed', colour: 'subtitle' });
  b.text('stage', 'Stage', STAGE, { ...b.box([0, 186, 300, 46], [0, 122, 240, 36], [0, 86, 200, 30]), x: x + b.pick(174, 132, 100), size: b.pick(34, 27, 22), font: 'Saira Condensed', box: 'pill', colour: 'accentText' });
  b.table = makeTable({ x, w, y: b.pick(290, 190, 138), end: b.pick(1740, 1232, 996), headerH: b.pick(46, 36, 30), gap: b.pick(10, 7, 5), headerStyle: 'none', rowStyle: 'round', rowOpacity: 0.9, highlight: 3, rankStyle: 'zero', font: 'Saira Condensed', textScale: 0.56 },
    [{ key: 'rank', w: 82 }, { key: 'logo', w: 80 }, { key: 'team' }, { key: 'wins', w: 76 }, { key: 'finish', w: 76 }, { key: 'position', w: 76 }, { key: 'total', w: 116 }]);
  b.logo('sponsor', 'Sponsor logo', { ...b.box([0, 1772, 200, 60], [0, 1250, 160, 48], [0, 1010, 140, 40]), x: 1080 - b.pick(250, 204, 180) });
  b.credit(x, { size: b.pick(30, 24, 20), font: 'Saira Condensed' }, { y: b.pick(1774, 1252, 1008) });
});

/** A cut-out picture stands on the left. The results sit in a narrow list beside it. */
// The picture stands behind the table but in front of the circle, and the winner plate covers its feet.
const sidePicture = (): Arrangement => ({ ...sidePictureLayers(), order: ['burst', 'hero', TABLE, 'plate'] });
const sidePictureLayers = () => arrange(b => {
  b.shape('burst', 'Circle behind picture', { ...b.box([20, 640, 520, 520], [10, 330, 480, 480], [10, 260, 420, 420]), box: 'circle', boxColour: 'accent', opacity: 0.9 });
  b.picture('hero', 'Front picture', b.box([-70, 420, 640, 1130], [-60, 210, 560, 900], [-50, 160, 480, 760]));
  b.logo('org', 'Organizer logo', b.box([60, 80, 130, 130], [44, 40, 104, 104], [36, 28, 86, 86]));
  b.text('title', 'Title', TITLE, { ...b.box([220, 76, 810, 150], [170, 34, 866, 120], [140, 22, 900, 90]), size: b.pick(150, 122, 92), font: 'Bebas Neue', align: 'right' });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([430, 236, 600, 48], [436, 160, 600, 38], [440, 116, 600, 30]), size: b.pick(40, 32, 26), font: 'Saira Condensed', colour: 'subtitle', align: 'right' });
  const x = b.pick(550, 500, 470), w = b.pick(480, 540, 570);
  b.table = makeTable({ x, w, y: b.pick(330, 226, 166), end: b.pick(1690, 1254, 1008), headerH: b.pick(46, 36, 32), gap: b.pick(8, 6, 4), font: 'Saira Condensed', namesUpper: true, rowStyle: 'slant', headerStyle: 'slant', rowOpacity: 0.94, highlight: 1, textScale: b.pick(0.44, 0.5, 0.56) },
    [{ key: 'rank', w: 80 }, { key: 'logo', w: b.pick(64, 60, 54) }, { key: 'team' }, { key: 'total', w: b.pick(96, 100, 100), label: 'Pts' }]);
  b.shape('plate', 'Winner plate', { ...b.box([50, 1560, 470, 180], [34, 1110, 440, 144], [28, 900, 420, 112]), box: 'solid', boxColour: 'headerBar' });
  b.text('winnerTag', 'Winner tag', 'Champions', { ...b.box([72, 1574, 426, 42], [54, 1120, 400, 34], [46, 906, 384, 28]), size: b.pick(34, 28, 23), align: 'left', font: 'Saira Condensed', colour: 'headerText' });
  b.result('winnerName', 'Winner name', 1, 'team', { ...b.box([72, 1618, 426, 72], [54, 1154, 400, 58], [46, 934, 384, 46]), size: b.pick(68, 56, 45), align: 'left', font: 'Bebas Neue', colour: 'headerText' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { ...b.box([72, 1692, 426, 38], [54, 1214, 400, 30], [46, 980, 384, 25]), size: b.pick(34, 27, 23), align: 'left', font: 'Saira Condensed', colour: 'headerText' }, '{value} points');
  b.logo('sponsor', 'Sponsor logo', b.box([830, 1790, 200, 64], [880, 1280, 160, 50], [900, 1024, 140, 40]));
  b.credit(b.pick(50, 34, 28), { size: b.pick(30, 24, 20), font: 'Saira Condensed' });
});

/** A torn-off ticket carries the heading, and its stub names the winner. */
const ticket = () => arrange(b => {
  const [x, y, w, h] = b.pick([50, 110, 980, 440], [44, 40, 992, 300], [36, 26, 1008, 216]);
  const stub = b.pick(690, 700, 720), pad = b.pick(74, 60, 48);
  b.shape('ticket', 'Ticket', { x, y, w, h, box: 'ticket', boxColour: 'panel' });
  b.shape('tear', 'Tear line', { x: x + stub, y: y + b.pick(28, 20, 14), w: 24, h: h - b.pick(56, 40, 28), box: 'dots', boxColour: 'rowText', opacity: 0.35 });
  b.logo('org', 'Organizer logo', { x: x + pad, y: y + b.pick(40, 26, 18), w: b.pick(100, 76, 56), h: b.pick(100, 76, 56) });
  b.text('tournament', 'Tournament name', CUP, { x: x + pad + b.pick(120, 92, 70), y: y + b.pick(62, 42, 28), w: stub - pad - b.pick(150, 120, 94), h: b.pick(56, 44, 36), size: b.pick(46, 38, 31), align: 'left', font: 'Saira Condensed', colour: 'rowText' });
  b.text('title', 'Title', TITLE, { x: x + pad, y: y + b.pick(162, 114, 82), w: stub - pad - 30, h: b.pick(150, 106, 76), size: b.pick(140, 104, 74), align: 'left', colour: 'rowText' });
  b.text('seat', 'Ticket details', 'Match 18  /  Lobby A  /  Grand finals', { x: x + pad, y: y + b.pick(336, 234, 168), w: stub - pad - 30, h: b.pick(46, 36, 28), size: b.pick(34, 27, 22), align: 'left', font: 'Roboto Condensed', colour: 'points' });
  const sx = x + stub + 36, sw = w - stub - 36 - b.pick(60, 50, 40), logo = b.pick(150, 110, 78);
  b.text('winnerTag', 'Stub label', 'Winner', { x: sx, y: y + b.pick(36, 22, 14), w: sw, h: b.pick(40, 32, 26), size: b.pick(32, 26, 22), font: 'Roboto Condensed', colour: 'rowText' });
  b.logo('winnerLogo', 'Winner logo', { x: sx + (sw - logo) / 2, y: y + b.pick(92, 62, 44), w: logo, h: logo }, 1);
  b.result('winnerName', 'Winner name', 1, 'team', { x: sx, y: y + b.pick(262, 184, 130), w: sw, h: b.pick(54, 40, 30), size: b.pick(46, 36, 28), colour: 'rowText' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { x: sx, y: y + b.pick(330, 232, 166), w: sw, h: b.pick(58, 44, 34), size: b.pick(52, 40, 31), colour: 'points' }, '{value} pts');
  b.table = makeTable({ x: x + 14, w: w - 28, y: b.pick(604, 372, 268), end: b.pick(1772, 1262, 1012), headerH: b.pick(56, 42, 34), gap: 0, rowStyle: 'line', headerStyle: 'round', panel: 'round', panelPad: b.pick(14, 12, 10), font: 'Roboto Condensed', namesUpper: true, textScale: 0.46 },
    [{ key: 'rank', w: 76 }, { key: 'logo', w: 76 }, { key: 'team' }, { key: 'matches', w: 104 }, { key: 'wins', w: 86 }, { key: 'finish', w: 86 }, { key: 'position', w: 86 }, { key: 'total', w: 120 }]);
  b.credit(b.pick(64, 58, 50), { size: b.pick(30, 25, 20), font: 'Roboto Condensed' });
  b.logo('sponsor', 'Sponsor logo', b.box([830, 1806, 190, 62], [870, 1286, 160, 46], [900, 1032, 130, 34]));
});

/** A newspaper front page: masthead, a headline about the winner, then the full results in two columns. */
const frontPage = () => arrange(b => {
  const m = b.pick(60, 48, 40), w = 1080 - m * 2;
  b.text('tournament', 'Paper name', 'The Harbour Herald', { ...b.box([0, 90, 0, 140], [0, 34, 0, 108], [0, 22, 0, 78]), x: m, w, size: b.pick(116, 98, 74), font: 'Abril Fatface', upper: false });
  b.shape('rule1', 'Line above date', { ...b.box([0, 240, 0, 6], [0, 150, 0, 6], [0, 106, 0, 6]), x: m, w, boxColour: 'accent' });
  b.text('stage', 'Edition line', 'Grand finals edition', { ...b.box([0, 256, 460, 40], [0, 164, 460, 32], [0, 118, 460, 26]), x: m, size: b.pick(30, 25, 21), align: 'left', font: 'Roboto Condensed', colour: 'subtitle' });
  b.text('dates', 'Date', '20 December', { ...b.box([0, 256, 460, 40], [0, 164, 460, 32], [0, 118, 460, 26]), x: 1080 - m - 460, size: b.pick(30, 25, 21), align: 'right', font: 'Roboto Condensed', colour: 'subtitle' });
  b.shape('rule2', 'Line below date', { ...b.box([0, 308, 0, 6], [0, 204, 0, 6], [0, 150, 0, 6]), x: m, w, boxColour: 'accent' });
  b.result('winnerName', 'Winner name', 1, 'team', { ...b.box([0, 340, 0, 170], [0, 224, 0, 130], [0, 164, 0, 92]), x: m, w, size: b.pick(170, 128, 90), font: 'Anton' });
  b.text('title', 'Headline', 'Take the title in the final circle', { ...b.box([0, 520, 0, 76], [0, 360, 0, 58], [0, 260, 0, 42]), x: m, w, size: b.pick(66, 52, 38), font: 'Abril Fatface', colour: 'subtitle', upper: false });
  const boxY = b.pick(630, 440, 316), boxH = b.pick(180, 126, 92), third = Math.floor((w - 32) / 3), lh = b.pick(110, 76, 56);
  ([['finish', 'Most finish points'], ['wins', 'Most wins'], ['position', 'Best placement']] as const).forEach(([by, label], i) => {
    const x = m + i * (third + 16);
    b.shape(`${by}Box`, `${label} box`, { x, y: boxY, w: third, h: boxH, box: 'outline', boxColour: 'accent' });
    b.logo(`${by}Logo`, `${label} logo`, { x: x + 14, y: boxY + (boxH - lh) / 2, w: lh, h: lh }, 1, by);
    const tx = x + lh + 26, tw = third - lh - 38;
    b.text(`${by}Label`, `${label} label`, label, { x: tx, y: boxY + b.pick(26, 18, 11), w: tw, h: b.pick(34, 26, 21), size: b.pick(27, 22, 18), align: 'left', font: 'Roboto Condensed', colour: 'subtitle', upper: false });
    b.result(`${by}Team`, `${label} team`, 1, 'team', { x: tx, y: boxY + b.pick(66, 46, 34), w: tw, h: b.pick(44, 34, 26), size: b.pick(38, 30, 24), align: 'left', font: 'Roboto Condensed' }, '{value}', by);
    b.result(`${by}Number`, `${label} number`, 1, by, { x: tx, y: boxY + b.pick(114, 82, 61), w: tw, h: b.pick(40, 28, 22), size: b.pick(38, 28, 22), align: 'left', colour: 'title' }, '{value}', by);
  });
  b.table = makeTable({ x: m, w, y: b.pick(860, 598, 432), end: b.pick(1764, 1266, 1012), headerH: b.pick(46, 36, 32), gap: 0, split: 2, splitGap: 36, rowStyle: 'line', headerStyle: 'solid', font: 'Roboto Condensed', textScale: b.pick(0.32, 0.36, 0.4), headerSize: b.pick(20, 18, 17) },
    [{ key: 'rank', w: 46 }, { key: 'logo', w: 56 }, { key: 'team' }, { key: 'finish', w: 50, label: 'FP' }, { key: 'position', w: 50, label: 'PP' }, { key: 'total', w: 68, label: 'Pts' }]);
  b.logo('org', 'Organizer logo', { ...b.box([0, 1796, 70, 70], [0, 1282, 48, 48], [0, 1026, 40, 40]), x: m });
  b.credit(m + b.pick(90, 64, 54), { size: b.pick(28, 24, 20), font: 'Roboto Condensed', upper: false });
  b.logo('sponsor', 'Sponsor logo', { ...b.box([0, 1800, 200, 62], [0, 1284, 160, 46], [0, 1026, 140, 40]), x: 1080 - m - b.pick(200, 160, 140) });
});

/** Tiles of different sizes: heading, champion, most finishes and most wins, with the table underneath. */
const tiles = () => arrange(b => {
  const m = b.pick(40, 36, 30), g = b.pick(18, 14, 12), w = 1080 - m * 2;
  const top = b.pick(80, 36, 24), h1 = b.pick(230, 150, 100);
  b.shape('titleTile', 'Heading tile', { x: m, y: top, w: Math.round(w * 0.68), h: h1, boxColour: 'accent' });
  b.text('title', 'Title', TITLE, { x: m + 28, y: top + b.pick(34, 22, 14), w: Math.round(w * 0.68) - 56, h: b.pick(100, 66, 44), size: b.pick(62, 46, 33), font: 'Press Start 2P', align: 'left', colour: 'accentText' });
  b.text('tournament', 'Tournament name', CUP, { x: m + 28, y: top + b.pick(148, 96, 62), w: Math.round(w * 0.68) - 56, h: b.pick(50, 36, 26), size: b.pick(42, 32, 25), font: 'Rajdhani', align: 'left', colour: 'accentText' });
  const lx = m + Math.round(w * 0.68) + g, lw = 1080 - m - lx;
  b.shape('logoTile', 'Logo tile', { x: lx, y: top, w: lw, h: h1 });
  const ls = b.pick(130, 100, 72);
  b.logo('org', 'Organizer logo', { x: lx + lw / 2 - ls - 8, y: top + (h1 - ls) / 2, w: ls, h: ls });
  b.logo('game', 'Game logo', { x: lx + lw / 2 + 8, y: top + (h1 - ls) / 2, w: ls, h: ls });

  const y2 = top + h1 + g, big = b.pick(300, 200, 116), half = (big - g) / 2, square = b.f === 'square';
  const cw = square ? Math.round(w * 0.4) : Math.round(w * 0.52), cl = b.pick(170, 124, 84);
  b.shape('champion', 'Champion tile', { x: m, y: y2, w: cw, h: big });
  b.logo('winnerLogo', 'Winner logo', { x: m + 20, y: y2 + (big - cl) / 2, w: cl, h: cl }, 1);
  const cx = m + cl + 40, ctw = cw - cl - 60, mid = y2 + big / 2;
  b.text('winnerTag', 'Champion label', 'Champions', { x: cx, y: mid - b.pick(88, 68, 46), w: ctw, h: b.pick(34, 28, 22), size: b.pick(30, 25, 20), font: 'Rajdhani', align: 'left', colour: 'rowText' });
  b.result('winnerName', 'Winner name', 1, 'team', { x: cx, y: mid - b.pick(46, 34, 20), w: ctw, h: b.pick(70, 52, 34), size: b.pick(60, 46, 32), align: 'left', colour: 'rowText' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { x: cx, y: mid + b.pick(34, 26, 18), w: ctw, h: b.pick(50, 38, 26), size: b.pick(44, 34, 24), font: 'Rajdhani', align: 'left', colour: 'points' }, '{value} points');
  ([['finish', 'Most finishes', '{value} pts'], ['wins', 'Most wins', '{value} wins']] as const).forEach(([by, label, pattern], i) => {
    const tw = square ? Math.floor((w - cw - g * 2) / 2) : w - cw - g, th = square ? big : half;
    const x = m + cw + g + (square ? i * (tw + g) : 0), y = y2 + (square ? 0 : i * (half + g)), s = b.pick(92, 62, 52);
    b.shape(`${by}Tile`, `${label} tile`, { x, y, w: tw, h: th, boxColour: 'headerBar' });
    b.logo(`${by}Logo`, `${label} logo`, { x: x + 14, y: y + (th - s) / 2, w: s, h: s }, 1, by);
    const tx = x + s + 28, room = tw - s - 42, c = y + th / 2;
    b.text(`${by}Label`, `${label} label`, label, { x: tx, y: c - b.pick(56, 40, 44), w: room, h: b.pick(32, 25, 24), size: b.pick(28, 23, 20), font: 'Rajdhani', align: 'left', colour: 'headerText' });
    b.result(`${by}Team`, `${label} team`, 1, 'team', { x: tx, y: c - b.pick(22, 14, 16), w: room, h: b.pick(44, 32, 32), size: b.pick(38, 29, 28), align: 'left', colour: 'headerText' }, '{value}', by);
    b.result(`${by}Number`, `${label} number`, 1, by, { x: tx, y: c + b.pick(24, 19, 20), w: room, h: b.pick(32, 22, 24), size: b.pick(28, 21, 21), font: 'Rajdhani', align: 'left', colour: 'headerText' }, pattern, by);
  });
  b.table = makeTable({ x: m, w, y: y2 + big + g, end: b.pick(1780, 1276, 1020), headerH: b.pick(54, 42, 36), gap: b.pick(6, 5, 4), highlight: 1, namesUpper: true, totalBox: 'solid', textScale: 0.58 },
    [{ key: 'rank', w: 80 }, { key: 'logo', w: 76 }, { key: 'team' }, { key: 'matches', w: 104 }, { key: 'wins', w: 88 }, { key: 'finish', w: 88 }, { key: 'position', w: 88 }, { key: 'total', w: 124 }]);
  b.credit(m, { size: b.pick(32, 26, 21), font: 'Rajdhani' });
  b.logo('sponsor', 'Sponsor logo', { ...b.box([0, 1808, 200, 62], [0, 1290, 160, 44], [0, 1030, 140, 34]), x: 1080 - m - b.pick(200, 160, 140) });
});

/** Every row is a bar as long as the team's points, and the heading is at the bottom. */
const race = () => arrange(b => {
  const m = b.pick(56, 48, 40), w = 1080 - m * 2;
  b.logo('org', 'Organizer logo', { ...b.box([0, 80, 110, 110], [0, 34, 80, 80], [0, 22, 64, 64]), x: m });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([0, 84, 640, 56], [0, 38, 640, 42], [0, 24, 640, 34]), x: m + b.pick(132, 98, 80), size: b.pick(48, 37, 30), align: 'left', font: 'Archivo Black', upper: false });
  b.text('stage', 'Stage', STAGE, { ...b.box([0, 144, 640, 40], [0, 82, 640, 30], [0, 60, 640, 25]), x: m + b.pick(132, 98, 80), size: b.pick(34, 27, 22), align: 'left', font: 'Roboto Condensed', colour: 'subtitle', upper: false });
  b.logo('sponsor', 'Sponsor logo', { ...b.box([0, 100, 200, 70], [0, 48, 160, 54], [0, 32, 140, 46]), x: 1080 - m - b.pick(200, 160, 140) });
  b.table = makeTable({ x: m, w, y: b.pick(236, 134, 100), end: b.pick(1396, 1028, 832), headerH: 0, gap: b.pick(10, 7, 5), rowStyle: 'solid', rowOpacity: 0.55, meter: true, highlight: 1, font: 'Roboto Condensed', textScale: 0.56, totalSize: b.pick(52, 42, 34) },
    [{ key: 'rank', w: 74 }, { key: 'logo', w: 76 }, { key: 'team' }, { key: 'total', w: 130, align: 'right' }]);
  b.text('title', 'Title', 'Overall', { ...b.box([0, 1424, 0, 178], [0, 1038, 0, 118], [0, 838, 560, 92]), x: m, ...(b.f !== 'square' && { w }), size: b.pick(212, 144, 100), align: 'left', font: 'Archivo Black' });
  b.text('title2', 'Title, second line', 'Standings', { ...b.box([0, 1610, 0, 178], [0, 1160, 0, 112], [0, 926, 560, 92]), x: m, ...(b.f !== 'square' && { w }), size: b.pick(180, 128, 84), align: 'left', font: 'Archivo Black', effect: 'hollow' });
  b.credit(m, { size: b.pick(30, 24, 21), font: 'Roboto Condensed', upper: false });
});

/** Rows step sideways to make one long diagonal, matching a leaning title. */
const stairs = () => arrange(b => {
  const m = b.pick(40, 36, 32), w = 1080 - m * 2;
  b.text('title', 'Title', 'Overall standings', { ...b.box([0, 90, 800, 170], [0, 34, 820, 130], [0, 22, 800, 92]), x: m + 20, size: b.pick(158, 128, 92), align: 'left', font: 'Bebas Neue', lean: -14 });
  b.text('stage', 'Stage', STAGE, { ...b.box([0, 268, 380, 60], [0, 168, 320, 46], [0, 118, 280, 36]), x: m + b.pick(10, 8, 6), size: b.pick(44, 34, 27), font: 'Saira Condensed', box: 'slant', colour: 'accentText' });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([0, 270, 540, 56], [0, 170, 560, 42], [0, 119, 560, 34]), x: m + b.pick(410, 348, 304), size: b.pick(42, 33, 27), align: 'left', font: 'Saira Condensed', colour: 'subtitle' });
  b.logo('org', 'Tournament logo', { ...b.box([0, 90, 150, 150], [0, 36, 124, 124], [0, 24, 96, 96]), x: 1080 - m - b.pick(150, 124, 96) });
  const t = makeTable({ x: m, w, y: b.pick(380, 240, 172), end: b.pick(1770, 1262, 1012), headerH: b.pick(50, 40, 34), gap: b.pick(12, 9, 7), rowStyle: 'slant', headerStyle: 'none', font: 'Saira Condensed', namesUpper: true, highlight: 1, rankStyle: 'zero', textScale: 0.5 },
    [{ key: 'rank', w: 84 }, { key: 'logo', w: 60 }, { key: 'team' }, ...b.pick<ColSpec[]>([], [{ key: 'finish', w: 58 }, { key: 'position', w: 58 }], [{ key: 'wins', w: 52, label: 'W' }, { key: 'finish', w: 58 }, { key: 'position', w: 58 }]), { key: 'total', w: 104 }]);
  // The step matches the slanted ends of the rows, so their edges join into one line.
  b.table = flowColumns({ ...t, stagger: -Math.round(((t.rowH + t.gap) * Math.min(t.rowH * 0.42, 40)) / t.rowH) });
  b.logo('sponsor', 'Sponsor logo', { ...b.box([0, 1800, 200, 64], [0, 1286, 160, 46], [0, 1030, 140, 36]), x: 1080 - m - b.pick(200, 160, 140) });
  b.credit(m + 10, { size: b.pick(32, 26, 21), font: 'Saira Condensed' });
});

/** The winner stands on a plate between the two lists, with the other standout teams below. */
const centre = () => arrange(b => {
  const top = b.pick(424, 216, 158), end = b.pick(1716, 1236, 990), x = b.pick(44, 40, 36), w = 1080 - x * 2, gap = b.pick(388, 388, 396);
  const hx = 540 - gap / 2 + 14, hw = gap - 28, mid = (size: number) => ({ x: 540 - size / 2, w: size, h: size });
  b.logo('org', 'Organizer logo', b.box([56, 84, 130, 130], [44, 40, 116, 116], [40, 26, 92, 92]));
  b.logo('game', 'Game logo', b.box([894, 84, 130, 130], [920, 40, 116, 116], [948, 26, 92, 92]));
  b.text('tournament', 'Tournament name', CUP, { ...b.box([206, 100, 668, 60], [180, 36, 720, 44], [150, 22, 780, 34]), size: b.pick(50, 38, 30), font: 'Saira Condensed', colour: 'subtitle' });
  b.text('title', 'Title', TITLE, { ...b.box([170, 236, 740, 120], [180, 86, 720, 92], [150, 60, 780, 74]), size: b.pick(88, 84, 70), font: 'Bungee', effect: 'echo', boxColour: 'headerBar' });
  b.shape('plate', 'Winner plate', { x: hx, y: top, w: hw, h: end - top });
  const disc = b.pick(330, 316, 268), dy = top + b.pick(54, 24, 14), logo = Math.round(disc * 0.62);
  b.shape('disc', 'Circle behind logo', { ...mid(disc), y: dy, box: 'circle', boxColour: 'accent' });
  b.logo('winnerLogo', 'Winner logo', { ...mid(logo), y: dy + (disc - logo) / 2 }, 1);
  let y = dy + disc + b.pick(34, 18, 10);
  const line = (h: number, space: number) => { const at = { x: hx + 16, w: hw - 32, y, h }; y += h + space; return at; };
  b.text('winnerTag', 'Winner tag', 'Champions', { ...line(b.pick(58, 46, 38), b.pick(20, 12, 8)), size: b.pick(38, 31, 26), font: 'Saira Condensed', box: 'arrow', colour: 'accentText' });
  b.result('winnerName', 'Winner name', 1, 'team', { ...line(b.pick(86, 72, 58), b.pick(6, 2, 0)), size: b.pick(76, 66, 54), font: 'Anton', colour: 'rowText' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { ...line(b.pick(64, 50, 40), 0), size: b.pick(50, 40, 33), font: 'Saira Condensed', colour: 'rowText' }, '{value} points');
  const h = b.pick(54, 44, 36), small = b.pick(42, 34, 28), pair = h + small, space = b.pick(44, 26, 16);
  y = end - pair * 3 - space * 2 - b.pick(44, 26, 16);
  b.shape('rule', 'Line', { x: hx + 40, y: y - b.pick(40, 22, 14), w: hw - 80, h: 6, boxColour: 'accent' });
  for (const [id, name, by, field, words] of [['finishes', 'Most finishes', 'finish', 'finish', '{value} finish points'], ['wins', 'Most wins', 'wins', 'wins', '{value} wins'], ['placement', 'Best placement', 'position', 'position', '{value} placement points']] as const) {
    b.result(`${id}Team`, `${name}: team`, 1, 'team', { ...line(h, 0), size: b.pick(46, 38, 31), font: 'Anton', colour: 'rowText' }, '{value}', by);
    b.result(`${id}Value`, `${name}: number`, 1, field, { ...line(small, space), size: b.pick(34, 28, 24), font: 'Saira Condensed', colour: 'rowText' }, words, by);
  }
  b.table = makeTable({ x, w, y: top, end, headerH: b.pick(48, 38, 32), gap: b.pick(8, 6, 4), split: 2, splitGap: gap, names: 'tag', namesUpper: true, highlight: 1, font: 'Saira Condensed', textScale: b.pick(0.32, 0.4, 0.44), totalSize: b.pick(56, 48, 42), headerSize: b.pick(26, 22, 19) },
    [{ key: 'rank', w: 52 }, { key: 'logo', w: 74 }, { key: 'team' }, { key: 'total', w: 86, label: 'Pts' }]);
  b.credit(b.pick(56, 44, 40), { size: b.pick(34, 27, 22), font: 'Saira Condensed' });
  b.logo('sponsor', 'Sponsor logo', b.box([824, 1800, 200, 64], [876, 1278, 160, 48], [900, 1024, 140, 36]));
});

/** A cricket ground scoreboard: the figures come first, on number plates, and the heading is on the board underneath. */
const scoreboard = () => arrange(b => {
  const logo = b.pick(100, 80, 60), top = b.pick(50, 32, 20);
  b.logo('org', 'Organizer logo', { x: 50, y: top, w: logo, h: logo });
  b.logo('game', 'Game logo', { x: 1030 - logo, y: top, w: logo, h: logo });
  b.shape('head', 'Name board', { ...b.box([170, 46, 740, 112], [150, 26, 780, 90], [120, 14, 840, 72]), box: 'round' });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([180, 56, 720, 52], [160, 34, 760, 42], [130, 20, 820, 34]), size: b.pick(44, 36, 30), font: 'Oswald' });
  b.text('stage', 'Stage', STAGE, { ...b.box([180, 114, 720, 36], [160, 80, 760, 30], [130, 56, 820, 24]), size: b.pick(30, 24, 20), font: 'Oswald', colour: 'subtitle' });
  b.table = makeTable({ x: 60, w: 960, y: b.pick(196, 142, 100), end: b.pick(1316, 926, 774), headerH: b.pick(52, 40, 32), gap: b.pick(8, 5, 4), panel: 'solid', panelPad: b.pick(16, 12, 10), font: 'Oswald', namesUpper: true, textScale: 0.52 },
    [{ key: 'rank', w: 84, tint: true }, { key: 'logo', w: 80 }, { key: 'team' }, { key: 'wins', w: 90, tint: true }, { key: 'finish', w: 100, tint: true }, { key: 'position', w: 100, tint: true }, { key: 'total', w: 130, tint: true }]);
  const y = b.pick(1360, 954, 798), h = b.pick(410, 302, 208);
  b.shape('board', 'Heading board', { x: 44, y, w: 992, h });
  b.text('title', 'Title', TITLE, { x: 74, y: y + b.pick(24, 14, 8), w: 932, h: b.pick(180, 128, 82), size: b.pick(120, 98, 68), font: 'Alfa Slab One' });
  b.shape('rule', 'Line on the board', { x: 74, y: y + b.pick(218, 150, 94), w: 932, h: b.pick(6, 5, 4), boxColour: 'accent' });
  const ly = y + b.pick(250, 170, 106), ls = b.pick(130, 108, 88);
  b.logo('winnerLogo', 'Winner logo', { x: 74, y: ly, w: ls, h: ls }, 1);
  const tx = 74 + ls + 26;
  b.text('winnerTag', 'Winner label', 'Leading the table', { x: tx, y: ly + b.pick(6, 4, 2), w: 500, h: b.pick(40, 32, 26), size: b.pick(30, 25, 21), align: 'left', font: 'Oswald', colour: 'subtitle' });
  b.result('winnerName', 'Winner name', 1, 'team', { x: tx, y: ly + b.pick(52, 42, 32), w: 740 - tx, h: b.pick(72, 60, 52), size: b.pick(60, 50, 42), align: 'left', font: 'Oswald' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { x: 766, y: ly + b.pick(4, 2, 0), w: 240, h: b.pick(122, 104, 86), size: b.pick(100, 84, 68), font: 'Alfa Slab One', box: 'solid', colour: 'accentText' });
  b.credit(50, { size: b.pick(30, 24, 20), font: 'Oswald' });
  b.logo('sponsor', 'Sponsor logo', b.box([840, 1826, 190, 60], [870, 1286, 160, 46], [900, 1028, 140, 38]));
});

/** A wrestling fight bill: the top two face each other, and everyone else is listed below. */
const faceOff = () => arrange(b => {
  const logo = b.pick(100, 80, 64), top = b.pick(60, 34, 24);
  b.logo('org', 'Organizer logo', { x: 50, y: top, w: logo, h: logo });
  b.logo('sponsor', 'Sponsor logo', { ...b.box([0, 80, 160, 60], [0, 48, 140, 52], [0, 36, 124, 42]), x: 1030 - b.pick(160, 140, 124) });
  b.shape('head', 'Heading plate', { ...b.box([200, 48, 680, 220], [190, 20, 700, 164], [180, 12, 710, 134]), box: 'round' });
  b.text('title', 'Title', TITLE, { ...b.box([220, 58, 640, 104], [200, 28, 680, 78], [190, 18, 690, 64]), size: b.pick(72, 58, 46), font: 'Bowlby One' });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([190, 172, 700, 46], [190, 110, 700, 34], [190, 86, 700, 28]), size: b.pick(40, 30, 25), font: 'Barlow Condensed', colour: 'subtitle' });
  b.text('stage', 'Stage', STAGE, { ...b.box([290, 224, 500, 34], [290, 148, 500, 28], [290, 116, 500, 24]), size: b.pick(30, 25, 21), font: 'Barlow Condensed', colour: 'subtitle' });
  const y = b.pick(288, 190, 150), h = b.pick(712, 508, 412), ls = b.pick(340, 270, 212);
  for (const [rank, x, box, ink, words] of [[1, 36, 'accent', 'accentText', 'Champions'], [2, 550, 'headerBar', 'headerText', 'Runners up']] as const) {
    b.shape(`side${rank}`, `Side, rank ${rank}`, { x, y, w: 494, h, boxColour: box });
    b.text(`tag${rank}`, `Label, rank ${rank}`, words, { x: x + 20, y: y + b.pick(24, 16, 10), w: 454, h: b.pick(48, 36, 30), size: b.pick(40, 30, 25), font: 'Barlow Condensed', colour: ink });
    b.logo(`logo${rank}`, `Team logo, rank ${rank}`, { x: x + (494 - ls) / 2, y: y + b.pick(100, 64, 46), w: ls, h: ls }, rank);
    b.result(`name${rank}`, `Team name, rank ${rank}`, rank, 'team', { x: x + 20, y: y + b.pick(466, 346, 266), w: 454, h: b.pick(92, 62, 52), size: b.pick(66, 50, 42), font: 'Barlow Condensed', colour: ink });
    b.result(`points${rank}`, `Points, rank ${rank}`, rank, 'total', { x: x + 20, y: y + b.pick(570, 414, 322), w: 454, h: b.pick(116, 78, 72), size: b.pick(110, 76, 68), font: 'Bowlby One', colour: ink });
  }
  const d = b.pick(128, 104, 88), dy = y + b.pick(100, 64, 46) + ls / 2 - d / 2;
  b.shape('disc', 'Circle behind vs', { x: 540 - d / 2, y: dy, w: d, h: d, box: 'circle', boxColour: 'panel' });
  b.text('versus', 'Versus', 'vs', { x: 540 - d / 2 + 14, y: dy + 14, w: d - 28, h: d - 28, size: b.pick(62, 50, 42), font: 'Bowlby One' });
  b.table = makeTable({ x: 36, w: 1008, y: b.pick(1032, 726, 586), end: b.pick(1766, 1258, 1006), startRank: 3, rows: 14, split: 2, splitGap: 20, headerH: b.pick(46, 36, 30), gap: b.pick(9, 6, 4), highlight: 0, font: 'Barlow Condensed', namesUpper: true, textScale: b.pick(0.42, 0.48, 0.56) },
    [{ key: 'rank', w: 56 }, { key: 'logo', w: 66 }, { key: 'team' }, { key: 'finish', w: 58, label: 'FP' }, { key: 'total', w: 84, label: 'Pts' }]);
  b.credit(36, { size: b.pick(32, 25, 21), font: 'Barlow Condensed' });
});

/** A painted cinema hoarding: a huge cut-out fills the top, the title crosses it and the winner gets the star billing. */
// The picture is at the very back, so the floor and title band cover its feet whatever its shape.
const hoarding = (): Arrangement => ({ ...hoardingLayers(), order: ['hero', 'floor', 'band', TABLE] });
const hoardingLayers = () => arrange(b => {
  const band = b.pick([990, 196], [600, 142], [430, 112]);
  b.picture('hero', 'Star picture', b.box([40, 140, 1000, 980], [140, 100, 800, 640], [220, 78, 640, 454]));
  b.logo('org', 'Organizer logo', b.box([44, 44, 120, 120], [40, 34, 96, 96], [40, 24, 76, 76]));
  b.logo('sponsor', 'Sponsor logo', b.box([866, 72, 170, 64], [880, 54, 160, 56], [894, 38, 146, 48]));
  b.shape('floor', 'Results backdrop', { x: 0, y: band[0] + band[1] - 20, w: 1080, h: b.pick(1920, 1350, 1080) - band[0] - band[1] + 20 });
  b.shape('band', 'Title band', { x: 22, y: band[0], w: 1036, h: band[1], boxColour: 'accent', rotate: -3 });
  b.text('title', 'Title', TITLE, { x: 50, y: band[0] + b.pick(20, 14, 10), w: 980, h: band[1] - b.pick(40, 28, 20), size: b.pick(150, 116, 92), font: 'Staatliches', colour: 'accentText', rotate: -3 });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([200, 76, 640, 56], [180, 58, 660, 46], [150, 42, 720, 40]), size: b.pick(34, 28, 24), font: 'Righteous', box: 'pill', colour: 'rowText', boxColour: 'panel' });
  const y = b.pick(1220, 770, 564), h = b.pick(76, 56, 44);
  b.text('winnerTag', 'Star label', 'Starring', { x: 44, y: y + b.pick(14, 10, 7), w: 190, h: h - b.pick(28, 20, 14), size: b.pick(36, 28, 23), align: 'left', font: 'Righteous', colour: 'points' });
  b.result('winnerName', 'Winner name', 1, 'team', { x: 250, y, w: 560, h, size: b.pick(66, 50, 40), align: 'left', font: 'Staatliches', colour: 'rowText' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { x: 826, y: y + b.pick(8, 6, 4), w: 210, h: h - b.pick(16, 12, 8), size: b.pick(48, 36, 30), align: 'right', font: 'Staatliches', colour: 'points' }, '{value} pts');
  b.table = makeTable({ x: 44, w: 992, y: b.pick(1322, 846, 618), end: b.pick(1766, 1256, 1008), headerH: b.pick(40, 32, 28), gap: b.pick(6, 5, 4), split: 2, splitGap: 24, rowStyle: 'line', headerStyle: 'line', highlight: 1, font: 'Barlow Condensed', namesUpper: true, textScale: b.pick(0.6, 0.62, 0.64) },
    [{ key: 'rank', w: 54 }, { key: 'logo', w: 62 }, { key: 'team' }, { key: 'finish', w: 56, label: 'FP' }, { key: 'total', w: 76, label: 'Pts' }]);
  b.credit(44, { size: b.pick(30, 24, 20), font: 'Barlow Condensed', colour: 'rowText' });
});

/** An instant photo print: the picture stays clear, and everything is written on one plain card below it. */
const snapshot = () => arrange(b => {
  const y = b.pick(640, 330, 148), m = b.pick(76, 68, 60), w = 1080 - m * 2;
  b.shape('card', 'Results card', { x: m - 40, y, w: w + 80, h: b.pick(1920, 1350, 1080) - y, box: 'round' });
  const logo = b.pick(110, 76, 66);
  b.logo('org', 'Organizer logo', { x: 1080 - m - logo, y: y + b.pick(44, 24, 14), w: logo, h: logo });
  b.text('title', 'Title', TITLE, { x: m, y: y + b.pick(44, 22, 12), w: w - logo - 24, h: b.pick(112, 80, 62), size: b.pick(88, 66, 50), align: 'left', font: 'Playfair Display', colour: 'rowText', upper: false });
  b.text('tournament', 'Tournament name', CUP, { x: m, y: y + b.pick(170, 108, 78), w: b.pick(560, 540, 560), h: b.pick(44, 32, 28), size: b.pick(34, 27, 23), align: 'left', font: 'Barlow Condensed', colour: 'points', upper: false });
  b.text('stage', 'Stage', STAGE, { x: 1080 - m - 340, y: y + b.pick(170, 108, 78), w: 340, h: b.pick(44, 32, 28), size: b.pick(34, 27, 23), align: 'right', font: 'Barlow Condensed', colour: 'rowText', upper: false });
  b.table = makeTable({ x: m, w, y: y + b.pick(240, 152, 114), end: b.pick(1768, 1256, 1008), headerH: b.pick(42, 34, 28), gap: 0, rowStyle: 'line', headerStyle: 'line', highlight: 1, font: 'Barlow Condensed', textScale: 0.6 },
    [{ key: 'rank', w: 70 }, { key: 'logo', w: 76 }, { key: 'team' }, { key: 'wins', w: 96 }, { key: 'finish', w: 100, label: 'Finishes' }, { key: 'position', w: 100, label: 'Place' }, { key: 'total', w: 110 }]);
  b.credit(m, { size: b.pick(30, 24, 20), font: 'Barlow Condensed', colour: 'rowText', upper: false });
  b.logo('sponsor', 'Sponsor logo', { ...b.box([0, 1816, 190, 62], [0, 1284, 160, 46], [0, 1028, 140, 36]), x: 1080 - m - b.pick(190, 160, 140) });
});

/** A metro route map: each list is a line, the places are its stops, and there is room for 24 teams. */
const routeMap = () => arrange(b => {
  const sign = b.pick([56, 320], [32, 208], [20, 158]);
  b.shape('sign', 'Station sign', { x: 44, y: sign[0], w: 992, h: sign[1], box: 'round', boxColour: 'headerBar' });
  b.text('title', 'Title', TITLE, { ...b.box([80, 90, 920, 146], [80, 46, 920, 100], [80, 26, 920, 80]), size: b.pick(122, 92, 72), font: 'Oswald', colour: 'headerText' });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([80, 244, 920, 52], [80, 150, 920, 40], [80, 110, 920, 32]), size: b.pick(44, 34, 28), font: 'Barlow Condensed', colour: 'headerText' });
  b.text('stage', 'Stage', STAGE, { ...b.box([290, 308, 500, 40], [290, 194, 500, 30], [290, 144, 500, 24]), size: b.pick(32, 25, 20), font: 'Barlow Condensed', colour: 'headerText' });
  const y = b.pick(400, 256, 190), h = b.pick(164, 112, 86), ls = h - b.pick(36, 24, 16);
  b.shape('plate', 'Winner plate', { x: 44, y, w: 992, h, box: 'pill' });
  b.logo('winnerLogo', 'Winner logo', { x: 100, y: y + (h - ls) / 2, w: ls, h: ls }, 1);
  b.text('winnerTag', 'Winner label', 'Last stop: champions', { x: 120 + ls, y: y + b.pick(22, 12, 8), w: 620 - ls, h: b.pick(40, 30, 24), size: b.pick(32, 25, 21), align: 'left', font: 'Barlow Condensed', colour: 'points' });
  b.result('winnerName', 'Winner name', 1, 'team', { x: 120 + ls, y: y + b.pick(68, 46, 34), w: 620 - ls, h: b.pick(76, 54, 44), size: b.pick(64, 50, 40), align: 'left', font: 'Oswald', colour: 'rowText' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { x: 750, y: y + b.pick(36, 20, 14), w: 236, h: h - b.pick(72, 40, 28), size: b.pick(84, 64, 50), align: 'right', font: 'Oswald', colour: 'points' });
  const ty = b.pick(650, 426, 330), rank = 56, gap = 40, pitch = (992 - gap) / 2 + gap, dot = b.pick(64, 46, 40);
  b.table = makeTable({ x: 44, w: 992, y: ty, end: b.pick(1764, 1256, 1006), rows: 24, split: 2, splitGap: gap, emptyRows: true, headerH: 0, gap: 0, rowStyle: 'line', panel: 'solid', panelPad: b.pick(6, 4, 3), highlight: 1, font: 'Barlow Condensed', namesUpper: true, textScale: b.pick(0.46, 0.54, 0.6) },
    [{ key: 'rank', w: rank, tint: true }, { key: 'logo', w: 66 }, { key: 'team' }, { key: 'total', w: 86 }]);
  // A ring on top of each line marks where it starts.
  for (const [i, name] of [[0, 'Left line start'], [1, 'Right line start']] as const) b.shape(`stop${i + 1}`, name, { x: 44 + i * pitch + (rank - dot) / 2, y: ty - dot - b.pick(6, 4, 3), w: dot, h: dot, box: 'circle', boxColour: 'accent' });
  b.credit(44, { size: b.pick(30, 24, 20), font: 'Barlow Condensed' });
  b.logo('org', 'Organizer logo', b.box([784, 1808, 90, 90], [820, 1276, 62, 62], [860, 1020, 52, 52]));
  b.logo('sponsor', 'Sponsor logo', b.box([886, 1820, 150, 64], [894, 1280, 142, 52], [924, 1026, 116, 40]));
});

/** A shop bill lying on the picture: a narrow paper list that ends in the champion's total. */
const bill = () => arrange(b => {
  const x = 36, w = b.pick(766, 786, 802), inner = w - 68, height = b.pick(1920, 1350, 1080);
  const y = b.pick(44, 24, 16);
  b.shape('paper', 'Bill paper', { x, y, w, h: height - y });
  const at = (top: number, h: number) => ({ x: x + 34, y: top, w: inner, h });
  b.text('title', 'Title', TITLE, { ...at(b.pick(86, 44, 28), b.pick(120, 86, 66)), size: b.pick(84, 66, 52), font: 'Chakra Petch', colour: 'rowText' });
  b.text('tournament', 'Tournament name', CUP, { ...at(b.pick(214, 134, 96), b.pick(46, 36, 30)), size: b.pick(38, 30, 25), font: 'Barlow Condensed', colour: 'rowText' });
  b.text('stage', 'Stage', STAGE, { ...at(b.pick(264, 172, 126), b.pick(38, 30, 24)), size: b.pick(32, 26, 21), font: 'Barlow Condensed', colour: 'points' });
  b.shape('tear1', 'Dashed line, top', { ...at(b.pick(318, 208, 154), 22), box: 'dots', boxColour: 'rowText', opacity: 0.35 });
  b.table = makeTable({ x: x + 24, w: w - 48, y: b.pick(354, 236, 180), end: b.pick(1556, 1128, 900), headerH: b.pick(44, 34, 28), gap: b.pick(4, 3, 2), rowStyle: 'none', headerStyle: 'line', highlight: 1, rankStyle: 'zero', font: 'Chakra Petch', namesUpper: true, textScale: b.pick(0.42, 0.48, 0.54) },
    [{ key: 'rank', w: 68 }, { key: 'logo', w: 70 }, { key: 'team' }, { key: 'wins', w: 66, label: 'W' }, { key: 'finish', w: 72, label: 'FP' }, { key: 'total', w: 100, label: 'Pts' }]);
  const foot = b.pick(1576, 1142, 910);
  b.shape('tear2', 'Dashed line, bottom', { ...at(foot, 22), box: 'dots', boxColour: 'rowText', opacity: 0.35 });
  b.text('winnerTag', 'Total label', 'Champions', { x: x + 34, y: foot + b.pick(46, 32, 24), w: 420, h: b.pick(40, 30, 24), size: b.pick(34, 27, 22), align: 'left', font: 'Barlow Condensed', colour: 'points' });
  b.result('winnerName', 'Winner name', 1, 'team', { x: x + 34, y: foot + b.pick(94, 66, 50), w: inner - 270, h: b.pick(86, 60, 48), size: b.pick(54, 46, 40), align: 'left', font: 'Chakra Petch', colour: 'rowText' });
  b.result('winnerPoints', 'Winner points', 1, 'total', { x: x + w - 34 - 250, y: foot + b.pick(40, 28, 22), w: 250, h: b.pick(140, 100, 80), size: b.pick(124, 92, 74), align: 'right', font: 'Chakra Petch', colour: 'rowText' });
  b.credit(x + 34, { size: b.pick(30, 24, 20), font: 'Barlow Condensed', colour: 'rowText' });
  const cx = (x + w + 1080) / 2, d = b.pick(230, 210, 196), sy = b.pick(360, 236, 180), ls = Math.round(d * 0.64);
  b.shape('stamp', 'Winner stamp', { x: cx - d / 2, y: sy, w: d, h: d, box: 'circle', boxColour: 'accent' });
  b.logo('winnerLogo', 'Winner logo', { x: cx - ls / 2, y: sy + (d - ls) / 2, w: ls, h: ls }, 1);
  const os = b.pick(140, 120, 100);
  b.logo('org', 'Organizer logo', { x: cx - os / 2, y: b.pick(90, 54, 36), w: os, h: os });
  b.logo('sponsor', 'Sponsor logo', { x: cx - b.pick(100, 90, 85), y: b.pick(1810, 1264, 1014), w: b.pick(200, 180, 170), h: b.pick(70, 56, 46) });
});

export const LAYOUTS = {
  classic: { name: 'Classic', about: 'Centred heading, one list', make: classic },
  framed: { name: 'Framed', about: 'Stacked headings, table in a frame', make: framed },
  corner: { name: 'Corner', about: 'Heading on the right, coloured columns', make: corner },
  spotlight: { name: 'Winner spotlight', about: 'Winner banner, two short lists', make: spotlight },
  podium: { name: 'Podium', about: 'Top three on steps, the rest below', make: podium },
  zones: { name: 'Qualifying zone', about: 'Huge heading, every column, top six coloured', make: zones },
  twin: { name: 'Two lists', about: 'Space for a big picture, up to 24 teams', make: twin },
  pills: { name: 'Pills', about: 'Rounded rows, points in pills', make: pills },
  sidebar: { name: 'Side heading', about: 'Heading runs up the left edge', make: sidebar },
  sidePicture: { name: 'Side picture', about: 'Your cut-out art beside a narrow list', make: sidePicture },
  ticket: { name: 'Ticket', about: 'Heading on a ticket, winner on the stub', make: ticket },
  frontPage: { name: 'Front page', about: 'Newspaper headline about the winner', make: frontPage },
  tiles: { name: 'Stat tiles', about: 'Champion, most finishes and most wins', make: tiles },
  centre: { name: 'Centre stage', about: 'Winner in the middle, teams on both sides', make: centre },
  race: { name: 'Points race', about: 'Bars show how far apart the teams are', make: race },
  stairs: { name: 'Diagonal', about: 'Rows step sideways into one long slope', make: stairs },
  tilt: { name: 'Tilted', about: 'Slanted heading plate, light table', make: tilt },
  scoreboard: { name: 'Scoreboard', about: 'Table on top, heading on a board below', make: scoreboard },
  faceOff: { name: 'Face off', about: 'Top two face to face, the rest below', make: faceOff },
  hoarding: { name: 'Film poster', about: 'Very big picture, winner gets star billing', make: hoarding },
  snapshot: { name: 'Photo card', about: 'One plain card, your picture stays clear', make: snapshot },
  routeMap: { name: 'Route map', about: 'Two metro lines with room for 24', make: routeMap },
  bill: { name: 'Shop bill', about: "Narrow paper list ending in the winner's total", make: bill },
} satisfies Record<string, { name: string; about: string; make: () => Arrangement }>;
export type LayoutId = keyof typeof LAYOUTS;
export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];

