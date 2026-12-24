import { Download, Flag, RotateCcw, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { readImage } from '../lib/files';
import { buy, owns } from '../lib/market';
import { sampleLogo, standingsFor } from '../lib/samples';
import { useStore } from '../lib/store';
import { CANVAS, COLOUR_LABELS, EMPTY_CUSTOM, TRAITS, traitsOf, usedColours, type Customisation, type Format, type Template, type Trait } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';
import { download, exportPng } from '../poster/exportPng';
import { cover } from './Designs';
import { Choice, Field, ec } from './ui';

const sizes = (t: Template) => Object.fromEntries(t.formats.map(f => [f, CANVAS[f].label])) as Record<Format, string>;
/** Colours the designer unlocked that this design really uses. */
const openColours = (t: Template) => usedColours(t).filter(k => t.editableColours.includes(k));

/** Organizer: browse, buy with EC, then fill in and export. */
export function Market() {
  const { state } = useStore();
  const [view, setView] = useState<{ page: 'browse' | 'buy' | 'use'; id?: string }>({ page: 'browse' });
  const [want, setWant] = useState<Trait | 'all'>('all');
  const t = state.templates.find(x => x.id === view.id);
  if (view.page === 'use' && t && owns(state, t.id)) return <Use template={t} back={() => setView({ page: 'browse' })} />;

  const live = state.templates.filter(x => x.status === 'live' && !owns(state, x.id));
  const owned = state.templates.filter(x => owns(state, x.id));
  return (
    <main className="page">
      <div className="page-head"><div><h1>Poster designs</h1><p>Pick a look for your final standings. Buy it once and use it in all your tournaments.</p></div></div>
      {owned.length > 0 && (
        <>
          <h2 className="section first">Your designs</h2>
          <div className="wall small">{owned.map(x => <article key={x.id}><ScaledPoster template={x} format={cover(x)} standings={standingsFor(x)} custom={state.customs[x.id]} /><h2>{x.name}</h2><div className="actions"><button type="button" className="primary" onClick={() => setView({ page: 'use', id: x.id })}>Make a poster</button></div></article>)}</div>
          <h2 className="section">For sale</h2>
        </>
      )}
      {live.length === 0 && <p className="empty">You own every design that is for sale. New ones appear here after review.</p>}
      {live.length > 0 && <div className="filter"><Choice label="Show designs for" value={want} options={{ all: 'All', ...TRAITS }} onChange={setWant} /></div>}
      {live.length > 0 && !live.some(x => want === 'all' || traitsOf(x).includes(want)) && <p className="empty">No design for sale does this yet. Pick All to see the rest.</p>}
      <div className="wall">
        {live.filter(x => want === 'all' || traitsOf(x).includes(want)).map(x => (
          <article key={x.id}>
            <ScaledPoster template={x} format={cover(x)} standings={standingsFor(x)} watermark />
            <h2>{x.name}</h2>
            <p>By {x.designer}. {x.description}</p>
            <div className="actions"><button type="button" className="primary" onClick={() => setView({ page: 'buy', id: x.id })}>Buy for {ec(x.priceEc)}</button><ReportButton template={x} /></div>
          </article>
        ))}
      </div>
      {view.page === 'buy' && t && <BuyDialog template={t} close={() => setView({ page: 'browse' })} done={() => setView({ page: 'use', id: t.id })} />}
    </main>
  );
}

function ReportButton({ template }: { template: Template }) {
  const { state, setState, toast } = useStore();
  const reported = state.reports.some(r => r.templateId === template.id);
  return <button type="button" className="icon" disabled={reported} aria-label={reported ? `${template.name} reported` : `Report ${template.name}`} title={reported ? 'Reported' : 'Report stolen or unsuitable art'} onClick={() => {
    const reason = window.prompt('What is wrong with this design?')?.trim();
    if (!reason) return;
    setState(s => ({ ...s, reports: [...s.reports, { id: crypto.randomUUID(), templateId: template.id, reason, at: Date.now() }] }));
    toast('Reported. Espotz will look at it.');
  }}><Flag size={16} /></button>;
}

function BuyDialog({ template, close, done }: { template: Template; close: () => void; done: () => void }) {
  const { state, setState, toast } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const [format, setFormat] = useState<Format>(cover(template));
  useEffect(() => { ref.current?.showModal(); }, []);
  const teams = useMemo(() => standingsFor(template), [template]);
  const colours = openColours(template);
  const short = template.priceEc - state.organizerEc;
  const confirm = () => {
    const r = buy(state, template.id, crypto.randomUUID(), Date.now());
    if (!r.ok) return toast(r.error, true);
    setState(r.state);
    const filled = r.state.customs[template.id];
    toast(`You bought ${template.name}.${Object.keys(filled.logos).length + Object.keys(filled.texts).length ? ' Your logos and names from last time are already in place.' : ''}`); done();
  };
  return (
    <dialog ref={ref} onClose={close} aria-labelledby="buy-title">
      <div className="buy-preview"><Choice label="Preview format" value={format} options={sizes(template)} onChange={setFormat} /><ScaledPoster template={template} format={format} standings={teams} maxHeight={520} watermark /></div>
      <div className="buy-info">
        <h2 id="buy-title">Buy {template.name}</h2>
        <p>{template.description}</p>
        <h3>You can change</h3>
        <p>Logos, text{colours.length > 0 && `, and these colours: ${colours.map(k => COLOUR_LABELS[k].toLowerCase()).join(', ')}`}.</p>
        <h3>Stays as designed</h3>
        <p>Artwork, layout, fonts and sizes. Teams and points come from your match results.</p>
        <dl><dt>Price</dt><dd>{ec(template.priceEc)}</dd><dt>Your balance</dt><dd>{ec(state.organizerEc)}</dd><dt>After buying</dt><dd>{short > 0 ? `${ec(short)} short` : ec(-short)}</dd></dl>
        <button type="button" className="primary wide" disabled={short > 0} onClick={confirm}>Buy for {ec(template.priceEc)}</button>
        <button type="button" className="ghost wide" onClick={() => ref.current?.close()}>Cancel</button>
      </div>
    </dialog>
  );
}

function Use({ template, back }: { template: Template; back: () => void }) {
  const { state, setState, saveAsset, asset, toast } = useStore();
  const [format, setFormat] = useState<Format>(cover(template));
  const [busy, setBusy] = useState(false);
  const poster = useRef<HTMLDivElement>(null);
  const custom = state.customs[template.id] ?? EMPTY_CUSTOM;
  const set = (patch: Partial<Customisation>) => setState(s => ({ ...s, customs: { ...s.customs, [template.id]: { ...(s.customs[template.id] ?? EMPTY_CUSTOM), ...patch } } }));
  const teams = useMemo(() => standingsFor(template), [template]);
  const colours = openColours(template);
  // Only what this size shows. Result layers never appear here, so results cannot be typed in.
  const texts = template.texts.flatMap(d => (d.kind === 'text' && template.layouts[format].texts[d.id]?.visible ? [d] : []));
  const logos = template.logos.filter(d => !d.rank && !d.espotz && d.picture === undefined && template.layouts[format].logos[d.id]?.visible);

  const logo = async (id: string, file?: File) => {
    if (!file) return;
    try { const saved = saveAsset(await readImage(file, { kind: 'logo' })); set({ logos: { ...custom.logos, [id]: saved } }); }
    catch (e) { toast(e instanceof Error ? e.message : 'The upload failed.', true); }
  };
  const save = async () => {
    if (!poster.current) return;
    setBusy(true);
    try { download(await exportPng(poster.current, format), `standings-${template.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${format}.png`); toast('Poster downloaded.'); }
    catch { toast('The poster could not be exported. Try again.', true); }
    finally { setBusy(false); }
  };

  return (
    <main className="page">
      <div className="page-head">
        <div><button type="button" className="ghost flush" onClick={back}>Back to designs</button><h1>{template.name}</h1><p>Sample results from Harbour Winter Cup 2026.</p></div>
        <div className="actions"><Choice label="Poster format" value={format} options={sizes(template)} onChange={setFormat} /><button type="button" className="primary" disabled={busy} onClick={save}><Download size={18} aria-hidden /> {busy ? 'Preparing…' : `Download ${CANVAS[format].label}`}</button></div>
      </div>
      <div className="use">
        <ScaledPoster template={template} format={format} standings={teams} custom={custom} posterRef={poster} maxHeight={Math.max(480, window.innerHeight - 210)} />
        <aside>
          <h2>Text</h2>
          {texts.map(d => <Field key={d.id} label={d.name}>{fid => <input id={fid} maxLength={80} value={custom.texts[d.id] ?? d.text} onChange={e => set({ texts: { ...custom.texts, [d.id]: e.target.value } })} />}</Field>)}
          <h2>Logos</h2>
          {logos.map(({ id, name }) => (
            <label key={id} className="upload"><span className="upload-thumb"><img src={asset(custom.logos[id]) ?? sampleLogo(id)} alt="" /></span><span><b>{name}</b><small>Replace</small></span><Upload size={16} aria-hidden />
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { void logo(id, e.target.files?.[0]); e.target.value = ''; }} /></label>
          ))}
          {colours.length > 0 && <><h2>Colours</h2><ul className="colours">{colours.map(k => <li key={k}><input type="color" aria-label={`${COLOUR_LABELS[k]} colour`} value={custom.colours[k] ?? template.colours[k]} onChange={e => set({ colours: { ...custom.colours, [k]: e.target.value } })} /><span>{COLOUR_LABELS[k]}</span></li>)}</ul></>}
          <button type="button" className="secondary wide" onClick={() => set(EMPTY_CUSTOM)}><RotateCcw size={15} aria-hidden /> Reset to the original</button>
          <p className="hint">Teams, ranks and points come from match results and cannot be typed in here.</p>
        </aside>
      </div>
    </main>
  );
}
