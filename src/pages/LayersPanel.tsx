import { ArrowDown, ArrowUp, BadgeCheck, ChevronRight, Eye, EyeOff, GripVertical, Image, ImagePlus, Medal, Shapes, Table2, Type, Users } from 'lucide-react';
import { useState } from 'react';
import { LAYER_GROUPS, groupLayers, shorten } from '../lib/editorLists';
import { TABLE, layerKind, layerName, stackOf, type LayerKind, type Layout, type Template } from '../lib/template';

const ICON: Record<LayerKind, typeof Type> = { table: Table2, text: Type, result: Medal, shape: Shapes, logo: Image, team: Users, picture: ImagePlus, espotz: BadgeCheck };
/** Says in plain words who fills the layer in, because that is what makes a design work for others. */
export const WHO: Record<LayerKind, string> = {
  table: 'Filled from match results', result: 'Filled from match results', team: 'Filled from match results',
  text: 'Organizer types this', logo: 'Organizer adds this', picture: 'Your art, stays as it is', shape: 'Decoration, stays as it is', espotz: 'Espotz logo, stays as it is',
};
const shownOn = (layout: Layout, id: string) => id === TABLE || !!(layout.texts[id] ?? layout.logos[id])?.visible;

interface ListProps { template: Template; layout: Layout; disabled: boolean; decorationOpen: boolean; onDecoration: (open: boolean) => void; onSelect: (id: string) => void; onHide: (id: string) => void }
/** Everything on the poster, grouped by who fills it in. */
export function LayersPanel({ template, layout, disabled, decorationOpen, onDecoration, onSelect, onHide }: ListProps) {
  const row = (id: string) => {
    const kind = layerKind(template, id), Icon = ICON[kind], name = layerName(template, id), visible = shownOn(layout, id);
    const def = template.texts.find(d => d.id === id);
    const sub = !visible ? 'Hidden on this size' : def?.kind === 'text' ? shorten(def.text) : '';
    return (
      <li key={id} className={visible ? undefined : 'off'}>
        <button type="button" className="layer-pick" data-layer={id} onClick={() => onSelect(id)}><Icon size={16} aria-hidden /><span><b>{name}</b>{sub && <small>{sub}</small>}</span></button>
        {id !== TABLE && <button type="button" className={visible ? 'icon small' : 'icon small set'} disabled={disabled} aria-label={`${visible ? 'Hide' : 'Show'} ${name}`} title={visible ? 'Hide on this size' : 'Show on this size'} onClick={() => onHide(id)}>{visible ? <Eye size={15} /> : <EyeOff size={15} />}</button>}
      </li>
    );
  };
  return (
    <>
      {groupLayers(template).map(({ group, ids }) => (group === 'decoration' ? (
        <details key={group} className="layer-group" open={decorationOpen} onToggle={e => onDecoration(e.currentTarget.open)}>
          <summary><ChevronRight size={14} aria-hidden /> {LAYER_GROUPS[group]} ({ids.length})</summary>
          <ul className="layers">{ids.map(row)}</ul>
        </details>
      ) : (
        <section key={group} className="layer-group">
          <h3>{LAYER_GROUPS[group]}</h3>
          <ul className="layers">{ids.map(row)}</ul>
        </section>
      )))}
    </>
  );
}

interface OrderProps { template: Template; layout: Layout; disabled: boolean; onMove: (id: string, to: number) => void }
/** The front of the poster is at the top. Drag a row, or use its arrows. */
export function OrderList({ template, layout, disabled, onMove }: OrderProps) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const stack = stackOf(template), list = [...stack].reverse();
  const end = () => { setDrag(null); setOver(null); };
  return (
    <ul className="layers order">
      {list.map((id, i) => {
        const Icon = ICON[layerKind(template, id)], name = layerName(template, id);
        const below = drag && over === id && stack.indexOf(drag) > stack.indexOf(id);
        return (
          <li key={id} draggable={!disabled} className={[!shownOn(layout, id) && 'off', drag === id && 'dragging', over === id && drag !== id && (below ? 'drop-below' : 'drop-above')].filter(Boolean).join(' ')}
            onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); setDrag(id); }}
            onDragOver={e => { if (!drag) return; e.preventDefault(); setOver(id); }}
            onDrop={e => { if (!drag) return; e.preventDefault(); if (drag !== id) onMove(drag, stack.indexOf(id)); end(); }} onDragEnd={end}>
            <GripVertical size={14} className="grip" aria-hidden />
            <span className="layer-pick"><Icon size={16} aria-hidden /><span><b>{name}</b></span></span>
            <button type="button" className="icon small" disabled={disabled || i === 0} aria-label={`Move ${name} towards the front`} title="Towards the front" onClick={() => onMove(id, stack.indexOf(id) + 1)}><ArrowUp size={15} /></button>
            <button type="button" className="icon small" disabled={disabled || i === list.length - 1} aria-label={`Move ${name} towards the back`} title="Towards the back" onClick={() => onMove(id, stack.indexOf(id) - 1)}><ArrowDown size={15} /></button>
          </li>
        );
      })}
    </ul>
  );
}
