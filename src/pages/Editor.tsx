import { ArrowLeft, Copy, Eye, EyeOff, Image, LayoutTemplate, Medal, Redo2, Square, Trash2, Type, Undo2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PRICE_MAX, PRICE_MIN, checkTemplate } from '../lib/checks';
import { readImage, type Purpose } from '../lib/files';
import { LAYOUTS, type LayoutId } from '../lib/layouts';
import { RULES, canEdit, moveTo, splitSale } from '../lib/market';
import { TEST_CASES, standingsFor, type TestCase } from '../lib/samples';
import { useStore } from '../lib/store';
import { CANVAS, COLOUR_KEYS, COLOUR_LABELS, FORMATS, TABLE, addLayer, layerBox, layerName, placeLayer, removeLayer, usedColours, type Format, type Layout, type LogoDef, type LogoSlot, type TextDef, type TextSlot, type Template } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';
import { LayoutPicker } from './LayoutPicker';
import { LogoSettings, TextSettings } from './LayerSettings';
import { SlotOverlay } from './SlotOverlay';
import { TableSettings } from './TableSettings';
import { Choice, Field, NumberField, StatusTag, ec } from './ui';

const FORMAT_NAMES = Object.fromEntries(FORMATS.map(f => [f, CANVAS[f].label])) as Record<Format, string>;

export function Editor({ id, back }: { id: string; back: () => void }) {
  const store = useStore();
  const template = store.state.templates.find(t => t.id === id)!;
  const [format, setFormat] = useState<Format>(template.formats[0] ?? 'story');
  const [test, setTest] = useState<TestCase>('normal');
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<'layer' | 'colours' | 'publish'>('layer');
  const [picking, setPicking] = useState(false);
  const undo = useRef<Template[]>([]);
  const redo = useRef<Template[]>([]);
  const editable = canEdit(template);
  const layout = template.layouts[format];
  const standings = useMemo(() => standingsFor(template, test), [template, test]);
  const checks = useMemo(() => checkTemplate(template), [template]);
  const errors = checks.filter(c => c.level === 'error').length;

  const put = (t: Template) => store.setState(s => ({ ...s, templates: s.templates.map(x => (x.id === t.id ? t : x)) }));
  const change = (patch: Partial<Template>, record = true) => {
    if (!editable) return;
    if (record) { undo.current = [...undo.current.slice(-49), template]; redo.current = []; }
    put({ ...template, ...patch });
  };
  const setLayout = (next: Layout, record = true) => change({ layouts: { ...template.layouts, [format]: next } }, record);
  const step = (from: typeof undo, to: typeof undo) => {
    const t = from.current.pop();
    if (!t || !editable) return;
    to.current.push(template);
    put(t);
  };

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).matches('input, textarea')) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); step(undo, redo); }
      if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); step(redo, undo); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const upload = async (file: File | undefined, purpose: Purpose) => {
    if (!file) return;
    try {
      const assetId = store.saveAsset(await readImage(file, purpose));
      if (purpose.kind === 'art') { change({ art: { ...template.art, [purpose.format]: assetId }, formats: FORMATS.filter(f => f === purpose.format || template.formats.includes(f)) }); setFormat(purpose.format); }
      else {
        const use = (l: Layout): Layout => ({ ...l, table: { ...l.table, rowStyle: 'art' } });
        change({ rowArt: assetId, layouts: { story: use(template.layouts.story), portrait: use(template.layouts.portrait), square: use(template.layouts.square) } });
      }
      store.toast(purpose.kind === 'art' ? `${CANVAS[purpose.format].label} background added.` : 'Row bar added to every size.');
    } catch (e) { store.toast(e instanceof Error ? e.message : 'The upload failed.', true); }
  };

  const setText = (patch: Partial<TextSlot>) => { if (selected) setLayout({ ...layout, texts: { ...layout.texts, [selected]: { ...layout.texts[selected], ...patch } } }); };
  const setLogo = (patch: Partial<LogoSlot>) => { if (selected) setLayout({ ...layout, logos: { ...layout.logos, [selected]: { ...layout.logos[selected], ...patch } } }); };
  const toggle = (layer: string) => {
    const t = layout.texts[layer], l = layout.logos[layer];
    if (t) setLayout({ ...layout, texts: { ...layout.texts, [layer]: { ...t, visible: !t.visible } } });
    if (l) setLayout({ ...layout, logos: { ...layout.logos, [layer]: { ...l, visible: !l.visible } } });
    if (selected === layer) setSelected(null);
  };
  const add = (kind: 'text' | 'logo' | 'result' | 'shape') => {
    const layer = `${kind}-${crypto.randomUUID().slice(0, 8)}`;
    const def: { text: TextDef } | { logo: LogoDef } =
      kind === 'logo' ? { logo: { id: layer, name: 'New logo' } }
      : { text: kind === 'text' ? { id: layer, name: 'New text', kind, text: 'Your text' } : kind === 'shape' ? { id: layer, name: 'New box', kind } : { id: layer, name: 'Result', kind, rank: 1, field: 'team', pattern: '{value}' } };
    change(addLayer(template, def));
    select(layer);
  };
  const remove = (layer: string) => { change(removeLayer(template, layer)); setSelected(null); };
  const duplicate = (layer: string) => {
    const copyId = `copy-${crypto.randomUUID().slice(0, 8)}`;
    const text = template.texts.find(d => d.id === layer), logo = template.logos.find(d => d.id === layer);
    if (!text && !logo) return;
    const next = addLayer(template, text ? { text: { ...text, id: copyId, name: `${text.name} copy` } } : { logo: { ...logo!, id: copyId, name: `${logo!.name} copy` } });
    const layouts = { ...next.layouts };
    for (const f of FORMATS) {
      const from = template.layouts[f], l = layouts[f];
      if (text) layouts[f] = { ...l, texts: { ...l.texts, [copyId]: { ...from.texts[layer], y: from.texts[layer].y + 24 } } };
      else layouts[f] = { ...l, logos: { ...l.logos, [copyId]: { ...from.logos[layer], y: from.logos[layer].y + 24 } } };
    }
    change({ ...next, layouts });
    select(copyId);
  };
  const applyLayout = (layoutId: LayoutId) => {
    change(LAYOUTS[layoutId].make());
    setPicking(false); setSelected(null);
    store.toast(`${LAYOUTS[layoutId].name} layout applied. Undo brings the old one back.`);
  };
  /** Copies looks, never positions or sizes, to the other poster sizes. */
  const copyStyle = () => {
    const layouts = { ...template.layouts };
    for (const to of FORMATS.filter(f => f !== format)) {
      const target = layouts[to];
      const texts = { ...target.texts };
      for (const [k, s] of Object.entries(layout.texts)) {
        const { font, colour, upper, spacing, rotate, lean, opacity, shadow, box, boxColour, align } = s;
        if (texts[k]) texts[k] = { ...texts[k], font, colour, upper, spacing, rotate, lean, opacity, shadow, box, boxColour, align };
      }
      const { font, rowStyle, rowOpacity, headerStyle, panel, highlight, names, namesUpper, rankStyle, winHead, logoTile, totalBox, emptyRows } = layout.table;
      layouts[to] = { ...target, texts, table: { ...target.table, font, rowStyle, rowOpacity, headerStyle, panel, highlight, names, namesUpper, rankStyle, winHead, logoTile, totalBox, emptyRows } };
    }
    change({ layouts });
    store.toast('Copied fonts, boxes and table style to the other sizes.');
  };
  const submit = () => {
    const r = moveTo(store.state, id, 'review');
    if (!r.ok) return store.toast(r.error, true);
    store.setState(r.state);
    store.toast('Sent for review. Switch to Reviewer to approve it.');
    back();
  };

  const select = (s: string | null) => { setSelected(s); if (s) setTab('layer'); };
  const textDef = template.texts.find(d => d.id === selected), logoDef = template.logos.find(d => d.id === selected);
  const box = selected ? layerBox(layout, selected) : undefined;
  const used = usedColours(template);
  const layers = [TABLE, ...template.texts.filter(d => d.kind !== 'shape').map(d => d.id), ...template.logos.map(d => d.id), ...template.texts.filter(d => d.kind === 'shape').map(d => d.id)];
  const split = splitSale(template.priceEc || 0);

  return (
    <div className="editor">
      <header className="editor-bar">
        <button type="button" className="ghost" onClick={back}><ArrowLeft size={18} aria-hidden /> My designs</button>
        <strong className="editor-name">{template.name || 'Untitled design'}</strong>
        <StatusTag status={template.status} />
        <span className="spacer" />
        <Choice label="Poster format" value={format} options={FORMAT_NAMES} onChange={f => setFormat(f)} />
        <label className="inline">Test with <select value={test} onChange={e => setTest(e.target.value as TestCase)}>{Object.entries(TEST_CASES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button type="button" className="icon" aria-label="Undo" onClick={() => step(undo, redo)}><Undo2 size={18} /></button>
        <button type="button" className="icon" aria-label="Redo" onClick={() => step(redo, undo)}><Redo2 size={18} /></button>
      </header>

      {!editable && <p className="banner">This design is locked because it is {template.status === 'review' ? 'being reviewed' : 'already published'}. Make a copy from My designs to change it.</p>}
      {template.status === 'changes' && <p className="banner warn"><strong>The reviewer asked for changes:</strong> {template.reviewNote}</p>}

      <aside className="panel left" aria-label="Artwork and slots">
        <button type="button" className="secondary wide flush-top" disabled={!editable} onClick={() => setPicking(true)}><LayoutTemplate size={16} aria-hidden /> Change layout</button>

        <h2>Artwork</h2>
        <p className="hint">No names or scores in the art. PNG, JPG or WebP up to 5 MB. Tick the sizes you want to sell.</p>
        {FORMATS.map(f => (
          <div key={f} className="size-row">
            <input type="checkbox" aria-label={`Sell the ${CANVAS[f].label} size`} checked={template.formats.includes(f)} disabled={!editable} onChange={e => change({ formats: FORMATS.filter(x => (x === f ? e.target.checked : template.formats.includes(x))) })} />
            <UploadRow title={`${CANVAS[f].label} art`} detail={`${CANVAS[f].w} × ${CANVAS[f].h}`} thumb={store.asset(template.art[f])} disabled={!editable} onFile={file => upload(file, { kind: 'art', format: f })} />
          </div>
        ))}
        <UploadRow title="Row bar (optional)" detail="See-through PNG" thumb={store.asset(template.rowArt)} disabled={!editable} onFile={file => upload(file, { kind: 'row' })} />
        {template.rowArt && <label className="check"><input type="checkbox" checked={template.rowArtTint} disabled={!editable} onChange={e => change({ rowArtTint: e.target.checked })} /> Fill the row bar with the row colours</label>}

        <h2>Layers on the {CANVAS[format].label}</h2>
        <div className="add-row" role="group" aria-label="Add a layer">
          <button type="button" disabled={!editable} onClick={() => add('text')}><Type size={16} aria-hidden /> Text</button>
          <button type="button" disabled={!editable} onClick={() => add('logo')}><Image size={16} aria-hidden /> Logo</button>
          <button type="button" disabled={!editable} onClick={() => add('result')}><Medal size={16} aria-hidden /> Result</button>
          <button type="button" disabled={!editable} onClick={() => add('shape')}><Square size={16} aria-hidden /> Box</button>
        </div>
        <p className="hint">Result shows a team's name or points, such as the winner.</p>
        <ul className="slots">
          {layers.map(s => {
            const visible = s === TABLE || !!(layout.texts[s] ?? layout.logos[s])?.visible;
            return (
              <li key={s} className={selected === s ? 'on' : ''}>
                <button type="button" className="slot-pick" disabled={!visible} onClick={() => select(s)}>{layerName(template, s)}</button>
                {s !== TABLE && <button type="button" className="icon" disabled={!editable} aria-label={`${visible ? 'Hide' : 'Show'} ${layerName(template, s)}`} onClick={() => toggle(s)}>{visible ? <Eye size={16} /> : <EyeOff size={16} />}</button>}
              </li>
            );
          })}
        </ul>
      </aside>

      <section className="stage" aria-label="Poster canvas">
        <ScaledPoster template={template} format={format} standings={standings} maxHeight={Math.max(480, window.innerHeight - 170)}
          overlay={scale => editable && <SlotOverlay template={template} format={format} scale={scale} selected={selected} onSelect={select} onChange={setLayout} />} />
      </section>

      <aside className="panel right" aria-label="Settings">
        <Choice label="Settings" value={tab} options={{ layer: 'Layer', colours: 'Colours', publish: errors ? `Publish (${errors})` : 'Publish' }} onChange={setTab} />
        <fieldset disabled={!editable}>
          {tab === 'layer' && !box && <p className="empty">Select anything on the poster to move, resize or style it. Edges snap to other layers, and holding Alt turns that off. Arrow keys move by one pixel, or ten with Shift.</p>}
          {tab === 'layer' && selected && box && (
            <>
              <h2>{layerName(template, selected)}</h2>
              {textDef && <TextSettings def={textDef} slot={layout.texts[selected]} onDef={d => change({ texts: template.texts.map(x => (x.id === d.id ? d : x)) })} onSlot={setText} />}
              {logoDef && <LogoSettings def={logoDef} slot={layout.logos[selected]} onDef={d => change({ logos: template.logos.map(x => (x.id === d.id ? d : x)) })} onSlot={setLogo} />}
              {selected === TABLE && <TableSettings table={layout.table} hasRowArt={!!template.rowArt} onChange={table => setLayout({ ...layout, table })} />}
              <h3>Position</h3>
              <div className="grid2">
                <NumberField label="Left" value={box.x} min={0} max={1080} onChange={x => setLayout(placeLayer(layout, selected, { ...box, x }, format))} />
                <NumberField label="Top" value={box.y} min={0} max={1920} onChange={y => setLayout(placeLayer(layout, selected, { ...box, y }, format))} />
                <NumberField label="Width" value={box.w} min={24} max={1080} onChange={w => setLayout(placeLayer(layout, selected, { ...box, w }, format))} />
                <NumberField label="Height" value={box.h} min={6} max={1920} onChange={h => setLayout(placeLayer(layout, selected, { ...box, h }, format))} />
              </div>
              {selected !== TABLE && (
                <div className="actions">
                  <button type="button" className="secondary" onClick={() => duplicate(selected)}><Copy size={15} aria-hidden /> Duplicate</button>
                  <button type="button" className="danger" onClick={() => remove(selected)}><Trash2 size={15} aria-hidden /> Delete from all sizes</button>
                </div>
              )}
              <button type="button" className="secondary wide" onClick={copyStyle}>Copy styles to the other sizes</button>
            </>
          )}

          {tab === 'colours' && (
            <>
              <h2>Colours</h2>
              <p className="hint">Tick the ones an organizer may change after buying. Colours painted into the artwork can never change.</p>
              <ul className="colours">
                {used.map(k => (
                  <li key={k}>
                    <input type="color" aria-label={`${COLOUR_LABELS[k]} colour`} value={template.colours[k]} onChange={e => change({ colours: { ...template.colours, [k]: e.target.value } })} />
                    <span>{COLOUR_LABELS[k]}</span>
                    <label className="check"><input type="checkbox" checked={template.editableColours.includes(k)} aria-label={`Organizer can change ${COLOUR_LABELS[k]}`} onChange={e => change({ editableColours: COLOUR_KEYS.filter(x => (x === k ? e.target.checked : template.editableColours.includes(x))) })} /> Editable</label>
                  </li>
                ))}
              </ul>
            </>
          )}

          {tab === 'publish' && (
            <>
              <h2>Publish</h2>
              <Field label="Design name">{fid => <input id={fid} maxLength={40} value={template.name} onChange={e => change({ name: e.target.value })} />}</Field>
              <Field label="Description">{fid => <textarea id={fid} rows={3} maxLength={160} value={template.description} onChange={e => change({ description: e.target.value })} />}</Field>
              <Field label="Price in EC" hint={`You earn ${ec(split.designerEc)} per sale (${RULES.designerPercent}%). Espotz keeps ${ec(split.espotzEc)}.`}>{fid => <input id={fid} type="number" min={PRICE_MIN} max={PRICE_MAX} value={template.priceEc || ''} onChange={e => change({ priceEc: e.target.valueAsNumber || 0 })} />}</Field>
              <label className="check top"><input type="checkbox" checked={template.rightsConfirmed} onChange={e => change({ rightsConfirmed: e.target.checked })} /> I made this artwork or have the right to sell it. It has no game characters or logos I don't own.</label>
              <h3>Checklist</h3>
              {checks.length === 0 && <p className="good">Everything looks good. Test it with very long names before you send it.</p>}
              <ul className="checks">{checks.map((c, i) => <li key={i} className={c.level}><button type="button" disabled={!c.format && !c.slot} onClick={() => { if (c.format) setFormat(c.format); if (c.slot) select(c.slot); }}><b>{c.level === 'error' ? 'Fix' : 'Check'}</b> {c.message}</button></li>)}</ul>
              <button type="button" className="primary wide" disabled={errors > 0} onClick={submit}>Send for review</button>
            </>
          )}
        </fieldset>
      </aside>
      {picking && <LayoutPicker template={template} format={format} title="Change layout" onPick={applyLayout} onClose={() => setPicking(false)} />}
    </div>
  );
}

function UploadRow({ title, detail, thumb, disabled, onFile }: { title: string; detail: string; thumb?: string; disabled: boolean; onFile: (f: File | undefined) => void }) {
  return (
    <label className={disabled ? 'upload disabled' : 'upload'} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!disabled) onFile(e.dataTransfer.files[0]); }}>
      <span className="upload-thumb">{thumb ? <img src={thumb} alt="" /> : <Upload size={18} aria-hidden />}</span>
      <span><b>{title}</b><small>{thumb ? 'Replace' : 'Upload'}, {detail}</small></span>
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled} onChange={e => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
}

