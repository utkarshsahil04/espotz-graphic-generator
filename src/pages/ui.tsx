import { useId, useState, type ReactNode } from 'react';
import { FONTS, type FontName, type Status } from '../lib/template';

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
