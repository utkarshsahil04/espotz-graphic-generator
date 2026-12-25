import { ImagePlus, LayoutTemplate, Palette, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { artColours, asAuto, bakeArt, cropWindow, fillSizes, fitFor, loadImage, wholePlace } from '../lib/autosize';
import { readImage, readSource } from '../lib/files';
import { useStore } from '../lib/store';
import { CANVAS, FORMATS, type ArtFit, type AutoSizes, type Format, type Template } from '../lib/template';
import { Choice } from './ui';

export interface ArtPanelProps { template: Template; format: Format; disabled: boolean; onChange: (t: Template) => void; onFormat: (f: Format) => void; onChangeLayout: () => void }

const MODES = { crop: 'Fill', extend: 'Show all' } as const;
const ACCEPT = 'image/png,image/jpeg,image/webp';

/** Step 1: one upload that becomes every size. */
export function ArtPanel({ template, format, disabled, onChange, onChangeLayout }: ArtPanelProps) {
  const { asset, saveAsset, toast } = useStore();
  const [busy, setBusy] = useState('');
  const [offer, setOffer] = useState(false);
  const [over, setOver] = useState(false);
  // Drawing takes a moment, so results are added to the design as it is by then, not as it was.
  const latest = useRef(template);
  latest.current = template;
  const auto = template.auto, source = asset(auto?.source), picture = useImage(source);
  const { label } = CANVAS[format];
  const own = !!auto?.ownArt.includes(format);
  const current = asset(template.art[format]);

  const work = async (what: string, job: () => Promise<void>) => {
    if (disabled || busy) return;
    setBusy(what);
    try { await job(); } catch (e) { toast(e instanceof Error ? e.message : 'The upload failed.', true); }
    setBusy('');
  };
  const put = (art: Partial<Template['art']>, patch: Partial<AutoSizes>, rest: Partial<Template> = {}) => {
    const t = latest.current;
    onChange({ ...t, ...rest, art: { ...t.art, ...art }, auto: { ...asAuto(t), ...patch } });
  };

  const replace = (file: File | undefined) => file && work('Making every size', async () => {
    const next = await fillSizes(latest.current, await readSource(file), saveAsset);
    onChange({ ...latest.current, art: next.art, auto: { ...next.auto!, ownLayout: latest.current.auto?.ownLayout ?? [] } });
    setOffer(true);
    toast('Picture added to every size.');
  });
  const match = () => work('Matching colours', async () => {
    const dress = await artColours(latest.current, asset);
    onChange(dress(latest.current));
    setOffer(false);
    toast('Colours taken from your picture. Undo brings the old ones back.');
  });
  const refit = (fit: ArtFit) => picture && work(`Updating ${label}`, async () => {
    const id = saveAsset(await bakeArt(picture, fit, format));
    put({ [format]: id }, { fits: { ...latest.current.auto?.fits, [format]: fit } });
  });
  const ownPicture = (file: File | undefined) => file && work(`Adding the ${label} picture`, async () => {
    const id = saveAsset(await readImage(file, { kind: 'art', format }));
    const ownArt = asAuto(latest.current).ownArt;
    put({ [format]: id }, { ownArt: FORMATS.filter(f => f === format || ownArt.includes(f)) }, { formats: FORMATS.filter(f => f === format || latest.current.formats.includes(f)) });
    toast(`${label} now uses its own picture.`);
  });
  const backToAuto = () => picture && work(`Updating ${label}`, async () => {
    const fit = fitFor(picture, format), id = saveAsset(await bakeArt(picture, fit, format));
    put({ [format]: id }, { ownArt: asAuto(latest.current).ownArt.filter(f => f !== format), fits: { ...latest.current.auto?.fits, [format]: fit } });
  });

  const shown = source ?? current;
  return (
    <div className="art-panel">
      <h2>Your artwork</h2>
      <label className={['art-main', over && 'over', disabled && 'disabled'].filter(Boolean).join(' ')}
        onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); void replace(e.dataTransfer.files[0]); }}>
        {shown ? <img src={shown} alt={source ? 'Your picture' : `${label} background`} /> : <ImagePlus size={34} aria-hidden />}
        <span className="secondary">{source ? 'Change picture' : 'Upload a picture'}</span>
        <input type="file" accept={ACCEPT} aria-label={source ? 'Change picture' : 'Upload a picture'} disabled={disabled} onChange={e => { void replace(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <p className="hint">{source ? 'All sizes were made from this picture.' : 'Upload one picture without team names or scores. Every size is made from it.'}</p>
      <p className="hint art-state" role="status">{busy && <><span className="spin" aria-hidden />{busy}</>}</p>
      {offer && source && <button type="button" className="secondary wide" disabled={disabled || !!busy} onClick={() => void match()}><Palette size={16} aria-hidden /> Match colours to this picture</button>}

      {own && <p className="art-own">{label} uses its own picture.</p>}
      {!own && picture && auto && (
        <section className="art-fit" aria-label={`How the picture sits on ${label}`}>
          <h3>How it sits on {label}</h3>
          <Placer key={format} img={picture} format={format} fit={auto.fits[format] ?? fitFor(picture, format)} disabled={disabled} onDone={f => void refit(f)} />
        </section>
      )}

      <button type="button" className="secondary wide" disabled={disabled} onClick={onChangeLayout}><LayoutTemplate size={16} aria-hidden /> Change layout</button>

      <details className="group">
        <summary>More options</summary>
        <FileRow title={`Different picture for ${label}`} detail="Only this size changes" thumb={own ? current : undefined} disabled={disabled} onFile={f => void ownPicture(f)} />
        {own && picture && <button type="button" className="secondary wide" disabled={disabled || !!busy} onClick={() => void backToAuto()}>Go back to automatic</button>}
        <p className="hint">Characters and objects go in Add, under Your picture, so they can sit in front of other layers.</p>
      </details>
    </div>
  );
}

function useImage(src: string | undefined) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let live = true;
    setImg(null);
    if (src) loadImage(src).then(i => { if (live) setImg(i); }, () => {});
    return () => { live = false; };
  }, [src]);
  return img;
}

/** Fill shows a frame over the picture. Show all shows the picture inside the poster. Both are dragged. */
function Placer({ img, format, fit, disabled, onDone }: { img: HTMLImageElement; format: Format; fit: ArtFit; disabled: boolean; onDone: (f: ArtFit) => void }) {
  const [draft, setDraft] = useState<ArtFit | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const timer = useRef<number>();
  const dragging = useRef(false);
  const use = draft ?? fit, crop = use.mode === 'crop';
  const w = img.naturalWidth, h = img.naturalHeight, c = CANVAS[format];
  // Both ways are a small box moving inside a bigger one.
  const outer = crop ? { w, h } : c;
  const inner = crop ? cropWindow(w, h, use, format) : wholePlace(w, h, use, format);
  const spare = { x: outer.w - inner.w, y: outer.h - inner.h };
  const movable = spare.x > outer.w * 0.01 || spare.y > outer.h * 0.01;

  /** The fit that puts the small box's left and top at this place. */
  const at = (left: number, top: number): ArtFit => {
    const x = Math.min(Math.max(left, 0), spare.x), y = Math.min(Math.max(top, 0), spare.y);
    const share = (v: number, room: number) => (room > 0.5 ? v / room : 0.5);
    return crop ? { mode: 'crop', x: (x + inner.w / 2) / w, y: (y + inner.h / 2) / h } : { mode: 'extend', x: share(x, spare.x), y: share(y, spare.y) };
  };
  const finish = (next: ArtFit) => {
    window.clearTimeout(timer.current);
    if (next.x !== fit.x || next.y !== fit.y) onDone(next);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // The saved fit has caught up, so the draft is no longer needed.
  useEffect(() => setDraft(null), [fit.mode, fit.x, fit.y]);

  const point = (e: PointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    return at(((e.clientX - r.left) / r.width) * outer.w - inner.w / 2, ((e.clientY - r.top) / r.height) * outer.h - inner.h / 2);
  };
  const key = (e: KeyboardEvent) => {
    const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (!by || disabled) return;
    e.preventDefault(); e.stopPropagation();
    const step = e.shiftKey ? 0.25 : 0.08;
    const next = at(inner.x + by[0] * spare.x * step, inner.y + by[1] * spare.y * step);
    setDraft(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => finish(next), 450);
  };
  const percent = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    <>
      <div role="group" aria-label="Fit" className="art-modes">
        <Choice label="Fit" value={use.mode} options={MODES} onChange={mode => { if (!disabled && mode !== use.mode) onDone(fitFor(img, format, mode)); }} />
      </div>
      <div ref={area} className={crop ? 'placer crop' : 'placer'} style={{ aspectRatio: `${outer.w} / ${outer.h}`, width: `min(100%, ${Math.round((210 * outer.w) / outer.h)}px)` }}
        onPointerDown={e => { if (disabled || !movable || e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); dragging.current = true; setDraft(point(e)); }}
        onPointerMove={e => { if (dragging.current) setDraft(point(e)); }}
        onPointerUp={e => { if (!dragging.current) return; dragging.current = false; finish(point(e)); }}
        onPointerCancel={() => { dragging.current = false; setDraft(null); }}>
        {crop && <img src={img.src} alt="" draggable={false} />}
        {movable && <button type="button" className="placer-box" disabled={disabled} aria-label={crop ? 'Part of the picture that shows. Use arrow keys to move it.' : 'Where the picture sits. Use arrow keys to move it.'} onKeyDown={key}
          style={{ left: percent(inner.x, outer.w), top: percent(inner.y, outer.h), width: percent(inner.w, outer.w), height: percent(inner.h, outer.h) }}>{!crop && <img src={img.src} alt="" draggable={false} />}</button>}
        {!movable && !crop && <img src={img.src} alt="" draggable={false} />}
      </div>
      <p className="hint">{!movable ? 'The whole picture already shows.' : crop ? 'Drag the frame to choose which part shows.' : 'Drag the picture to move it. The space around it is filled in.'}</p>
    </>
  );
}

function FileRow({ title, detail, thumb, disabled, onFile }: { title: string; detail: string; thumb?: string; disabled: boolean; onFile: (f: File | undefined) => void }) {
  return (
    <label className={disabled ? 'upload disabled' : 'upload'} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!disabled) onFile(e.dataTransfer.files[0]); }}>
      <span className="upload-thumb">{thumb ? <img src={thumb} alt="" /> : <Upload size={18} aria-hidden />}</span>
      <span><b>{title}</b><small>{detail}</small></span>
      <input type="file" accept={ACCEPT} disabled={disabled} onChange={e => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
}
