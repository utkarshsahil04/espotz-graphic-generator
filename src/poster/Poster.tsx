import { Drumstick, Trophy } from 'lucide-react';
import { Fragment, forwardRef, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { contrast } from '../lib/checks';
import { fitText, type Measure } from '../lib/fitText';
import { sampleLogo } from '../lib/samples';
import { DIM, inkOn, shadeOf } from '../lib/styles';
import { useStore } from '../lib/store';
import { CANVAS, EMPTY_CUSTOM, TABLE, blockPitch, blockWidth, effectOf, perBlock, rankText, resolveColours, resultText, rowShift, shownColumns, stackOf, tableHeight, teamAt, teamTags, type Align, type Backdrop, type ColourKey, type ColumnKey, type Customisation, type FontName, type Format, type LogoDef, type RowStyle, type ShapeStyle, type Standing, type Template, type TextEffect, type TextSlot, type Tile } from '../lib/template';

const WEIGHT: Record<FontName, number> = { 'Abril Fatface': 400, Bungee: 400, 'Press Start 2P': 400, Anton: 400, 'Archivo Black': 400, 'Bebas Neue': 400, 'Black Ops One': 400, 'Krona One': 400, 'Permanent Marker': 400, Poppins: 700, Rajdhani: 700, 'Roboto Condensed': 700, 'Russo One': 400, 'Saira Condensed': 700, Teko: 600, 'Alfa Slab One': 400, Audiowide: 400, 'Barlow Condensed': 700, 'Bowlby One': 400, 'Chakra Petch': 700, Monoton: 400, Orbitron: 700, Oswald: 600, 'Playfair Display': 800, 'Racing Sans One': 400, Righteous: 400, Staatliches: 400 };
const JUSTIFY: Record<Align, string> = { left: 'flex-start', center: 'center', right: 'flex-end' };

let ctx: CanvasRenderingContext2D | null = null;
const measureIn = (font: FontName, spacing: number): Measure => (text, size) => {
  ctx ??= document.createElement('canvas').getContext('2d')!;
  ctx.font = `${WEIGHT[font]} ${size}px "${font}"`;
  return ctx.measureText(text).width + [...text].length * (spacing / 100) * size;
};

/** Poster fonts must be ready before measuring, or text would be fitted with the wrong widths. */
export const loadPosterFonts = () => Promise.all((Object.keys(WEIGHT) as FontName[]).map(f => document.fonts.load(`${WEIGHT[f]} 40px "${f}"`)));

function effectStyle(effect: TextEffect, colour: string, second: string): CSSProperties {
  switch (effect) {
    case 'shadow': return { textShadow: '0 0.05em 0 rgba(0,0,0,.55), 0 0.09em 0.16em rgba(0,0,0,.45)' };
    case 'glow': return { textShadow: `0 0 0.12em ${second}, 0 0 0.35em ${second}, 0 0 0.7em ${second}` };
    case 'echo': return { textShadow: `0.05em 0.05em 0 ${second}` };
    case 'hollow': return { color: 'transparent', WebkitTextStroke: `0.028em ${colour}` };
    default: return {};
  }
}

interface FitProps { text: string; font: FontName; size: number; width: number; height: number; align: Align; colour: string; spacing?: number; effect?: TextEffect; effectColour?: string; wrap?: boolean; smallest?: number }
function FitText({ text, font, size, width, height, align, colour, spacing = 0, effect = 'none', effectColour = colour, wrap, smallest }: FitProps) {
  const lines = useMemo(() => {
    const measure = measureIn(font, spacing);
    const words = text.split(' ');
    // Table headings such as "Position pts" break onto two lines instead of shrinking.
    if (wrap && words.length > 1 && measure(text, size) > width && height >= size * 1.7) {
      const half = Math.ceil(words.length / 2);
      return [words.slice(0, half).join(' '), words.slice(half).join(' ')].map(l => fitText(l, size, width, measure));
    }
    return [fitText(text, size, width, measure, smallest)];
  }, [text, size, width, height, font, spacing, wrap, smallest]);
  return (
    <div style={{ width, height, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: JUSTIFY[align], fontFamily: `"${font}"`, fontWeight: WEIGHT[font], lineHeight: 1, letterSpacing: `${spacing / 100}em`, color: colour, whiteSpace: 'pre' }}>
      {lines.map((l, i) => <span key={i} style={{ fontSize: l.size, ...effectStyle(effect, colour, effectColour) }}>{l.text}</span>)}
    </div>
  );
}

/** One shape language for rows, headers, panels, decoration and boxes behind text. */
export function barShape(style: RowStyle | ShapeStyle, colour: string, height: number): CSSProperties {
  const cut = Math.round(Math.min(height * 0.42, 40));
  // Fine lines drawn on a bar are light on dark colours and dark on light ones.
  const ink = /^#[0-9a-f]{6}$/i.test(colour) ? inkOn(colour) : '#ffffff';
  const edge = Math.round(Math.min(height * 0.28, 18));
  switch (style) {
    case 'notch': return { background: colour, clipPath: `polygon(${edge}px 0, calc(100% - ${edge}px) 0, 100% ${edge}px, 100% calc(100% - ${edge}px), calc(100% - ${edge}px) 100%, ${edge}px 100%, 0 calc(100% - ${edge}px), 0 ${edge}px)` };
    case 'ribbon': return { background: colour, clipPath: `polygon(0 0, 100% 0, calc(100% - ${edge}px) 50%, 100% 100%, 0 100%, ${edge}px 50%)` };
    case 'bevel': return { background: `linear-gradient(rgba(255,255,255,.34), rgba(255,255,255,0) 45%, rgba(0,0,0,.26)), ${colour}`, borderRadius: 6, boxShadow: 'inset 0 2px 0 rgba(255,255,255,.45), inset 0 -3px 0 rgba(0,0,0,.35)' };
    case 'glass': return { background: `${colour}c2`, borderRadius: Math.min(16, height * 0.24), boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.28), inset 0 2px 0 2px rgba(255,255,255,.14)' };
    case 'wash': return { background: `linear-gradient(90deg, ${colour} 55%, ${colour}8c)` };
    case 'double': { const [a, b] = height < 60 ? [2, 4] : [4, 8]; return { background: colour, boxShadow: `inset 0 0 0 ${a}px ${colour}, inset 0 0 0 ${b}px ${ink}8c` }; }
    case 'zigzag': {
      const d = Math.max(4, Math.round(Math.min(height * 0.14, 14)));
      const teeth = Array.from({ length: 41 }, (_, i) => `${i * 2.5}% ${i % 2 ? '100%' : `calc(100% - ${d}px)`}`).reverse();
      return { background: colour, clipPath: `polygon(0 0, 100% 0, ${teeth.join(', ')})` };
    }
    case 'stitched': return { background: colour, borderRadius: 8, outline: `2px dashed ${ink}a6`, outlineOffset: -6 };
    case 'block': return { background: colour, boxShadow: `5px 5px 0 ${ink === '#ffffff' ? '#000000b3' : '#111111e6'}` };
    case 'stripe': return { background: `linear-gradient(90deg, ${ink}b3 ${Math.round(Math.min(12, height * 0.2))}px, ${ink}00 0), ${colour}` };
    case 'none': return { display: 'none' };
    case 'line': return { top: 'auto', height: 2, background: colour };
    case 'round': return { background: colour, borderRadius: Math.min(26, height * 0.24) };
    case 'pill': return { background: colour, borderRadius: height / 2 };
    case 'slant': return { background: colour, clipPath: `polygon(${cut}px 0, 100% 0, calc(100% - ${cut}px) 100%, 0 100%)` };
    case 'arrow': return { background: colour, clipPath: `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% 50%, calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 50%)` };
    case 'tag': return { background: colour, clipPath: `polygon(0 0, 100% 0, calc(100% - ${cut}px) 50%, 100% 100%, 0 100%)` };
    case 'outline': return { border: `3px solid ${colour}` };
    case 'circle': return { background: colour, borderRadius: '50%' };
    case 'hexagon': return { background: colour, clipPath: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)' };
    case 'corner': return { background: colour, clipPath: 'polygon(0 0, 100% 0, 0 100%)' };
    case 'fade': return { background: `linear-gradient(90deg, ${colour}, ${colour}00)` };
    case 'stripes': return { background: `repeating-linear-gradient(135deg, ${colour} 0 12px, ${colour}00 12px 26px)` };
    case 'dots': return { background: `radial-gradient(circle, ${colour} 4.5px, ${colour}00 5.5px) 0 0 / 22px 22px` };
    case 'ticket': {
      const bite = Math.round(Math.min(height * 0.16, 44));
      const half = (side: 'left' | 'right') => `radial-gradient(circle at ${side} center, ${colour}00 ${bite}px, ${colour} ${bite + 1}px) ${side} / 51% 100% no-repeat`;
      return { background: `${half('left')}, ${half('right')}` };
    }
    case 'brackets': {
      const arm = Math.round(Math.min(height * 0.28, 70)), line = `linear-gradient(${colour}, ${colour})`;
      return { background: ['left top', 'right top', 'left bottom', 'right bottom'].flatMap(at => [`${line} ${at} / ${arm}px 7px no-repeat`, `${line} ${at} / 7px ${arm}px no-repeat`]).join(', ') };
    }
    default: return { background: colour };
  }
}
const Bar = ({ style, colour, height, opacity = 1 }: { style: RowStyle | ShapeStyle; colour: string; height: number; opacity?: number }) =>
  <div style={{ position: 'absolute', inset: 0, opacity, ...barShape(style, colour, height) }} />;

const tileStyle = (tile: Tile, w: number, h: number): CSSProperties =>
  tile === 'none' ? {} : { background: '#fff', borderRadius: tile === 'circle' ? '50%' : Math.min(w, h) * 0.12, padding: Math.min(w, h) * (tile === 'circle' ? 0.14 : 0.06) };

function TextBox({ slot, text, colour, boxColour }: { slot: TextSlot; text: string | null; colour: string; boxColour: string }) {
  const pad = slot.box === 'none' ? 0 : Math.round(slot.h * (['arrow', 'slant', 'tag', 'hexagon', 'ticket', 'ribbon'].includes(slot.box) ? 0.5 : 0.22));
  const turn = [slot.rotate && `rotate(${slot.rotate}deg)`, slot.lean && `skewX(${slot.lean}deg)`].filter(Boolean).join(' ');
  return (
    <div style={{ position: 'absolute', left: slot.x, top: slot.y, width: slot.w, height: slot.h, opacity: slot.opacity, transform: turn || undefined }}>
      <Bar style={slot.box} colour={boxColour} height={slot.h} />
      {text !== null && <div style={{ position: 'absolute', left: pad, top: 0 }}><FitText text={slot.upper ? text.toUpperCase() : text} font={slot.font} size={slot.size} width={Math.max(10, slot.w - pad * 2)} height={slot.h} align={slot.align} colour={colour} spacing={slot.spacing} effect={effectOf(slot)} effectColour={boxColour} smallest={0.35} /></div>}
    </div>
  );
}

/** Any logo shape fits inside its box and is never stretched. A team without a logo gets its first letter. */
function TeamLogo({ row, w, h, tile, font, colour, fill }: { row: Standing; w: number; h: number; tile: Tile; font: FontName; colour: string; fill?: string }) {
  if (row.logo) return <img src={row.logo} alt="" style={{ width: w, height: h, objectFit: 'contain', boxSizing: 'border-box', ...tileStyle(tile, w, h) }} />;
  const s = Math.min(w, h);
  return <div style={{ width: s, height: s, boxSizing: 'border-box', borderRadius: tile === 'circle' ? '50%' : s * 0.2, border: `${Math.max(2, s * 0.04)}px solid ${colour}`, display: 'grid', placeItems: 'center', background: fill, opacity: fill ? 1 : 0.85 }}><FitText text={[...row.team][0].toUpperCase()} font={font} size={s * 0.56} width={s * 0.8} height={s * 0.8} align="center" colour={colour} /></div>;
}

/** Stands in for a cut-out picture the designer has not added yet. */
const WAITING = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="640" viewBox="0 0 400 640"><path d="M200 40a96 96 0 0 1 96 96v44a96 96 0 0 1-192 0v-44a96 96 0 0 1 96-96ZM20 640V470c0-90 70-150 180-150s180 60 180 150v170Z" fill="#8d95b8" fill-opacity=".38" stroke="#fff" stroke-opacity=".7" stroke-width="5" stroke-dasharray="16 12"/><text x="200" y="510" font-family="Arial" font-weight="700" font-size="34" text-anchor="middle" fill="#fff">Your picture</text></svg>')}`;

interface LayerProps { template: Template; format: Format; id: string; standings: Standing[]; colour: Record<ColourKey, string>; custom?: Customisation }
/** One layer that is not the table. Also used on its own to preview ready-made pieces. */
export function LayerView({ template, format, id, standings, colour, custom = EMPTY_CUSTOM }: LayerProps) {
  const layout = template.layouts[format];
  const def = template.texts.find(d => d.id === id), slot = layout.texts[id];
  const logo = template.logos.find(d => d.id === id);
  if (logo) return layout.logos[id]?.visible ? <LogoView def={logo} {...{ template, format, id, standings, colour, custom }} /> : null;
  if (!def || !slot?.visible) return null;
  const text = def.kind === 'shape' ? null : def.kind === 'result' ? resultText(def, standings) : custom.texts[id] ?? def.text;
  if (def.kind !== 'shape' && !text) return null;
  return <TextBox slot={slot} text={text} colour={colour[slot.colour]} boxColour={colour[slot.boxColour]} />;
}
function LogoView({ def, template, format, id, standings, colour, custom = EMPTY_CUSTOM }: LayerProps & { def: LogoDef }) {
  const { asset } = useStore();
  const slot = template.layouts[format].logos[id];
  const row = def.rank ? teamAt(standings, def.rank, def.by) : undefined;
  if (def.rank && !row) return null;
  const turn = [slot.rotate && `rotate(${slot.rotate}deg)`, slot.flip && 'scaleX(-1)'].filter(Boolean).join(' ');
  // The wordmark follows the credit line, which is already readable on whatever is behind it.
  const ink = colour[template.layouts[format].texts.footer?.colour ?? 'footer'];
  const src = def.espotz ? (contrast(ink, '#000000') >= contrast(ink, '#ffffff') ? '/espotz-logo.svg' : '/espotz-logo-dark.svg') : def.picture !== undefined ? asset(def.picture) ?? WAITING : asset(custom.logos[id]) ?? sampleLogo(id);
  return (
    <div style={{ position: 'absolute', left: slot.x, top: slot.y, width: slot.w, height: slot.h, display: 'grid', placeItems: 'center', opacity: slot.opacity, transform: turn || undefined }}>
      {row ? <TeamLogo row={row} w={slot.w} h={slot.h} tile={slot.tile} font={template.layouts[format].table.font} colour={colour.accentText} fill={colour.accent} />
        : <img src={src} alt="" style={{ width: slot.w, height: slot.h, objectFit: 'contain', boxSizing: 'border-box', ...tileStyle(slot.tile, slot.w, slot.h) }} />}
    </div>
  );
}

/** Shown until artwork is added. Dark words get a light page so nothing disappears. */
const BLANK = { dark: '#10121d', light: '#e6e9f3' };

interface PosterProps { template: Template; format: Format; standings: Standing[]; custom?: Customisation }

/** A repeating picture drawn as SVG, so grain and rain come out the same on screen and in the PNG. */
const tile = (size: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`)}")`;
const scatter = (i: number, k: number) => Math.abs(Math.sin(i * k) * 9973) % 1;
const GRAIN = tile(240, Array.from({ length: 1400 }, (_, i) => `<rect x="${Math.floor(scatter(i + 1, 12.9898) * 240)}" y="${Math.floor(scatter(i + 1, 78.233) * 240)}" width="2" height="2" fill="${i % 2 ? '#fff' : '#000'}" opacity=".75"/>`).join(''));
const RAIN = tile(360, Array.from({ length: 46 }, (_, i) => { const x = Math.floor(scatter(i + 1, 39.425) * 330) + 30, y = Math.floor(scatter(i + 1, 11.135) * 290), len = 24 + Math.floor(scatter(i + 1, 93.71) * 46); return `<path d="M${x} ${y}l${-Math.round(len * 0.32)} ${len}" stroke="#dff4ff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`; }).join(''));

/** The background treatment: what happens to the picture itself, and what is laid over it. */
function treatment(b: Backdrop | undefined, colour: Record<ColourKey, string>): { filter?: string; grow?: boolean; over?: CSSProperties } {
  if (!b || b.kind === 'none') return {};
  const s = b.strength, alpha = (hex: string, a: number) => hex + Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, '0');
  const shade = shadeOf(colour);
  switch (b.kind) {
    case 'darken': return { over: { background: alpha('#000000', s * DIM) } };
    case 'lighten': return { over: { background: alpha('#ffffff', s * DIM) } };
    case 'bottom': return { over: { background: `linear-gradient(${alpha(shade, 0)} 30%, ${alpha(shade, s)} 85%)` } };
    case 'both': return { over: { background: `linear-gradient(${alpha(shade, s)}, ${alpha(shade, 0)} 40%, ${alpha(shade, 0)} 55%, ${alpha(shade, s)} 95%)` } };
    case 'vignette': return { over: { background: `radial-gradient(ellipse farthest-corner at 50% 50%, ${alpha('#000000', 0)} 35%, ${alpha('#000000', s * DIM)} 100%)` } };
    case 'tint': return { filter: `grayscale(${s})`, over: { background: alpha(colour.headerBar, s * 0.7) } };
    case 'mono': return { filter: `grayscale(${s})` };
    case 'blur': return { filter: `blur(${Math.round(s * 24)}px)`, grow: true };
    case 'dots': return { over: { opacity: s, backgroundImage: 'radial-gradient(circle, rgba(0,0,0,.85) 5px, rgba(0,0,0,0) 6px)', backgroundSize: '18px 18px' } };
    case 'grain': return { over: { opacity: s * 0.55, backgroundImage: GRAIN } };
    case 'lines': return { over: { opacity: s, backgroundImage: 'linear-gradient(rgba(0,0,0,.75) 50%, rgba(0,0,0,0) 50%)', backgroundSize: '100% 8px' } };
    case 'grid': return { over: { opacity: s * 0.4, backgroundImage: 'linear-gradient(#ffffff 2px, rgba(255,255,255,0) 2px), linear-gradient(90deg, #ffffff 2px, rgba(255,255,255,0) 2px)', backgroundSize: '54px 54px' } };
    case 'rain': return { over: { opacity: s, backgroundImage: RAIN } };
    default: return {};
  }
}

/** Draws the design with live data at real pixel size. Preview and export both use this. */
export const Poster = forwardRef<HTMLDivElement, PosterProps>(({ template, format, standings, custom = EMPTY_CUSTOM }, ref) => {
  const { asset } = useStore();
  const { w, h } = CANVAS[format];
  const { table } = template.layouts[format];
  const colour = resolveColours(template, custom);
  const background = asset(template.art[format]);
  const rowArt = asset(template.rowArt);
  const treated = treatment(template.backdrop, colour);
  const tags = useMemo(() => teamTags(standings), [standings]);
  const shown = shownColumns(table);
  const blockW = blockWidth(table), n = perBlock(table);
  const most = Math.max(1, ...standings.map(s => s.total));

  const rowBar = (style: RowStyle, fill: string, height: number, opacity: number, tint: boolean) => {
    if (style !== 'art' || !rowArt) return <Bar style={style === 'art' ? 'solid' : style} colour={fill} height={height} opacity={opacity} />;
    const image = `url("${rowArt}")`;
    return <div style={{ position: 'absolute', inset: 0, opacity, ...(tint ? { background: fill, maskImage: image, WebkitMaskImage: image, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' } : { backgroundImage: image, backgroundSize: '100% 100%' }) }} />;
  };

  const cell = (key: ColumnKey, row: Standing, text: string, top: boolean): ReactNode => {
    const c = table.columns[key];
    if (key === 'logo') {
      const lh = table.rowH - Math.max(6, table.rowH * 0.14);
      const lw = Math.min(c.w - 8, table.logoTile === 'none' ? lh * 1.5 : lh);
      return <div style={{ width: c.w, height: table.rowH, display: 'grid', placeItems: 'center' }}><TeamLogo row={row} w={lw} h={Math.min(lh, c.w - 8)} tile={table.logoTile} font={table.font} colour={text} /></div>;
    }
    const base = { font: table.font, height: table.rowH, align: c.align, width: c.w - 12 };
    if (key === 'total' && table.totalBox !== 'none') {
      const bh = Math.round(table.rowH * 0.74);
      // On highlighted rows the box and its text swap colours, so the box never disappears into the bar.
      return <div style={{ position: 'relative', width: c.w - 16, height: bh, marginLeft: 2, marginTop: (table.rowH - bh) / 2 }}><Bar style={table.totalBox} colour={top ? colour.points : colour.pointsBox} height={bh} /><div style={{ position: 'absolute', left: 8, top: 0 }}><FitText {...base} align="center" height={bh} width={c.w - 32} text={String(row.total)} size={table.totalSize} colour={top ? colour.pointsBox : colour.points} /></div></div>;
    }
    const value = key === 'rank' ? rankText(row.rank, table.rankStyle) : key === 'team' ? (table.names === 'tag' ? tags.get(row.rank)! : row.team) : String(row[key]);
    return <FitText {...base} text={key === 'team' && table.namesUpper ? value.toUpperCase() : value} size={key === 'total' ? table.totalSize : table.size} colour={key === 'total' && !top && !c.tint ? colour.points : text} />;
  };

  const heading = (key: ColumnKey) => {
    const c = table.columns[key];
    if (key === 'wins' && table.winHead !== 'text') {
      const Icon = table.winHead === 'trophy' ? Trophy : Drumstick;
      const s = Math.min(table.headerH * 0.66, c.w - 8);
      return <div style={{ width: c.w - 12, height: table.headerH, display: 'grid', placeItems: 'center' }}><Icon size={s} color={colour.headerText} strokeWidth={2.4} /></div>;
    }
    return <FitText text={c.label} font={table.font} size={table.headerSize} width={c.w - 8} height={table.headerH} align={c.align} colour={colour.headerText} wrap />;
  };

  const listed = standings.filter(s => s.rank >= table.startRank);
  const pad = table.panelPad;
  const panelH = tableHeight(table) + pad * 2;

  const drawTable = () => (
    <Fragment key={TABLE}>
      <div style={{ position: 'absolute', left: table.x - pad, top: table.y - pad, width: table.w + pad * 2, height: panelH }}><Bar style={table.panel} colour={colour.panel} height={Math.min(panelH, 100)} /></div>
      {Array.from({ length: table.split }, (_, block) => (
        <div key={block} style={{ position: 'absolute', left: table.x + block * blockPitch(table), top: table.y, width: blockW }}>
          {table.headerH > 0 && (table.emptyRows || listed.length > block * n) && (
            <div style={{ position: 'relative', left: rowShift(table, 0), height: table.headerH, marginBottom: table.gap }}>
              {rowBar(table.headerStyle, colour.headerBar, table.headerH, 1, true)}
              {shown.map(k => <div key={k} style={{ position: 'absolute', left: table.columns[k].x + 4, top: 0 }}>{heading(k)}</div>)}
            </div>
          )}
          {Array.from({ length: Math.min(n, table.rows - block * n) }, (_, i) => {
            const row = listed[block * n + i];
            if (!row && !table.emptyRows) return null;
            const rank = table.startRank + block * n + i;
            const top = rank <= table.highlight;
            // Highlighted ranks always get a filled bar, even when the other rows only have a line.
            const style = top && ['line', 'none', 'outline'].includes(table.rowStyle) ? 'solid' : table.rowStyle;
            return (
              <div key={rank} style={{ position: 'relative', left: rowShift(table, i), height: table.rowH, marginBottom: table.gap }}>
                {rowBar(style, top ? colour.topBar : i % 2 ? colour.rowBarAlt : colour.rowBar, table.rowH, top ? 1 : table.rowOpacity, top || template.rowArtTint)}
                {table.meter && row && !top && <div style={{ position: 'absolute', left: 0, top: 0, width: Math.round(blockW * Math.max(0.04, row.total / most)), height: table.rowH }}><Bar style={['line', 'none', 'outline', 'art'].includes(table.rowStyle) ? 'solid' : table.rowStyle} colour={colour.cellBar} height={table.rowH} /></div>}
                {shown.map((k, ci) => {
                  const c = table.columns[k];
                  const r = Math.min(26, table.rowH * 0.24);
                  return (
                    <div key={k}>
                      {c.tint && <div style={{ position: 'absolute', left: c.x, top: 0, width: c.w, height: table.rowH, background: colour.cellBar, borderRadius: table.rowStyle === 'round' ? `${ci === 0 ? r : 0}px ${ci === shown.length - 1 ? r : 0}px ${ci === shown.length - 1 ? r : 0}px ${ci === 0 ? r : 0}px` : 0 }} />}
                      {row && <div style={{ position: 'absolute', left: k === 'logo' ? c.x : c.x + 6, top: 0 }}>{cell(k, row, c.tint ? colour.cellText : top ? colour.topText : colour.rowText, top)}</div>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      ))}
    </Fragment>
  );

  return (
    <div ref={ref} style={{ position: 'relative', width: w, height: h, overflow: 'hidden', background: background || contrast(colour.title, BLANK.dark) >= 3 ? BLANK.dark : BLANK.light }}>
      {background && <img src={background} alt="" style={{ position: 'absolute', inset: 0, width: w, height: h, filter: treated.filter, transform: treated.grow ? 'scale(1.08)' : undefined }} />}
      {treated.over && <div style={{ position: 'absolute', inset: 0, ...treated.over }} />}
      {stackOf(template).map(id => (id === TABLE ? drawTable() : <LayerView key={id} {...{ template, format, id, standings, colour, custom }} />))}
    </div>
  );
});

/** Shows a poster at whatever width is available, with optional layers drawn on top. */
export function ScaledPoster({ watermark, overlay, maxHeight, posterRef, ...props }: PosterProps & { watermark?: boolean; overlay?: (scale: number) => ReactNode; maxHeight?: number; posterRef?: React.Ref<HTMLDivElement> }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const { w, h } = CANVAS[props.format];
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = Math.min(width / w, maxHeight ? maxHeight / h : Infinity);
  return (
    <div ref={box} className="scaled">
      <div style={{ position: 'relative', width: w * scale, height: h * scale, margin: '0 auto' }}>
        <div className="scaled-clip"><div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: '0 0' }}><Poster ref={posterRef} {...props} /></div></div>
        {watermark && <div className="watermark" aria-hidden="true" style={{ fontSize: w * scale * 0.09 }}>{Array.from({ length: 5 }, (_, i) => <span key={i}>Espotz preview</span>)}</div>}
        {scale > 0 && overlay?.(scale)}
      </div>
    </div>
  );
}
