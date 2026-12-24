import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { RULES, canEdit, moveTo, owns } from '../lib/market';
import { LAYOUTS } from '../lib/layouts';
import { newTemplate, standingsFor } from '../lib/samples';
import { useStore } from '../lib/store';
import { type Template } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';
import { Editor } from './Editor';
import { LayoutPicker } from './LayoutPicker';
import { StatusTag, ec } from './ui';

export const ME = 'You';
/** The size shown in lists. */
export const cover = (t: Template) => (t.formats.includes('portrait') ? 'portrait' : t.formats[0] ?? 'story');
const blank = newTemplate('blank', ME);

/** Designer: my designs, the editor, and earnings. */
export function Designs() {
  const { state, setState, toast } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  if (open && state.templates.some(t => t.id === open)) return <Editor key={open} id={open} back={() => setOpen(null)} />;

  const mine = state.templates.filter(t => t.designer === ME);
  const starters = state.templates.filter(t => t.designer !== ME);
  const sales = state.purchases.filter(p => p.designer === ME);
  const earned = sales.reduce((n, p) => n + p.designerEc, 0);

  const add = (t: Template) => { setState(s => ({ ...s, templates: [...s.templates, t] })); setOpen(t.id); };
  const copy = (t: Template) => add({ ...structuredClone(t), id: crypto.randomUUID(), designer: ME, name: `${t.name || 'Untitled'} copy`, status: 'draft', reviewNote: '', rightsConfirmed: false });
  const withdraw = (t: Template) => { const r = moveTo(state, t.id, 'draft'); if (r.ok) setState(r.state); else toast(r.error, true); };

  return (
    <main className="page">
      <div className="page-head">
        <div><h1>My designs</h1><p>Pick a layout or build your own, add artwork, and sell it to tournament organizers.</p></div>
        <button type="button" className="primary" onClick={() => setPicking(true)}><Plus size={18} aria-hidden /> New design</button>
      </div>

      <section className="earnings" aria-label="Earnings">
        <p><strong>{ec(earned)}</strong> earned from {sales.length} {sales.length === 1 ? 'sale' : 'sales'}, worth {(earned / RULES.ecPerUsdt).toFixed(2)} USDT before cash-out fees.</p>
        <p className="hint">You keep {RULES.designerPercent}% of every sale.</p>
      </section>

      {mine.length === 0 && <p className="empty">You have no designs yet. Start a new one, or copy a sample below to see how it is built.</p>}
      <div className="wall">
        {mine.map(t => (
          <article key={t.id}>
            <ScaledPoster template={t} format={cover(t)} standings={standingsFor(t)} />
            <h2>{t.name || 'Untitled design'}</h2>
            <p><StatusTag status={t.status} /> {ec(t.priceEc)}, {state.purchases.filter(p => p.templateId === t.id).length} sold</p>
            <div className="actions">
              <button type="button" className="secondary" onClick={() => setOpen(t.id)}><Pencil size={15} aria-hidden /> {canEdit(t) ? 'Edit' : 'View'}</button>
              {t.status === 'review' && <button type="button" className="ghost" onClick={() => withdraw(t)}>Withdraw</button>}
              <button type="button" className="icon" aria-label={`Copy ${t.name}`} onClick={() => copy(t)}><Copy size={16} /></button>
              {canEdit(t) && !owns(state, t.id) && <button type="button" className="icon" aria-label={`Delete ${t.name || 'untitled design'}`} onClick={() => { if (window.confirm(`Delete "${t.name || 'Untitled design'}"? This cannot be undone.`)) setState(s => ({ ...s, templates: s.templates.filter(x => x.id !== t.id) })); }}><Trash2 size={16} /></button>}
            </div>
          </article>
        ))}
      </div>

      <h2 className="section">Samples to learn from</h2>
      <div className="wall small">
        {starters.map(t => <article key={t.id}><ScaledPoster template={t} format={cover(t)} standings={standingsFor(t)} /><h2>{t.name}</h2><div className="actions"><button type="button" className="secondary" onClick={() => copy(t)}><Copy size={15} aria-hidden /> Copy and edit</button></div></article>)}
      </div>
      {picking && <LayoutPicker template={blank} format="portrait" title="Choose a starting layout" onClose={() => setPicking(false)} onPick={id => { setPicking(false); add({ ...newTemplate(crypto.randomUUID(), ME), ...LAYOUTS[id].make() }); }} />}
    </main>
  );
}
