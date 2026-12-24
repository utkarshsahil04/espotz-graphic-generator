import { Check, X } from 'lucide-react';
import { useState } from 'react';

const KEY = 'espotz-studio-guide-hidden';
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const save = (hidden: boolean) => { try { localStorage.setItem(KEY, hidden ? '1' : '0'); } catch { /* Private windows may block this. The guide simply comes back. */ } };

export interface Step { name: string; help: string; done: boolean; go: () => void }
/** Four short steps. Each one opens the right place, and it can always be hidden. */
export function Guide({ steps }: { steps: Step[] }) {
  const [hidden, setHidden] = useState(read);
  const next = steps.findIndex(s => !s.done);
  if (hidden) return <button type="button" className="ghost flush" onClick={() => { save(false); setHidden(false); }}>Show the steps</button>;
  return (
    <nav className="guide-steps" aria-label="Steps to publish">
      <ol>
        {steps.map((s, i) => (
          <li key={s.name} className={s.done ? 'done' : i === next ? 'next' : ''}>
            <button type="button" onClick={s.go} aria-label={`Step ${i + 1}: ${s.name}${s.done ? ', done' : ''}`}><i aria-hidden="true">{s.done ? <Check size={12} strokeWidth={3} /> : i + 1}</i><span><b>{s.name}</b>{i === next && <small>{s.help}</small>}</span></button>
          </li>
        ))}
      </ol>
      <button type="button" className="icon small" aria-label="Hide the steps" title="Hide the steps" onClick={() => { save(true); setHidden(true); }}><X size={14} /></button>
    </nav>
  );
}
