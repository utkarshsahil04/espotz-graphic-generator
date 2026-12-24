import { Drumstick, Trophy } from 'lucide-react';
import { forwardRef, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { fitText, type Measure } from '../lib/fitText';
import { sampleLogo } from '../lib/samples';
import { useStore } from '../lib/store';
import { CANVAS, EMPTY_CUSTOM, blockWidth, perBlock, rankText, resolveColours, resultText, shownColumns, teamTags, type Align, type BarStyle, type ColumnKey, type Customisation, type FontName, type Format, type LogoSlot, type RowStyle, type Standing, type Template, type TextSlot, type Tile } from '../lib/template';

const WEIGHT: Record<FontName, number> = { Anton: 400, 'Archivo Black': 400, 'Bebas Neue': 400, 'Black Ops One': 400, 'Krona One': 400, 'Permanent Marker': 400, Poppins: 700, Rajdhani: 700, 'Roboto Condensed': 700, 'Russo One': 400, 'Saira Condensed': 700, Teko: 600 };
const JUSTIFY: Record<Align, string> = { left: 'flex-start', center: 'center', right: 'flex-end' };

let ctx: CanvasRenderingContext2D | null = null;
const measureIn = (font: FontName, spacing: number): Measure => (text, size) => {
  ctx ??= document.createElement('canvas').getContext('2d')!;
  ctx.font = `${WEIGHT[font]} ${size}px "${font}"`;
  return ctx.measureText(text).width + [...text].length * (spacing / 100) * size;
};

/** Poster fonts must be ready before measuring, or text would be fitted with the wrong widths. */
export const loadPosterFonts = () => Promise.all((Object.keys(WEIGHT) as FontName[]).map(f => document.fonts.load(`${WEIGHT[f]} 40px "${f}"`)));

interface FitProps { text: string; font: FontName; size: number; width: number; height: number; align: Align; colour: string; spacing?: number; shadow?: boolean; wrap?: boolean; smallest?: number }
function FitText({ text, font, size, width, height, align, colour, spacing = 0, shadow, wrap, smallest }: FitProps) {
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
    <div style={{ width, height, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: JUSTIFY[align], fontFamily: `"${font}"`, fontWeight: WEIGHT[font], lineHeight: 1, letterSpacing: `${spacing / 100}em`, color: colour, whiteSpace: 'pre', textShadow: shadow ? '0 0.05em 0 rgba(0,0,0,.55), 0 0.09em 0.16em rgba(0,0,0,.45)' : undefined }}>
      {lines.map((l, i) => <span key={i} style={{ fontSize: l.size }}>{l.text}</span>)}
    </div>
  );
}

/** One shape language for rows, headers, panels and boxes behind text. */
function barShape(style: RowStyle, colour: string, height: number): CSSProperties {
  const cut = Math.round(Math.min(height * 0.42, 40));
  switch (style) {
    case 'none': return { display: 'none' };
    case 'line': return { top: 'auto', height: 2, background: colour };
    case 'round': return { background: colour, borderRadius: Math.min(26, height * 0.24) };
    case 'pill': return { background: colour, borderRadius: height / 2 };
    case 'slant': return { background: colour, clipPath: `polygon(${cut}px 0, 100% 0, calc(100% - ${cut}px) 100%, 0 100%)` };
    case 'arrow': return { background: colour, clipPath: `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% 50%, calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 50%)` };
    case 'outline': return { border: `3px solid ${colour}` };
    default: return { background: colour };
  }
}
const Bar = ({ style, colour, height, opacity = 1 }: { style: BarStyle | RowStyle; colour: string; height: number; opacity?: number }) =>
  <div style={{ position: 'absolute', inset: 0, opacity, ...barShape(style, colour, height) }} />;

const tileStyle = (tile: Tile, w: number, h: number): CSSProperties =>
  tile === 'none' ? {} : { background: '#fff', borderRadius: tile === 'circle' ? '50%' : Math.min(w, h) * 0.12, padding: Math.min(w, h) * (tile === 'circle' ? 0.14 : 0.06) };

function TextBox({ slot, text, colour, boxColour }: { slot: TextSlot; text: string | null; colour: string; boxColour: string }) {
  const pad = slot.box === 'none' ? 0 : Math.round(slot.h * (slot.box === 'arrow' || slot.box === 'slant' ? 0.5 : 0.22));
  const turn = [slot.rotate && `rotate(${slot.rotate}deg)`, slot.lean && `skewX(${slot.lean}deg)`].filter(Boolean).join(' ');
  return (
    <div style={{ position: 'absolute', left: slot.x, top: slot.y, width: slot.w, height: slot.h, opacity: slot.opacity, transform: turn || undefined }}>
      <Bar style={slot.box} colour={boxColour} height={slot.h} />
      {text !== null && <div style={{ position: 'absolute', left: pad, top: 0 }}><FitText text={slot.upper ? text.toUpperCase() : text} font={slot.font} size={slot.size} width={Math.max(10, slot.w - pad * 2)} height={slot.h} align={slot.align} colour={colour} spacing={slot.spacing} shadow={slot.shadow} smallest={0.35} /></div>}
    </div>
  );
}

/** Any logo shape fits inside its box and is never stretched. A team without a logo gets its first letter. */
function TeamLogo({ row, w, h, tile, font, colour }: { row: Standing; w: number; h: number; tile: Tile; font: FontName; colour: string }) {
  if (row.logo) return <img src={row.logo} alt="" style={{ width: w, height: h, objectFit: 'contain', boxSizing: 'border-box', ...tileStyle(tile, w, h) }} />;
  const s = Math.min(w, h);
  return <div style={{ width: s, height: s, boxSizing: 'border-box', borderRadius: tile === 'circle' ? '50%' : s * 0.2, border: `${Math.max(2, s * 0.04)}px solid ${colour}`, display: 'grid', placeItems: 'center', opacity: 0.85 }}><FitText text={[...row.team][0].toUpperCase()} font={font} size={s * 0.56} width={s * 0.8} height={s * 0.8} align="center" colour={colour} /></div>;
}

interface PosterProps { template: Template; format: Format; standings: Standing[]; custom?: Customisation }

/** Draws the design with live data at real pixel size. Preview and export both use this. */
export const Poster = forwardRef<HTMLDivElement, PosterProps>(({ template, format, standings, custom = EMPTY_CUSTOM }, ref) => {
  const { asset } = useStore();
  const { w, h } = CANVAS[format];
  const { texts, logos, table } = template.layouts[format];
  const colour = resolveColours(template, custom);
  const background = asset(template.art[format]);
  const rowArt = asset(template.rowArt);
  const tags = useMemo(() => teamTags(standings), [standings]);
  const shown = shownColumns(table);
  const blockW = blockWidth(table), n = perBlock(table);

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
  const panelH = (table.headerH ? table.headerH + table.gap : 0) + n * (table.rowH + table.gap) - table.gap + pad * 2;

  const drawText = (shapes: boolean) => template.texts.map(def => {
    const slot = texts[def.id];
    if (!slot?.visible || (def.kind === 'shape') !== shapes) return null;
    const text = def.kind === 'shape' ? null : def.kind === 'result' ? resultText(def, standings) : custom.texts[def.id] ?? def.text;
    if (def.kind !== 'shape' && !text) return null;
    return <TextBox key={def.id} slot={slot} text={text} colour={colour[slot.colour]} boxColour={colour[slot.boxColour]} />;
  });

  const drawLogo = (id: string, slot: LogoSlot, rank?: number) => {
    const row = rank ? standings.find(s => s.rank === rank) : undefined;
    if (rank && !row) return null;
    return (
      <div key={id} style={{ position: 'absolute', left: slot.x, top: slot.y, width: slot.w, height: slot.h, display: 'grid', placeItems: 'center' }}>
        {row ? <TeamLogo row={row} w={slot.w} h={slot.h} tile={slot.tile} font={table.font} colour={colour.title} />
          : <img src={asset(custom.logos[id]) ?? sampleLogo(id)} alt="" style={{ width: slot.w, height: slot.h, objectFit: 'contain', boxSizing: 'border-box', ...tileStyle(slot.tile, slot.w, slot.h) }} />}
      </div>
    );
  };

  return (
    <div ref={ref} style={{ position: 'relative', width: w, height: h, overflow: 'hidden', background: '#10121d' }}>
      {background && <img src={background} alt="" style={{ position: 'absolute', inset: 0, width: w, height: h }} />}
      {drawText(true)}

      <div style={{ position: 'absolute', left: table.x - pad, top: table.y - pad, width: table.w + pad * 2, height: panelH }}><Bar style={table.panel} colour={colour.panel} height={Math.min(panelH, 100)} /></div>
      {Array.from({ length: table.split }, (_, block) => (
        <div key={block} style={{ position: 'absolute', left: table.x + block * (blockW + table.splitGap), top: table.y, width: blockW }}>
          {table.headerH > 0 && (
            <div style={{ position: 'relative', height: table.headerH, marginBottom: table.gap }}>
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
              <div key={rank} style={{ position: 'relative', height: table.rowH, marginBottom: table.gap }}>
                {rowBar(style, top ? colour.topBar : i % 2 ? colour.rowBarAlt : colour.rowBar, table.rowH, top ? 1 : table.rowOpacity, top || template.rowArtTint)}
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

      {template.logos.map(def => logos[def.id]?.visible && drawLogo(def.id, logos[def.id], def.rank))}
      {drawText(false)}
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
