import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { startLayout } from '../lib/autosize';
import { LAYOUTS, LAYOUT_IDS, type LayoutId } from '../lib/layouts';
import { standingsFor } from '../lib/samples';
import { CANVAS, TRAITS, traitsOf, type Format, type Standing, type Template, type Trait } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';
import { Choice } from './ui';

/** A live poster is heavy, so each one is drawn only once it is nearly on screen. */
const Preview = memo(function Preview({ template, format, standings }: { template: Template; format: Format; standings: Standing[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: '300px' });
    io.observe(box.current!);
    return () => io.disconnect();
  }, [near]);
  return <div ref={box} className="layout-preview" style={{ aspectRatio: `${CANVAS[format].w} / ${CANVAS[format].h}` }}>{near && <ScaledPoster template={template} format={format} standings={standings} />}</div>;
});

/** Every starting layout drawn with the design's own art. dress can recolour each one before it is shown. */
export function LayoutWall({ template, format, dress, onPick }: { template: Template; format: Format; dress?: (t: Template) => Template; onPick: (id: LayoutId, t: Template) => void }) {
  const options = useMemo(() => LAYOUT_IDS.map(id => {
    const arranged = startLayout(template, id), t = dress ? dress(arranged) : arranged;
    // Taken from the layout itself, so one made for a big picture is still found once the picture is in.
    const traits = traitsOf(LAYOUTS[id].make());
    return { id, t, traits, teams: standingsFor(t, traits.includes('many') ? 'many' : 'normal') };
  }), [template, dress]);
  const [want, setWant] = useState<Trait | 'all'>('all');
  return (
    <>
      <Choice label="Show layouts for" value={want} options={{ all: 'All', ...TRAITS }} onChange={setWant} />
      <div className="picker-wall">
        {options.filter(o => want === 'all' || o.traits.includes(want)).map(({ id, t, teams }) => (
          <button key={id} type="button" className="layout-card" aria-label={`${LAYOUTS[id].name}. ${LAYOUTS[id].about}.`} onClick={() => onPick(id, t)}>
            <Preview template={t} format={format} standings={teams} />
            <b>{LAYOUTS[id].name}</b><small>{LAYOUTS[id].about}</small>
          </button>
        ))}
      </div>
    </>
  );
}

/** The layout choice on its own, for changing the layout of a design. */
export function LayoutPicker({ template, format, title, onPick, onClose }: { template: Template; format: Format; title: string; onPick: (id: LayoutId) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="picker" onClose={onClose} aria-labelledby="picker-title">
      <header><div><h2 id="picker-title">{title}</h2><p className="hint">This is only a starting point. You can move, add and remove everything afterwards.</p></div><button type="button" className="secondary" onClick={() => ref.current?.close()}>Cancel</button></header>
      <LayoutWall template={template} format={format} onPick={id => onPick(id)} />
    </dialog>
  );
}
