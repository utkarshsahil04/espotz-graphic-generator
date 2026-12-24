import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, BringToFront, FlipHorizontal2, SendToBack, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { COLOUR_KEYS, COLOUR_LABELS, EFFECTS, RANK_BY, RESULT_FIELDS, SHAPES, TILES, effectOf, type Align, type LogoDef, type LogoSlot, type RankBy, type TextDef, type TextSlot } from '../lib/template';
import { Check, Choice, Field, FontPicker, NumberField, Select } from './ui';

const ALIGN: Record<Align, string> = { left: 'Left', center: 'Centre', right: 'Right' };
const COLOURS = Object.fromEntries(COLOUR_KEYS.map(k => [k, COLOUR_LABELS[k]])) as typeof COLOUR_LABELS;
const More = ({ title, children }: { title: string; children: ReactNode }) => <details className="group"><summary>{title}</summary>{children}</details>;
const Opacity = ({ value, onChange }: { value: number; onChange: (n: number) => void }) =>
  <Field label={`Opacity: ${Math.round(value * 100)}%`}>{id => <input id={id} type="range" min={0.05} max={1} step={0.05} value={value} onChange={e => onChange(e.target.valueAsNumber)} />}</Field>;
const WhichTeam = ({ rank, by, onChange }: { rank: number; by?: RankBy; onChange: (p: { rank?: number; by?: RankBy }) => void }) => (
  <>
    <Select label="Take the team from" value={by ?? 'rank'} options={RANK_BY} onChange={b => onChange({ by: b === 'rank' ? undefined : b })} />
    <NumberField label="Place in that list" value={rank} min={1} max={16} onChange={n => onChange({ rank: n })} />
  </>
);

export function TextSettings({ def, slot, onDef, onSlot }: { def: TextDef; slot: TextSlot; onDef: (d: TextDef) => void; onSlot: (p: Partial<TextSlot>) => void }) {
  const words = def.kind !== 'shape', effect = effectOf(slot);
  return (
    <>
      {def.kind === 'text' && <Field label="Words" hint="Only an example. The organizer types their own.">{() => <input id="layer-words" aria-label="Words" maxLength={80} value={def.text} onChange={e => onDef({ ...def, text: e.target.value })} />}</Field>}
      {def.kind === 'result' && (
        <>
          <Select label="Shows" value={def.field} options={RESULT_FIELDS} onChange={field => onDef({ ...def, field })} />
          <WhichTeam rank={def.rank} by={def.by} onChange={p => onDef({ ...def, ...p })} />
          <Field label="Wording" hint="Keep {value} where the real result should go.">{id => <input id={id} maxLength={40} value={def.pattern} onChange={e => onDef({ ...def, pattern: e.target.value })} />}</Field>
        </>
      )}
      {words ? (
        <>
          <FontPicker value={slot.font} onChange={font => onSlot({ font })} />
          <div className="grid2">
            <NumberField label="Text size" value={slot.size} min={14} max={600} onChange={size => onSlot({ size })} />
            <Select label="Colour" value={slot.colour} options={COLOURS} onChange={colour => onSlot({ colour })} />
          </div>
          <Field label="Text alignment">{() => <Choice label="Text alignment" value={slot.align} options={ALIGN} onChange={align => onSlot({ align })} />}</Field>
          <Field label="Effect">{() => <Choice label="Text effect" value={effect} options={EFFECTS} onChange={e => onSlot({ effect: e, shadow: e === 'shadow' })} />}</Field>
          {(effect === 'glow' || effect === 'echo') && slot.box === 'none' && <Select label={effect === 'glow' ? 'Glow colour' : 'Second colour'} value={slot.boxColour} options={COLOURS} onChange={boxColour => onSlot({ boxColour })} />}
        </>
      ) : (
        <div className="grid2">
          <Select label="Shape" value={slot.box} options={SHAPES} onChange={box => onSlot({ box })} />
          <Select label="Colour" value={slot.boxColour} options={COLOURS} onChange={boxColour => onSlot({ boxColour })} />
        </div>
      )}
      {!words && <Opacity value={slot.opacity} onChange={opacity => onSlot({ opacity })} />}
      <More title="More options">
        <Field label="Layer name" hint={def.kind === 'text' ? 'Organizers see this name when they fill in the words.' : undefined}>{id => <input id={id} maxLength={30} value={def.name} onChange={e => onDef({ ...def, name: e.target.value })} />}</Field>
        {words && (
          <>
            <div className="grid2">
              <Select label="Box behind" value={slot.box} options={SHAPES} onChange={box => onSlot({ box })} />
              {slot.box !== 'none' && <Select label="Box colour" value={slot.boxColour} options={COLOURS} onChange={boxColour => onSlot({ boxColour })} />}
            </div>
            <Check label="All capitals" checked={slot.upper} onChange={upper => onSlot({ upper })} />
            <NumberField label="Space between letters" value={slot.spacing} min={-10} max={60} onChange={spacing => onSlot({ spacing })} />
          </>
        )}
        <div className="grid2">
          <NumberField label="Turn (degrees)" value={slot.rotate} min={-180} max={180} onChange={rotate => onSlot({ rotate })} />
          <NumberField label="Slant (degrees)" value={slot.lean} min={-30} max={30} onChange={lean => onSlot({ lean })} />
        </div>
        {words && <Opacity value={slot.opacity} onChange={opacity => onSlot({ opacity })} />}
        {words && <p className="hint">Long text shrinks to fit this layer, so leave room for a long name.</p>}
      </More>
    </>
  );
}

export function LogoSettings({ def, slot, onDef, onSlot, onPicture }: { def: LogoDef; slot: LogoSlot; onDef: (d: LogoDef) => void; onSlot: (p: Partial<LogoSlot>) => void; onPicture: (f: File | undefined) => void }) {
  const picture = def.picture !== undefined;
  return (
    <>
      {def.espotz ? <p className="hint">Turns light or dark by itself, to match the “Powered by Espotz” line. Organizers cannot change it.</p> : picture ? (
        <>
          <label className="secondary wide as-button"><Upload size={15} aria-hidden /> {def.picture ? 'Replace picture' : 'Add your picture'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { onPicture(e.target.files?.[0]); e.target.value = ''; }} /></label>
          <p className="hint">Pictures may run off the edge of the poster. Move this layer up or down in Layers to put it in front of or behind the rest.</p>
        </>
      ) : (
        <>
          <Field label="Which logo">{() => <Choice label="Which logo" value={def.rank ? 'team' : 'own'} options={{ own: 'Organizer adds it', team: 'A team’s logo' }} onChange={v => onDef(v === 'team' ? { ...def, rank: 1 } : { id: def.id, name: def.name })} />}</Field>
          {def.rank && <WhichTeam rank={def.rank} by={def.by} onChange={p => onDef({ ...def, ...p })} />}
          <Select label="Behind the logo" value={slot.tile} options={TILES} onChange={tile => onSlot({ tile })} />
          <p className="hint">Logos of any shape fit inside this box and are never stretched.</p>
        </>
      )}
      <More title="More options">
        <Field label="Layer name">{id => <input id={id} maxLength={30} value={def.name} onChange={e => onDef({ ...def, name: e.target.value })} />}</Field>
        <NumberField label="Turn (degrees)" value={slot.rotate ?? 0} min={-180} max={180} onChange={rotate => onSlot({ rotate })} />
        <Opacity value={slot.opacity ?? 1} onChange={opacity => onSlot({ opacity })} />
        {picture && <button type="button" className="secondary wide" onClick={() => onSlot({ flip: !slot.flip })}><FlipHorizontal2 size={15} aria-hidden /> Flip left to right</button>}
      </More>
    </>
  );
}

export type Edge = 'left' | 'middle' | 'right' | 'top' | 'centre' | 'bottom';
const EDGES: [Edge, string, typeof Upload][] = [['left', 'Move to the left edge', AlignStartVertical], ['middle', 'Centre across', AlignCenterVertical], ['right', 'Move to the right edge', AlignEndVertical], ['top', 'Move to the top', AlignStartHorizontal], ['centre', 'Centre up and down', AlignCenterHorizontal], ['bottom', 'Move to the bottom', AlignEndHorizontal]];
/** One-click placing and stacking for the selected layer. */
export function QuickBar({ onEdge, onStep, first, last }: { onEdge: (e: Edge) => void; onStep: (by: 1 | -1) => void; first: boolean; last: boolean }) {
  return (
    <div className="quickbar" role="group" aria-label="Place this layer">
      {EDGES.map(([e, label, Icon]) => <button key={e} type="button" className="icon small" aria-label={label} title={label} onClick={() => onEdge(e)}><Icon size={16} /></button>)}
      <button type="button" className="icon small" disabled={last} aria-label="Bring forward" title="Bring forward (])" onClick={() => onStep(1)}><BringToFront size={16} /></button>
      <button type="button" className="icon small" disabled={first} aria-label="Send backward" title="Send backward ([)" onClick={() => onStep(-1)}><SendToBack size={16} /></button>
    </div>
  );
}
