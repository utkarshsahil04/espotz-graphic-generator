import { BadgeCheck, Eye, EyeOff, GripVertical, Image, ImagePlus, Lock, Medal, Shapes, Table2, Type, Unlock, Users } from 'lucide-react';
import { useState } from 'react';
import { TABLE, layerKind, layerName, stackOf, type LayerKind, type Layout, type Template } from '../lib/template';

const ICON: Record<LayerKind, typeof Type> = { table: Table2, text: Type, result: Medal, shape: Shapes, logo: Image, team: Users, picture: ImagePlus, espotz: BadgeCheck };
/** Says in plain words who fills the layer in, because that is what makes a design work for others. */
export const WHO: Record<LayerKind, string> = {
  table: 'Filled from match results', result: 'Filled from match results', team: 'Filled from match results',
  text: 'Organizer types this', logo: 'Organizer adds this', picture: 'Your art, stays as it is', shape: 'Decoration, stays as it is', espotz: 'Espotz logo, stays as it is',
};

interface Props { template: Template; layout: Layout; selected: string | null; disabled: boolean; onSelect: (id: string) => void; onHide: (id: string) => void; onLock: (id: string) => void; onMove: (id: string, to: number) => void }
/** The front of the poster is at the top of the list. Drag to change what is in front. */
export function LayersPanel({ template, layout, selected, disabled, onSelect, onHide, onLock, onMove }: Props) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const stack = stackOf(template), list = [...stack].reverse();
  const end = () => { setDrag(null); setOver(null); };
  return (
    <>
      <p className="hint">The top of this list is the front of the poster. Drag a layer up or down to change what covers what.</p>
      <ul className="layers">
        {list.map(id => {
          const kind = layerKind(template, id), Icon = ICON[kind], name = layerName(template, id);
          const visible = id === TABLE || !!(layout.texts[id] ?? layout.logos[id])?.visible, locked = !!template.locked?.includes(id);
          const below = drag && over === id && stack.indexOf(drag) > stack.indexOf(id);
          return (
            <li key={id} draggable={!disabled} className={[selected === id && 'on', !visible && 'off', drag === id && 'dragging', over === id && drag !== id && (below ? 'drop-below' : 'drop-above')].filter(Boolean).join(' ')}
              onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); setDrag(id); }}
              onDragOver={e => { if (!drag) return; e.preventDefault(); setOver(id); }}
              onDrop={e => { if (!drag) return; e.preventDefault(); if (drag !== id) onMove(drag, stack.indexOf(id)); end(); }} onDragEnd={end}>
              <GripVertical size={14} className="grip" aria-hidden />
              <button type="button" className="layer-pick" aria-pressed={selected === id} onClick={() => onSelect(id)}><Icon size={16} aria-hidden /><span><b>{name}</b><small>{visible ? WHO[kind] : 'Hidden on this size'}</small></span></button>
              <button type="button" className={locked ? 'icon small set' : 'icon small'} disabled={disabled} aria-pressed={locked} aria-label={`${locked ? 'Unlock' : 'Lock'} ${name}`} title={locked ? 'Unlock' : 'Lock, so you cannot move it by accident'} onClick={() => onLock(id)}>{locked ? <Lock size={14} /> : <Unlock size={14} />}</button>
              {id === TABLE ? <span className="icon small" /> : <button type="button" className={visible ? 'icon small' : 'icon small set'} disabled={disabled} aria-label={`${visible ? 'Hide' : 'Show'} ${name}`} title={visible ? 'Hide on this size' : 'Show on this size'} onClick={() => onHide(id)}>{visible ? <Eye size={14} /> : <EyeOff size={14} />}</button>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
