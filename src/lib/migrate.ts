import { LAYOUTS, columns } from './layouts';
import type { State } from './market';
import { seedTemplates } from './samples';
import { flowColumns, logoSlot, textSlot, type Align, type ColourKey, type ColumnKey, type FontName, type Format, type Layout, type RowStyle, type Status, type Template } from './template';

/** What this prototype saved before layouts became free-form. */
interface V1Column { w: number; label: string; align: Align; visible: boolean }
interface V1Box { x: number; y: number; w: number; h: number; visible: boolean }
export interface V1Template {
  version: 1; id: string; name: string; description: string; designer: string; priceEc: number; status: Status; reviewNote: string; rightsConfirmed: boolean;
  colours: Record<string, string>; editableColours: string[]; art: Record<'story' | 'square', string | null>; rowArt: string | null; rowArtTint: boolean;
  layouts: Record<'story' | 'square', {
    texts: Record<string, V1Box & { font: FontName; size: number; align: Align; colour: ColourKey; upper: boolean }>;
    logos: Record<string, V1Box>;
    table: { x: number; y: number; w: number; headerH: number; rowH: number; gap: number; font: FontName; size: number; headerSize: number; rowStyle: RowStyle; rowOpacity: number; columns: Record<string, V1Column> };
  }>;
}

const V1_COLUMNS: ColumnKey[] = ['rank', 'logo', 'team', 'wins', 'finish', 'position', 'total'];

/** Keeps the old design looking the same, on the two sizes it had. */
export function upgradeTemplate(old: V1Template): Template {
  const base = LAYOUTS.classic.make();
  const plain = newColours();
  const convert = (f: 'story' | 'square'): Layout => {
    const l = old.layouts[f];
    return {
      texts: Object.fromEntries(Object.entries(l.texts).map(([k, s]) => [k, textSlot(s)])),
      logos: Object.fromEntries(Object.entries(l.logos).map(([k, s]) => [k, logoSlot(s)])),
      table: flowColumns({
        ...base.layouts[f].table, ...l.table, totalSize: Math.round(l.table.size * 1.12), headerStyle: l.table.rowStyle,
        ...columns(V1_COLUMNS.map(key => { const { w, label, align } = l.table.columns[key]; return { key, w, label, align }; })),
      }),
    };
  };
  const layouts: Record<Format, Layout> = { story: convert('story'), portrait: base.layouts.portrait, square: convert('square') };
  for (const f of ['story', 'square'] as const) for (const k of V1_COLUMNS) layouts[f].table.columns[k].visible = old.layouts[f].table.columns[k].visible;
  for (const f of ['story', 'square'] as const) layouts[f].table = flowColumns(layouts[f].table);
  return {
    ...old, version: 2, texts: base.texts, logos: base.logos, formats: ['story', 'square'], layouts,
    art: { ...old.art, portrait: null }, colours: { ...plain, ...old.colours } as Template['colours'], editableColours: old.editableColours as ColourKey[],
  };
}
const newColours = () => seedTemplates()[0].colours;

type Saved = Omit<State, 'templates'> & { templates: (Template | V1Template)[] };

/** Upgrades saved work and refreshes the samples. Designs the organizer bought never change. */
export function upgradeState(saved: Saved): State {
  const bought = new Set(saved.purchases.map(p => p.templateId));
  const old = new Map(saved.templates.map(t => [t.id, t]));
  const samples = seedTemplates().filter(t => !bought.has(t.id)).map(t => {
    const before = old.get(t.id);
    return before?.version === 2 ? { ...t, status: before.status, reviewNote: before.reviewNote } : t;
  });
  const kept = saved.templates.filter(t => bought.has(t.id) || !t.id.startsWith('sample-')).map(t => (t.version === 2 ? t : upgradeTemplate(t)));
  return { ...saved, templates: [...samples, ...kept] };
}
