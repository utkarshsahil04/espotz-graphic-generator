import { checkTemplate, overlap } from './checks';
import { LAYOUTS, LAYOUT_IDS, type LayoutId } from './layouts';
import { applyScheme, colourUnder, schemeFromPixels } from './styles';
import { CANVAS, CREDIT, FORMATS, MIN_COLUMN, TABLE, applyArrangement, blockWidth, boundsOf, clampBox, fitRows, flowColumns, layerAreas, layerBounds, perBlock, removeLayer, setSplit, shownColumns, tableHeight, type ArtFit, type AutoSizes, type Box, type ColumnKey, type Format, type Layout, type LogoSlot, type TableSlot, type Template, type TextSlot } from './template';

/**
 * "One picture, every size". The first half cuts backgrounds out of one upload. The second half
 * keeps the layers of the other sizes in step with the size the designer works on.
 */

const RATIO = (f: Format) => CANVAS[f].w / CANVAS[f].h;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** The size whose shape is closest to the uploaded picture. */
export function mainFor(w: number, h: number): Format {
  const far = (f: Format) => Math.abs(Math.log(w / h / RATIO(f)));
  return FORMATS.reduce((best, f) => (far(f) < far(best) ? f : best));
}

/** How much of the picture is left after cutting it to the shape of a size. */
export const keptBy = (w: number, h: number, format: Format) => Math.min(w / h / RATIO(format), RATIO(format) / (w / h));

/**
 * Crops when most of the picture survives, otherwise keeps all of it and extends the edges.
 * A picture kept whole sits a little high, because the lower part of a poster is mostly table.
 */
export function autoFit(w: number, h: number, format: Format): ArtFit {
  return keptBy(w, h, format) >= 0.7 ? { mode: 'crop', x: 0.5, y: 0.5 } : { mode: 'extend', x: 0.5, y: 0.3 };
}

/**
 * The centre of the busiest window of a given shape, found on a tiny RGBA copy. Busy means strong
 * changes between neighbouring pixels, which is where faces, characters and lettering are.
 */
export function focusOf(px: ArrayLike<number>, cols: number, rows: number, format: Format, w: number, h: number): { x: number; y: number } {
  const light = (x: number, y: number) => { const i = (y * cols + x) * 4; return px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; };
  const across = new Array<number>(cols).fill(0), down = new Array<number>(rows).fill(0);
  for (let y = 0; y < rows - 1; y++) for (let x = 0; x < cols - 1; x++) {
    const d = Math.abs(light(x + 1, y) - light(x, y)) + Math.abs(light(x, y + 1) - light(x, y));
    across[x] += d; down[y] += d;
  }
  const wide = w / h > RATIO(format);
  const best = (sums: number[], share: number) => {
    const n = sums.length, size = clamp(Math.round(n * share), 1, n), total = sums.reduce((a, b) => a + b, 0);
    let at = 0.5, top = -Infinity;
    for (let from = 0; from + size <= n; from++) {
      const centre = (from + size / 2) / n;
      // A small pull to the middle, so a plain or evenly busy picture stays centred.
      const score = sums.slice(from, from + size).reduce((a, b) => a + b, 0) - Math.abs(centre - 0.5) * (total * 0.5 + 1);
      if (score > top) { top = score; at = centre; }
    }
    return Math.round(at * 100) / 100;
  };
  return { x: wide ? best(across, keptBy(w, h, format)) : 0.5, y: wide ? 0.5 : best(down, keptBy(w, h, format)) };
}

/** The part of the picture a cropped size shows, centred on the chosen point as far as the edges allow. */
export function cropWindow(w: number, h: number, fit: ArtFit, format: Format): Box {
  const cw = Math.min(w, h * RATIO(format)), ch = cw / RATIO(format);
  return { x: clamp(fit.x * w - cw / 2, 0, w - cw), y: clamp(fit.y * h - ch / 2, 0, h - ch), w: cw, h: ch };
}

/** Where the whole picture sits on a size that extends it. x and y share out the spare room. */
export function wholePlace(w: number, h: number, fit: ArtFit, format: Format): Box {
  const c = CANVAS[format], k = Math.min(c.w / w, c.h / h), pw = Math.round(w * k), ph = Math.round(h * k);
  return { x: Math.round((c.w - pw) * clamp(fit.x, 0, 1)), y: Math.round((c.h - ph) * clamp(fit.y, 0, 1)), w: pw, h: ph };
}

/* Drawing. Everything from here to the next heading needs a browser. */

export async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
function sheet(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w)); canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}
/** WebP where the browser can write it. Safari cannot, and its PNG would be many times larger. */
export function toPicture(canvas: HTMLCanvasElement, quality = 0.9): string {
  const url = canvas.toDataURL('image/webp', quality);
  return url.startsWith('data:image/webp') ? url : canvas.toDataURL('image/jpeg', quality);
}
/** A blur made by shrinking and growing in small steps, because canvas filters are missing in some browsers. */
function soften(source: HTMLCanvasElement, factor: number): HTMLCanvasElement {
  const scaled = (from: HTMLCanvasElement, w: number, h: number) => { const s = sheet(w, h); s.ctx.drawImage(from, 0, 0, s.canvas.width, s.canvas.height); return s.canvas; };
  let out = source;
  while (out.width > (source.width / factor) * 2) out = scaled(out, out.width / 2, out.height / 2);
  out = scaled(out, source.width / factor, source.height / factor);
  while (out.width * 2 < source.width) out = scaled(out, out.width * 2, out.height * 2);
  return scaled(out, source.width, source.height);
}
/** Wipes away a soft strip along one edge of a canvas, or along everything further than `from` when solid. */
function wipe(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.35, 'rgba(0,0,0,.7)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalCompositeOperation = 'source-over';
}

/** The whole picture, with the rest of the poster filled by a soft, darker continuation of its own edges. */
function extend(img: HTMLImageElement, fit: ArtFit, format: Format): HTMLCanvasElement {
  const { w: W, h: H } = CANVAS[format], p = wholePlace(img.naturalWidth, img.naturalHeight, fit, format);
  const tall = H - p.h > W - p.w; // The spare room is above and below.
  // Mirrored copies continue every edge, so colours match where the sharp picture ends.
  const mirrored = sheet(W, H);
  const reach = tall ? Math.ceil(H / p.h) : Math.ceil(W / p.w);
  for (let i = -reach; i <= reach; i++) {
    const x = tall ? p.x : p.x + i * p.w, y = tall ? p.y + i * p.h : p.y, flip = Math.abs(i) % 2 === 1;
    mirrored.ctx.save();
    mirrored.ctx.translate(x + (flip && !tall ? p.w : 0), y + (flip && tall ? p.h : 0));
    mirrored.ctx.scale(flip && !tall ? -1 : 1, flip && tall ? -1 : 1);
    mirrored.ctx.drawImage(img, 0, 0, p.w, p.h);
    mirrored.ctx.restore();
  }
  const out = sheet(W, H);
  out.ctx.drawImage(soften(mirrored.canvas, 56), 0, 0);
  const full = tall ? H : W, start = tall ? p.y : p.x, size = tall ? p.h : p.w, end = start + size;
  const line = (a: number, b: number) => (tall ? [0, a, 0, b] : [a, 0, b, 0]) as [number, number, number, number];
  // A gentler blur close to the picture, so sharp turns into soft step by step.
  const near = sheet(W, H), band = Math.round(size * 0.22);
  near.ctx.drawImage(soften(mirrored.canvas, 22), 0, 0);
  if (start > 0) wipe(near.ctx, ...line(start - band, start));
  if (end < full) wipe(near.ctx, ...line(end + band, end));
  out.ctx.drawImage(near.canvas, 0, 0);
  // Darker the further it gets from the picture.
  const shade = out.ctx.createLinearGradient(...line(0, full));
  const stops: [number, number][] = [[0, start > 0 ? 0.6 : 0], [start, 0.18], [end, 0.18], [full, end < full ? 0.6 : 0]];
  for (const [at, dark] of stops) shade.addColorStop(clamp(at / full, 0, 1), `rgba(6,7,12,${dark})`);
  out.ctx.fillStyle = shade;
  out.ctx.fillRect(0, 0, W, H);
  // The sharp picture, feathered wherever it meets the spare room.
  const sharp = sheet(p.w, p.h), feather = Math.round(size * 0.16);
  sharp.ctx.drawImage(img, 0, 0, p.w, p.h);
  if (start > 1) wipe(sharp.ctx, ...line(0, feather));
  if (end < full - 1) wipe(sharp.ctx, ...line(size, size - feather));
  out.ctx.drawImage(sharp.canvas, p.x, p.y);
  return out.canvas;
}

/** Draws the background for one size, at its exact pixel size. */
export async function bakeArt(src: string | HTMLImageElement, fit: ArtFit, format: Format): Promise<string> {
  const img = typeof src === 'string' ? await loadImage(src) : src;
  if (fit.mode === 'extend') return toPicture(extend(img, fit, format));
  const c = CANVAS[format], from = cropWindow(img.naturalWidth, img.naturalHeight, fit, format);
  const out = sheet(c.w, c.h);
  out.ctx.drawImage(img, from.x, from.y, from.w, from.h, 0, 0, c.w, c.h);
  return toPicture(out.canvas);
}

const COLS = 64, ROWS = 80;
/** A small copy of a picture, which is enough to find its colours and busy parts. */
function pixelsOf(img: HTMLImageElement): Uint8ClampedArray {
  const s = sheet(COLS, ROWS);
  s.ctx.drawImage(img, 0, 0, COLS, ROWS);
  return s.ctx.getImageData(0, 0, COLS, ROWS).data;
}

/** The fit a size starts with: how to treat this shape, and which part of the picture to keep. */
export function fitFor(img: HTMLImageElement, format: Format, mode?: ArtFit['mode']): ArtFit {
  const w = img.naturalWidth, h = img.naturalHeight, auto = autoFit(w, h, format);
  const chosen = mode ?? auto.mode;
  if (chosen === 'crop') return { mode: 'crop', ...focusOf(pixelsOf(img), COLS, ROWS, format, w, h) };
  return { mode: 'extend', x: 0.5, y: 0.3 };
}

const breathe = () => new Promise<void>(done => setTimeout(done, 20));

/** For a design whose backgrounds were added one size at a time: each keeps its own, and layers start to follow. */
export function asAuto(t: Template): AutoSizes {
  return t.auto ?? { main: t.formats.includes('portrait') ? 'portrait' : t.formats[0] ?? 'portrait', source: null, fits: {}, ownArt: FORMATS.filter(f => t.art[f]), ownLayout: [] };
}

/**
 * Makes every size from one picture and remembers how. Sizes with their own background keep it.
 * A design that had no picture before takes its main size from this one, and all sizes are replaced.
 * onSize is told which size is being drawn, so a screen can show progress.
 */
export async function fillSizes(t: Template, source: string, save: (dataUrl: string) => string, onSize?: (f: Format) => void): Promise<Template> {
  const img = await loadImage(source);
  const had = t.auto?.source ? t.auto : undefined;
  const ownArt = had?.ownArt ?? [];
  const art = { ...t.art }, fits: Partial<Record<Format, ArtFit>> = {};
  for (const f of FORMATS) {
    if (ownArt.includes(f)) continue;
    onSize?.(f);
    // Drawing is heavy, so the screen gets a turn between sizes.
    await breathe();
    fits[f] = fitFor(img, f);
    art[f] = save(await bakeArt(img, fits[f]!, f));
  }
  return { ...t, art, auto: { main: had?.main ?? mainFor(img.naturalWidth, img.naturalHeight), source: save(source), fits, ownArt, ownLayout: t.auto?.ownLayout ?? [] } };
}

/**
 * Reads the artwork once and returns a way to colour any arrangement of it: colours taken from the main
 * size, and every line of text readable on what is behind it.
 */
export async function artColours(t: Template, asset: (id: string | null | undefined) => string | undefined): Promise<(next: Template) => Template> {
  const px: Partial<Record<Format, Uint8ClampedArray>> = {};
  for (const f of FORMATS) { const src = asset(t.art[f]); if (src) px[f] = await loadImage(src).then(pixelsOf).catch(() => undefined); }
  const first = px[t.auto?.main ?? 'portrait'] ?? px.portrait ?? px.story ?? px.square;
  if (!first) return next => next;
  const scheme = schemeFromPixels(first);
  return next => applyScheme(next, scheme, (f, box) => px[f] && colourUnder(px[f]!, COLS, ROWS, f, box));
}

/* Layers that follow. */

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** Which edge a layer sits against: 0 start, 0.5 middle, 1 end. */
const sits = (at: number, size: number, full: number) => { const c = (at + size / 2) / full; return c < 0.34 ? 0 : c > 0.66 ? 1 : 0.5; };
const grow = (mine: number, a: number, b: number) => (a ? Math.round((mine * b) / a) : b);
const GEOMETRY = ['x', 'y', 'w', 'h', 'size'];

/** Repeats the change from a to b on the matching layer of another size. */
function carrySlot<T extends TextSlot | LogoSlot>(mine: T, a: T, b: T, from: Format, to: Format): T {
  if (same(a, b)) return mine;
  const out = { ...mine } as unknown as Record<string, unknown>, was = a as unknown as Record<string, unknown>, is = b as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!GEOMETRY.includes(k) && !same(was[k], is[k])) out[k] = is[k];
  const tall = CANVAS[to].h / CANVAS[from].h;
  if ('size' in a && 'size' in b && a.size !== b.size) out.size = clamp(grow((mine as TextSlot).size, a.size, (b as TextSlot).size), 10, 600);
  const w = a.w === b.w ? mine.w : grow(mine.w, a.w, b.w), h = a.h === b.h ? mine.h : grow(mine.h, a.h, b.h);
  if (a.x !== b.x || a.w !== b.w) {
    const k = sits(mine.x, mine.w, CANVAS[to].w);
    out.x = Math.round(mine.x + (b.x - a.x) + k * (b.w - a.w - (w - mine.w)));
  }
  if (a.y !== b.y || a.h !== b.h) {
    const k = sits(mine.y, mine.h, CANVAS[to].h);
    out.y = Math.round(mine.y + (b.y - a.y) * tall + k * ((b.h - a.h) * tall - (h - mine.h)));
  }
  out.w = w; out.h = h;
  const next = out as unknown as T;
  const moved = (['x', 'y', 'w', 'h'] as const).some(k => next[k] !== mine[k]) || next.rotate !== mine.rotate;
  return moved ? clampBox(next, to, next.rotate, 'bleed' in next && next.bleed) : next;
}

const LOOKS = ['font', 'headerStyle', 'rowStyle', 'rowOpacity', 'panel', 'panelPad', 'highlight', 'names', 'namesUpper', 'rankStyle', 'winHead', 'logoTile', 'totalBox', 'emptyRows', 'meter', 'startRank', 'rows'] as const;

/** Narrows the other columns when the team column would be squeezed out. */
function fitColumns(t: TableSlot, team: number): TableSlot {
  const others = shownColumns(t).filter(k => k !== 'team'), used = others.reduce((n, k) => n + t.columns[k].w, 0);
  const room = blockWidth(t) - Math.max(MIN_COLUMN, team);
  if (used <= room) return flowColumns(t);
  const columns = { ...t.columns };
  for (const k of others) columns[k] = { ...columns[k], w: Math.max(MIN_COLUMN, Math.floor((columns[k].w * room) / used)) };
  return flowColumns({ ...t, columns });
}
const roomyTeam = (t: TableSlot) => (t.names === 'tag' ? 84 : t.split === 2 ? 160 : 200);

/** Keeps a table, frame included, on the poster. */
function tableInside(t: TableSlot, format: Format): TableSlot {
  const c = CANVAS[format], pad = t.panel === 'none' ? 0 : t.panelPad;
  let next = { ...t, w: clamp(t.w, 400, c.w - pad * 2) };
  if (tableHeight(next) > c.h - pad * 2) next = fitRows(next, c.h - pad * 2);
  return { ...next, x: Math.round(clamp(next.x, pad, c.w - pad - next.w)), y: Math.round(clamp(next.y, pad, Math.max(pad, c.h - pad - tableHeight(next)))) };
}

function carryTable(mine: TableSlot, a: TableSlot, b: TableSlot, from: Format, to: Format): TableSlot {
  if (same(a, b)) return mine;
  const split = a.split !== b.split;
  let next: TableSlot = { ...(split ? setSplit(mine, b.split) : mine) };
  const out = next as unknown as Record<string, unknown>;
  for (const k of LOOKS) if (a[k] !== b[k]) out[k] = b[k];
  for (const k of ['size', 'totalSize', 'headerSize'] as const) if (a[k] !== b[k]) next[k] = grow(mine[k], a[k], b[k]);
  if (a.splitGap !== b.splitGap) next.splitGap = Math.max(0, mine.splitGap + b.splitGap - a.splitGap);
  if ((a.stagger ?? 0) !== (b.stagger ?? 0)) next.stagger = Math.round(((mine.stagger ?? 0) + (b.stagger ?? 0) - (a.stagger ?? 0)));
  if (a.gap !== b.gap) next.gap = grow(mine.gap, a.gap, b.gap);
  if (a.headerH !== b.headerH) next.headerH = !b.headerH ? 0 : a.headerH && mine.headerH ? grow(mine.headerH, a.headerH, b.headerH) : Math.round((b.headerH * mine.rowH) / a.rowH);

  if (!same(a.order, b.order)) next.order = [...b.order];
  const columns = { ...next.columns };
  for (const k of Object.keys(columns) as ColumnKey[]) {
    const was = a.columns[k], is = b.columns[k], patch = { ...columns[k] };
    for (const p of ['label', 'align', 'tint', 'visible'] as const) if (was[p] !== is[p]) (patch as unknown as Record<string, unknown>)[p] = is[p];
    if (!split && k !== 'team' && was.w !== is.w) patch.w = Math.max(MIN_COLUMN, grow(mine.columns[k].w, was.w, is.w));
    columns[k] = patch;
  }
  next.columns = columns;

  if (a.x !== b.x || a.w !== b.w) {
    next.w = a.w === b.w ? mine.w : grow(mine.w, a.w, b.w);
    next.x = mine.x + (b.x - a.x) + (b.w - a.w - (next.w - mine.w)) / 2;
  }
  if (a.y !== b.y) next.y = mine.y + Math.round(((b.y - a.y) * CANVAS[to].h) / CANVAS[from].h);
  const vertical = a.rows !== b.rows || split || a.gap !== b.gap || a.headerH !== b.headerH || a.rowH !== b.rowH;
  if (vertical) next = fitRows(next, Math.round((tableHeight(mine) * tableHeight(b)) / tableHeight(a)));
  next = tableInside(next, to);
  if (vertical || next.size !== mine.size) next.size = clamp(next.size, Math.min(18, mine.size), next.rowH);
  return fitColumns(next, Math.min(mine.columns.team.w, roomyTeam(next)));
}

const meets = (layout: Layout, a: string, b: string) => layerAreas(layout, a).some(x => layerAreas(layout, b).some(y => overlap(x, y)));
const padOf = (t: TableSlot) => (t.panel === 'none' ? 0 : t.panelPad);
/** Layers that are meant to be read, so they must not run into the table. */
const readable = (t: Template, layout: Layout) => [
  ...t.texts.filter(d => d.kind !== 'shape' && layout.texts[d.id]?.visible && layout.texts[d.id].opacity >= 0.4),
  ...t.logos.filter(d => d.picture === undefined && layout.logos[d.id]?.visible),
].map(d => d.id);

/**
 * Another size can have less room, so a change that was fine where it was made may collide here.
 * Such a layer is pushed back off the table, unless the designer overlapped them on purpose.
 */
function keepClear(t: Template, layout: Layout, old: Layout, source: Layout, format: Format): Layout {
  let next = layout;
  for (const id of readable(t, layout)) {
    if (!old.texts[id] && !old.logos[id]) continue;
    if (!meets(next, id, TABLE) || meets(old, id, TABLE) || meets(source, id, TABLE)) continue;
    const table = next.table, pad = padOf(table), b = layerBounds(next, id);
    const slot = (next.texts[id] ?? next.logos[id])!;
    const above = b.y + b.h / 2 < table.y + tableHeight(table) / 2;
    if (!same(next.table, old.table)) {
      // The table moved or grew, so it gives the room back.
      const top = above ? b.y + b.h + pad + 2 : table.y, bottom = above ? table.y + tableHeight(table) : b.y - pad - 2;
      next = { ...next, table: flowColumns({ ...fitRows(table, bottom - top), y: top }) };
      continue;
    }
    const y = above ? table.y - pad - b.h - 2 : table.y + tableHeight(table) + pad + 2;
    const moved = clampBox({ ...slot, y: slot.y + y - b.y }, format, slot.rotate);
    next = next.texts[id] ? { ...next, texts: { ...next.texts, [id]: moved as unknown as TextSlot } } : { ...next, logos: { ...next.logos, [id]: moved as unknown as LogoSlot } };
    // Still touching means there is no room at all, so it keeps its old place.
    if (meets(next, id, TABLE)) next = next.texts[id] ? { ...next, texts: { ...next.texts, [id]: { ...next.texts[id], y: old.texts[id].y, h: old.texts[id].h } } } : { ...next, logos: { ...next.logos, [id]: { ...next.logos[id], y: old.logos[id].y, h: old.logos[id].h } } };
  }
  return next;
}

/**
 * Repeats an edit on every size that still follows. before is the design when the edit began, after is the design
 * with only `from` changed. Sizes in auto.ownLayout stay as they are, and designs without auto are returned as given.
 * Always worked out from before, so calling it on every step of a drag never adds up.
 */
export function carry(before: Template, after: Template, from: Format): Template {
  if (!after.auto) return after;
  const a = before.layouts[from], b = after.layouts[from], layouts = { ...after.layouts };
  for (const f of FORMATS) {
    if (f === from || after.auto.ownLayout.includes(f)) continue;
    const old = before.layouts[f], now = after.layouts[f];
    // Layers added by this edit are already placed on every size.
    const texts = Object.fromEntries(Object.entries(now.texts).map(([id, s]) => [id, old.texts[id] && a.texts[id] && b.texts[id] ? carrySlot(old.texts[id], a.texts[id], b.texts[id], from, f) : old.texts[id] ?? s]));
    const logos = Object.fromEntries(Object.entries(now.logos).map(([id, s]) => [id, old.logos[id] && a.logos[id] && b.logos[id] ? carrySlot(old.logos[id], a.logos[id], b.logos[id], from, f) : old.logos[id] ?? s]));
    layouts[f] = keepClear(after, { texts, logos, table: carryTable(old.table, a.table, b.table, from, f) }, old, b, f);
  }
  return { ...after, layouts };
}

/**
 * Puts a starting layout on a design. Every layout is drawn for all three sizes, so they all follow the main size again.
 * With an uploaded picture, empty spaces for a second one are left out: the designer's picture already fills the poster.
 */
export function startLayout(t: Template, id: LayoutId): Template {
  const next = applyArrangement(t, LAYOUTS[id].make());
  if (!next.auto) return next;
  const spare = next.auto.source ? next.logos.filter(d => d.picture === '').map(d => d.id) : [];
  return { ...spare.reduce(removeLayer, next), auto: { ...next.auto, ownLayout: [] } };
}

/** How tall the heading and footer of a size are, compared with each other. */
const SHARE: Record<Format, number> = { story: 1.6, portrait: 1, square: 0.82 };

/**
 * Rearranges one size for another. Every size is 1080 wide, so only the heights change: the heading stays at
 * the top, the table fills the middle and the footer stays at the bottom. Heights are remapped in three
 * straight pieces, so layers that did not touch before cannot touch afterwards.
 */
function adapt(t: Template, from: Format, to: Format): Layout {
  const src = t.layouts[from], table = src.table, pad = padOf(table);
  const H0 = CANVAS[from].h, H = CANVAS[to].h, k = SHARE[to] / SHARE[from];
  const top0 = Math.max(1, table.y - pad), bottom0 = Math.min(H0 - 1, table.y + tableHeight(table) + pad);
  let top = top0 * k, bottom = Math.min(H - (H0 - bottom0) * k, CREDIT[to].y - 6);
  const least = (table.headerH ? 24 + table.gap : 0) + perBlock(table) * (27 + table.gap) + pad * 2;
  const most = (bottom0 - top0) * 1.45;
  if (bottom - top > most) { const spare = bottom - top - most; top += spare * 0.65; bottom -= spare * 0.35; }
  if (bottom - top < least) top = Math.max(0, bottom - least);
  const map = (y: number) => (y <= top0 ? (y * top) / top0 : y >= bottom0 ? bottom + ((y - bottom0) * (H - bottom)) / (H0 - bottom0) : top + ((y - top0) * (bottom - top)) / (bottom0 - top0));

  /** The mapped box of a layer, worked out on what is seen, so turned headings come out right. */
  const remap = <T extends TextSlot | LogoSlot>(s: T, square: boolean) => {
    const seen = boundsOf(s, s.rotate), y = map(seen.y), h = map(seen.y + seen.h) - y;
    const by = h / Math.max(1, seen.h), side = seen.w !== s.w || seen.h !== s.h;
    // Logos and round shapes keep their proportions.
    const f = square ? Math.min(by, 1.2) : 1;
    const vw = square ? seen.w * f : seen.w, vh = square ? seen.h * f : h;
    const cx = seen.x + seen.w / 2, cy = y + h / 2;
    const bw = side ? vh : vw, bh = side ? vw : vh;
    return { box: { ...s, x: Math.round(cx - bw / 2), y: Math.round(cy - bh / 2), w: Math.round(bw), h: Math.max(6, Math.round(bh)) }, by, side };
  };
  const texts = Object.fromEntries(t.texts.filter(d => src.texts[d.id]).map(d => {
    const s = src.texts[d.id], { box, by, side } = remap(s, d.kind === 'shape' && ['circle', 'hexagon'].includes(s.box));
    return [d.id, { ...box, size: Math.max(12, Math.round(s.size * (side ? Math.min(by, 1) : by))) }];
  }));
  const logos = Object.fromEntries(t.logos.filter(d => src.logos[d.id]).map(d => [d.id, remap(src.logos[d.id], true).box]));

  const height = bottom - top - pad * 2, r = height / tableHeight(table);
  const headerH = table.headerH ? Math.round(table.headerH * clamp(r, 0.75, 1.25)) : 0;
  let next = fitRows({ ...table, gap: Math.round(table.gap * clamp(r, 0.6, 1.4)), headerH, headerSize: table.headerH ? Math.max(14, Math.round((table.headerSize * headerH) / table.headerH)) : table.headerSize }, height);
  const size = clamp(Math.round((next.rowH * table.size) / table.rowH), Math.min(18, next.rowH), Math.max(18, Math.min(Math.floor(next.rowH * 0.72), Math.round(table.size * 1.25))));
  next = { ...next, size, totalSize: Math.round((size * table.totalSize) / table.size), y: Math.round(top + pad + Math.max(0, height - tableHeight(next)) / 2), ...(table.stagger && { stagger: Math.round((table.stagger * (next.rowH + next.gap)) / (table.rowH + table.gap)) }) };

  // The credit line and its logo have fixed places at the bottom of each size.
  const line = t.texts.find(d => d.kind === 'text' && /powered by espotz/i.test(d.text));
  const mark = t.logos.find(d => d.espotz);
  const s = line && src.texts[line.id];
  if (line && s && s.y + s.h > H0 * 0.85) {
    const c = CREDIT[to], c0 = CREDIT[from];
    let w = Math.min(CANVAS[to].w, Math.round((s.w * c.text.w) / c0.text.w));
    const x = Math.round(clamp(s.x + (s.align === 'center' ? (s.w - w) / 2 : s.align === 'right' ? s.w - w : 0), 0, CANVAS[to].w - w));
    // Something may sit beside the line, so it never grows into it.
    for (const o of [...Object.values(texts), ...Object.values(logos)]) if (o.visible && o !== texts[line.id] && o.x > x + 60 && o.y < c.y + c.text.h && o.y + o.h > c.y && !('box' in o && o.h > c.text.h * 2)) w = Math.min(w, o.x - x - 10);
    texts[line.id] = { ...s, x, y: c.y, w, h: c.text.h, size: Math.max(12, Math.round((s.size * c.text.h) / c0.text.h)) };
    const m = mark && src.logos[mark.id];
    if (mark && m) logos[mark.id] = { ...m, x: m.x, y: c.y + c.logo.down, w: c.logo.w, h: c.logo.h };
  }
  return { texts, logos, table: flowColumns(next) };
}

/** Problems that stop a size working, leaving out the ones the designer fixes by filling things in. */
export const layoutErrors = (t: Template, format: Format) =>
  checkTemplate({ ...t, formats: [format] }).filter(c => c.format === format && c.level === 'error' && !/background|add your picture|row artwork/.test(c.message));

/** The starting layout a design most likely came from, with the design's own looks on top. */
function handMade(t: Template, format: Format, adapted: Layout): Layout | null {
  const ids = [...t.texts, ...t.logos].map(d => d.id);
  const shared = (id: (typeof LAYOUT_IDS)[number]) => { const a = LAYOUTS[id].make(); const theirs = [...a.texts, ...a.logos].map(d => d.id); return ids.filter(x => theirs.includes(x)).length / Math.max(ids.length, theirs.length); };
  const scored = LAYOUT_IDS.map(id => ({ id, score: shared(id) })).sort((a, b) => b.score - a.score)[0];
  if (scored.score < 0.7) return null;
  const made = LAYOUTS[scored.id].make().layouts[format], main = t.layouts[t.auto!.main];
  const texts = Object.fromEntries(Object.entries(adapted.texts).map(([id, s]) => {
    const m = made.texts[id];
    return [id, m ? { ...s, x: m.x, y: m.y, w: m.w, h: m.h, size: m.size } : s];
  }));
  const logos = Object.fromEntries(Object.entries(adapted.logos).map(([id, s]) => { const m = made.logos[id]; return [id, m ? { ...s, x: m.x, y: m.y, w: m.w, h: m.h } : s]; }));
  const { x, y, w, rowH, gap, headerH, size, totalSize, headerSize, stagger } = made.table;
  return { texts, logos, table: fitColumns({ ...main.table, x, y, w, rowH, gap, headerH: main.table.headerH ? headerH : 0, size, totalSize, headerSize, stagger }, roomyTeam(main.table)) };
}

/** Rearranges one size from the main size and makes it follow again. */
export function follow(t: Template, format: Format): Template {
  const auto = t.auto;
  if (!auto || format === auto.main) return t;
  const put = (layout: Layout): Template => ({ ...t, layouts: { ...t.layouts, [format]: layout }, auto: { ...auto, ownLayout: auto.ownLayout.filter(f => f !== format) } });
  const adapted = adapt(t, auto.main, format);
  const next = put(adapted), wrong = layoutErrors(next, format).length;
  // Problems the main size already has are expected to come across.
  if (wrong <= layoutErrors(t, auto.main).length) return next;
  const spare = handMade(t, format, adapted);
  return spare && layoutErrors(put(spare), format).length < wrong ? put(spare) : next;
}

/** Call with every edit made on a size other than the main one. */
export function detach(t: Template, format: Format): Template {
  if (!t.auto || format === t.auto.main || t.auto.ownLayout.includes(format)) return t;
  return { ...t, auto: { ...t.auto, ownLayout: [...t.auto.ownLayout, format] } };
}
