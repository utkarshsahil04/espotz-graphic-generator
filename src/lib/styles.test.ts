import { describe, expect, it } from 'vitest';
import { checkTemplate, contrast } from './checks';
import { LAYOUTS, type LayoutId } from './layouts';
import { seedTemplates } from './samples';
import {
  COLOUR_GROUPS, FONT_LOOKS, LOOKS, LOOK_GROUPS, SCHEMES, STRENGTH, TABLE_STYLES, applyBackdrop, applyFontLook, applyLook, applyScheme, applyTableStyle,
  isFontLook, isLook, isScheme, isTableStyle, schemeColours, surpriseLook, treatColour, type ArtColour,
} from './styles';
import { BACKDROPS, FORMATS, stackOf, type BackdropKind, type Template } from './template';

const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];
const KINDS = Object.keys(BACKDROPS) as BackdropKind[];
const on = (layout: LayoutId): Template => {
  const t = { ...seedTemplates()[0], ...LAYOUTS[layout].make() };
  return { ...t, logos: t.logos.map(d => (d.picture === '' ? { ...d, picture: 'asset:art' } : d)) };
};
/** A busy picture: light in some places and dark in others. */
const art: ArtColour = (_, b) => (b.y % 300 > 150 ? '#f2e6c8' : '#101018');
/** Errors, and words that are hard to read on their boxes or rows. */
const problems = (t: Template) => checkTemplate(t).map(c => c.message);
/** Nothing moves: every box, row and column stays where it was. */
const places = (t: Template) => [stackOf(t), FORMATS.map(f => {
  const { texts, logos, table: x } = t.layouts[f];
  return [Object.entries(texts).map(([id, s]) => [id, s.x, s.y, s.w, s.h, s.size]), logos, [x.x, x.y, x.w, x.rowH, x.gap, x.rows, x.split, x.startRank, x.order, x.columns]];
})];

describe('the choices', () => {
  it('has plenty of each, with different names', () => {
    for (const [list, least] of [[LOOKS, 18], [SCHEMES, 26], [FONT_LOOKS, 16], [TABLE_STYLES, 12]] as const) {
      expect(list.length).toBeGreaterThanOrEqual(least);
      expect(new Set(list.map(x => x.name)).size).toBe(list.length);
    }
    for (const g of LOOK_GROUPS) expect(LOOKS.filter(l => l.group === g).length, g).toBeGreaterThan(2);
    for (const g of COLOUR_GROUPS) expect(SCHEMES.filter(s => s.group === g).length, g).toBeGreaterThan(2);
  });
  it('gives looks that differ in more than colour', () => {
    const shapes = LOOKS.map(l => JSON.stringify([l.fonts.name, l.table.row, l.table.header, l.table.panel, l.table.totalBox, l.table.meter, l.box, l.effect, l.backdrop.kind]));
    expect(new Set(shapes).size).toBe(LOOKS.length);
    for (const f of FONT_LOOKS) expect(['Monoton', 'Press Start 2P']).not.toContain(f.body);
  });
});

describe.each(LAYOUT_IDS)('styles on %s', layout => {
  const t = on(layout);
  it('takes every ready-made look, with and without a picture, and nothing moves', () => {
    for (const l of LOOKS) for (const picture of [art, undefined]) {
      const worn = applyLook(t, l, picture);
      expect(problems(worn), l.name).toEqual([]);
      expect(places(worn), l.name).toEqual(places(t));
      expect(isLook(worn, l), l.name).toBe(true);
    }
  });
  it('takes every colour set, font look, table style and background', () => {
    for (const s of SCHEMES) { const next = applyScheme(t, s, art); expect(problems(next), s.name).toEqual([]); expect(isScheme(next, s)).toBe(true); }
    for (const l of FONT_LOOKS) { const next = applyFontLook(applyScheme(t, SCHEMES[0]), l); expect(problems(next), l.name).toEqual([]); expect(places(next)).toEqual(places(t)); expect(isFontLook(next, l), l.name).toBe(true); }
    TABLE_STYLES.forEach((s, i) => {
      const next = applyTableStyle(applyScheme(t, SCHEMES[i]), s);
      expect(problems(next), s.name).toEqual([]);
      expect(places(next), s.name).toEqual(places(t));
      expect(isTableStyle(next, s), s.name).toBe(true);
    });
    for (const kind of KINDS) expect(problems(applyBackdrop(applyScheme(t, SCHEMES[0]), { kind, strength: STRENGTH[kind] }, art)), kind).toEqual([]);
  });
  it('survives random mixes', () => {
    let seed = LAYOUT_IDS.indexOf(layout) + 1;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) { const l = surpriseLook(random); expect(problems(applyLook(t, l, art)), l.name).toEqual([]); }
  });
});

describe('background treatments', () => {
  const colours = schemeColours(SCHEMES[0]), box = { x: 100, y: 1700, w: 400, h: 100 };
  it('change the colour that words are checked against', () => {
    expect(treatColour('#ffffff', { kind: 'darken', strength: 1 }, colours, 'story', box)).toBe('#262626');
    expect(treatColour('#000000', { kind: 'lighten', strength: 1 }, colours, 'story', box)).toBe('#d9d9d9');
    expect(treatColour('#ff0000', { kind: 'mono', strength: 1 }, colours, 'story', box)).toBe('#363636');
    expect(treatColour('#ffffff', { kind: 'none', strength: 1 }, colours, 'story', box)).toBe('#ffffff');
    // A fade at the bottom leaves the top alone.
    expect(treatColour('#ffffff', { kind: 'bottom', strength: 1 }, colours, 'story', { ...box, y: 50 })).toBe('#ffffff');
    expect(contrast(treatColour('#ffffff', { kind: 'bottom', strength: 1 }, colours, 'story', box), '#ffffff')).toBeGreaterThan(4.5);
  });
  it('are used when words get their colours', () => {
    const t = on('classic'), bright: ArtColour = () => '#ffffff';
    const plain = applyScheme(t, SCHEMES[0], bright), dark = applyBackdrop(applyScheme(t, SCHEMES[0]), { kind: 'darken', strength: 0.9 }, bright);
    expect(plain.layouts.story.texts.title.colour).not.toBe('title');
    expect(dark.layouts.story.texts.title.colour).toBe('title');
  });
});
