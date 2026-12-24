import { EMPTY_CUSTOM, type Customisation, type Status, type Template } from './template';
import { checkTemplate } from './checks';

/** Prototype business rules. Change them here. */
export const RULES = {
  /** Share of each sale paid to the designer. */
  designerPercent: 70,
  /** Buy once, use in every tournament of the organization. */
  licence: 'once' as const,
  /** Espotz's fixed rate. */
  ecPerUsdt: 100,
};

export interface Purchase { id: string; templateId: string; templateName: string; designer: string; priceEc: number; designerEc: number; espotzEc: number; at: number }
export interface Report { id: string; templateId: string; reason: string; at: number }
export interface State {
  templates: Template[];
  purchases: Purchase[];
  reports: Report[];
  organizerEc: number;
  customs: Record<string, Customisation>;
}
export type Result = { ok: true; state: State } | { ok: false; error: string };

/** Whole EC only. Any rounding remainder goes to Espotz, so the two parts always add up. */
export function splitSale(priceEc: number): { designerEc: number; espotzEc: number } {
  const designerEc = Math.floor((priceEc * RULES.designerPercent) / 100);
  return { designerEc, espotzEc: priceEc - designerEc };
}

export const owns = (s: State, templateId: string) => s.purchases.some(p => p.templateId === templateId);

export function buy(s: State, templateId: string, id: string, at: number): Result {
  const t = s.templates.find(x => x.id === templateId);
  if (!t || t.status !== 'live') return { ok: false, error: 'This design is not for sale any more.' };
  if (owns(s, templateId)) return { ok: false, error: 'You already own this design.' };
  if (s.organizerEc < t.priceEc) return { ok: false, error: `You need ${t.priceEc - s.organizerEc} more EC to buy this design.` };
  const purchase: Purchase = { id, templateId, templateName: t.name, designer: t.designer, priceEc: t.priceEc, ...splitSale(t.priceEc), at };
  return { ok: true, state: { ...s, organizerEc: s.organizerEc - t.priceEc, purchases: [...s.purchases, purchase], customs: { ...s.customs, [templateId]: EMPTY_CUSTOM } } };
}

const MOVES: Record<Status, Status[]> = {
  draft: ['review'], changes: ['review'], review: ['live', 'changes', 'draft'], live: ['removed'], removed: ['live'],
};

export function moveTo(s: State, templateId: string, status: Status, note = ''): Result {
  const t = s.templates.find(x => x.id === templateId);
  if (!t) return { ok: false, error: 'Design not found.' };
  if (!MOVES[t.status].includes(status)) return { ok: false, error: `A design that is "${t.status}" cannot become "${status}".` };
  if ((status === 'review' || status === 'live') && checkTemplate(t).some(c => c.level === 'error')) return { ok: false, error: 'Fix the errors in the checklist first.' };
  if (status === 'changes' && !note.trim()) return { ok: false, error: 'Tell the designer what to change.' };
  return { ok: true, state: { ...s, templates: s.templates.map(x => (x.id === templateId ? { ...x, status, reviewNote: note.trim() } : x)) } };
}

/** Designers can edit drafts only. A design on sale never changes under its buyers. */
export const canEdit = (t: Template) => t.status === 'draft' || t.status === 'changes';
