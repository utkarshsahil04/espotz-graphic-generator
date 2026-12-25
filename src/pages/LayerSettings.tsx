import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, BringToFront, Copy, Eye, EyeOff, FlipHorizontal2, SendToBack, Trash2, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { CANVAS, COLOUR_KEYS, COLOUR_LABELS, EFFECTS, RANK_BY, RESULT_FIELDS, SHAPES, TABLE, TILES, effectOf, layerBounds, layerBox, layerKind, layerName, placeLayer, stackOf, type Align, type ColourKey, type Format, type LogoDef, type LogoSlot, type RankBy, type TextDef, type TextSlot, type Template, type Layout } from '../lib/template';
import { WHO } from './LayersPanel';
import { TableSettings } from './TableSettings';
import { Check, Choice, ColourDots, Field, FontMenu, NumberField, Select, Slider } from './ui';

const ALIGN: Record<Align, string> = { left: 'Left', center: 'Centre', right: 'Right' };
const COLOURS = Object.fromEntries(COLOUR_KEYS.map(k => [k, COLOUR_LABELS[k]])) as typeof COLOUR_LABELS;
const More = ({ children }: { children: ReactNode }) => <details className="group more"><summary>More options</summary>{children}</details>;
const Opacity = ({ value, onChange }: { value: number; onChange: (n: number) => void }) =>
  <Field label={`Opacity: ${Math.round(value * 100)}%`}>{id => <input id={id} type="range" min={0.05} max={1} step={0.05} value={value} onChange={e => onChange(e.target.valueAsNumber)} />}</Field>;
const WhichTeam = ({ rank, by, onChange }: { rank: number; by?: RankBy; onChange: (p: { rank?: number; by?: RankBy }) => void }) => (
  <>
    <Select label="Take the team from" value={by ?? 'rank'} options={RANK_BY} onChange={b => onChange({ by: b === 'rank' ? undefined : b })} />
    <NumberField label="Place in that list" value={rank} min={1} max={16} onChange={n => onChange({ rank: n })} />
  </>
);

export type Edge = 'left' | 'middle' | 'right' | 'top' | 'centre' | 'bottom';
const EDGES: [Edge, string, typeof Upload][] = [['left', 'Move to the left edge', AlignStartVertical], ['middle', 'Centre across', AlignCenterVertical], ['right', 'Move to the right edge', AlignEndVertical], ['top', 'Move to the top', AlignStartHorizontal], ['centre', 'Centre up and down', AlignCenterHorizontal], ['bottom', 'Move to the bottom', AlignEndHorizontal]];

export interface LayerActions {
  onDef: (d: TextDef | LogoDef) => void;
  onText: (p: Partial<TextSlot>) => void;
  onLogo: (p: Partial<LogoSlot>) => void;
  /** gesture names a slider being moved, so the whole movement is one undo step. */
  onLayout: (l: Layout, gesture?: string) => void;
  onStep: (by: 1 | -1) => void;
  onLock: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onHide: () => void;
  onPicture: (f: File | undefined) => void;
}
interface Props extends LayerActions { template: Template; format: Format; id: string; rowArt: ReactNode }

/** One layer's settings: the everyday ones first, the rest under More options. */
export function LayerSettings(props: Props) {
  const { template, format, id, rowArt, onDef, onText, onLogo, onLayout } = props;
  const layout = template.layouts[format];
  const textDef = template.texts.find(d => d.id === id), logoDef = template.logos.find(d => d.id === id);
  const slot = layout.texts[id] ?? layout.logos[id];
  const locked = !!template.locked?.includes(id);
  const name = layerName(template, id);
  const def = textDef ?? logoDef;
  const layerNameField = def && (
    <Field label="Layer name" hint={textDef?.kind === 'text' ? 'Organizers see this name when they fill in the words.' : undefined}>{fid => <input id={fid} maxLength={30} value={def.name} onChange={e => onDef({ ...def, name: e.target.value })} />}</Field>
  );
  const placement = <Placement {...props} />;
  return (
    <>
      <h2>{name}</h2>
      <p className="hint">{WHO[layerKind(template, id)]}.</p>
      {locked && <button type="button" className="secondary wide" onClick={props.onLock}>Unlock to move it on the poster</button>}
      {textDef && <TextSettings def={textDef} slot={layout.texts[id]} colours={template.colours} onDef={onDef} onSlot={onText} nameField={layerNameField} placement={placement} actions={<Actions {...props} visible={!!slot?.visible} />} />}
      {logoDef && <LogoSettings def={logoDef} slot={layout.logos[id]} format={format} layout={layout} onDef={onDef} onSlot={onLogo} onLayout={onLayout} onPicture={props.onPicture} nameField={layerNameField} placement={placement} actions={<Actions {...props} visible={!!slot?.visible} />} />}
      {id === TABLE && <TableSettings table={layout.table} hasRowArt={!!template.rowArt} rowArt={rowArt} onChange={(table, gesture) => onLayout({ ...layout, table }, gesture)}>{placement}</TableSettings>}
    </>
  );
}

function Actions({ visible, onDuplicate, onRemove, onHide }: Props & { visible: boolean }) {
  return (
    <div className="actions layer-actions">
      <button type="button" className="secondary" onClick={onDuplicate}><Copy size={15} aria-hidden /> Duplicate</button>
      <button type="button" className="danger" onClick={onRemove}><Trash2 size={15} aria-hidden /> Delete</button>
      <button type="button" className="secondary" title="On this size" onClick={onHide}>{visible ? <><EyeOff size={15} aria-hidden /> Hide</> : <><Eye size={15} aria-hidden /> Show</>}</button>
    </div>
  );
}

/** Where the layer sits and what it covers. The same for every kind of layer. */
function Placement({ template, format, id, onLayout, onStep, onLock }: Props) {
  const layout = template.layouts[format];
  const box = layerBox(layout, id), bounds = layerBounds(layout, id), stack = stackOf(template);
  const place = (patch: Partial<typeof box>) => onLayout(placeLayer(layout, id, { ...box, ...patch }, format));
  const toEdge = (edge: Edge) => {
    const { w, h } = CANVAS[format], margin = 40;
    const x = { left: margin, middle: (w - bounds.w) / 2, right: w - margin - bounds.w }[edge as 'left'] ?? bounds.x;
    const y = { top: margin, centre: (h - bounds.h) / 2, bottom: h - margin - bounds.h }[edge as 'top'] ?? bounds.y;
    place({ x: box.x + x - bounds.x, y: box.y + y - bounds.y });
  };
  return (
    <>
      <h3>Position and size</h3>
      <div className="grid2">
        <NumberField label="From left" value={bounds.x} min={-2000} max={1080} onChange={x => place({ x: box.x + x - bounds.x })} />
        <NumberField label="From top" value={bounds.y} min={-2000} max={1920} onChange={y => place({ y: box.y + y - bounds.y })} />
        <NumberField label="Width" value={box.w} min={24} max={1920} onChange={w => place({ w })} />
        <NumberField label="Height" value={box.h} min={6} max={1920} onChange={h => place({ h })} />
      </div>
      <div className="quickbar" role="group" aria-label="Line up with the poster">
        {EDGES.map(([e, label, Icon]) => <button key={e} type="button" className="icon small" aria-label={label} title={label} onClick={() => toEdge(e)}><Icon size={16} /></button>)}
      </div>
      <div className="actions">
        <button type="button" className="secondary" disabled={stack.at(-1) === id} title="Bring forward (])" onClick={() => onStep(1)}><BringToFront size={15} aria-hidden /> Bring forward</button>
        <button type="button" className="secondary" disabled={stack[0] === id} title="Send backward ([)" onClick={() => onStep(-1)}><SendToBack size={15} aria-hidden /> Send backward</button>
      </div>
      <Check label="Lock, so it cannot be dragged by accident" checked={!!template.locked?.includes(id)} onChange={onLock} />
    </>
  );
}

interface Parts { nameField: ReactNode; placement: ReactNode; actions: ReactNode }
function TextSettings({ def, slot, colours, onDef, onSlot, nameField, placement, actions }: { def: TextDef; slot: TextSlot; colours: Record<ColourKey, string>; onDef: (d: TextDef) => void; onSlot: (p: Partial<TextSlot>) => void } & Parts) {
  const words = def.kind !== 'shape', effect = effectOf(slot);
  return (
    <>
      {def.kind === 'text' && <Field label="Words" hint="Only an example. The organizer types their own.">{() => <input id="layer-words" aria-label="Words" maxLength={80} value={def.text} onChange={e => onDef({ ...def, text: e.target.value })} />}</Field>}
      {def.kind === 'result' && (
        <>
          <Select label="Shows" value={def.field} options={RESULT_FIELDS} onChange={field => onDef({ ...def, field })} />
          <WhichTeam rank={def.rank} by={def.by} onChange={p => onDef({ ...def, ...p })} />
        </>
      )}
      {words ? (
        <>
          <FontMenu value={slot.font} onChange={font => onSlot({ font })} />
          <Slider label="Text size" value={slot.size} min={14} max={240} limit={600} onChange={size => onSlot({ size })} />
          <ColourDots label="Colour" colours={colours} value={slot.colour} onChange={colour => onSlot({ colour })} />
          <div className="field"><span className="field-label">Alignment</span><Choice label="Text alignment" value={slot.align} options={ALIGN} onChange={align => onSlot({ align })} /></div>
        </>
      ) : (
        <>
          <Select label="Shape" value={slot.box} options={SHAPES} onChange={box => onSlot({ box })} />
          <ColourDots label="Colour" colours={colours} value={slot.boxColour} onChange={boxColour => onSlot({ boxColour })} />
        </>
      )}
      {actions}
      <More>
        {def.kind === 'result' && <Field label="Wording" hint="Keep {value} where the real result should go.">{id => <input id={id} maxLength={40} value={def.pattern} onChange={e => onDef({ ...def, pattern: e.target.value })} />}</Field>}
        {words && (
          <>
            <div className="field"><span className="field-label">Effect</span><Choice label="Text effect" value={effect} options={EFFECTS} onChange={e => onSlot({ effect: e, shadow: e === 'shadow' })} /></div>
            {(effect === 'glow' || effect === 'echo') && slot.box === 'none' && <ColourDots label={effect === 'glow' ? 'Glow colour' : 'Second colour'} colours={colours} value={slot.boxColour} onChange={boxColour => onSlot({ boxColour })} />}
            <Select label="Box behind" value={slot.box} options={SHAPES} onChange={box => onSlot({ box })} />
            {slot.box !== 'none' && <ColourDots label="Box colour" colours={colours} value={slot.boxColour} onChange={boxColour => onSlot({ boxColour })} />}
            <Check label="All capitals" checked={slot.upper} onChange={upper => onSlot({ upper })} />
            <NumberField label="Space between letters" value={slot.spacing} min={-10} max={60} onChange={spacing => onSlot({ spacing })} />
          </>
        )}
        <div className="grid2">
          <NumberField label="Turn (degrees)" value={slot.rotate} min={-180} max={180} onChange={rotate => onSlot({ rotate })} />
          <NumberField label="Slant (degrees)" value={slot.lean} min={-30} max={30} onChange={lean => onSlot({ lean })} />
        </div>
        <Opacity value={slot.opacity} onChange={opacity => onSlot({ opacity })} />
        {/* The dots show each colour once, so the full list of names stays here. */}
        {words
          ? <Select label="Colour by name" value={slot.colour} options={COLOURS} onChange={colour => onSlot({ colour })} />
          : <Select label="Colour by name" value={slot.boxColour} options={COLOURS} onChange={boxColour => onSlot({ boxColour })} />}
        {words && <p className="hint">Long text shrinks to fit this layer, so leave room for a long name.</p>}
        {nameField}
        {placement}
      </More>
    </>
  );
}

function LogoSettings({ def, slot, format, layout, onDef, onSlot, onLayout, onPicture, nameField, placement, actions }: { def: LogoDef; slot: LogoSlot; format: Format; layout: Layout; onDef: (d: LogoDef) => void; onSlot: (p: Partial<LogoSlot>) => void; onLayout: (l: Layout, gesture?: string) => void; onPicture: (f: File | undefined) => void } & Parts) {
  const picture = def.picture !== undefined;
  /** Grows or shrinks around the middle, keeping the shape. */
  const resize = (w: number) => {
    const h = (slot.h * w) / slot.w;
    onLayout(placeLayer(layout, def.id, { x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2, w, h }, format), `${def.id}:size`);
  };
  return (
    <>
      {def.espotz ? <p className="hint">Turns light or dark by itself, to match the “Powered by Espotz” line. Organizers cannot change it.</p> : picture ? (
        <>
          <label className="secondary wide as-button"><Upload size={15} aria-hidden /> {def.picture ? 'Replace picture' : 'Add your picture'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { onPicture(e.target.files?.[0]); e.target.value = ''; }} /></label>
          <p className="hint">Pictures may run off the edge of the poster. Use Change what is in front to move it behind the rest.</p>
        </>
      ) : (
        <>
          <div className="field"><span className="field-label">Which logo</span><Choice label="Which logo" value={def.rank ? 'team' : 'own'} options={{ own: 'Organizer adds it', team: 'A team’s logo' }} onChange={v => onDef(v === 'team' ? { ...def, rank: 1 } : { id: def.id, name: def.name })} /></div>
          {def.rank && <WhichTeam rank={def.rank} by={def.by} onChange={p => onDef({ ...def, ...p })} />}
          <Select label="Behind the logo" value={slot.tile} options={TILES} onChange={tile => onSlot({ tile })} />
          <p className="hint">Logos of any shape fit inside this box and are never stretched.</p>
        </>
      )}
      <Slider label="Size" value={slot.w} min={24} max={CANVAS[format].w} limit={1920} onChange={resize} />
      {actions}
      <More>
        <NumberField label="Turn (degrees)" value={slot.rotate ?? 0} min={-180} max={180} onChange={rotate => onSlot({ rotate })} />
        <Opacity value={slot.opacity ?? 1} onChange={opacity => onSlot({ opacity })} />
        {picture && <button type="button" className="secondary wide" onClick={() => onSlot({ flip: !slot.flip })}><FlipHorizontal2 size={15} aria-hidden /> Flip left to right</button>}
        {nameField}
        {placement}
      </More>
    </>
  );
}
