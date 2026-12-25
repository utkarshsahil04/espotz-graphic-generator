import { ArrowLeft, ArrowRight, Layers, Plus, Redo2, Undo2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { startLayout } from '../lib/autosize';
import { checkTemplate } from '../lib/checks';
import { settle, type CheckItem } from '../lib/editorLists';
import { readImage } from '../lib/files';
import { LAYOUTS, type LayoutId } from '../lib/layouts';
import { canEdit, moveTo } from '../lib/market';
import { PICTURE_PIECE, addPiece, hideOn, type Piece } from '../lib/pieces';
import { TEST_CASES, newTemplate, standingsFor, type TestCase } from '../lib/samples';
import { useStore } from '../lib/store';
import { CANVAS, FORMATS, TABLE, layerName, removeLayer, restack, stackOf, type Format, type Layout, type LogoDef, type LogoSlot, type Template, type TextDef, type TextSlot } from '../lib/template';
import { ScaledPoster } from '../poster/Poster';
import { AddPanel } from './AddPanel';
import { ArtPanel } from './ArtPanel';
import { Guide, STEPS, STEP_IDS, type StepId } from './Guide';
import { LayerSettings } from './LayerSettings';
import { LayersPanel, OrderList } from './LayersPanel';
import { LayoutPicker } from './LayoutPicker';
import { PublishForm } from './PublishForm';
import { SizeRail } from './SizeRail';
import { SlotOverlay } from './SlotOverlay';
import { StylePanel } from './StylePanel';
import { StatusTag } from './ui';

const { title: BASE_TITLE, accent: BASE_ACCENT } = newTemplate('', '').colours;
/** Slot settings changed by holding or typing. A run of them is one undo step. */
const SLIDING = ['size', 'opacity', 'rotate', 'lean', 'spacing'];

export function Editor({ id, back }: { id: string; back: () => void }) {
  const store = useStore();
  const template = store.state.templates.find(t => t.id === id)!;
  const latest = useRef(template);
  latest.current = template;
  const [format, setFormat] = useState<Format>(() => template.auto?.main ?? template.formats[0] ?? 'story');
  const [test, setTest] = useState<TestCase>('normal');
  const [selected, setSelected] = useState<string | null>(null);
  const [step, setStep] = useState<StepId>(() => (template.formats.some(f => template.art[f]) ? 'layers' : 'picture'));
  const [seen, setSeen] = useState<StepId[]>([step]);
  /** What step 3 shows while no layer is open. */
  const [view, setView] = useState<'list' | 'add' | 'order'>('list');
  const [decoration, setDecoration] = useState(false);
  const [picking, setPicking] = useState(false);
  const undo = useRef<Template[]>([]);
  const redo = useRef<Template[]>([]);
  /** The edit in progress: a drag or a slider being moved. */
  const gesture = useRef<{ key: string; before: Template; at: number } | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  /** Where keyboard focus should land after the panel changes. */
  const focusNext = useRef<string | null>(null);
  const editable = canEdit(template);
  const layout = template.layouts[format];
  const main = template.auto?.main;
  const standings = useMemo(() => standingsFor(template, test), [template, test]);
  const checks = useMemo(() => checkTemplate(template), [template]);
  const errors = checks.filter(c => c.level === 'error').length;
  const open = selected && (selected === TABLE || layout.texts[selected] || layout.logos[selected]) ? selected : null;
  const panelView = step === 'layers' ? open ?? view : step;

  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    // On a phone the panel is part of the page, so a list left far down would hide what just opened.
    if (focusNext.current && panel.current && panel.current.getBoundingClientRect().top < 0) panel.current.scrollIntoView();
    if (focusNext.current) body.current?.parentElement?.querySelector<HTMLElement>(focusNext.current)?.focus({ preventScroll: true });
    focusNext.current = null;
  }, [panelView]);

  const put = (t: Template) => store.setState(s => ({ ...s, templates: s.templates.map(x => (x.id === t.id ? t : x)) }));
  const remember = (t: Template) => { undo.current = [...undo.current.slice(-49), t]; redo.current = []; };
  /**
   * Every edit goes through here. A named gesture keeps the design from when it began, so the other sizes follow from
   * there and one undo takes all of it back. continues is given by drags, which know when they start.
   */
  const change = (patch: Partial<Template>, key?: string, continues?: boolean) => {
    if (!editable) return;
    const now = Date.now(), g = gesture.current;
    const same = !!key && g?.key === key && (continues ?? now - g.at < 800);
    const before = same ? g.before : template;
    if (!same) remember(template);
    gesture.current = key ? { key, before, at: now } : null;
    let after = { ...template, ...patch };
    // Sizes that already followed an earlier part of this gesture go back first, so only the size on screen differs.
    if (same && patch.layouts) after = { ...after, layouts: { ...before.layouts, [format]: patch.layouts[format] } };
    put(settle(before, after, format));
  };
  const setLayout = (next: Layout, key?: string, continues?: boolean) => change({ layouts: { ...template.layouts, [format]: next } }, key, continues);
  /** For the panels that work out the other sizes themselves. */
  const replace = (next: Template, key?: string) => {
    if (!editable) return;
    const now = Date.now(), g = gesture.current, same = !!key && g?.key === key && now - g.at < 800;
    if (!same) remember(latest.current);
    gesture.current = key ? { key, before: same ? g.before : latest.current, at: now } : null;
    latest.current = next;
    put(next);
  };
  /** Styles already reach every size. Sliding through colours is one undo step. */
  const restyle = (next: Template) => replace(next, next.layouts === latest.current.layouts ? 'colours' : undefined);
  const history = (from: typeof undo, to: typeof undo) => {
    const t = from.current.pop();
    if (!t || !editable) return;
    gesture.current = null;
    to.current.push(template);
    put(t);
  };

  const goStep = (s: StepId) => { setStep(s); setSeen(x => (x.includes(s) ? x : [...x, s])); setSelected(null); setView('list'); };
  const select = (s: string | null) => {
    setSelected(s);
    if (!s) return;
    setStep('layers'); setSeen(x => (x.includes('layers') ? x : [...x, 'layers'])); setView('list');
    if (template.texts.some(d => d.id === s && d.kind === 'shape') || template.logos.some(d => d.id === s && d.espotz)) setDecoration(true);
  };
  const openFromList = (s: string) => { focusNext.current = '.ed-back'; select(s); };
  const backToList = () => { focusNext.current = open ? `[data-layer="${open}"]` : view === 'add' ? '.ed-add' : '.ed-order'; setSelected(null); setView('list'); };

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && step === 'layers' && (open || view !== 'list')) return backToList();
      if ((e.target as HTMLElement).matches('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey)) {
        if (!open || !editable) return;
        if ((k === 'delete' || k === 'backspace') && open !== TABLE) { e.preventDefault(); remove(open); }
        if (k === ']') stepLayer(open, 1);
        if (k === '[') stepLayer(open, -1);
        return;
      }
      if (k === 'd' && open && open !== TABLE && editable) { e.preventDefault(); duplicate(open); }
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); history(undo, redo); }
      if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); history(redo, undo); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const uploadRowArt = async (file: File | undefined) => {
    if (!file) return;
    try {
      const assetId = store.saveAsset(await readImage(file, { kind: 'row' }));
      const use = (l: Layout): Layout => ({ ...l, table: { ...l.table, rowStyle: 'art' } });
      change({ rowArt: assetId, layouts: { story: use(template.layouts.story), portrait: use(template.layouts.portrait), square: use(template.layouts.square) } });
      store.toast('Row bar added to every size.');
    } catch (e) { store.toast(e instanceof Error ? e.message : 'The upload failed.', true); }
  };

  const slotKey = (patch: object) => (Object.keys(patch).every(k => SLIDING.includes(k)) ? `${open}:${Object.keys(patch).join()}` : undefined);
  const setText = (patch: Partial<TextSlot>) => { if (open) setLayout({ ...layout, texts: { ...layout.texts, [open]: { ...layout.texts[open], ...patch } } }, slotKey(patch)); };
  const setLogo = (patch: Partial<LogoSlot>) => { if (open) setLayout({ ...layout, logos: { ...layout.logos, [open]: { ...layout.logos[open], ...patch } } }, slotKey(patch)); };
  const setDef = (def: TextDef | LogoDef) => {
    const old = [...template.texts, ...template.logos].find(d => d.id === def.id) as unknown as Record<string, unknown>;
    // Typing in one box is one undo step.
    const typed = ['name', 'text', 'pattern'].find(k => (def as unknown as Record<string, unknown>)[k] !== old[k]);
    change('kind' in def ? { texts: template.texts.map(x => (x.id === def.id ? def : x)) } : { logos: template.logos.map(x => (x.id === def.id ? def : x)) }, typed && `${def.id}:${typed}`);
  };
  const toggle = (layer: string) => {
    const t = layout.texts[layer], l = layout.logos[layer];
    if (t) setLayout({ ...layout, texts: { ...layout.texts, [layer]: { ...t, visible: !t.visible } } });
    if (l) setLayout({ ...layout, logos: { ...layout.logos, [layer]: { ...l, visible: !l.visible } } });
  };
  const add = (piece: Piece, picture?: string) => {
    const { template: next, ids, crowded } = addPiece(template, piece, () => `layer-${crypto.randomUUID().slice(0, 8)}`, picture);
    // The size on screen always shows the new piece. A picture goes behind everything, so it needs no free space.
    const full = picture ? [] : crowded.filter(f => f !== format), here = !picture && crowded.includes(format);
    change(hideOn(next, ids, full));
    focusNext.current = '.ed-back';
    setSelected(ids[ids.length - 1]); setView('list');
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
  const move = (layer: string, to: number) => change(restack(template, layer, to));
  const stepLayer = (layer: string, by: 1 | -1) => move(layer, stackOf(template).indexOf(layer) + by);
  const lock = (layer: string) => change({ locked: template.locked?.includes(layer) ? template.locked.filter(x => x !== layer) : [...(template.locked ?? []), layer] });
  const remove = (layer: string) => { store.toast(`${layerName(template, layer)} deleted. Undo brings it back.`); change(removeLayer(template, layer)); setSelected(null); };
  /** The copy sits just in front of the original, a little lower. */
  const duplicate = (layer: string) => {
    const copyId = `layer-${crypto.randomUUID().slice(0, 8)}`, layouts = { ...template.layouts };
    for (const f of FORMATS) {
      const { texts, logos } = layouts[f];
      if (texts[layer]) layouts[f] = { ...layouts[f], texts: { ...texts, [copyId]: { ...texts[layer], y: texts[layer].y + 24 } } };
      if (logos[layer]) layouts[f] = { ...layouts[f], logos: { ...logos, [copyId]: { ...logos[layer], y: logos[layer].y + 24 } } };
    }
    const copy = <T extends { id: string; name: string }>(list: T[]) => list.flatMap(d => (d.id === layer ? [d, { ...d, id: copyId, name: `${d.name} copy`.slice(0, 30) }] : [d]));
    change(restack({ ...template, texts: copy(template.texts), logos: copy(template.logos), layouts }, copyId, stackOf(template).indexOf(layer) + 1));
    setSelected(copyId);
  };
  const applyLayout = (layoutId: LayoutId) => {
    replace(startLayout(template, layoutId));
    setPicking(false); setSelected(null);
    store.toast(`${LAYOUTS[layoutId].name} layout applied. Your words, pictures and colours were kept.`);
  };
  const submit = () => {
    const r = moveTo(store.state, id, 'review');
    if (!r.ok) return store.toast(r.error, true);
    store.setState(r.state);
    store.toast('Sent for review. Switch to Reviewer to approve it.');
    back();
  };
  const goCheck = ({ check, target }: CheckItem) => {
    if (check.format) setFormat(check.format);
    if (target === 'layer') { focusNext.current = '.ed-back'; select(check.slot!); }
    else if (target === 'picture' || target === 'style') goStep(target);
  };

  const done: Record<StepId, boolean> = {
    picture: template.formats.length > 0 && template.formats.every(f => template.art[f]),
    style: template.colours.title !== BASE_TITLE || template.colours.accent !== BASE_ACCENT,
    layers: seen.includes('layers') && !checks.some(c => c.level === 'error' && c.slot),
    publish: template.status === 'review' || template.status === 'live',
  };
  const nextStep = STEP_IDS[STEP_IDS.indexOf(step) + 1];
  const otherSize = main && format !== main;

  const rowArt = (
    <div className="row-art">
      <label className={editable ? 'upload' : 'upload disabled'} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (editable) void uploadRowArt(e.dataTransfer.files[0]); }}>
        <span className="upload-thumb">{template.rowArt ? <img src={store.asset(template.rowArt)} alt="" /> : <Upload size={18} aria-hidden />}</span>
        <span><b>Your own row bar</b><small>{template.rowArt ? 'Replace' : 'Upload'}, see-through PNG</small></span>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { void uploadRowArt(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {template.rowArt && <label className="check"><input type="checkbox" checked={template.rowArtTint} onChange={e => change({ rowArtTint: e.target.checked })} /> Fill the row bar with the row colours</label>}
    </div>
  );

  return (
    <div className="editor">
      <header className="editor-bar">
        <button type="button" className="ghost" onClick={back}><ArrowLeft size={18} aria-hidden /> My designs</button>
        <strong className="editor-name">{template.name || 'Untitled design'}</strong>
        <StatusTag status={template.status} />
        <span className="spacer" />
        <button type="button" className="icon" aria-label="Undo" title="Undo (Ctrl Z)" onClick={() => history(undo, redo)}><Undo2 size={18} /></button>
        <button type="button" className="icon" aria-label="Redo" title="Redo (Ctrl Y)" onClick={() => history(redo, undo)}><Redo2 size={18} /></button>
        <label className="inline">Preview with <select value={test} onChange={e => setTest(e.target.value as TestCase)}>{Object.entries(TEST_CASES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </header>

      {!editable && <p className="banner">This design is locked because it is {template.status === 'review' ? 'being reviewed' : 'already published'}. Make a copy from My designs to change it.</p>}
      {template.status === 'changes' && <p className="banner warn"><strong>The reviewer asked for changes:</strong> {template.reviewNote}</p>}

      <Guide current={step} done={done} onPick={goStep} />

      <aside ref={panel} className="panel" aria-label={STEPS[step]}>
        {step === 'layers' && panelView !== 'list' && <button type="button" className="ghost ed-back" onClick={backToList}><ArrowLeft size={16} aria-hidden /> Back to all</button>}
        <div className="panel-body" ref={body}>
          {step === 'picture' && <ArtPanel template={template} format={format} disabled={!editable} onChange={t => replace(t)} onFormat={setFormat} onChangeLayout={() => setPicking(true)} />}
          {step === 'style' && <fieldset disabled={!editable}><StylePanel template={template} format={format} onChange={restyle} /></fieldset>}
          {step === 'publish' && <fieldset disabled={!editable}><PublishForm template={template} checks={checks} onChange={change} onGo={goCheck} onTryLong={() => setTest('long')} /></fieldset>}
          {step === 'layers' && open && (
            <fieldset disabled={!editable}>
              <LayerSettings key={open} template={template} format={format} id={open} rowArt={rowArt}
                onDef={setDef} onText={setText} onLogo={setLogo} onLayout={setLayout}
                onStep={by => stepLayer(open, by)} onLock={() => lock(open)} onDuplicate={() => duplicate(open)} onRemove={() => remove(open)}
                onHide={() => toggle(open)} onPicture={f => void addPicture(f, open)} />
            </fieldset>
          )}
          {panelView === 'list' && (
            <>
              <div className="list-head">
                <h2>Text and logos</h2>
                <button type="button" className="secondary ed-add" disabled={!editable} onClick={() => { focusNext.current = '.ed-back'; setView('add'); }}><Plus size={16} aria-hidden /> Add</button>
              </div>
              <p className="hint">Tap one here or on the poster to change it.</p>
              <LayersPanel template={template} layout={layout} disabled={!editable} decorationOpen={decoration} onDecoration={setDecoration} onSelect={openFromList} onHide={toggle} />
              <button type="button" className="secondary wide ed-order" onClick={() => { focusNext.current = '.ed-back'; setView('order'); }}><Layers size={16} aria-hidden /> Change what is in front</button>
              <details className="group tips">
                <summary>Mouse and keyboard tips</summary>
                <ul>
                  <li><b>Drag</b> to move. A box and the words on it move together, and edges snap into line.</li>
                  <li>Hold <kbd>Alt</kbd> while dragging to move only that layer, with no snapping.</li>
                  <li><b>Double-click</b> text to change the words.</li>
                  <li><kbd>Delete</kbd> removes a layer, and <kbd>Ctrl</kbd> <kbd>D</kbd> copies it.</li>
                  <li><kbd>[</kbd> and <kbd>]</kbd> send it back or bring it forward.</li>
                  <li><b>Arrow keys</b> move by 1 pixel, or by 10 with <kbd>Shift</kbd>.</li>
                </ul>
              </details>
            </>
          )}
          {panelView === 'add' && <><h2>Add</h2><AddPanel template={template} disabled={!editable} onAdd={p => add(p)} onPicture={f => void addPicture(f)} /></>}
          {panelView === 'order' && (
            <>
              <h2>Change what is in front</h2>
              <p className="hint">The top of this list covers the rest. Drag a row, or use its arrows.</p>
              <OrderList template={template} layout={layout} disabled={!editable} onMove={move} />
            </>
          )}
        </div>
        <div className="panel-foot">
          {nextStep
            ? <button type="button" className="primary" onClick={() => goStep(nextStep)}>Next: {STEPS[nextStep]} <ArrowRight size={16} aria-hidden /></button>
            : <button type="button" className="primary" disabled={!editable || errors > 0} onClick={submit}>{errors > 0 && editable ? `Fix ${errors} ${errors === 1 ? 'thing' : 'things'} to send` : 'Send for review'}</button>}
        </div>
      </aside>

      <section className="stage" aria-label="Poster canvas">
        {otherSize && <p className="size-note">Changes here affect only this size. <button type="button" onClick={() => setFormat(main)}>Back to {CANVAS[main].label}</button></p>}
        <ScaledPoster template={template} format={format} standings={standings} maxHeight={Math.max(420, window.innerHeight - (otherSize ? 270 : 232))}
          overlay={scale => editable && <SlotOverlay template={template} format={format} scale={scale} selected={open} onSelect={select} onChange={(next, start) => setLayout(next, 'drag', !start)} onEdit={() => requestAnimationFrame(() => requestAnimationFrame(() => { const el = document.getElementById('layer-words') as HTMLInputElement | null; el?.focus(); el?.select(); }))} />} />
        {open && <button type="button" className="primary ed-jump" onClick={() => panel.current?.scrollIntoView()}>Change {layerName(template, open)}</button>}
      </section>

      <div className="rail"><SizeRail template={template} format={format} standings={standings} disabled={!editable} onPick={setFormat} onChange={t => replace(t)} /></div>

      {picking && <LayoutPicker template={template} format={format} title="Change layout" onPick={applyLayout} onClose={() => setPicking(false)} />}
    </div>
  );
}
