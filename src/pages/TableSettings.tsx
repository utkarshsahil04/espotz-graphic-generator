import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { BAR_STYLES, MAX_ROWS, RANK_STYLES, ROW_STYLES, TILES, WIN_HEADS, fitRows, flowColumns, moveColumn, setSplit, shownColumns, tableHeight, type Align, type BarStyle, type Column, type ColumnKey, type RankStyle, type RowStyle, type TableSlot, type Tile, type WinHead } from '../lib/template';
import { Check, Choice, Field, FontPicker, NumberField, Select } from './ui';

const COLUMN_NAMES: Record<ColumnKey, string> = { rank: 'Rank', logo: 'Team logo', team: 'Team', matches: 'Matches', wins: 'Wins', finish: 'Finish points', position: 'Position points', bonus: 'Bonus points', total: 'Total' };
const ALIGN: Record<Align, string> = { left: 'Left', center: 'Centre', right: 'Right' };
const Group = ({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) => <details className="group" open={open}><summary>{title}</summary>{children}</details>;

export function TableSettings({ table, hasRowArt, onChange }: { table: TableSlot; hasRowArt: boolean; onChange: (t: TableSlot) => void }) {
  const set = (patch: Partial<TableSlot>) => onChange(flowColumns({ ...table, ...patch }));
  /** For changes to the number of rows: the table keeps its height. */
  const refit = (patch: Partial<TableSlot>) => onChange(flowColumns(fitRows({ ...table, ...patch }, tableHeight(table))));
  const setColumn = (k: ColumnKey, patch: Partial<Column>) => set({ columns: { ...table.columns, [k]: { ...table.columns[k], ...patch } } });
  const shown = shownColumns(table);
  const rowStyles = Object.fromEntries(Object.entries(ROW_STYLES).filter(([k]) => k !== 'art' || hasRowArt)) as Record<RowStyle, string>;

  return (
    <>
      <Group title="Arrangement" open>
        <Field label="Lists">{() => <Choice label="Number of lists" value={String(table.split) as '1' | '2'} options={{ '1': 'One list', '2': 'Two side by side' }} onChange={v => onChange(setSplit(table, v === '2' ? 2 : 1))} />}</Field>
        <div className="grid2">
          <NumberField label="Rows" value={table.rows} min={1} max={MAX_ROWS} onChange={rows => refit({ rows })} />
          <NumberField label="First rank" value={table.startRank} min={1} max={9} onChange={startRank => set({ startRank })} />
          {table.split === 2 && <NumberField label="Space between lists" value={table.splitGap} min={0} max={200} onChange={splitGap => set({ splitGap })} />}
        </div>
        {table.split === 2 && <p className="hint">Two lists hide the least important columns so team names stay readable. You can turn them back on under Columns.</p>}
        <Check label="Draw empty rows when there are fewer teams" checked={table.emptyRows} onChange={emptyRows => set({ emptyRows })} />
        <p className="hint">For a podium, start the table at rank 4 and add team names and points for ranks 1 to 3.</p>
      </Group>

      <Group title="Rows">
        <Check label="Bars show each team’s points" checked={!!table.meter} onChange={meter => set({ meter })} />
        <Select label="Row style" value={table.rowStyle} options={rowStyles} onChange={rowStyle => set({ rowStyle })} />
        <Field label={`Row bar opacity: ${Math.round(table.rowOpacity * 100)}%`}>{id => <input id={id} type="range" min={0.1} max={1} step={0.05} value={table.rowOpacity} onChange={e => set({ rowOpacity: e.target.valueAsNumber })} />}</Field>
        <div className="grid2">
          <NumberField label="Row height" value={table.rowH} min={20} max={160} onChange={rowH => set({ rowH })} />
          <NumberField label="Row gap" value={table.gap} min={0} max={40} onChange={gap => set({ gap })} />
        </div>
        {table.split === 1 && <NumberField label="Step each row sideways" value={table.stagger ?? 0} min={-40} max={40} onChange={stagger => set({ stagger })} />}
        <Select label="Frame around the table" value={table.panel} options={BAR_STYLES} onChange={(panel: BarStyle) => set({ panel, panelPad: panel !== 'none' && !table.panelPad ? 12 : table.panelPad })} />
        {table.panel !== 'none' && <NumberField label="Frame margin" value={table.panelPad} min={0} max={60} onChange={panelPad => set({ panelPad })} />}
      </Group>

      <Group title="Top teams">
        <NumberField label="How many teams to highlight" value={table.highlight} min={0} max={MAX_ROWS} onChange={highlight => set({ highlight })} />
        <p className="hint">Use 1 for the winner, or the number of teams that qualify. Set the colours in the Style tab.</p>
      </Group>

      <Group title="Text">
        <FontPicker value={table.font} onChange={font => set({ font })} />
        <div className="grid2">
          <NumberField label="Row text size" value={table.size} min={12} max={80} onChange={size => set({ size })} />
          <NumberField label="Total points size" value={table.totalSize} min={12} max={100} onChange={totalSize => set({ totalSize })} />
        </div>
        <Field label="Team names">{() => <Choice label="Team names" value={table.names} options={{ full: 'Full name', tag: 'Short name' }} onChange={names => set({ names })} />}</Field>
        <Check label="Names in all capitals" checked={table.namesUpper} onChange={namesUpper => set({ namesUpper })} />
        <Select label="Rank looks like" value={table.rankStyle} options={RANK_STYLES} onChange={(rankStyle: RankStyle) => set({ rankStyle })} />
        <Select label="Behind each team logo" value={table.logoTile} options={TILES} onChange={(logoTile: Tile) => set({ logoTile })} />
        <Select label="Box behind total points" value={table.totalBox} options={BAR_STYLES} onChange={(totalBox: BarStyle) => set({ totalBox })} />
      </Group>

      <Group title="Header">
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
      </Group>

      <Group title="Columns">
        <p className="hint">Use the arrows to change the order. Drag the lines on the poster to change widths.</p>
        <ul className="columns">
          {[...shown, ...table.order.filter(k => !table.columns[k].visible)].map(k => {
            const c = table.columns[k];
            const at = shown.indexOf(k);
            const must = k === 'rank' || k === 'team' || k === 'total';
            return (
              <li key={k}>
                <div className="column-row">
                  <Check label={COLUMN_NAMES[k]} checked={c.visible} disabled={must} onChange={visible => setColumn(k, { visible })} />
                  <button type="button" className="icon" disabled={at < 1} aria-label={`Move ${COLUMN_NAMES[k]} left`} onClick={() => onChange(moveColumn(table, k, -1))}><ArrowUp size={15} /></button>
                  <button type="button" className="icon" disabled={at < 0 || at === shown.length - 1} aria-label={`Move ${COLUMN_NAMES[k]} right`} onClick={() => onChange(moveColumn(table, k, 1))}><ArrowDown size={15} /></button>
                </div>
                {c.visible && (
                  <div className="column-row sub">
                    {k !== 'logo' && <input aria-label={`${COLUMN_NAMES[k]} heading`} maxLength={18} value={c.label} placeholder="Heading" onChange={e => setColumn(k, { label: e.target.value })} />}
                    {k !== 'logo' && <select aria-label={`${COLUMN_NAMES[k]} alignment`} value={c.align} onChange={e => setColumn(k, { align: e.target.value as Align })}>{Object.entries(ALIGN).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>}
                    <Check label="Coloured" checked={c.tint} onChange={tint => setColumn(k, { tint })} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Group>
    </>
  );
}
