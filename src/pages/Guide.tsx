import { Check } from 'lucide-react';

export const STEPS = { picture: 'Picture', style: 'Style', layers: 'Text and logos', publish: 'Publish' } as const;
export type StepId = keyof typeof STEPS;
export const STEP_IDS = Object.keys(STEPS) as StepId[];

/** The only navigation of the editor. Any step can be opened at any time. */
export function Guide({ current, done, onPick }: { current: StepId; done: Record<StepId, boolean>; onPick: (s: StepId) => void }) {
  return (
    <nav className="ed-steps" aria-label="Steps">
      <ol>
        {STEP_IDS.map((s, i) => (
          <li key={s} className={done[s] ? 'done' : ''}>
            <button type="button" aria-current={s === current ? 'step' : undefined} onClick={() => onPick(s)}>
              <i aria-hidden="true">{done[s] ? <Check size={12} strokeWidth={3} /> : i + 1}</i>
              <span>{STEPS[s]}</span>{done[s] && <span className="sr">, done</span>}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
