import { describe, expect, it } from 'vitest';
import { checkTemplate, contrast } from './checks';
import { MAX_BYTES, checkArtSize, readImage, sniffImage } from './files';
import { fitText } from './fitText';
import { buy, canEdit, moveTo, splitSale, type State } from './market';
import { LAYOUTS, LAYOUT_IDS } from './layouts';
import { upgradeState, type V1Template } from './migrate';
import { newTemplate, sampleStandings, seedTemplates } from './samples';
import { CANVAS, FORMATS, MIN_COLUMN, TABLE, addLayer, blockWidth, flowColumns, moveColumn, moveDivider, placeLayer, rankText, removeLayer, resolveColours, resultText, setSplit, shownColumns, tableHeight, teamTags, usedColours } from './template';

const state = (): State => ({ templates: seedTemplates(), purchases: [], reports: [], organizerEc: 1000, customs: {} });
const measure = (t: string, size: number) => [...t].length * size * 0.5;
const errors = (t: Parameters<typeof checkTemplate>[0]) => checkTemplate(t).filter(c => c.level === 'error').map(c => c.message);

describe('sample designs', () => {
  it.each(seedTemplates().map(t => [t.name, t] as const))('%s passes every check', (_, t) => expect(checkTemplate(t)).toEqual([]));
});

const classic = () => LAYOUTS.classic.make().layouts;
const widths = (t: ReturnType<typeof classic>['story']['table']) => shownColumns(t).reduce((n, k) => n + t.columns[k].w, 0);

describe('starting layouts', () => {
  const base = seedTemplates()[0];
  it.each(LAYOUT_IDS)('%s works on every size with no layout problems', id => {
    const t = { ...base, ...LAYOUTS[id].make(), colours: newTemplate('x', 'y').colours };
    expect(checkTemplate(t)).toEqual([]);
    for (const f of FORMATS) expect(widths(t.layouts[f].table)).toBe(blockWidth(t.layouts[f].table));
  });
  it('are really different from each other', () => {
    const shape = LAYOUT_IDS.map(id => { const l = LAYOUTS[id].make().layouts.portrait; return JSON.stringify([l.texts.title, l.table.y, l.table.split, l.table.rowStyle, l.table.order]); });
    expect(new Set(shape).size).toBe(LAYOUT_IDS.length);
  });
});

describe('template checks', () => {
  it('blocks an empty design until art, name and rights are given', () => {
    const e = errors(newTemplate('x', 'You'));
    expect(e).toHaveLength(5);
  });
  it('catches layers off the poster, table overlap and tiny text', () => {
    const t = structuredClone(seedTemplates()[1]);
    t.layouts.story.texts.title.x = 900;
    t.layouts.square.texts.stage.y = 400;
    t.layouts.square.table.size = 12;
    const e = errors(t).join('\n');
    expect(e).toContain('Story: Title goes past the edge');
    expect(e).toContain('Post 1:1: Stage overlaps Standings table');
    expect(e).toContain('too small to read');
  });
  it('only checks the sizes being sold', () => {
    const t = structuredClone(seedTemplates()[0]);
    t.art.story = null;
    expect(errors(t)).toHaveLength(1);
    expect(errors({ ...t, formats: ['portrait'] })).toEqual([]);
    expect(errors({ ...t, formats: [] })).toEqual(['Choose at least one poster size.']);
  });
  it('blocks a podium that hides a top team', () => {
    const t = removeLayer({ ...seedTemplates()[0], ...LAYOUTS.podium.make() }, 'name2');
    expect(errors(t)).toHaveLength(3);
    expect(errors(t)[0]).toContain('rank 2');
  });
  it('blocks a table without room for 16 teams', () => {
    const t = structuredClone(seedTemplates()[1]);
    t.layouts.story.table.rows = 10;
    expect(errors(t)[0]).toContain('only room for 10 teams');
  });
  it('ignores hidden slots', () => {
    const t = structuredClone(seedTemplates()[0]);
    t.layouts.story.texts.title = { ...t.layouts.story.texts.title, x: 5000, visible: false };
    expect(errors(t)).toEqual([]);
  });
  it.each([49, 5001, 100.5, NaN])('rejects price %s', p => expect(errors({ ...seedTemplates()[0], priceEc: p })).toHaveLength(1));
  it('measures contrast', () => expect(contrast('#000000', '#ffffff')).toBeCloseTo(21));
});

describe('text fitting', () => {
  it('leaves short text alone', () => expect(fitText('ABC', 40, 200, measure)).toEqual({ text: 'ABC', size: 40 }));
  it('shrinks longer text', () => { const f = fitText('ABCDEFGHIJKL', 40, 200, measure); expect(f.text).toBe('ABCDEFGHIJKL'); expect(measure(f.text, f.size)).toBeLessThanOrEqual(200); });
  it('cuts very long text and still fits', () => { const f = fitText('W'.repeat(80), 40, 200, measure); expect(f.text.endsWith('…')).toBe(true); expect(f.size).toBe(24); expect(measure(f.text, f.size)).toBeLessThanOrEqual(200); });
  it('can shrink further before cutting', () => { const f = fitText('W'.repeat(20), 40, 200, measure, 0.35); expect(f).toEqual({ text: 'W'.repeat(20), size: 20 }); });
  it('handles empty text', () => expect(fitText('', 40, 200, measure).text).toBe(''));
});

describe('table', () => {
  const table = () => classic().story.table;
  it('gives a hidden column’s space to the team column', () => {
    const t = table();
    const hidden = flowColumns({ ...t, columns: { ...t.columns, wins: { ...t.columns.wins, visible: false } } });
    expect(hidden.columns.team.w).toBe(t.columns.team.w + t.columns.wins.w);
  });
  it('never squeezes a column shut', () => {
    const t = moveDivider(table(), 'wins', -9999);
    expect(t.columns.wins.w).toBe(MIN_COLUMN);
    expect(widths(t)).toBe(t.w);
  });
  it('reorders columns and recalculates positions', () => {
    const t = moveColumn(table(), 'total', -1);
    expect(shownColumns(t).slice(-2)).toEqual(['total', 'position']);
    expect(t.columns.position.x).toBe(t.columns.total.x + t.columns.total.w);
    expect(moveColumn(t, 'rank', -1)).toBe(t);
  });
  it('splits into two lists that fill the same space', () => {
    const t = table(), two = setSplit(t, 2);
    expect(Math.abs(tableHeight(two) - tableHeight(t))).toBeLessThan(two.rows / 2 + 1);
    expect(two.rowH).toBeGreaterThan(t.rowH);
    expect(widths(two)).toBe(blockWidth(two));
  });
  it.each(LAYOUT_IDS)('splitting %s leaves room for names on every size', id => {
    for (const f of FORMATS) {
      const t = LAYOUTS[id].make().layouts[f].table;
      const two = setSplit({ ...t, split: 1 }, 2);
      expect(two.columns.team.w).toBeGreaterThanOrEqual(two.names === 'tag' ? 90 : 160);
      expect(shownColumns(two)).toEqual(expect.arrayContaining(['rank', 'team', 'total']));
    }
  });
  it('moving the table does not change its row height', () => {
    const l = classic().story;
    expect(placeLayer(l, TABLE, { x: 60, y: 480, w: l.table.w, h: tableHeight(l.table) }, 'story').table).toMatchObject({ x: 60, y: 480, rowH: l.table.rowH });
  });
  it('never gives two teams the same short name', () => {
    const teams = [...sampleStandings('many').map(s => s.team), 'Smoke Screen', 'Smoke Show', 'Smoke Shop', 'Smoke Signals', 'Smoke Signal', 'Smoke Signal'];
    const tags = teamTags(teams.map((team, i) => ({ rank: i + 1, team })));
    expect(new Set(tags.values()).size).toBe(teams.length);
  });
  it('writes ranks and short names', () => {
    expect((['plain', 'zero', 'dot', 'hash'] as const).map(s => rankText(7, s))).toEqual(['7', '07', '7.', '#7']);
    const tags = (...teams: string[]) => [...teamTags(teams.map((team, i) => ({ rank: i + 1, team }))).values()];
    expect(tags('Monsoon Raiders', 'Blue Turban Gang', 'Team Apex Gaming', 'Orangutan')).toEqual(['MONS', 'BTG', 'APEX', 'ORAN']);
    expect(tags('Team Esports')).toEqual(['TEAM']);
    expect(teamTags([{ rank: 1, team: 'Orangutan', tag: 'OG' }]).get(1)).toBe('OG');
  });
});

describe('layers', () => {
  it('keeps layers inside the poster', () => {
    expect(placeLayer(classic().square, 'org', { x: -50, y: 5000, w: 100, h: 100 }, 'square').logos.org).toMatchObject({ x: 0, y: CANVAS.square.h - 100 });
  });
  it('adds and deletes a layer on every size', () => {
    const t = addLayer(seedTemplates()[0], { text: { id: 'mine', name: 'Mine', kind: 'text', text: 'Hi' } });
    for (const f of FORMATS) expect(t.layouts[f].texts.mine).toBeDefined();
    const gone = removeLayer(t, 'mine');
    for (const f of FORMATS) expect(gone.layouts[f].texts.mine).toBeUndefined();
    expect(gone.texts.some(d => d.id === 'mine')).toBe(false);
  });
  it('fills result layers from the standings, or leaves them out', () => {
    const def = { id: 'w', name: 'W', kind: 'result', rank: 1, field: 'total', pattern: '{value} points' } as const;
    const s = sampleStandings();
    expect(resultText(def, s)).toBe(`${s[0].total} points`);
    expect(resultText({ ...def, rank: 9 }, sampleStandings('few'))).toBeNull();
  });
});

describe('work saved by the first version', () => {
  const box = { x: 90, y: 190, w: 900, h: 60, visible: true };
  const layout = {
    texts: Object.fromEntries(['title', 'tournament', 'stage', 'footer'].map((k, i) => [k, { ...box, y: 100 + i * 70, font: 'Anton' as const, size: 40, align: 'left' as const, colour: 'title' as const, upper: true }])),
    logos: { org: { ...box, y: 0, w: 60, h: 60 }, game: { ...box, x: 400, y: 0, w: 60, h: 60 }, sponsor: { ...box, x: 700, y: 0, w: 60, h: 60 } },
    table: { x: 50, y: 400, w: 980, headerH: 30, rowH: 30, gap: 5, font: 'Teko' as const, size: 24, headerSize: 18, rowStyle: 'slant' as const, rowOpacity: 0.7,
      columns: Object.fromEntries(['rank', 'logo', 'team', 'wins', 'finish', 'position', 'total'].map(k => [k, { w: 100, label: k, align: 'center' as const, visible: k !== 'wins' }])) },
  };
  const old: V1Template = { version: 1, id: 'mine', name: 'Old one', description: '', designer: 'You', priceEc: 300, status: 'draft', reviewNote: '', rightsConfirmed: true, colours: { title: '#123456' }, editableColours: ['title'], art: { story: 'a', square: 'b' }, rowArt: null, rowArtTint: true, layouts: { story: layout, square: structuredClone(layout) } };
  const saved = { templates: [{ ...old, id: 'sample-old' }, { ...old, id: 'sample-bought' }, old], purchases: [{ id: 'p', templateId: 'sample-bought', templateName: '', designer: '', priceEc: 1, designerEc: 1, espotzEc: 0, at: 0 }], reports: [], organizerEc: 700, customs: {} };
  it('keeps own and bought designs, and swaps the old samples', () => {
    const s = upgradeState(saved), ids = s.templates.map(t => t.id);
    expect(ids).toContain('mine'); expect(ids).toContain('sample-bought'); expect(ids).not.toContain('sample-old');
    expect(s.organizerEc).toBe(700);
    const t = s.templates.find(x => x.id === 'mine')!;
    expect(t.formats).toEqual(['story', 'square']);
    expect(t.colours.title).toBe('#123456');
    expect(t.layouts.story.texts.title).toMatchObject({ y: 100, align: 'left' });
    expect(t.layouts.story.table).toMatchObject({ rowStyle: 'slant', rowH: 30, y: 400 });
    expect(shownColumns(t.layouts.story.table)).not.toContain('wins');
    expect(errors(t)).toEqual([]);
    expect(upgradeState(s)).toEqual(s);
    s.templates.find(x => x.id === 'sample-glacier')!.status = 'live';
    expect(upgradeState(s).templates.find(x => x.id === 'sample-glacier')!.status).toBe('live');
  });
});

describe('organizer edits', () => {
  it('only changes colours the designer unlocked', () => {
    const t = { ...seedTemplates()[0], editableColours: ['title' as const] };
    const c = resolveColours(t, { colours: { title: '#00ff00', rowBar: '#00ff00' }, texts: {}, logos: {} });
    expect(c.title).toBe('#00ff00');
    expect(c.rowBar).toBe(t.colours.rowBar);
  });
  it('ignores a colour that is not a plain hex value', () => {
    const t = seedTemplates()[0];
    expect(resolveColours(t, { colours: { title: 'url(https://x)' }, texts: {}, logos: {} }).title).toBe(t.colours.title);
  });
});

it('only offers colours the design uses', () => {
  const t = seedTemplates().find(x => x.id === 'sample-voltage')!;
  expect(usedColours(t)).toContain('topBar');
  expect(usedColours(t)).not.toContain('cellBar');
});

describe('buying', () => {
  it('splits every price without losing or creating EC', () => {
    for (let p = 50; p <= 5000; p++) { const s = splitSale(p); expect(s.designerEc + s.espotzEc).toBe(p); }
    expect(splitSale(500)).toEqual({ designerEc: 350, espotzEc: 150 });
  });
  it('charges once and refuses a second purchase', () => {
    const r = buy(state(), 'sample-drop-zone', 'p1', 1);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.organizerEc).toBe(550);
    expect(r.state.purchases[0]).toMatchObject({ designerEc: 315, espotzEc: 135 });
    expect(buy(r.state, 'sample-drop-zone', 'p2', 2)).toMatchObject({ ok: false });
  });
  it('refuses when the balance is short or the design is not on sale', () => {
    expect(buy({ ...state(), organizerEc: 449 }, 'sample-drop-zone', 'p', 1)).toEqual({ ok: false, error: 'You need 1 more EC to buy this design.' });
    expect(buy(state(), 'sample-glacier', 'p', 1).ok).toBe(false);
  });
});

describe('review', () => {
  it('goes from review to sale, and locks editing', () => {
    const r = moveTo(state(), 'sample-glacier', 'live');
    if (!r.ok) throw new Error(r.error);
    expect(canEdit(r.state.templates.find(t => t.id === 'sample-glacier')!)).toBe(false);
  });
  it('needs a note to ask for changes', () => expect(moveTo(state(), 'sample-glacier', 'changes', ' ').ok).toBe(false));
  it('cannot skip review', () => {
    const s = state(); s.templates.push({ ...structuredClone(s.templates[0]), id: 'd', status: 'draft' });
    expect(moveTo(s, 'd', 'live').ok).toBe(false);
  });
});

describe('uploads', () => {
  const bytes = (...b: (number | string)[]) => new Uint8Array(b.flatMap(x => (typeof x === 'string' ? [...x].map(c => c.charCodeAt(0)) : [x])));
  it('recognises real image types', () => {
    expect(sniffImage(bytes(0x89, 'PNG'))).toBe('png');
    expect(sniffImage(bytes(0xff, 0xd8, 0xff))).toBe('jpeg');
    expect(sniffImage(bytes('RIFF', 0, 0, 0, 0, 'WEBP'))).toBe('webp');
  });
  it('rejects an SVG renamed to .png', async () => {
    await expect(readImage(new File(['<svg onload="alert(1)">'], 'art.png', { type: 'image/png' }), { kind: 'logo' })).rejects.toThrow('PNG, JPG or WebP');
  });
  it('rejects files over the limit', async () => {
    await expect(readImage(new File([new Uint8Array(MAX_BYTES + 1)], 'a.png'), { kind: 'logo' })).rejects.toThrow('5 MB');
  });
  it('checks art shape and size', () => {
    expect(checkArtSize(1080, 1920, 'story')).toBeNull();
    expect(checkArtSize(2160, 3840, 'story')).toBeNull();
    expect(checkArtSize(1080, 1350, 'story')).toContain('shape');
    expect(checkArtSize(540, 960, 'story')).toContain('blurry');
  });
});

it.each([true, false])('sample standings add up and are in order (bonus points: %s)', bonus => {
  const s = sampleStandings('many', bonus);
  expect(s).toHaveLength(24);
  s.forEach((r, i) => { expect(r.total).toBe(r.finish + r.position + r.bonus); if (i) expect(r.total).toBeLessThanOrEqual(s[i - 1].total); });
});
