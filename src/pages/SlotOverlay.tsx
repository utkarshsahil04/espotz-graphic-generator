import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CANVAS, TABLE, layerBox, layerName, moveDivider, placeLayer, shownColumns, type ColumnKey, type Format, type Layout, type Template } from '../lib/template';

interface Props {
  template: Template; format: Format; scale: number; selected: string | null;
  onSelect: (id: string | null) => void;
  /** start = true on the first change of a drag, so the whole drag is one undo step. */
  onChange: (next: Layout, start: boolean) => void;
}
type Mode = 'move' | 'size' | ColumnKey;

export function SlotOverlay({ template, format, scale, selected, onSelect, onChange }: Props) {
  const layout = template.layouts[format];
  const drag = useRef<{ mode: Mode; id: string; px: number; py: number; from: Layout; moved: boolean } | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const canvas = CANVAS[format];

  const ids = [
    ...template.texts.filter(d => d.kind === 'shape').map(d => d.id), TABLE,
    ...template.logos.map(d => d.id), ...template.texts.filter(d => d.kind !== 'shape').map(d => d.id),
  ].filter(id => id === TABLE || (layout.texts[id] ?? layout.logos[id])?.visible);

  const down = (e: PointerEvent, id: string, mode: Mode) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelect(id);
    drag.current = { mode, id, px: e.clientX, py: e.clientY, from: layout, moved: false };
  };

  /** Pulls edges and centres onto the poster's centre and onto other layers' edges. */
  const snap = (start: number, length: number, axis: 'x' | 'y', id: string) => {
    const size = axis === 'x' ? 'w' : 'h';
    const targets = [canvas[size] / 2, ...ids.filter(i => i !== id).flatMap(i => { const b = layerBox(layout, i); return [b[axis], b[axis] + b[size], b[axis] + b[size] / 2]; })];
    let best: { at: number; line: number } | null = null, near = 7;
    for (const line of targets) for (const part of [length / 2, 0, length]) {
      const d = Math.abs(start + part - line);
      if (d < near) { near = d; best = { at: line - part, line }; }
    }
    return best;
  };

  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.px) / scale, dy = (e.clientY - d.py) / scale;
    if (!d.moved && Math.hypot(dx, dy) * scale < 3) return;
    const start = !d.moved;
    d.moved = true;
    if (d.mode !== 'move' && d.mode !== 'size') return onChange({ ...d.from, table: moveDivider(d.from.table, d.mode, Math.round(dx)) }, start);
    const b = layerBox(d.from, d.id);
    if (d.mode === 'size') return onChange(placeLayer(d.from, d.id, { ...b, w: b.w + dx, h: b.h + dy }, format), start);
    // Hold Alt to place freely.
    const sx = e.altKey ? null : snap(b.x + dx, b.w, 'x', d.id), sy = e.altKey ? null : snap(b.y + dy, b.h, 'y', d.id);
    setGuides({ x: sx?.line, y: sy?.line });
    onChange(placeLayer(d.from, d.id, { ...b, x: sx?.at ?? b.x + dx, y: sy?.at ?? b.y + dy }, format), start);
  };
  const up = () => { drag.current = null; setGuides({}); };

  const key = (e: KeyboardEvent, id: string) => {
    const step = e.shiftKey ? 10 : 1;
    const by = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[e.key];
    if (e.key === 'Escape') onSelect(null);
    if (!by) return;
    e.preventDefault();
    const b = layerBox(layout, id);
    onChange(placeLayer(layout, id, { ...b, x: b.x + by[0], y: b.y + by[1] }, format), true);
  };

  return (
    <div className="overlay" onPointerDown={() => onSelect(null)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {guides.x !== undefined && <div className="guide" style={{ left: guides.x * scale }} />}
      {guides.y !== undefined && <div className="guide flat" style={{ top: guides.y * scale }} />}
      {ids.map(id => {
        const b = layerBox(layout, id);
        const on = selected === id;
        const turn = layout.texts[id]?.rotate;
        const name = layerName(template, id);
        return (
          <div key={id} className={on ? 'slot on' : 'slot'} style={{ left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale, zIndex: on && layout.texts[id]?.box === 'none' ? 2 : 1, transform: turn ? `rotate(${turn}deg)` : undefined }}>
            <button type="button" className="slot-hit" aria-label={`${name}. Use arrow keys to move.`} aria-pressed={on} onPointerDown={e => down(e, id, 'move')} onFocus={() => onSelect(id)} onKeyDown={e => key(e, id)} />
            {on && <span className="slot-name">{name}</span>}
            {on && id === TABLE && shownColumns(layout.table).slice(0, -1).map(k => {
              const c = layout.table.columns[k];
              return <div key={k} className="divider" title="Drag to change column width" style={{ left: (c.x + c.w) * scale }} onPointerDown={e => down(e, TABLE, k)} />;
            })}
            {on && <div className="handle" title="Drag to resize" onPointerDown={e => down(e, id, 'size')} />}
          </div>
        );
      })}
    </div>
  );
}
