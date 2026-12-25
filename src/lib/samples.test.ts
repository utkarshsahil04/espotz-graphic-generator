/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { LAYOUTS, LAYOUT_IDS } from './layouts';
import { seedTemplates } from './samples';
import { FORMATS } from './template';

const files = Object.keys(import.meta.glob('/public/art/*')).map(p => p.replace('/public', ''));

describe('sample artwork and layouts', () => {
  it.each(seedTemplates().map(t => [t.name, t] as const))('%s has all its pictures', (_, t) => {
    const needed = [...FORMATS.map(f => t.art[f]!), ...t.logos.flatMap(d => (d.picture ? [d.picture] : []))];
    expect(files).toEqual(expect.arrayContaining(needed));
  });
  it('gives the newer layouts a sample each', () => {
    const used = new Set(seedTemplates().map(t => JSON.stringify(t.layouts.portrait.table)));
    for (const id of ['scoreboard', 'faceOff', 'hoarding', 'snapshot', 'routeMap', 'bill'] as const) expect(used).toContain(JSON.stringify(LAYOUTS[id].make().layouts.portrait.table));
  });
  it('has a layout with room for 24 teams in every size', () => {
    expect(LAYOUT_IDS).toContain('routeMap');
    for (const f of FORMATS) expect(LAYOUTS.routeMap.make().layouts[f].table.rows).toBe(24);
  });
});
