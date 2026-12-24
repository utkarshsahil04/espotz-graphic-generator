import { useMemo, useState } from 'react';
import { checkTemplate } from '../lib/checks';
import { moveTo } from '../lib/market';
import { TEST_CASES, standingsFor, type TestCase } from '../lib/samples';
import { useStore } from '../lib/store';
import { type Status } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';
import { Choice, ec } from './ui';

const QUESTIONS = ['No team names, scores or other text painted into the artwork', 'No game characters, game logos or brands the designer does not own', 'Names and points are easy to read on every size'];

/** Espotz staff: approve designs before they go on sale, and handle reports. */
export function Review() {
  const { state, setState, toast } = useStore();
  const queue = state.templates.filter(t => t.status === 'review');
  const [picked, setPicked] = useState<string | null>(null);
  const [test, setTest] = useState<TestCase>('long');
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const current = queue.find(t => t.id === picked) ?? queue[0];
  const teams = useMemo(() => (current ? standingsFor(current, test) : []), [current, test]);

  const act = (id: string, status: Status, message: string) => {
    const r = moveTo(state, id, status, note);
    if (!r.ok) return toast(r.error, true);
    setState({ ...r.state, reports: status === 'removed' ? r.state.reports.filter(x => x.templateId !== id) : r.state.reports });
    setTicks({}); setNote(''); setPicked(null); toast(message);
  };

  return (
    <main className="page">
      <div className="page-head"><div><h1>Review designs</h1><p>Check each design with difficult data before organizers can buy it.</p></div></div>
      {!current && <p className="empty">Nothing is waiting for review. Designs appear here when a designer sends them.</p>}
      {current && (
        <div className="review">
          <div>
            {queue.length > 1 && <Choice label="Design to review" value={current.id} options={Object.fromEntries(queue.map(t => [t.id, t.name]))} onChange={v => { setPicked(v); setTicks({}); setNote(''); }} />}
            <Choice label="Test data" value={test} options={TEST_CASES} onChange={setTest} />
            <div className="pair">{current.formats.map(f => <ScaledPoster key={f} template={current} format={f} standings={teams} />)}</div>
          </div>
          <aside>
            <h2>{current.name}</h2>
            <p>By {current.designer}, {ec(current.priceEc)}</p>
            <p>{current.description}</p>
            <h3>Automatic checks</h3>
            {checkTemplate(current).length === 0 ? <p className="good">All passed.</p> : <ul className="checks">{checkTemplate(current).map((c, i) => <li key={i} className={c.level}>{c.message}</li>)}</ul>}
            <h3>Check by eye</h3>
            {QUESTIONS.map(q => <label key={q} className="check top"><input type="checkbox" checked={!!ticks[q]} onChange={e => setTicks({ ...ticks, [q]: e.target.checked })} /> {q}</label>)}
            <button type="button" className="primary wide" disabled={!QUESTIONS.every(q => ticks[q])} onClick={() => act(current.id, 'live', `${current.name} is now on sale.`)}>Approve and put on sale</button>
            <label className="field">What should the designer change?<textarea rows={3} value={note} onChange={e => setNote(e.target.value)} /></label>
            <button type="button" className="secondary wide" disabled={!note.trim()} onClick={() => act(current.id, 'changes', 'Sent back to the designer.')}>Ask for changes</button>
          </aside>
        </div>
      )}

      <h2 className="section">Reported designs</h2>
      {state.reports.length === 0 && <p className="empty">No reports.</p>}
      <ul className="reports">
        {state.reports.map(r => {
          const t = state.templates.find(x => x.id === r.templateId);
          return (
            <li key={r.id}>
              <span><b>{t?.name}</b> {r.reason}</span>
              <button type="button" className="ghost" onClick={() => setState(s => ({ ...s, reports: s.reports.filter(x => x.id !== r.id) }))}>Dismiss</button>
              {t?.status === 'live' && <button type="button" className="danger" onClick={() => act(t.id, 'removed', `${t.name} was removed from sale.`)}>Remove from sale</button>}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
