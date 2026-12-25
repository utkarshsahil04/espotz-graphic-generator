import { describe, expect, it, vi } from 'vitest';
import { groupChecks, groupLayers, moveTogether, settle, shorten, swatchKeys, together } from './editorLists';
import { carry, detach } from './autosize';
import { checkTemplate } from './checks';
import { newTemplate } from './samples';
import { FIRST_PIECES, PICTURE_PIECE, PIECES, addPiece } from './pieces';
import { TABLE, layerBox, stackOf, type Template } from './template';

vi.mock('./autosize', () => ({ carry: vi.fn((_b, a) => ({ ...a, name: 'carried' })), detach: vi.fn(a => ({ ...a, name: 'detached' })) }));

const base: Template = { ...newTemplate('t', 'You', 'classic'), auto: undefined };

describe('layer list', () => {
  it('puts every layer in exactly one group, with the table first under match results', () => {
    const { template } = addPiece(base, PICTURE_PIECE, () => 'mine', 'x');
    const groups = groupLayers(template);
    expect(groups.flatMap(g => g.ids).sort()).toEqual(stackOf(template).sort());
    expect(groups.find(g => g.group === 'results')!.ids[0]).toBe(TABLE);
    expect(groups.find(g => g.group === 'pictures')!.ids).toEqual(['mine']);
    expect(groups.find(g => g.group === 'decoration')!.ids).toContain('espotz');
  });
  it('offers only pieces that exist first', () => {
    const ids = [...PIECES.map(p => p.id), PICTURE_PIECE.id];
    expect(FIRST_PIECES.every(id => ids.includes(id))).toBe(true);
  });
  it('shortens long example words', () => {
    expect(shorten('Short')).toBe('Short');
    expect(shorten('A very long tournament name that goes on', 12)).toBe('A very long…');
  });
});

describe('colour swatches', () => {
  it('shows each colour once and keeps the chosen name', () => {
    const colours = { ...base.colours, title: '#ff0000', footer: '#FF0000' };
    const keys = swatchKeys(colours, 'footer');
    expect(keys).toContain('footer');
    expect(keys).not.toContain('title');
    expect(new Set(keys.map(k => colours[k].toLowerCase())).size).toBe(keys.length);
  });
});

describe('checklist', () => {
  it('groups by size, drops the size from the words and says where to go', () => {
    const groups = groupChecks(checkTemplate({ ...base, name: '', priceEc: 0, rightsConfirmed: false }));
    expect(groups[0].title).toBe('About your design');
    expect(groups[0].items.map(i => i.target)).toEqual(expect.arrayContaining(['name', 'price', 'rights']));
    const post = groups.find(g => g.title === 'Post 4:5 size')!;
    expect(post.items[0].text.startsWith('Post 4:5:')).toBe(false);
    expect(post.items.find(i => /background/.test(i.text))!.target).toBe('picture');
  });
  it('adds what to do to messages that only name the problem', () => {
    const [group] = groupChecks([{ level: 'warning', message: 'Story: A overlaps B.', format: 'story', slot: 'a' }]);
    expect(group.items[0]).toMatchObject({ text: 'A overlaps B. Move or shrink one of them.', target: 'layer' });
  });
});

describe('keeping the other sizes right', () => {
  const auto: Template = { ...base, auto: { main: 'portrait', source: null, fits: {}, ownArt: [], ownLayout: [] } };
  const moved = (t: Template, f: 'story' | 'portrait') => ({ ...t, layouts: { ...t.layouts, [f]: { ...t.layouts[f] } } });
  it('leaves designs without automatic sizes alone', () => expect(settle(base, moved(base, 'story'), 'story').name).toBe(base.name));
  it('repeats edits made on the main size', () => {
    expect(settle(auto, moved(auto, 'portrait'), 'portrait').name).toBe('carried');
    expect(carry).toHaveBeenCalled();
  });
  it('detaches a size only when that size alone changed', () => {
    expect(settle(auto, moved(auto, 'story'), 'story').name).toBe('detached');
    expect(detach).toHaveBeenCalledTimes(1);
    expect(settle(auto, { ...auto, name: 'Words only' }, 'story').name).toBe('Words only');
    expect(settle(auto, moved(moved(auto, 'story'), 'portrait'), 'story').name).toBe(auto.name);
    expect(detach).toHaveBeenCalledTimes(1);
  });
});

describe('layers that move together', () => {
  const t = newTemplate('t', 'You', 'hoarding'), band = t.texts.find(d => /band/i.test(d.name))!.id;
  it('takes the band along when the heading on it is dragged, and the other way round', () => {
    expect(together(t, 'story', 'title').lead).toBe(band);
    expect(together(t, 'story', band).riders).toContain('title');
  });
  it('moves everything by the same amount and leaves the rest alone', () => {
    const from = t.layouts.story, group = together(t, 'story', 'title'), b = layerBox(from, group.lead);
    const next = moveTogether(from, group, { ...b, y: b.y - 40 }, 'story');
    expect(next.texts.title.y).toBe(from.texts.title.y - 40);
    expect(next.texts[band].y).toBe(from.texts[band].y - 40);
    expect(next.table).toEqual(from.table);
    expect(next.texts.tournament).toEqual(from.texts.tournament);
  });
  it('leaves locked layers and logos to themselves', () => {
    expect(together({ ...t, locked: [band] }, 'story', 'title')).toEqual({ lead: 'title', riders: [] });
    expect(together(t, 'story', 'org').riders).toEqual([]);
  });
});
