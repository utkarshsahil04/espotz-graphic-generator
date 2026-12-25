import { ImagePlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { artColours, fillSizes } from '../lib/autosize';
import { readSource } from '../lib/files';
import { newTemplate } from '../lib/samples';
import { useStore } from '../lib/store';
import { CANVAS, FORMATS, type Template } from '../lib/template';
import { ME } from './Designs';
import { LayoutWall } from './LayoutPicker';

export interface StartDialogProps { onClose: () => void; onDone: (t: Template) => void }
/** The design waiting for its layout. Its pictures are held as data until a layout is picked, so nothing is stored for a cancelled start. */
interface Ready { template: Template; dress?: (t: Template) => Template }

/** New design: upload one picture, then pick how the results sit on it. */
export function StartDialog({ onClose, onDone }: StartDialogProps) {
  const { saveAsset } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const [over, setOver] = useState(false);
  const hasPicture = !!ready?.template.auto?.source;
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);

  const blank = () => newTemplate(crypto.randomUUID(), ME);
  const take = async (file: File | undefined) => {
    if (!file || busy) return;
    setProblem(''); setBusy('Reading your picture');
    try {
      const source = await readSource(file);
      const template = await fillSizes(blank(), source, url => url, f => setBusy(`Making the ${CANVAS[f].label} size`));
      setBusy('Matching the colours to your picture');
      setReady({ template, dress: await artColours(template, id => id ?? undefined) });
    } catch (e) { setProblem(e instanceof Error ? e.message : 'The picture could not be used. Try another one.'); }
    setBusy('');
  };
  const close = () => { if (!hasPicture || window.confirm('Leave without making this design? You will have to upload the picture again.')) ref.current!.close(); };
  const pick = (t: Template) => {
    if (!t.auto?.source) return onDone(t);
    const art = { ...t.art };
    for (const f of FORMATS) if (art[f]) art[f] = saveAsset(art[f]!);
    onDone({ ...t, art, auto: { ...t.auto, source: saveAsset(t.auto.source) } });
  };
  const input = (label: string) => <input type="file" accept="image/png,image/jpeg,image/webp" aria-label={label} disabled={!!busy} onChange={e => { void take(e.target.files?.[0]); e.target.value = ''; }} />;

  return (
    <dialog ref={ref} className="picker start" aria-labelledby="start-title" onClose={onClose}
      onCancel={e => e.preventDefault()} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); close(); } }}
      // A picture dropped beside the drop area must not make the browser leave the page.
      onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={e => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}>
      <header>
        <div>
          <h2 id="start-title">{ready ? 'Pick a layout' : 'New design'}</h2>
          <p className="hint">{ready ? 'This is only a starting point. You can move, add and remove everything afterwards.' : 'One picture is enough. We make the Story and both post sizes from it.'}</p>
        </div>
        <button type="button" className="secondary" onClick={close}>Cancel</button>
      </header>
      <p className="start-state" role="status">{busy && <><span className="spin" aria-hidden />{busy}</>}</p>
      {problem && <p className="start-problem" role="alert">{problem}</p>}

      {!ready && (
        <>
          <label className={over ? 'drop-big over' : 'drop-big'}>
            <ImagePlus size={40} aria-hidden />
            <b>Drop your GFX here</b>
            <span className="primary">Choose a picture</span>
            <small>PNG, JPG or WebP up to 15 MB. Leave out team names and scores, they are added for you.</small>
            {input('Choose a picture')}
          </label>
          <button type="button" className="ghost start-blank" disabled={!!busy} onClick={() => setReady({ template: blank() })}>Start without a picture</button>
        </>
      )}

      {ready && (
        <>
          <div className="start-made">
            {hasPicture && FORMATS.map(f => <figure key={f}><img src={ready.template.art[f]!} alt={`Your picture as ${CANVAS[f].label}`} /><figcaption>{CANVAS[f].label}</figcaption></figure>)}
            <div>
              <p>{hasPicture ? 'All three sizes are ready, with colours taken from your picture.' : 'No picture yet. You can add one later.'}</p>
              <label className="secondary as-button">{hasPicture ? 'Use a different picture' : 'Add a picture'}{input(hasPicture ? 'Use a different picture' : 'Add a picture')}</label>
            </div>
          </div>
          <LayoutWall template={ready.template} format="portrait" dress={ready.dress} onPick={(_, t) => pick(t)} />
        </>
      )}
    </dialog>
  );
}
