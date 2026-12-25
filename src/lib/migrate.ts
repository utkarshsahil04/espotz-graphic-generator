import { asAuto } from './autosize';
import { overlap } from './checks';
import { LAYOUTS, columns } from './layouts';
import { canEdit, type State } from './market';
import { seedTemplates } from './samples';
import { CREDIT, FORMATS, TABLE, flowColumns, layerAreas, layerKind, logoSlot, stackOf, textSlot, type Align, type ColourKey, type ColumnKey, type FontName, type Format, type Layout, type RowStyle, type Status, type Template } from './template';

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
    ...old, version: 2, texts: base.texts, logos: base.logos.filter(d => !d.espotz), formats: ['story', 'square'], layouts,
    art: { ...old.art, portrait: null }, colours: { ...plain, ...old.colours } as Template['colours'], editableColours: old.editableColours as ColourKey[],
  };
}
const newColours = () => seedTemplates()[0].colours;

/** Puts the Espotz logo under "Powered by Espotz" on a design saved before it existed. */
export function addCredit(t: Template): Template {
  const line = t.texts.find(d => d.kind === 'text' && /powered by espotz/i.test(d.text));
  if (!line || t.logos.some(d => d.espotz)) return t;
  const layouts = { ...t.layouts };
  for (const f of FORMATS) {
    const l = layouts[f], s = l.texts[line.id], c = CREDIT[f];
    const taken = stackOf(t).filter(id => id !== line.id && !['shape', 'picture'].includes(layerKind(t, id)) && (id === TABLE || (l.texts[id] ?? l.logos[id])?.visible)).flatMap(id => layerAreas(l, id));
    const left = s.align === 'left' ? s.x : 50, own = { left: s.x, center: s.x + (s.w - c.logo.w) / 2, right: s.x + s.w - c.logo.w }[s.align];
    // Bottom left first. If something is already there, the line keeps its side and the logo goes under it.
    const spots = [...[1, 0.7].map(k => ({ text: { x: left, w: Math.round(c.text.w * k), align: 'left' as const }, x: left })), { text: {}, x: own }]
      .map(o => ({ text: { ...s, ...o.text, y: c.y, h: c.text.h }, logo: { x: o.x, y: c.y + c.logo.down, w: c.logo.w, h: c.logo.h } }));
    const free = spots.find(o => !taken.some(b => overlap(b, o.text) || overlap(b, o.logo)));
    layouts[f] = { ...l, texts: free ? { ...l.texts, [line.id]: free.text } : l.texts, logos: { ...l.logos, espotz: logoSlot({ ...(free ?? spots[0]).logo, visible: s.visible && !!free }) } };
  }
  return { ...t, layouts, logos: [...t.logos, { id: 'espotz', name: 'Espotz logo', espotz: true }] };
}

type Saved = Omit<State, 'templates'> & { templates: (Template | V1Template)[] };

/** Upgrades saved work and refreshes the samples. Designs the organizer bought never change. */
export function upgradeState(saved: Saved): State {
  const bought = new Set(saved.purchases.map(p => p.templateId));
  const old = new Map(saved.templates.map(t => [t.id, t]));
  const samples = seedTemplates().filter(t => !bought.has(t.id)).map(t => {
    const before = old.get(t.id);
    return before?.version === 2 ? { ...t, status: before.status, reviewNote: before.reviewNote } : t;
  });
  const kept = saved.templates.filter(t => bought.has(t.id) || !t.id.startsWith('sample-')).map(t => (t.version === 2 ? t : upgradeTemplate(t))).map(t => (saved.credited || bought.has(t.id) ? t : addCredit(t)))
    // Drafts from before one picture made every size: from now on their other sizes repeat edits too.
    .map(t => (t.auto || bought.has(t.id) || !canEdit(t) ? t : { ...t, auto: asAuto(t) }));
  return { ...saved, credited: true, templates: [...samples, ...kept] };
}

/** Opens saved work. If it cannot be read, broken is true and the caller must not save over it. */
export function openSaved(saved: State | undefined, fresh: () => State): { state: State; broken: boolean } {
  if (!saved) return { state: fresh(), broken: false };
  try { return { state: upgradeState(saved), broken: false }; }
  catch (e) { console.error('Saved designs could not be opened', e); return { state: fresh(), broken: true }; }
}
