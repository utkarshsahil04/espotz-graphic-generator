import { useEffect, useMemo, useRef, useState } from 'react';
import { LAYOUTS, LAYOUT_IDS, type LayoutId } from '../lib/layouts';
import { standingsFor } from '../lib/samples';
import { TRAITS, applyArrangement, traitsOf, type Format, type Template, type Trait } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';
import { Choice } from './ui';

/** Shows every starting layout drawn with the design's own art and colours. */
export function LayoutPicker({ template, format, title, onPick, onClose }: { template: Template; format: Format; title: string; onPick: (id: LayoutId) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const options = useMemo(() => LAYOUT_IDS.map(id => { const t = applyArrangement(template, LAYOUTS[id].make()); return { id, t, teams: standingsFor(t, traitsOf(t).includes('many') ? 'many' : 'normal') }; }), [template]);
  const [want, setWant] = useState<Trait | 'all'>('all');
  return (
    <dialog ref={ref} className="picker" onClose={onClose} aria-labelledby="picker-title">
      <header><div><h2 id="picker-title">{title}</h2><p className="hint">This is only a starting point. You can move, add and remove everything afterwards.</p></div><button type="button" className="secondary" onClick={() => ref.current?.close()}>Cancel</button></header>
      <Choice label="Show layouts for" value={want} options={{ all: 'All', ...TRAITS }} onChange={setWant} />
      <div className="picker-wall">
        {options.filter(o => want === 'all' || traitsOf(o.t).includes(want)).map(({ id, t, teams }) => (
          <button key={id} type="button" className="layout-card" aria-label={`${LAYOUTS[id].name}. ${LAYOUTS[id].about}.`} onClick={() => onPick(id)}>
            <ScaledPoster template={t} format={format} standings={teams} />
            <b>{LAYOUTS[id].name}</b><small>{LAYOUTS[id].about}</small>
          </button>
        ))}
      </div>
    </dialog>
  );
}
