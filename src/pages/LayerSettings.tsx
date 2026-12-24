import { BAR_STYLES, COLOUR_KEYS, COLOUR_LABELS, RESULT_FIELDS, TILES, type Align, type LogoDef, type LogoSlot, type TextDef, type TextSlot } from '../lib/template';
import { Check, Choice, Field, FontPicker, NumberField, Select } from './ui';

const ALIGN: Record<Align, string> = { left: 'Left', center: 'Centre', right: 'Right' };
const COLOURS = Object.fromEntries(COLOUR_KEYS.map(k => [k, COLOUR_LABELS[k]])) as typeof COLOUR_LABELS;

export function TextSettings({ def, slot, onDef, onSlot }: { def: TextDef; slot: TextSlot; onDef: (d: TextDef) => void; onSlot: (p: Partial<TextSlot>) => void }) {
  const words = def.kind !== 'shape';
  return (
    <>
      <Field label="Layer name" hint={def.kind === 'text' ? 'Organizers see this name when they fill in the text.' : undefined}>{id => <input id={id} maxLength={30} value={def.name} onChange={e => onDef({ ...def, name: e.target.value })} />}</Field>
      {def.kind === 'text' && <Field label="Example text">{id => <input id={id} maxLength={80} value={def.text} onChange={e => onDef({ ...def, text: e.target.value })} />}</Field>}
      {def.kind === 'result' && (
        <>
          <div className="grid2">
            <NumberField label="Team at rank" value={def.rank} min={1} max={16} onChange={rank => onDef({ ...def, rank })} />
            <Select label="Shows" value={def.field} options={RESULT_FIELDS} onChange={field => onDef({ ...def, field })} />
          </div>
          <Field label="Wording" hint="{value} is replaced by the real result. Organizers cannot change it.">{id => <input id={id} maxLength={40} value={def.pattern} onChange={e => onDef({ ...def, pattern: e.target.value })} />}</Field>
        </>
      )}
      {words && (
        <>
          <FontPicker value={slot.font} onChange={font => onSlot({ font })} />
          <div className="grid2">
            <NumberField label="Text size" value={slot.size} min={14} max={600} onChange={size => onSlot({ size })} />
            <NumberField label="Letter spacing" value={slot.spacing} min={-10} max={60} onChange={spacing => onSlot({ spacing })} />
          </div>
          <Select label="Text colour" value={slot.colour} options={COLOURS} onChange={colour => onSlot({ colour })} />
          <Field label="Text alignment">{() => <Choice label="Text alignment" value={slot.align} options={ALIGN} onChange={align => onSlot({ align })} />}</Field>
          <Check label="All capitals" checked={slot.upper} onChange={upper => onSlot({ upper })} />
          <Check label="Shadow" checked={slot.shadow} onChange={shadow => onSlot({ shadow })} />
        </>
      )}
      <div className="grid2">
        <Select label={words ? 'Box behind text' : 'Shape'} value={slot.box} options={BAR_STYLES} onChange={box => onSlot({ box })} />
        {slot.box !== 'none' && <Select label="Box colour" value={slot.boxColour} options={COLOURS} onChange={boxColour => onSlot({ boxColour })} />}
      </div>
      <div className="grid2">
        <NumberField label="Rotate (degrees)" value={slot.rotate} min={-180} max={180} onChange={rotate => onSlot({ rotate })} />
        <NumberField label="Lean (degrees)" value={slot.lean} min={-30} max={30} onChange={lean => onSlot({ lean })} />
      </div>
      <Field label={`Strength: ${Math.round(slot.opacity * 100)}%`}>{id => <input id={id} type="range" min={0.05} max={1} step={0.05} value={slot.opacity} onChange={e => onSlot({ opacity: e.target.valueAsNumber })} />}</Field>
      {words && <p className="hint">Long text shrinks to fit this layer, so leave room for a long name.</p>}
    </>
  );
}

export function LogoSettings({ def, slot, onDef, onSlot }: { def: LogoDef; slot: LogoSlot; onDef: (d: LogoDef) => void; onSlot: (p: Partial<LogoSlot>) => void }) {
  return (
    <>
      <Field label="Layer name">{id => <input id={id} maxLength={30} value={def.name} onChange={e => onDef({ ...def, name: e.target.value })} />}</Field>
      <Field label="Which logo">{() => <Choice label="Which logo" value={def.rank ? 'team' : 'own'} options={{ own: 'Organizer uploads', team: 'Team logo' }} onChange={v => onDef(v === 'team' ? { ...def, rank: 1 } : { id: def.id, name: def.name })} />}</Field>
      {def.rank && <NumberField label="Team at rank" value={def.rank} min={1} max={16} onChange={rank => onDef({ ...def, rank })} />}
      <Select label="Behind the logo" value={slot.tile} options={TILES} onChange={tile => onSlot({ tile })} />
      <p className="hint">Logos of any shape are fitted inside this box and never stretched.</p>
    </>
  );
}
