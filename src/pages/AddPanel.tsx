import { ImagePlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { sampleStandings } from '../lib/samples';
import { useStore } from '../lib/store';
import { FIRST_PIECES, GROUPS, PICTURE_PIECE, PIECES, addPiece, around, type Piece } from '../lib/pieces';
import { layerBounds, type Layout, type Template } from '../lib/template';
import { LayerView } from '../poster/Poster';

const teams = sampleStandings();
const TILE = { w: 112, h: 62 };

/** Ready-made layers, drawn with the design's own colours and artwork behind them. The most useful come first. */
export function AddPanel({ template, disabled, onAdd, onPicture }: { template: Template; disabled: boolean; onAdd: (p: Piece) => void; onPicture: (f: File | undefined) => void }) {
  const { asset } = useStore();
  const [all, setAll] = useState(false);
  const art = asset(template.art.portrait ?? template.art.story ?? template.art.square);
  const tile = (p: Piece) => <button key={p.id} type="button" className="piece" disabled={disabled} onClick={() => onAdd(p)}><PieceArt piece={p} template={template} art={art} />{p.name}</button>;
  const picture = (
    <label key={PICTURE_PIECE.id} className={disabled ? 'piece disabled' : 'piece'} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!disabled) onPicture(e.dataTransfer.files[0]); }}>
      <span className="piece-art"><ImagePlus size={24} aria-hidden /></span>Your picture
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled} onChange={e => { onPicture(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
  return (
    <>
      <p className="hint">Tap one to add it. It lands in free space, and you can move it from there.</p>
      <div className="pieces">{FIRST_PIECES.map(id => (id === PICTURE_PIECE.id ? picture : tile(PIECES.find(p => p.id === id)!)))}</div>
      <p className="hint">For a character or an object, use a PNG with a see-through background, up to 5 MB.</p>
      <button type="button" className="secondary wide" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : 'Show more'}</button>
      {all && (Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map(g => {
        const rest = PIECES.filter(p => p.group === g && !FIRST_PIECES.includes(p.id));
        return rest.length > 0 && (
          <section key={g}>
            <h3>{GROUPS[g]}</h3>
            {g === 'results' && <p className="hint">Names and numbers fill in by themselves. Nobody can type over them.</p>}
            <div className="pieces">{rest.map(tile)}</div>
          </section>
        );
      })}
    </>
  );
}

function PieceArt({ piece, template, art }: { piece: Piece; template: Template; art?: string }) {
  const shown = useMemo(() => {
    const bare = (l: Layout): Layout => ({ ...l, texts: {}, logos: {} });
    let n = 0;
    const empty: Template = { ...template, texts: [], logos: [], order: undefined, layouts: { story: bare(template.layouts.story), portrait: bare(template.layouts.portrait), square: bare(template.layouts.square) } };
    const { template: t, ids } = addPiece(empty, piece, () => `preview-${n++}`);
    const box = around(ids.map(id => layerBounds(t.layouts.portrait, id)));
    return { t, ids, box, scale: Math.min((TILE.w - 14) / box.w, (TILE.h - 14) / box.h) };
  }, [piece, template]);
  const { t, ids, box, scale } = shown;
  return (
    <span className="piece-art" aria-hidden="true" style={art ? { backgroundImage: `linear-gradient(rgba(10,12,20,.35), rgba(10,12,20,.35)), url("${art}")` } : undefined}>
      <span style={{ position: 'absolute', left: (TILE.w - box.w * scale) / 2, top: (TILE.h - box.h * scale) / 2, transform: `scale(${scale}) translate(${-box.x}px, ${-box.y}px)`, transformOrigin: '0 0' }}>
        {ids.map(id => <LayerView key={id} template={t} format="portrait" id={id} standings={teams} colour={t.colours} />)}
      </span>
    </span>
  );
}
