import { memo, useDeferredValue } from 'react';
import { follow } from '../lib/autosize';
import { CANVAS, FORMATS, type Format, type Standing, type Template } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';

export interface SizeRailProps { template: Template; format: Format; standings: Standing[]; disabled: boolean; onPick: (f: Format) => void; onChange: (t: Template) => void }

const Small = memo(function Small({ template, format, standings }: { template: Template; format: Format; standings: Standing[] }) {
  return <ScaledPoster template={template} format={format} standings={standings} maxHeight={240} />;
});

/** Every size, live, beside the poster being edited. */
export function SizeRail({ template, format, standings, disabled, onPick, onChange }: SizeRailProps) {
  // The other sizes may lag a moment, so dragging on the big poster stays quick.
  const later = useDeferredValue(template);
  const state = (f: Format) => {
    if (f === format) return 'Editing';
    const auto = template.auto;
    if (!auto) return '';
    return auto.ownLayout.includes(f) ? 'Changed by you' : f === auto.main ? 'Main size' : 'Follows';
  };
  return (
    <aside className="size-rail" aria-label="Poster sizes">
      {FORMATS.map(f => {
        const { label } = CANVAS[f], sold = template.formats.includes(f);
        return (
          <div key={f} className={f === format ? 'rail-size on' : 'rail-size'}>
            <button type="button" className="rail-pick" aria-pressed={f === format} aria-label={`Edit the ${label} size`} onClick={() => onPick(f)}>
              <span className="rail-poster" aria-hidden="true"><Small template={f === format ? template : later} format={f} standings={standings} /></span>
              <b>{label}</b>
            </button>
            <small title={state(f) === 'Follows' ? 'Changes on your main size are repeated here' : undefined}>{state(f)}</small>
            <label className="check"><input type="checkbox" checked={sold} disabled={disabled || (sold && template.formats.length === 1)} aria-label={`Sell the ${label} size`} onChange={e => onChange({ ...template, formats: FORMATS.filter(x => (x === f ? e.target.checked : template.formats.includes(x))) })} /> Sell</label>
            {template.auto?.ownLayout.includes(f) && <button type="button" className="rail-follow" disabled={disabled} aria-label={`Make the ${label} size follow again`} onClick={() => onChange(follow(template, f))}>Follow again</button>}
          </div>
        );
      })}
    </aside>
  );
}
