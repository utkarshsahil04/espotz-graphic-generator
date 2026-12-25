import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { BAR_STYLES, MAX_ROWS, RANK_STYLES, ROW_STYLES, TILES, WIN_HEADS, fitRows, flowColumns, moveColumn, setSplit, shownColumns, tableHeight, type Align, type BarStyle, type Column, type ColumnKey, type RankStyle, type RowStyle, type TableSlot, type Tile, type WinHead } from '../lib/template';
import { Check, Choice, Field, FontMenu, NumberField, Select, Slider } from './ui';

const COLUMN_NAMES: Record<ColumnKey, string> = { rank: 'Rank', logo: 'Team logo', team: 'Team', matches: 'Matches', wins: 'Wins', finish: 'Finish points', position: 'Position points', bonus: 'Bonus points', total: 'Total' };
const ALIGN: Record<Align, string> = { left: 'Left', center: 'Centre', right: 'Right' };

interface Props {
  table: TableSlot; hasRowArt: boolean;
  /** gesture names a slider being moved, so the whole movement is one undo step. */
  onChange: (t: TableSlot, gesture?: string) => void;
  /** Upload and tint controls for the designer's own row bar. */
  rowArt: ReactNode;
  /** Controls every layer has, shown at the end of More options. */
  children: ReactNode;
}
/** The first view holds what most tables need. Everything else waits under More options. */
export function TableSettings({ table, hasRowArt, onChange, rowArt, children }: Props) {
  const set = (patch: Partial<TableSlot>, gesture?: string) => onChange(flowColumns({ ...table, ...patch }), gesture);
  /** For changes to the number of rows: the table keeps its height. */
  const refit = (patch: Partial<TableSlot>) => onChange(flowColumns(fitRows({ ...table, ...patch }, tableHeight(table))));
  const setColumn = (k: ColumnKey, patch: Partial<Column>) => set({ columns: { ...table.columns, [k]: { ...table.columns[k], ...patch } } });
  const shown = shownColumns(table);
  const must = (k: ColumnKey) => k === 'rank' || k === 'team' || k === 'total';
  const rowStyles = Object.fromEntries(Object.entries(ROW_STYLES).filter(([k]) => k !== 'art' || hasRowArt)) as Record<RowStyle, string>;

  return (
    <>
      <div className="field" role="group" aria-label="Which columns">
        <span className="field-label">Which columns</span>
        <div className="column-picks">{table.order.map(k => <Check key={k} label={COLUMN_NAMES[k]} checked={table.columns[k].visible} disabled={must(k)} onChange={visible => setColumn(k, { visible })} />)}</div>
      </div>
      <div className="field"><span className="field-label">Lists</span><Choice label="Number of lists" value={String(table.split) as '1' | '2'} options={{ '1': 'One list', '2': 'Two side by side' }} onChange={v => onChange(setSplit(table, v === '2' ? 2 : 1))} /></div>
      <NumberField label="Rows for teams" value={table.rows} min={1} max={MAX_ROWS} onChange={rows => refit({ rows })} />
      <Select label="Row look" value={table.rowStyle} options={rowStyles} onChange={rowStyle => set({ rowStyle })} />
      <Slider label="Text size" value={table.size} min={12} max={80} onChange={size => set({ size }, 'table-size')} />

      <details className="group more">
        <summary>More options</summary>
        <h3>Columns</h3>
        <p className="hint">Use the arrows to change the order. Drag the lines on the poster to change widths.</p>
        <ul className="columns">
          {shown.map((k, at) => {
            const c = table.columns[k];
            return (
              <li key={k}>
                <div className="column-row">
                  <b>{COLUMN_NAMES[k]}</b>
                  <button type="button" className="icon" disabled={at < 1} aria-label={`Move ${COLUMN_NAMES[k]} left`} onClick={() => onChange(moveColumn(table, k, -1))}><ArrowUp size={15} /></button>
                  <button type="button" className="icon" disabled={at === shown.length - 1} aria-label={`Move ${COLUMN_NAMES[k]} right`} onClick={() => onChange(moveColumn(table, k, 1))}><ArrowDown size={15} /></button>
                </div>
                <div className="column-row sub">
                  {k !== 'logo' && <input aria-label={`${COLUMN_NAMES[k]} heading`} maxLength={18} value={c.label} placeholder="Heading" onChange={e => setColumn(k, { label: e.target.value })} />}
                  {k !== 'logo' && <select aria-label={`${COLUMN_NAMES[k]} alignment`} value={c.align} onChange={e => setColumn(k, { align: e.target.value as Align })}>{Object.entries(ALIGN).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>}
                  <Check label="Coloured" checked={c.tint} onChange={tint => setColumn(k, { tint })} />
                </div>
              </li>
            );
          })}
        </ul>

        <h3>Teams</h3>
        <div className="grid2">
          <NumberField label="First rank" value={table.startRank} min={1} max={9} onChange={startRank => set({ startRank })} />
          <NumberField label="Teams to highlight" value={table.highlight} min={0} max={MAX_ROWS} onChange={highlight => set({ highlight })} />
          {table.split === 2 && <NumberField label="Space between lists" value={table.splitGap} min={0} max={200} onChange={splitGap => set({ splitGap })} />}
        </div>
        <p className="hint">Highlight 1 for the winner, or the number of teams that qualify. Their colours are in Style. For a podium, start at rank 4 and add names and points for ranks 1 to 3.</p>
        {table.split === 2 && <p className="hint">Two lists hide the least important columns so team names stay readable. You can turn them back on.</p>}
        <Check label="Draw empty rows when there are fewer teams" checked={table.emptyRows} onChange={emptyRows => set({ emptyRows })} />

        <h3>Rows</h3>
        <Check label="Bars show each team’s points" checked={!!table.meter} onChange={meter => set({ meter })} />
        {rowArt}
        <Field label={`Row bar opacity: ${Math.round(table.rowOpacity * 100)}%`}>{id => <input id={id} type="range" min={0.1} max={1} step={0.05} value={table.rowOpacity} onChange={e => set({ rowOpacity: e.target.valueAsNumber }, 'table-opacity')} />}</Field>
        <div className="grid2">
          <NumberField label="Row height" value={table.rowH} min={20} max={160} onChange={rowH => set({ rowH })} />
          <NumberField label="Row gap" value={table.gap} min={0} max={40} onChange={gap => set({ gap })} />
        </div>
        {table.split === 1 && <NumberField label="Step each row sideways" value={table.stagger ?? 0} min={-40} max={40} onChange={stagger => set({ stagger })} />}
        <Select label="Frame around the table" value={table.panel} options={BAR_STYLES} onChange={(panel: BarStyle) => set({ panel, panelPad: panel !== 'none' && !table.panelPad ? 12 : table.panelPad })} />
        {table.panel !== 'none' && <NumberField label="Frame margin" value={table.panelPad} min={0} max={60} onChange={panelPad => set({ panelPad })} />}

        <h3>Text</h3>
        <FontMenu value={table.font} onChange={font => set({ font })} />
        <NumberField label="Total points size" value={table.totalSize} min={12} max={100} onChange={totalSize => set({ totalSize })} />
        <div className="field"><span className="field-label">Team names</span><Choice label="Team names" value={table.names} options={{ full: 'Full name', tag: 'Short name' }} onChange={names => set({ names })} /></div>
        <Check label="Names in all capitals" checked={table.namesUpper} onChange={namesUpper => set({ namesUpper })} />
        <Select label="Rank looks like" value={table.rankStyle} options={RANK_STYLES} onChange={(rankStyle: RankStyle) => set({ rankStyle })} />
        <Select label="Behind each team logo" value={table.logoTile} options={TILES} onChange={(logoTile: Tile) => set({ logoTile })} />
        <Select label="Box behind total points" value={table.totalBox} options={BAR_STYLES} onChange={(totalBox: BarStyle) => set({ totalBox })} />

        <h3>Header</h3>
        <Check label="Show the header row" checked={table.headerH > 0} onChange={on => refit({ headerH: on ? 44 : 0 })} />
        {table.headerH > 0 && (
          <>
            <Select label="Header style" value={table.headerStyle} options={rowStyles} onChange={headerStyle => set({ headerStyle })} />
            <div className="grid2">
              <NumberField label="Header height" value={table.headerH} min={20} max={140} onChange={headerH => set({ headerH })} />
              <NumberField label="Header text size" value={table.headerSize} min={12} max={60} onChange={headerSize => set({ headerSize })} />
            </div>
            <Select label="Wins heading" value={table.winHead} options={WIN_HEADS} onChange={(winHead: WinHead) => set({ winHead })} />
          </>
        )}
        {children}
      </details>
    </>
  );
}
