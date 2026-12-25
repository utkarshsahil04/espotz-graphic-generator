import { describe, expect, it } from 'vitest';
import { asAuto, autoFit, carry, cropWindow, detach, focusOf, follow, layoutErrors, mainFor, startLayout, wholePlace } from './autosize';
import { checkSourceSize } from './files';
import { LAYOUTS, LAYOUT_IDS } from './layouts';
import { newTemplate } from './samples';
import { CREDIT, FORMATS, TABLE, placeLayer, setSplit, flowColumns, type Format, type Layout, type Template } from './template';

const design = (layout = LAYOUT_IDS[0], main: Format = 'portrait'): Template => {
  const t = newTemplate('t', 'You', layout);
  return { ...t, auto: { ...t.auto!, main } };
};
const edit = (t: Template, f: Format, change: (l: Layout) => Layout): Template => ({ ...t, layouts: { ...t.layouts, [f]: change(t.layouts[f]) } });
const moveTitle = (dy: number) => (l: Layout) => placeLayer(l, 'title', { ...l.texts.title, y: l.texts.title.y + dy }, 'portrait');

describe('fitting one picture', () => {
  it('picks the closest size', () => {
    expect(mainFor(1080, 1920)).toBe('story');
    expect(mainFor(1000, 1250)).toBe('portrait');
    expect(mainFor(2000, 2000)).toBe('square');
    expect(mainFor(1920, 1080)).toBe('square');
  });
  it('crops when most survives and extends otherwise', () => {
    expect(autoFit(1080, 1350, 'square').mode).toBe('crop');
    expect(autoFit(1080, 1920, 'portrait').mode).toBe('crop');
    expect(autoFit(1920, 1080, 'story').mode).toBe('extend');
    expect(autoFit(1080, 1920, 'square').mode).toBe('extend');
  });
  it('keeps the crop inside the picture and the whole picture on the poster', () => {
    const c = cropWindow(2000, 1000, { mode: 'crop', x: 1, y: 0.5 }, 'square');
    expect(c).toEqual({ x: 1000, y: 0, w: 1000, h: 1000 });
    const p = wholePlace(1920, 1080, { mode: 'extend', x: 0.5, y: 1 }, 'story');
    expect(p).toEqual({ x: 0, y: 1920 - 608, w: 1080, h: 608 });
  });
  it('looks where the detail is', () => {
    const cols = 40, rows = 20, px = new Uint8ClampedArray(cols * rows * 4);
    for (let y = 0; y < rows; y++) for (let x = 30; x < 38; x++) px.fill((x + y) % 2 ? 255 : 0, (y * cols + x) * 4, (y * cols + x) * 4 + 3);
    expect(focusOf(px, cols, rows, 'square', 2000, 1000).x).toBeGreaterThan(0.65);
    expect(focusOf(new Uint8ClampedArray(cols * rows * 4), cols, rows, 'square', 2000, 1000)).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe('older designs and uploads', () => {
  it('refuses only pictures that would look blurry', () => {
    expect(checkSourceSize(1920, 1080)).toBeNull();
    expect(checkSourceSize(600, 3000)).toBeNull();
    expect(checkSourceSize(599, 3000)).toContain('blurry');
  });
  it('keeps every background a design already had', () => {
    const plain = { ...design(), auto: undefined, art: { story: 'a', portrait: null, square: 'c' } };
    expect(asAuto(plain)).toEqual({ main: 'portrait', source: null, fits: {}, ownArt: ['story', 'square'], ownLayout: [] });
    expect(asAuto({ ...plain, formats: ['story', 'square'] }).main).toBe('story');
  });
});

describe('layers that follow', () => {
  it('repeats a move, scaled for the height, and never adds up', () => {
    const before = design();
    const a1 = carry(before, edit(before, 'portrait', moveTitle(8)), 'portrait');
    const a2 = carry(before, edit(a1, 'portrait', moveTitle(2)), 'portrait');
    const direct = carry(before, edit(before, 'portrait', moveTitle(10)), 'portrait');
    expect(a2).toEqual(direct);
    expect(direct.layouts.story.texts.title.y - before.layouts.story.texts.title.y).toBe(Math.round((10 * 1920) / 1350));
    expect(direct.layouts.square.texts.title.y).toBeGreaterThan(before.layouts.square.texts.title.y);
  });
  it('leaves everything else exactly as it was', () => {
    const before = design();
    const after = carry(before, edit(before, 'portrait', l => ({ ...l, texts: { ...l.texts, title: { ...l.texts.title, colour: 'accent' } } })), 'portrait');
    for (const f of ['story', 'square'] as const) {
      expect(after.layouts[f].texts.title).toEqual({ ...before.layouts[f].texts.title, colour: 'accent' });
      expect(JSON.stringify(after.layouts[f].table)).toBe(JSON.stringify(before.layouts[f].table));
      expect(after.layouts[f].texts.stage).toBe(before.layouts[f].texts.stage);
    }
  });
  it('does not touch a size arranged by hand, or a design without auto', () => {
    const before = detach(design(), 'story');
    expect(before.auto!.ownLayout).toEqual(['story']);
    expect(detach(before, 'portrait')).toBe(before);
    const after = carry(before, edit(before, 'portrait', moveTitle(10)), 'portrait');
    expect(after.layouts.story).toBe(before.layouts.story);
    const plain = { ...design(), auto: undefined };
    const moved = edit(plain, 'portrait', moveTitle(10));
    expect(carry(plain, moved, 'portrait')).toBe(moved);
    expect(follow(plain, 'story')).toBe(plain);
  });
  it('keeps layers added by the edit and drops deleted ones', () => {
    const before = design();
    const drop = (l: Layout) => ({ ...l, texts: Object.fromEntries(Object.entries(l.texts).filter(([k]) => k !== 'stage')) });
    let after: Template = { ...before, texts: before.texts.filter(d => d.id !== 'stage') };
    for (const f of FORMATS) after = edit(after, f, drop);
    expect(carry(before, after, 'portrait').layouts.story.texts.stage).toBeUndefined();
  });
  it.each(LAYOUT_IDS)('stays valid for normal edits on %s', id => {
    const before = design(id);
    const clean = (t: Template) => FORMATS.flatMap(f => layoutErrors(t, f).map(e => e.message));
    expect(clean(before)).toEqual([]);
    const t = before.layouts.portrait.table;
    const edits: ((l: Layout) => Layout)[] = [
      l => (l.texts.title ? placeLayer(l, 'title', { ...l.texts.title, y: l.texts.title.y + 6 }, 'portrait') : l),
      l => (l.texts.title ? { ...l, texts: { ...l.texts, title: { ...l.texts.title, size: l.texts.title.size + 20 } } } : l),
      l => ({ ...l, table: { ...l.table, rowStyle: 'pill', size: t.size + 2 > t.rowH ? t.size : t.size + 2 } }),
      l => ({ ...l, table: flowColumns({ ...l.table, columns: { ...l.table.columns, wins: { ...l.table.columns.wins, visible: false } } }) }),
      l => ({ ...l, table: setSplit(l.table, l.table.split === 1 ? 2 : 1) }),
      l => placeLayer(l, TABLE, { x: l.table.x, y: l.table.y + 4, w: l.table.w - 20, h: (l.table.rowH + l.table.gap) * 8 + 400 }, 'portrait'),
    ];
    for (const [i, change] of edits.entries()) {
      const next = edit(before, 'portrait', change);
      if (layoutErrors(next, 'portrait').length) { console.log('skipped', id, i); continue; }
      expect([i, clean(carry(before, next, 'portrait'))]).toEqual([i, []]);
    }
  });
});

describe('rebuilding a size', () => {
  it.each(LAYOUT_IDS)('adapts %s from any main size', id => {
    for (const main of FORMATS) for (const to of FORMATS.filter(f => f !== main)) {
      const t = follow(detach(design(id, main), to), to);
      expect(t.auto!.ownLayout).toEqual([]);
      expect([main, to, layoutErrors(t, to).map(e => e.message)]).toEqual([main, to, []]);
    }
  });
  it('puts the credit at the bottom', () => {
    const t = follow(design('classic'), 'story');
    expect(t.layouts.story.texts.footer.y).toBe(CREDIT.story.y);
    expect(t.layouts.story.logos.espotz.y).toBe(CREDIT.story.y + CREDIT.story.logo.down);
    expect(Object.keys(LAYOUTS)).toHaveLength(LAYOUT_IDS.length);
  });
});

describe('startLayout', () => {
  const art = { main: 'story' as const, source: 'asset:x', fits: {}, ownArt: [], ownLayout: ['square' as const] };
  it('leaves out empty picture spaces once a picture is uploaded, and every size follows again', () => {
    const t = startLayout({ ...newTemplate('a', 'You'), auto: art }, 'hoarding');
    expect(t.logos.some(d => d.picture !== undefined)).toBe(false);
    expect(t.auto!.ownLayout).toEqual([]);
  });
  it('keeps the space when there is no picture yet', () => {
    expect(startLayout(newTemplate('a', 'You'), 'hoarding').logos.some(d => d.picture === '')).toBe(true);
  });
});
