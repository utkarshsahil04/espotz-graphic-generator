import { useId, useRef, useState, type ReactNode } from 'react';
import { swatchKeys } from '../lib/editorLists';
import { COLOUR_LABELS, FONTS, type ColourKey, type FontName, type Status } from '../lib/template';

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label>{children(id)}{hint && <p className="hint">{hint}</p>}</div>;
}

/** Applies a number as soon as it is in range. Half-typed or out-of-range numbers wait until you leave the field. */
export function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const finish = () => {
    const n = Number(draft);
    if (draft?.trim() && Number.isFinite(n) && (n < min || n > max)) onChange(Math.min(max, Math.max(min, Math.round(n))));
    setDraft(null);
  };
  return <Field label={label}>{id => <input id={id} type="number" value={draft ?? Math.round(value)} min={min} max={max} onBlur={finish} onKeyDown={e => { if (e.key === 'Enter') finish(); }} onChange={e => {
    const n = e.target.valueAsNumber;
    setDraft(e.target.value);
    if (Number.isFinite(n) && n >= min && n <= max) onChange(Math.round(n));
  }} />}</Field>;
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {(Object.keys(options) as T[]).map(k => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{options[k]}</button>)}
    </div>
  );
}

const STATUS: Record<Status, string> = { draft: 'Draft', review: 'In review', changes: 'Changes needed', live: 'On sale', removed: 'Removed from sale' };
export const StatusTag = ({ status }: { status: Status }) => <span className={`status ${status}`}>{STATUS[status]}</span>;
export const ec = (n: number) => `${n.toLocaleString('en-IN')} EC`;

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return <Field label={label}>{id => <select id={id} value={value} onChange={e => onChange(e.target.value as T)}>{(Object.keys(options) as T[]).map(k => <option key={k} value={k}>{options[k]}</option>)}</select>}</Field>;
}
export const FontPicker = ({ value, onChange }: { value: FontName; onChange: (f: FontName) => void }) =>
  <Field label="Font">{id => <select id={id} value={value} style={{ fontFamily: `"${value}"` }} onChange={e => onChange(e.target.value as FontName)}>{FONTS.map(f => <option key={f} style={{ fontFamily: `"${f}"` }}>{f}</option>)}</select>}</Field>;
export const Check = ({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }) =>
  <label className="check"><input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} /> {label}</label>;

/** A slider for quick changes, with a number box for exact ones. The box may go past the end of the slider. */
export function Slider({ label, value, min, max, limit = max, onChange }: { label: string; value: number; min: number; max: number; limit?: number; onChange: (n: number) => void }) {
  return (
    <div className="slider-row">
      <label className="field">{label}<input type="range" min={min} max={Math.max(max, Math.round(value))} value={Math.round(value)} onChange={e => onChange(e.target.valueAsNumber)} /></label>
      <NumberField label={`${label}, exact`} value={value} min={min} max={limit} onChange={onChange} />
    </div>
  );
}

/** The design's own colours as dots to tap. */
export function ColourDots({ label, colours, value, onChange }: { label: string; colours: Record<ColourKey, string>; value: ColourKey; onChange: (k: ColourKey) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field-label">{label}: {COLOUR_LABELS[value].toLowerCase()}</span>
      <div className="dots">
        {swatchKeys(colours, value).map(k => <button key={k} type="button" aria-pressed={k === value} aria-label={COLOUR_LABELS[k]} title={COLOUR_LABELS[k]} style={{ background: colours[k] }} onClick={() => onChange(k)} />)}
      </div>
    </div>
  );
}

/** A font list where every name is drawn in its own font. */
export function FontMenu({ value, onChange }: { value: FontName; onChange: (f: FontName) => void }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = () => { setOpen(false); toggle.current?.focus(); };
  return (
    <div className="field font-menu" onKeyDown={e => { if (open && e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <span className="field-label" id={id}>Font</span>
      <button ref={toggle} type="button" className="font-current" aria-expanded={open} aria-describedby={id} style={{ fontFamily: `"${value}"` }} onClick={() => setOpen(!open)}>{value}<span aria-hidden="true">{open ? '▴' : '▾'}</span></button>
      {open && (
        <div className="font-list" role="group" aria-labelledby={id}>
          {FONTS.map(f => <button key={f} type="button" aria-pressed={f === value} style={{ fontFamily: `"${f}"` }} onClick={() => { onChange(f); close(); }}>{f}</button>)}
        </div>
      )}
    </div>
  );
}
