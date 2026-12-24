import { ArrowLeft, Copy, LayoutTemplate, Redo2, Trash2, Undo2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PRICE_MAX, PRICE_MIN, checkTemplate } from '../lib/checks';
import { readImage, type Purpose } from '../lib/files';
import { LAYOUTS, type LayoutId } from '../lib/layouts';
import { PICTURE_PIECE, addPiece, hideOn, type Piece } from '../lib/pieces';
import { RULES, canEdit, moveTo, splitSale } from '../lib/market';
import { TEST_CASES, newTemplate, standingsFor, type TestCase } from '../lib/samples';
import { useStore } from '../lib/store';
import { CANVAS, FORMATS, TABLE, applyArrangement, layerBounds, layerBox, layerKind, layerName, placeLayer, removeLayer, restack, stackOf, type Format, type Layout, type LogoSlot, type TextSlot, type Template } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';
import { AddPanel } from './AddPanel';
import { Guide } from './Guide';
import { LayersPanel, WHO } from './LayersPanel';
import { LayoutPicker } from './LayoutPicker';
import { LogoSettings, QuickBar, TextSettings, type Edge } from './LayerSettings';
import { SlotOverlay } from './SlotOverlay';
import { StylePanel } from './StylePanel';
import { TableSettings } from './TableSettings';
import { Choice, Field, NumberField, StatusTag, ec } from './ui';

const { title: BASE_TITLE, accent: BASE_ACCENT } = newTemplate('', '').colours;
const FORMAT_NAMES = Object.fromEntries(FORMATS.map(f => [f, CANVAS[f].label])) as Record<Format, string>;

export function Editor({ id, back }: { id: string; back: () => void }) {
  const store = useStore();
  const template = store.state.templates.find(t => t.id === id)!;
  const [format, setFormat] = useState<Format>(template.formats[0] ?? 'story');
  const [test, setTest] = useState<TestCase>('normal');
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<'layer' | 'style' | 'publish'>('layer');
  const [left, setLeft] = useState<'add' | 'layers' | 'art'>(() => (template.formats.some(f => template.art[f]) ? 'layers' : 'art'));
  const [tried, setTried] = useState(false);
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
      if ((e.target as HTMLElement).matches('input, textarea, select') || document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey)) {
        if (!selected || !editable) return;
        if ((k === 'delete' || k === 'backspace') && selected !== TABLE) { e.preventDefault(); remove(selected); }
        if (k === ']') stepLayer(selected, 1);
        if (k === '[') stepLayer(selected, -1);
        return;
      }
      if (k === 'd' && selected && selected !== TABLE && editable) { e.preventDefault(); duplicate(selected); }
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
  const add = (piece: Piece, picture?: string) => {
    const { template: next, ids, crowded } = addPiece(template, piece, () => `layer-${crypto.randomUUID().slice(0, 8)}`, picture);
    // The size on screen always shows the new piece. A picture goes behind everything, so it needs no free space.
    const full = picture ? [] : crowded.filter(f => f !== format), here = !picture && crowded.includes(format);
    change(hideOn(next, ids, full));
    select(ids[ids.length - 1]);
    const names = full.map(f => CANVAS[f].label).join(' and ');
    if (here || full.length) store.toast([`${piece.name} added.`, here && 'This size is full, so move it to where you want it.', full.length > 0 && `It is hidden on ${names}, which ${full.length > 1 ? 'have' : 'has'} no free space.`].filter(Boolean).join(' '));
  };
  const addPicture = async (file: File | undefined, layer?: string) => {
    if (!file) return;
    try {
      const picture = store.saveAsset(await readImage(file, { kind: 'picture' }));
      if (layer) change({ logos: template.logos.map(d => (d.id === layer ? { ...d, picture } : d)) });
      else add(PICTURE_PIECE, picture);
    } catch (e) { store.toast(e instanceof Error ? e.message : 'The upload failed.', true); }
  };
  const stepLayer = (id: string, by: 1 | -1) => change(restack(template, id, stackOf(template).indexOf(id) + by));
  const lock = (id: string) => change({ locked: template.locked?.includes(id) ? template.locked.filter(x => x !== id) : [...(template.locked ?? []), id] });
  const toEdge = (id: string, edge: Edge) => {
    const b = layerBounds(layout, id), own = layerBox(layout, id), { w, h } = CANVAS[format], margin = 40;
    const x = { left: margin, middle: (w - b.w) / 2, right: w - margin - b.w }[edge as 'left'] ?? b.x, y = { top: margin, centre: (h - b.h) / 2, bottom: h - margin - b.h }[edge as 'top'] ?? b.y;
    setLayout(placeLayer(layout, id, { ...own, x: own.x + x - b.x, y: own.y + y - b.y }, format));
  };
  const remove = (layer: string) => { store.toast(`${layerName(template, layer)} deleted. Undo brings it back.`); change(removeLayer(template, layer)); setSelected(null); };
  /** The copy sits just in front of the original, a little lower. */
  const duplicate = (layer: string) => {
    const id = `layer-${crypto.randomUUID().slice(0, 8)}`, layouts = { ...template.layouts };
    for (const f of FORMATS) {
      const { texts, logos } = layouts[f];
      if (texts[layer]) layouts[f] = { ...layouts[f], texts: { ...texts, [id]: { ...texts[layer], y: texts[layer].y + 24 } } };
      if (logos[layer]) layouts[f] = { ...layouts[f], logos: { ...logos, [id]: { ...logos[layer], y: logos[layer].y + 24 } } };
    }
    const copy = <T extends { id: string; name: string }>(list: T[]) => list.flatMap(d => (d.id === layer ? [d, { ...d, id, name: `${d.name} copy`.slice(0, 30) }] : [d]));
    change(restack({ ...template, texts: copy(template.texts), logos: copy(template.logos), layouts }, id, stackOf(template).indexOf(layer) + 1));
    select(id);
  };
  const applyLayout = (layoutId: LayoutId) => {
    change(applyArrangement(template, LAYOUTS[layoutId].make()));
    setPicking(false); setSelected(null);
    store.toast(`${LAYOUTS[layoutId].name} layout applied. Your words, pictures and colours were kept.`);
  };
  /** Copies looks, never positions or sizes, to the other poster sizes. */
  const copyStyle = () => {
    const layouts = { ...template.layouts };
    for (const to of FORMATS.filter(f => f !== format)) {
      const target = layouts[to];
      const texts = { ...target.texts };
      for (const [k, s] of Object.entries(layout.texts)) {
        const { font, colour, upper, spacing, rotate, lean, opacity, shadow, effect, box, boxColour, align } = s;
        if (texts[k]) texts[k] = { ...texts[k], font, colour, upper, spacing, lean, opacity, shadow, effect, box, boxColour, align, rotate };
      }
      const { font, rowStyle, rowOpacity, headerStyle, panel, highlight, names, namesUpper, rankStyle, winHead, logoTile, totalBox, emptyRows, meter } = layout.table;
      layouts[to] = { ...target, texts, table: { ...target.table, font, rowStyle, rowOpacity, headerStyle, panel, highlight, names, namesUpper, rankStyle, winHead, logoTile, totalBox, emptyRows, meter } };
    }
    change({ layouts });
    store.toast('The other sizes now have the same fonts, colours and table style.');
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
  const box = selected ? layerBox(layout, selected) : undefined, bounds = selected && box ? layerBounds(layout, selected) : undefined;
  const split = splitSale(template.priceEc || 0);
  const artDone = template.formats.length > 0 && template.formats.every(f => template.art[f]);
  const steps = [
    { name: 'Add your background', help: 'Upload art for each size you want to sell.', done: artDone, go: () => setLeft('art') },
    { name: 'Pick a style', help: 'Match the colours to your artwork in one click.', done: template.colours.title !== BASE_TITLE || template.colours.accent !== BASE_ACCENT, go: () => setTab('style') },
    { name: 'Try very long names', help: 'Make sure every team name still fits.', done: tried || template.status !== 'draft', go: () => { setTest('long'); setTried(true); } },
    { name: 'Name it and send', help: 'Set a price and send it for review.', done: template.status === 'review' || template.status === 'live', go: () => setTab('publish') },
  ];

  return (
    <div className="editor">
      <header className="editor-bar">
        <button type="button" className="ghost" onClick={back}><ArrowLeft size={18} aria-hidden /> My designs</button>
        <strong className="editor-name">{template.name || 'Untitled design'}</strong>
        <StatusTag status={template.status} />
        <button type="button" className="secondary" disabled={!editable} onClick={() => setPicking(true)}><LayoutTemplate size={16} aria-hidden /> Change layout</button>
        <span className="spacer" />
        <Choice label="Poster format" value={format} options={FORMAT_NAMES} onChange={f => setFormat(f)} />
        <label className="inline">Test with <select value={test} onChange={e => { setTest(e.target.value as TestCase); if (e.target.value === 'long') setTried(true); }}>{Object.entries(TEST_CASES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button type="button" className="icon" aria-label="Undo" onClick={() => step(undo, redo)}><Undo2 size={18} /></button>
        <button type="button" className="icon" aria-label="Redo" onClick={() => step(redo, undo)}><Redo2 size={18} /></button>
      </header>

      {!editable && <p className="banner">This design is locked because it is {template.status === 'review' ? 'being reviewed' : 'already published'}. Make a copy from My designs to change it.</p>}
      {template.status === 'changes' && <p className="banner warn"><strong>The reviewer asked for changes:</strong> {template.reviewNote}</p>}

      <aside className="panel left" aria-label="Build">
        <Guide steps={steps} />
        <Choice label="Build" value={left} options={{ add: 'Add', layers: 'Layers', art: 'Artwork' }} onChange={setLeft} />
        {left === 'add' && <AddPanel template={template} disabled={!editable} onAdd={p => add(p)} onPicture={f => void addPicture(f)} />}
        {left === 'layers' && (
          <LayersPanel template={template} layout={layout} selected={selected} disabled={!editable} onSelect={select} onHide={toggle} onLock={lock} onMove={(layer, to) => change(restack(template, layer, to))} />
        )}
        {left === 'art' && (
          <>
            <p className="hint">Your background, without any names or scores. PNG, JPG or WebP up to 5 MB. Tick the sizes you want to sell.</p>
            {FORMATS.map(f => (
              <div key={f} className="size-row">
                <input type="checkbox" aria-label={`Sell the ${CANVAS[f].label} size`} checked={template.formats.includes(f)} disabled={!editable} onChange={e => change({ formats: FORMATS.filter(x => (x === f ? e.target.checked : template.formats.includes(x))) })} />
                <UploadRow title={`${CANVAS[f].label} background`} detail={`${CANVAS[f].w} × ${CANVAS[f].h}`} thumb={store.asset(template.art[f])} disabled={!editable} onFile={file => upload(file, { kind: 'art', format: f })} />
              </div>
            ))}
            <UploadRow title="Row bar (optional)" detail="see-through PNG" thumb={store.asset(template.rowArt)} disabled={!editable} onFile={file => upload(file, { kind: 'row' })} />
            {template.rowArt && <label className="check"><input type="checkbox" checked={template.rowArtTint} disabled={!editable} onChange={e => change({ rowArtTint: e.target.checked })} /> Fill the row bar with the row colours</label>}
            <p className="hint">Characters and objects go in Add, under Your picture, so they can sit in front of other layers.</p>
          </>
        )}
      </aside>

      <section className="stage" aria-label="Poster canvas">
        <ScaledPoster template={template} format={format} standings={standings} maxHeight={Math.max(480, window.innerHeight - 170)}
          overlay={scale => editable && <SlotOverlay template={template} format={format} scale={scale} selected={selected} onSelect={select} onChange={setLayout} onEdit={() => requestAnimationFrame(() => { const el = document.getElementById('layer-words') as HTMLInputElement | null; el?.focus(); el?.select(); })} />} />
      </section>

      <aside className="panel right" aria-label="Settings">
        <Choice label="Settings" value={tab} options={{ layer: 'Layer', style: 'Style', publish: errors ? `Publish (${errors})` : 'Publish' }} onChange={setTab} />
        <fieldset disabled={!editable}>
          {tab === 'layer' && !box && (
            <div className="tips">
              <h2>Click anything on the poster</h2>
              <p>Its settings appear here.</p>
              <ul>
                <li><b>Drag</b> to move. Edges snap into line, and <kbd>Alt</kbd> turns that off.</li>
                <li><b>Double-click</b> text to change the words.</li>
                <li><kbd>Delete</kbd> removes a layer, and <kbd>Ctrl</kbd> <kbd>D</kbd> copies it.</li>
                <li><kbd>[</kbd> and <kbd>]</kbd> send it back or bring it forward.</li>
                <li><b>Arrow keys</b> move by 1 pixel, or by 10 with <kbd>Shift</kbd>.</li>
              </ul>
            </div>
          )}
          {tab === 'layer' && selected && box && bounds && (
            <>
              <h2>{layerName(template, selected)}</h2>
              <p className="hint">{WHO[layerKind(template, selected)]}.</p>
              <QuickBar onEdge={e => toEdge(selected, e)} onStep={by => stepLayer(selected, by)} first={stackOf(template)[0] === selected} last={stackOf(template).at(-1) === selected} />
              {template.locked?.includes(selected) && <button type="button" className="secondary wide" onClick={() => lock(selected)}>Unlock to move it on the poster</button>}
              {textDef && <TextSettings def={textDef} slot={layout.texts[selected]} onDef={d => change({ texts: template.texts.map(x => (x.id === d.id ? d : x)) })} onSlot={setText} />}
              {logoDef && <LogoSettings def={logoDef} slot={layout.logos[selected]} onDef={d => change({ logos: template.logos.map(x => (x.id === d.id ? d : x)) })} onSlot={setLogo} onPicture={f => void addPicture(f, logoDef.id)} />}
              {selected === TABLE && <TableSettings table={layout.table} hasRowArt={!!template.rowArt} onChange={table => setLayout({ ...layout, table })} />}
              <details className="group">
                <summary>Exact position and size</summary>
                <div className="grid2">
                  <NumberField label="From left" value={bounds.x} min={-2000} max={1080} onChange={x => setLayout(placeLayer(layout, selected, { ...box, x: box.x + x - bounds.x }, format))} />
                  <NumberField label="From top" value={bounds.y} min={-2000} max={1920} onChange={y => setLayout(placeLayer(layout, selected, { ...box, y: box.y + y - bounds.y }, format))} />
                  <NumberField label="Width" value={box.w} min={24} max={1920} onChange={w => setLayout(placeLayer(layout, selected, { ...box, w }, format))} />
                  <NumberField label="Height" value={box.h} min={6} max={1920} onChange={h => setLayout(placeLayer(layout, selected, { ...box, h }, format))} />
                </div>
              </details>
              {selected !== TABLE && (
                <div className="actions">
                  <button type="button" className="secondary" onClick={() => duplicate(selected)}><Copy size={15} aria-hidden /> Duplicate</button>
                  <button type="button" className="danger" onClick={() => remove(selected)}><Trash2 size={15} aria-hidden /> Delete</button>
                </div>
              )}
              <button type="button" className="secondary wide" onClick={copyStyle}>Use this look on the other sizes</button>
              <p className="hint">Copies fonts, colours and table style. Positions stay as they are.</p>
            </>
          )}

          {tab === 'style' && <StylePanel template={template} onChange={t => change(t)} />}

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

