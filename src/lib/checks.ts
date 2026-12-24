import { CANVAS, TABLE, TEAMS_PER_POSTER, blockWidth, layerAreas, layerBounds, layerKind, layerName, perBlock, shownColumns, stackOf, usedColours, type Box, type ColourKey, type Format, type Layout, type Template } from './template';

export interface Check { level: 'error' | 'warning'; message: string; format?: Format; slot?: string }

export const PRICE_MIN = 50;
export const PRICE_MAX = 5000;
const MIN_ROW_TEXT = 18;

export const overlap = (a: Box, b: Box) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 4 && h > 4;
};

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Whether two layers touch, counting only the parts they really fill. */
const meet = (layout: Layout, a: string, b: string) => layerAreas(layout, a).some(x => layerAreas(layout, b).some(y => overlap(x, y)));

/** Everything that would make a design break with real teams. Errors block submission. */
export function checkTemplate(t: Template): Check[] {
  const out: Check[] = [];
  const add = (level: Check['level'], message: string, format?: Format, slot?: string) => out.push({ level, message, format, slot });

  if (t.name.trim().length < 3) add('error', 'Give the design a name of at least 3 letters.');
  if (!Number.isInteger(t.priceEc) || t.priceEc < PRICE_MIN || t.priceEc > PRICE_MAX) add('error', `Set a whole-number price from ${PRICE_MIN} to ${PRICE_MAX} EC.`);
  if (!t.rightsConfirmed) add('error', 'Confirm that you own the artwork or have the right to sell it.');
  if (t.formats.length === 0) add('error', 'Choose at least one poster size.');
  if (!t.texts.some(d => d.kind === 'text')) add('warning', 'There is no text the organizer can change, such as the tournament name.');

  for (const format of t.formats) {
    const layout = t.layouts[format];
    const table = layout.table;
    const { w, h, label } = CANVAS[format];
    if (!t.art[format]) add('error', `Upload the ${label} background, or untick that size.`, format);

    const texts = t.texts.filter(d => layout.texts[d.id]?.visible);
    const logos = t.logos.filter(d => layout.logos[d.id]?.visible);
    const waiting = logos.find(d => d.picture === '');
    if (waiting) add('error', `${label}: add your picture to ${waiting.name}, or delete that layer.`, format, waiting.id);

    // Pictures may run off the edge, so they are left out.
    const everything = [...texts.map(d => d.id), ...logos.filter(d => d.picture === undefined).map(d => d.id), TABLE];
    for (const id of everything) {
      const b = layerBounds(layout, id);
      const pad = id === TABLE && table.panel !== 'none' ? table.panelPad : 0;
      if (b.x - pad < 0 || b.y - pad < 0 || b.x + b.w + pad > w || b.y + b.h + pad > h) add('error', `${label}: ${layerName(t, id)} goes past the edge of the poster.`, format, id);
    }

    // Shapes and faint background words are meant to sit behind other layers.
    const solid = [...texts.filter(d => d.kind !== 'shape' && layout.texts[d.id].opacity >= 0.4).map(d => d.id), ...logos.filter(d => d.picture === undefined).map(d => d.id), TABLE];
    solid.forEach((a, i) => solid.slice(i + 1).forEach(b => {
      if (meet(layout, a, b)) add(b === TABLE ? 'error' : 'warning', `${label}: ${layerName(t, a)} overlaps ${layerName(t, b)}.`, format, a);
    }));

    // The stacking order is free, so a box or picture can end up in front of the results.
    const stack = stackOf(t).filter(id => everything.includes(id) || logos.some(d => d.id === id));
    stack.forEach((id, i) => {
      const kind = layerKind(t, id), slot = layout.texts[id];
      if (kind === 'shape' ? slot.opacity < 0.4 || ['none', 'outline', 'brackets'].includes(slot.box) : kind !== 'picture') return;
      const hidden = stack.slice(0, i).find(under => solid.includes(under) && meet(layout, id, under));
      if (!hidden) return;
      if (kind === 'shape') add(hidden === TABLE ? 'error' : 'warning', `${label}: ${layerName(t, id)} covers ${layerName(t, hidden)}. Move it further back in Layers.`, format, id);
      else add('warning', `${label}: ${layerName(t, id)} is in front of ${layerName(t, hidden)}. Check that nothing is hidden, or move it back in Layers.`, format, id);
    });

    const cols = shownColumns(table);
    if (!(['rank', 'team', 'total'] as const).every(k => cols.includes(k))) add('error', `${label}: rank, team and total must be shown.`, format, TABLE);
    if (cols.reduce((n, k) => n + table.columns[k].w, 0) > blockWidth(table) + 2) add('error', `${label}: the columns are wider than the table. Hide or narrow one.`, format, TABLE);
    if (table.startRank - 1 + table.rows < TEAMS_PER_POSTER) add('error', `${label}: there is only room for ${table.startRank - 1 + table.rows} teams. Espotz posters need ${TEAMS_PER_POSTER}.`, format, TABLE);
    for (let r = 1; r < table.startRank; r++) {
      const shows = (fields: string[]) => texts.some(d => d.kind === 'result' && (d.by ?? 'rank') === 'rank' && d.rank === r && fields.includes(d.field));
      if (!shows(['team', 'tag']) || !shows(['total'])) add('error', `${label}: the table starts at rank ${table.startRank}, so add result layers for the team name and total points of rank ${r}.`, format, TABLE);
    }
    const roomy = table.names === 'tag' ? 84 : table.split === 2 ? 160 : 200;
    if (table.columns.team.w < roomy) add('warning', `${label}: the team column is narrow, so long names will be cut.`, format, TABLE);
    if (table.size < MIN_ROW_TEXT) add('error', `${label}: row text is too small to read on a phone. Use ${MIN_ROW_TEXT} or more.`, format, TABLE);
    if (table.size > table.rowH || perBlock(table) === 0) add('error', `${label}: row text is taller than the row.`, format, TABLE);
    if (table.rowStyle === 'art' && !t.rowArt) add('error', `${label}: upload your row artwork or pick another row style.`, format, TABLE);
  }

  const faint = new Set<string>();
  for (const f of t.formats) for (const d of t.texts) {
    const s = t.layouts[f].texts[d.id];
    if (d.kind === 'shape' || !s?.visible || ['none', 'outline', 'brackets', 'dots', 'stripes', 'fade'].includes(s.box) || contrast(t.colours[s.colour], t.colours[s.boxColour]) >= 3 || faint.has(d.id)) continue;
    faint.add(d.id);
    add('warning', `${CANVAS[f].label}: ${d.name} is hard to read on its box. Pick colours further apart.`, f, d.id);
  }

  const used = new Set(usedColours(t));
  const tables = t.formats.map(f => t.layouts[f].table);
  const hard = (a: ColourKey, b: ColourKey, min: number) => contrast(t.colours[a], t.colours[b]) < min;
  const barred = tables.some(x => !['none', 'line', 'outline'].includes(x.rowStyle) && !(x.rowStyle === 'art' && !t.rowArtTint) && x.rowOpacity >= 0.6);
  const onPanel = tables.some(x => ['none', 'line', 'outline'].includes(x.rowStyle) && x.panel !== 'none' && x.panel !== 'outline');
  if ((barred && (hard('rowText', 'rowBar', 4.5) || hard('rowText', 'rowBarAlt', 4.5))) || (onPanel && hard('rowText', 'panel', 4.5))) add('warning', 'Row text is hard to read on the rows. Pick colours further apart.');
  if (used.has('topBar') && hard('topText', 'topBar', 4.5)) add('warning', 'Top teams text is hard to read on its bar.');
  if (tables.some(x => x.meter) && hard('rowText', 'cellBar', 4.5)) add('warning', 'Row text is hard to read on the points bars.');
  if (used.has('cellText') && hard('cellText', 'cellBar', 4.5)) add('warning', 'Text on the coloured columns is hard to read.');
  if (used.has('pointsBox') && hard('points', 'pointsBox', 4.5)) add('warning', 'Total points are hard to read on their box.');
  if (tables.some(x => x.headerH && !['none', 'line', 'outline'].includes(x.headerStyle)) && hard('headerText', 'headerBar', 3)) add('warning', 'Table header text is hard to read on its bar.');
  return out;
}
