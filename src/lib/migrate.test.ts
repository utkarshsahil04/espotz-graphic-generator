import { describe, expect, it } from 'vitest';
import type { State } from './market';
import { upgradeState } from './migrate';
import { newTemplate } from './samples';
import type { Template } from './template';

const saved = (templates: Template[]): State => ({ templates, purchases: [], reports: [], organizerEc: 1000, customs: {}, credited: true });
const old: Template = { ...newTemplate('mine', 'You'), auto: undefined, art: { story: 'asset:a', portrait: 'asset:b', square: null } };
const open = (t: Template) => upgradeState(saved([t])).templates.find(x => x.id === 'mine')!;

describe('designs saved before one picture made every size', () => {
  it('lets the other sizes follow, and keeps the uploaded art and the layout', () => {
    const t = open(old);
    expect(t.auto).toMatchObject({ source: null, ownArt: ['story', 'portrait'], ownLayout: [] });
    expect(t.art).toEqual(old.art);
    expect(t.layouts).toEqual(old.layouts);
  });
  it('leaves designs on sale alone', () => {
    expect(open({ ...old, status: 'live' }).auto).toBeUndefined();
  });
});
