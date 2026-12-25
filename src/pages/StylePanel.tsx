import { Check, Palette, Shuffle } from 'lucide-react';
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { standingsFor } from '../lib/samples';
import { useStore } from '../lib/store';
import {
  COLOUR_GROUPS, FONT_LOOKS, LOOKS, LOOK_GROUPS, SCHEMES, STRENGTH, TABLE_STYLES, applyBackdrop, applyFontLook, applyLook, applyScheme, applyTableStyle, colourUnder, inkOn,
  isFontLook, isLook, isScheme, isTableStyle, schemeFromPixels, surpriseLook, type ArtColour, type FontLook, type Look, type Scheme, type TableStyle,
} from '../lib/styles';
import { BACKDROPS, CANVAS, COLOUR_KEYS, COLOUR_LABELS, FORMATS, usedColours, type BackdropKind, type Format, type Template } from '../lib/template';
import { ScaledPoster, barShape } from '../poster/Poster';

const COLS = 64, ROWS = 80;
/** Reads a small copy of the artwork, which is enough to find its main colours. */
async function pixelsOf(src: string): Promise<Uint8ClampedArray> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = COLS; canvas.height = ROWS;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, COLS, ROWS);
  return ctx.getImageData(0, 0, COLS, ROWS).data;
}

/** The colour of the artwork behind any part of any size, so words can be kept readable on it. */
function useArtColour(template: Template): ArtColour | undefined {
  const { asset } = useStore();
  const [read, setRead] = useState<{ art: ArtColour }>();
  const sources = FORMATS.map(f => asset(template.art[f]) ?? '');
  useEffect(() => {
    let live = true;
    const px: Partial<Record<Format, Uint8ClampedArray>> = {};
    void Promise.all(FORMATS.map(async (f, i) => { if (sources[i]) px[f] = await pixelsOf(sources[i]).catch(() => undefined); }))
      .then(() => { if (live) setRead({ art: (f, box) => px[f] && colourUnder(px[f], COLS, ROWS, f, box) }); });
    return () => { live = false; };
  }, sources);
  return read?.art;
}

export function StylePanel({ template, format, onChange }: { template: Template; format: Format; onChange: (t: Template) => void }) {
  const { asset, toast } = useStore();
  const art = useArtColour(template);
  const picture = asset(template.art[template.formats.find(f => template.art[f]) ?? 'portrait']);
  const [group, setGroup] = useState<(typeof LOOK_GROUPS)[number] | 'All'>('All');
  // The little pictures can wait while someone is dragging or typing on the poster.
  const shownTemplate = useDeferredValue(template);
  const looks = LOOKS.filter(l => group === 'All' || l.group === group);
  const fromArt = async () => {
    try { onChange(applyScheme(template, schemeFromPixels(await pixelsOf(picture!)), art)); toast('Colours taken from your picture. Undo brings the old ones back.'); }
    catch { toast('The picture could not be read. Upload it again and retry.', true); }
  };
  const surprise = () => { const l = surpriseLook(); onChange(applyLook(template, l, art)); toast(`${l.name}. Undo brings the old look back.`); };
  const backdrop = template.backdrop ?? { kind: 'none' as const, strength: 0 };

  return (
    <div className="style-panel">
      <div className="style-top">
        <button type="button" className="secondary" disabled={!picture} onClick={fromArt}><Palette size={16} aria-hidden /> Match my picture</button>
        <button type="button" className="secondary" onClick={surprise}><Shuffle size={16} aria-hidden /> Surprise me</button>
      </div>
      {!picture && <p className="hint">Add a picture first to take colours from it.</p>}

      <h2>Ready-made looks</h2>
      <p className="hint">One click changes colours, fonts, shapes and background. Nothing moves.</p>
      <div className="style-filter" role="group" aria-label="Kind of look">
        {(['All', ...LOOK_GROUPS] as const).map(g => <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{g}</button>)}
      </div>
      <More key={group} list={looks} first={6} label="looks" className="looks">
        {l => <LookCard key={l.name} look={l} template={shownTemplate} format={format} art={art} chosen={isLook(template, l)} onPick={() => onChange(applyLook(template, l, art))} />}
      </More>

      <h2>Colours</h2>
      <p className="hint">Words stay readable whichever you pick.</p>
      <More list={SCHEMES.slice(0, 6)} first={6} label="colours" all={COLOUR_GROUPS.map(g => ({ name: g, list: SCHEMES.filter(s => s.group === g) }))}>
        {s => <Swatch key={s.name} scheme={s} chosen={isScheme(template, s)} onPick={() => onChange(applyScheme(template, s, art))} />}
      </More>

      <h2>Fonts</h2>
      <More list={FONT_LOOKS} first={6} label="fonts">
        {l => <Font key={l.name} look={l} chosen={isFontLook(template, l)} onPick={() => onChange(applyFontLook(template, l))} />}
      </More>

      <h2>Table</h2>
      <p className="hint">Rows and columns stay where they are.</p>
      <More list={TABLE_STYLES} first={6} label="table styles">
        {s => <TableCard key={s.name} style={s} colours={template.colours} chosen={isTableStyle(template, s)} onPick={() => onChange(applyTableStyle(template, s))} />}
      </More>

      <h2>Background</h2>
      <p className="hint">Calms a busy picture so names are easy to read.</p>
      <More list={Object.keys(BACKDROPS) as BackdropKind[]} first={6} label="backgrounds" className="backdrops">
        {k => <button key={k} type="button" className="backdrop" aria-pressed={backdrop.kind === k} onClick={() => onChange(applyBackdrop(template, { kind: k, strength: STRENGTH[k] }, art))}>{BACKDROPS[k]}</button>}
      </More>
      {backdrop.kind !== 'none' && <Strength key={`${backdrop.kind}-${backdrop.strength}`} value={backdrop.strength} onDone={strength => onChange(applyBackdrop(template, { kind: backdrop.kind, strength }, art))} />}

      <details className="group">
        <summary>Change single colours</summary>
        <p className="hint">Tick the colours an organizer may change after buying. Colours painted into the picture never change.</p>
        <ul className="colours">
          {usedColours(template).map(k => (
            <li key={k}>
              <input type="color" aria-label={`${COLOUR_LABELS[k]} colour`} value={template.colours[k]} onChange={e => onChange({ ...template, colours: { ...template.colours, [k]: e.target.value } })} />
              <span>{COLOUR_LABELS[k]}</span>
              <label className="check"><input type="checkbox" checked={template.editableColours.includes(k)} aria-label={`Organizer can change ${COLOUR_LABELS[k]}`} onChange={e => onChange({ ...template, editableColours: COLOUR_KEYS.filter(x => (x === k ? e.target.checked : template.editableColours.includes(x))) })} /> Editable</label>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** Shows a handful first. "Show all" shows the rest, under headings when the list has groups. */
function More<T>({ list, first, label, className = '', all, children }: { list: T[]; first: number; label: string; className?: string; all?: { name: string; list: T[] }[]; children: (item: T) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && all ? all.map(g => <div key={g.name}><h3>{g.name}</h3><div className={`swatches ${className}`}>{g.list.map(children)}</div></div>)
        : <div className={`swatches ${className}`}>{(open ? list : list.slice(0, first)).map(children)}</div>}
      {(all || list.length > first) && <button type="button" className="ghost show-all" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show fewer' : `Show all ${label}`}</button>}
    </>
  );
}

const Card = ({ name, title, chosen, onPick, children }: { name: string; title?: string; chosen: boolean; onPick: () => void; children: ReactNode }) => (
  <button type="button" className="swatch" title={title} aria-pressed={chosen} onClick={onPick}>
    {children}
    <span className="swatch-name">{chosen && <Check size={13} aria-hidden />}{name}</span>
  </button>
);

/** Only draws what is near the screen, because each little poster is a whole poster. */
function Lazy({ ratio, children }: { ratio: string; children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '150px' });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);
  return <span ref={box} className="look-picture" style={{ aspectRatio: ratio }} aria-hidden="true">{near && children}</span>;
}
const Preview = memo(({ look, template, format, art }: { look: Look; template: Template; format: Format; art?: ArtColour }) => {
  const worn = useMemo(() => applyLook(template, look, art), [template, look, art]);
  const standings = useMemo(() => standingsFor(worn), [worn]);
  return <ScaledPoster template={worn} format={format} standings={standings} />;
});
const LookCard = ({ look: l, template, format, art, chosen, onPick }: { look: Look; template: Template; format: Format; art?: ArtColour; chosen: boolean; onPick: () => void }) => (
  <Card name={l.name} title={l.from} chosen={chosen} onPick={onPick}>
    <Lazy ratio={`${CANVAS[format].w} / ${CANVAS[format].h}`}><Preview look={l} template={template} format={format} art={art} /></Lazy>
  </Card>
);

const Swatch = ({ scheme: s, chosen, onPick }: { scheme: Scheme; chosen: boolean; onPick: () => void }) => (
  <Card name={s.name} chosen={chosen} onPick={onPick}>
    <span className="chip" style={{ background: s.ground }} aria-hidden="true"><i style={{ background: s.accent, width: '62%' }} /><i style={{ background: s.surface }} /><i style={{ background: s.second }} /></span>
  </Card>
);
const Font = ({ look: l, chosen, onPick }: { look: FontLook; chosen: boolean; onPick: () => void }) => (
  <Card name={l.name} chosen={chosen} onPick={onPick}>
    <span className="chip type" style={{ background: '#e8ebf7', color: inkOn('#e8ebf7') }} aria-hidden="true"><b style={{ fontFamily: `"${l.heading}"`, fontWeight: 400 }}>Final</b><em style={{ fontFamily: `"${l.body}"` }}>Team 124</em></span>
  </Card>
);

/** A small drawing of a table style in the design's own colours: header and three rows. */
function TableCard({ style: s, colours: c, chosen, onPick }: { style: TableStyle; colours: Template['colours']; chosen: boolean; onPick: () => void }) {
  const bar = (shape: TableStyle['row'], colour: string, height: number, opacity = 1) => <i style={{ position: 'absolute', inset: 0, opacity, ...barShape(shape, colour, height) }} />;
  return (
    <Card name={s.name} chosen={chosen} onPick={onPick}>
      <span className="chip table-chip" style={{ background: c.panel }} aria-hidden="true">
        {s.panel !== 'none' && <span className="table-panel">{bar(s.panel, c.panel, 74)}</span>}
        <span className="table-row head">{bar(s.header, c.headerBar, 9)}</span>
        {[0, 1, 2].map(i => {
          const top = i < s.highlight, shape = top && ['line', 'none', 'outline'].includes(s.row) ? 'solid' : s.row;
          return (
            <span key={i} className="table-row">
              {bar(shape, top ? c.topBar : i % 2 ? c.rowBarAlt : c.rowBar, 16, top ? 1 : s.opacity)}
              {s.meter && !top && <span style={{ position: 'absolute', inset: 0, width: `${80 - i * 22}%` }}>{bar(shape === 'line' ? 'solid' : shape, c.cellBar, 16)}</span>}
              <b style={{ color: top ? c.topText : c.rowText }}>{s.rank === 'zero' ? `0${i + 1}` : s.rank === 'hash' ? `#${i + 1}` : s.rank === 'dot' ? `${i + 1}.` : i + 1}</b>
              <em style={{ background: top ? c.topText : c.rowText, width: `${44 - i * 7}%` }} />
              <span className="table-points">{s.totalBox !== 'none' && bar(s.totalBox, top ? c.points : c.pointsBox, 12)}<b style={{ color: s.totalBox !== 'none' ? (top ? c.pointsBox : c.points) : top ? c.topText : c.points }}>{98 - i * 9}</b></span>
            </span>
          );
        })}
      </span>
    </Card>
  );
}

/** Applies when the slider is let go, so one drag is one undo step. */
function Strength({ value, onDone }: { value: number; onDone: (v: number) => void }) {
  const [draft, setDraft] = useState(Math.round(value * 100));
  const done = () => { if (draft !== Math.round(value * 100)) onDone(draft / 100); };
  return (
    <label className="field">Strength: {draft}%
      <input type="range" min={10} max={100} step={5} value={draft} onChange={e => setDraft(Number(e.target.value))} onPointerUp={done} onKeyUp={done} onBlur={done} />
    </label>
  );
}
