import { useEffect, useMemo, useRef } from 'react';
import { LAYOUTS, LAYOUT_IDS, type LayoutId } from '../lib/layouts';
import { standingsFor } from '../lib/samples';
import type { Format, Template } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';

/** Shows every starting layout drawn with the design's own art and colours. */
export function LayoutPicker({ template, format, title, onPick, onClose }: { template: Template; format: Format; title: string; onPick: (id: LayoutId) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const options = useMemo(() => LAYOUT_IDS.map(id => { const t: Template = { ...template, ...LAYOUTS[id].make() }; return { id, t, teams: standingsFor(t) }; }), [template]);
  return (
    <dialog ref={ref} className="picker" onClose={onClose} aria-labelledby="picker-title">
      <header><div><h2 id="picker-title">{title}</h2><p className="hint">This is only a starting point. You can move, add and remove everything afterwards.</p></div><button type="button" className="secondary" onClick={() => ref.current?.close()}>Cancel</button></header>
      <div className="picker-wall">
        {options.map(({ id, t, teams }) => (
          <button key={id} type="button" className="layout-card" onClick={() => onPick(id)}>
            <ScaledPoster template={t} format={format} standings={teams} />
            <b>{LAYOUTS[id].name}</b><small>{LAYOUTS[id].about}</small>
          </button>
        ))}
      </div>
    </dialog>
  );
}
