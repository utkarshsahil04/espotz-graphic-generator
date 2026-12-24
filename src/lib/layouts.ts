import { COLUMN_KEYS, FORMATS, fitRows, flowColumns, logoSlot, textSlot, type Align, type Arrangement, type Box, type Column, type ColumnKey, type Format, type Layout, type LogoDef, type LogoSlot, type ResultField, type TableSlot, type TextDef, type TextSlot } from './template';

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
  result(id: string, name: string, rank: number, field: ResultField, s: Partial<TextSlot> & Box, pattern = '{value}') { this.textDefs.set(id, { id, name, kind: 'result', rank, field, pattern }); this.texts[id] = textSlot(s); }
  logo(id: string, name: string, s: Partial<LogoSlot> & Box, rank?: number) { this.logoDefs.set(id, { id, name, ...(rank && { rank }) }); this.logos[id] = logoSlot(s); }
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
  b.text('footer', 'Footer text', FOOT, { ...b.box([290, 1766, 500, 36], [50, 1292, 500, 32], [50, 1024, 500, 30]), size: b.pick(24, 22, 20), font: 'Rajdhani', colour: 'footer', align: b.pick<Align>('center', 'left', 'left') });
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
  b.text('social', 'Social handle', '@harbouresports', { ...b.box([80, 1826, 440, 50], [130, 1282, 400, 40], [150, 1024, 370, 34]), size: b.pick(34, 28, 24), align: 'left', colour: 'footer', upper: false, font: 'Poppins' });
  b.text('footer', 'Footer text', FOOT, { ...b.box([560, 1826, 440, 50], [550, 1282, 400, 40], [560, 1024, 370, 34]), size: b.pick(30, 24, 20), align: 'right', colour: 'footer', upper: false, font: 'Poppins' });
});

/** Logo left, heading pushed to the right corner, table with coloured column blocks. */
const corner = () => arrange(b => {
  const m = b.pick(70, 75, 70), w = 1080 - m * 2;
  b.logo('org', 'Tournament logo', { ...b.box([0, 90, 230, 230], [0, 40, 140, 140], [0, 30, 110, 110]), x: m });
  b.text('title', 'Title', 'Overall standings', { ...b.box([0, 120, 640, 130], [0, 40, 640, 94], [0, 30, 600, 74]), x: 1080 - m - b.pick(640, 640, 600), size: b.pick(116, 92, 72), align: 'right', font: 'Bebas Neue' });
  b.text('stage', 'Stage', 'End of match 18', { ...b.box([0, 256, 560, 54], [0, 136, 560, 40], [0, 104, 520, 32]), x: 1080 - m - b.pick(560, 560, 520), size: b.pick(44, 34, 27), align: 'right', font: 'Saira Condensed', colour: 'subtitle' });
  b.text('tournament', 'Tournament name', CUP, { ...b.box([0, 352, 940, 56], [0, 1284, 620, 40], [0, 1026, 600, 32]), x: m, size: b.pick(44, 28, 23), align: 'left', font: 'Saira Condensed', colour: b.pick('subtitle' as const, 'footer', 'footer') });
  b.table = makeTable({ x: m, w, y: b.pick(440, 200, 156), end: b.pick(1780, 1262, 1006), headerH: b.pick(56, 42, 34), gap: b.pick(8, 6, 4), font: 'Saira Condensed', namesUpper: true, textScale: 0.62 },
    [{ key: 'rank', w: 105, tint: true }, { key: 'logo', w: 105 }, { key: 'team', tint: true, align: 'center' }, { key: 'wins', w: 100, label: 'WWCD' }, { key: 'finish', w: 110, label: 'Fin. pts' }, { key: 'position', w: 110, label: 'Pos. pts' }, { key: 'total', w: 120, label: 'Tot. pts' }]);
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
  b.logo('sponsor', 'Sponsor logo', b.box([60, 1816, 220, 56], [60, 1284, 190, 44], [50, 1026, 160, 38]));
  b.text('footer', 'Footer text', 'Go beyond', { ...b.box([620, 1816, 400, 56], [620, 1284, 400, 44], [630, 1026, 400, 38]), size: b.pick(40, 32, 27), align: 'right', colour: 'footer' });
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
  b.text('next', 'Next match line', 'Action continues 31 August | 3:30 PM', { ...b.box([110, 1692, 860, 54], [170, 1206, 740, 42], [40, 1000, 600, 40]), size: b.pick(38, 30, 25), font: 'Poppins', colour: 'footer', align: b.pick<Align>('center', 'center', 'left') });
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
  b.shape('bar', 'Bottom bar', { ...b.box([0, 1820, 1080, 100], [0, 1274, 1080, 76], [0, 1022, 1080, 58]), boxColour: 'accent' });
  b.text('footer', 'Footer text', '#RiseAboveAll', { ...b.box([40, 1838, 480, 64], [40, 1288, 460, 48], [40, 1030, 440, 42]), size: b.pick(40, 32, 27), font: 'Krona One', colour: 'accentText', align: 'left' });
  b.text('social', 'Social handle', '@harbouresports', { ...b.box([560, 1838, 480, 64], [580, 1288, 460, 48], [600, 1030, 440, 42]), size: b.pick(34, 28, 23), font: 'Krona One', colour: 'accentText', align: 'right', upper: false });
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
  b.text('footer', 'Footer text', FOOT, { ...b.box([240, 1826, 600, 44], [290, 1290, 500, 34], [290, 1030, 500, 30]), size: b.pick(28, 23, 20), font: 'Poppins', colour: 'footer', upper: false });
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
  b.shape('bar', 'Bottom bar', { ...b.box([60, 1796, 960, 76], [50, 1272, 980, 56], [50, 1022, 980, 44]), box: 'round' });
  b.text('web', 'Website', 'harbouresports.example', { ...b.box([90, 1808, 430, 52], [80, 1280, 430, 40], [80, 1028, 430, 32]), size: b.pick(30, 25, 21), font: 'Poppins', colour: 'rowText', upper: false, align: 'left' });
  b.text('social', 'Social handle', '@harbouresports', { ...b.box([560, 1808, 430, 52], [570, 1280, 430, 40], [570, 1028, 430, 32]), size: b.pick(30, 25, 21), font: 'Poppins', colour: 'rowText', upper: false, align: 'right' });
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
  b.text('footer', 'Footer text', FOOT, { ...b.box([290, 1812, 500, 44], [290, 1288, 500, 36], [290, 1030, 500, 30]), size: b.pick(30, 25, 21), font: 'Saira Condensed', colour: 'footer' });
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
  tilt: { name: 'Tilted', about: 'Slanted heading plate, light table', make: tilt },
} satisfies Record<string, { name: string; about: string; make: () => Arrangement }>;
export type LayoutId = keyof typeof LAYOUTS;
export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];

