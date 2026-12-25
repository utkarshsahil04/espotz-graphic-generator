import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { moveTogether, together } from '../lib/editorLists';
import { CANVAS, TABLE, layerBounds, layerBox, layerName, moveDivider, placeLayer, rowShift, shownColumns, stackOf, type ColumnKey, type Format, type Layout, type Template } from '../lib/template';

interface Props {
  template: Template; format: Format; scale: number; selected: string | null;
  onSelect: (id: string | null) => void;
  /** start = true on the first change of a drag, so the whole drag is one undo step. */
  onChange: (next: Layout, start: boolean) => void;
  /** Double-click on a layer. */
  onEdit: () => void;
}
type Mode = 'move' | 'size' | ColumnKey;

export function SlotOverlay({ template, format, scale, selected, onSelect, onChange, onEdit }: Props) {
  const layout = template.layouts[format];
  const drag = useRef<{ mode: Mode; id: string; group: ReturnType<typeof together>; px: number; py: number; from: Layout; moved: boolean } | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const canvas = CANVAS[format];

  // Same order as the drawing, so a click always picks the layer you can see.
  const ids = stackOf(template).filter(id => id === TABLE || (layout.texts[id] ?? layout.logos[id])?.visible);

  const down = (e: PointerEvent, id: string, mode: Mode) => {
    if (e.button !== 0) return;
    // On a phone a swipe must still scroll the page, so a layer moves only once a tap has selected it.
    if (e.pointerType === 'touch' && id !== selected) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelect(id);
    drag.current = { mode, id, group: together(template, format, id), px: e.clientX, py: e.clientY, from: layout, moved: false };
  };

  /** Pulls edges and centres onto the poster's centre and onto other layers' edges. */
  const snap = (start: number, length: number, axis: 'x' | 'y', moving: string[]) => {
    const size = axis === 'x' ? 'w' : 'h';
    const targets = [canvas[size] / 2, ...ids.filter(i => !moving.includes(i)).flatMap(i => { const b = layerBounds(layout, i); return [b[axis], b[axis] + b[size], b[axis] + b[size] / 2]; })];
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
    const angle = ((d.from.texts[d.id]?.rotate ?? d.from.logos[d.id]?.rotate ?? 0) * Math.PI) / 180;
    if (d.mode === 'size') {
      // A turned layer grows along its own sides, and the opposite corner stays where it is.
      const cos = Math.cos(angle), sin = Math.sin(angle), w = Math.max(24, b.w + dx * cos + dy * sin), h = Math.max(6, b.h - dx * sin + dy * cos), gw = w - b.w, gh = h - b.h;
      return onChange(placeLayer(d.from, d.id, { ...b, w, h, x: b.x + (gw * cos - gh * sin - gw) / 2, y: b.y + (gw * sin + gh * cos - gh) / 2 }, format), start);
    }
    // Hold Alt to move one layer on its own and to place it freely.
    const group = e.altKey ? { lead: d.id, riders: [] } : d.group, moving = [group.lead, ...group.riders];
    const lead = layerBox(d.from, group.lead), seen = layerBounds(d.from, group.lead);
    const sx = e.altKey ? null : snap(seen.x + dx, seen.w, 'x', moving), sy = e.altKey ? null : snap(seen.y + dy, seen.h, 'y', moving);
    setGuides({ x: sx?.line, y: sy?.line });
    onChange(moveTogether(d.from, group, { ...lead, x: sx ? lead.x + sx.at - seen.x : lead.x + dx, y: sy ? lead.y + sy.at - seen.y : lead.y + dy }, format), start);
  };
  const up = () => { drag.current = null; setGuides({}); };

  const key = (e: KeyboardEvent, id: string) => {
    const step = e.shiftKey ? 10 : 1;
    const by = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[e.key];
    if (e.key === 'Escape') onSelect(null);
    if (!by) return;
    e.preventDefault();
    const group = e.altKey ? { lead: id, riders: [] } : together(template, format, id), b = layerBox(layout, group.lead);
    onChange(moveTogether(layout, group, { ...b, x: b.x + by[0], y: b.y + by[1] }, format), true);
  };

  return (
    <div className="overlay" onPointerDown={() => onSelect(null)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {guides.x !== undefined && <div className="guide" style={{ left: guides.x * scale }} />}
      {guides.y !== undefined && <div className="guide flat" style={{ top: guides.y * scale }} />}
      {ids.map(id => {
        const b = layerBox(layout, id);
        const on = selected === id;
        const turn = layout.texts[id]?.rotate ?? layout.logos[id]?.rotate, locked = !!template.locked?.includes(id);
        const name = layerName(template, id);
        return (
          <div key={id} className={['slot', on && 'on', locked && 'locked'].filter(Boolean).join(' ')} style={{ left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale, zIndex: on && layout.texts[id]?.box === 'none' ? 2 : 1, transform: turn ? `rotate(${turn}deg)` : undefined }}>
            <button type="button" className="slot-hit" aria-label={`${name}. Use arrow keys to move.`} aria-pressed={on} disabled={locked} onPointerDown={e => down(e, id, 'move')} onClick={() => onSelect(id)} onDoubleClick={onEdit} onFocus={() => onSelect(id)} onKeyDown={e => key(e, id)} />
            {on && <span className="slot-name">{name}</span>}
            {on && !locked && id === TABLE && shownColumns(layout.table).slice(0, -1).map(k => {
              const c = layout.table.columns[k];
              return <div key={k} className="divider" title="Drag to change column width" style={{ left: (rowShift(layout.table, 0) + c.x + c.w) * scale }} onPointerDown={e => down(e, TABLE, k)} />;
            })}
            {on && !locked && <div className="handle" title="Drag to resize" onPointerDown={e => down(e, id, 'size')} />}
          </div>
        );
      })}
    </div>
  );
}
