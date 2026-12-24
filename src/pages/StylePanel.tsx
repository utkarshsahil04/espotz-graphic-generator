import { Palette, Shuffle } from 'lucide-react';
import { FONT_LOOKS, SCHEMES, applyFontLook, applyScheme, colourUnder, inkOn, schemeFromPixels, type FontLook, type Scheme } from '../lib/styles';
import { useStore } from '../lib/store';
import { COLOUR_KEYS, COLOUR_LABELS, FORMATS, usedColours, type Format, type Template } from '../lib/template';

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
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function StylePanel({ template, onChange }: { template: Template; onChange: (t: Template) => void }) {
  const { asset, toast } = useStore();
  const art = asset(template.art[template.formats.find(f => template.art[f]) ?? 'portrait']);
  /** Checks each line of text against the artwork right behind it, on every size. */
  const recolour = async (t: Template, scheme: Scheme) => {
    const px: Partial<Record<Format, Uint8ClampedArray>> = {};
    await Promise.all(FORMATS.map(async f => { const src = asset(t.art[f]); if (src) px[f] = await pixelsOf(src).catch(() => undefined); }));
    onChange(applyScheme(t, scheme, (f, box) => px[f] && colourUnder(px[f], COLS, ROWS, f, box)));
  };
  const fromArt = async () => {
    try { await recolour(template, schemeFromPixels(await pixelsOf(art!))); toast('Colours taken from your artwork. Undo brings the old ones back.'); }
    catch { toast('The artwork could not be read. Upload it again and retry.', true); }
  };
  const surprise = () => { const look = pick(FONT_LOOKS), scheme = pick(SCHEMES); void recolour(applyFontLook(template, look), scheme); toast(`${look.name} fonts with ${scheme.name} colours. Undo brings the old look back.`); };
  return (
    <>
      <div className="style-top">
        <button type="button" className="secondary" disabled={!art} onClick={fromArt}><Palette size={16} aria-hidden /> Match my artwork</button>
        <button type="button" className="secondary" onClick={surprise}><Shuffle size={16} aria-hidden /> Surprise me</button>
      </div>
      {!art && <p className="hint">Add artwork first to take colours from it.</p>}
      <h2>Colour sets</h2>
      <p className="hint">Text is kept readable whichever set you pick.</p>
      <div className="swatches">{SCHEMES.map(s => <Swatch key={s.name} scheme={s} onPick={() => void recolour(template, s)} />)}</div>
      <h2>Fonts and boxes</h2>
      <div className="swatches">{FONT_LOOKS.map(l => <Look key={l.name} look={l} onPick={() => onChange(applyFontLook(template, l))} />)}</div>
      <h2>Fine tuning</h2>
      <p className="hint">Tick the colours an organizer may change after buying. Colours painted into the artwork never change.</p>
      <ul className="colours">
        {usedColours(template).map(k => (
          <li key={k}>
            <input type="color" aria-label={`${COLOUR_LABELS[k]} colour`} value={template.colours[k]} onChange={e => onChange({ ...template, colours: { ...template.colours, [k]: e.target.value } })} />
            <span>{COLOUR_LABELS[k]}</span>
            <label className="check"><input type="checkbox" checked={template.editableColours.includes(k)} aria-label={`Organizer can change ${COLOUR_LABELS[k]}`} onChange={e => onChange({ ...template, editableColours: COLOUR_KEYS.filter(x => (x === k ? e.target.checked : template.editableColours.includes(x))) })} /> Editable</label>
          </li>
        ))}
      </ul>
    </>
  );
}

const Swatch = ({ scheme: s, onPick }: { scheme: Scheme; onPick: () => void }) => (
  <button type="button" className="swatch" onClick={onPick}>
    <span style={{ background: s.ground }} aria-hidden="true"><i style={{ background: s.accent, width: '62%' }} /><i style={{ background: s.surface }} /><i style={{ background: s.second }} /></span>{s.name}
  </button>
);
const Look = ({ look: l, onPick }: { look: FontLook; onPick: () => void }) => (
  <button type="button" className="swatch" onClick={onPick}>
    <span className="look" style={{ background: '#e8ebf7', color: inkOn('#e8ebf7') }} aria-hidden="true"><b style={{ fontFamily: `"${l.heading}"`, fontWeight: 400 }}>Final</b><em style={{ fontFamily: `"${l.body}"` }}>Team 124</em></span>{l.name}
  </button>
);
