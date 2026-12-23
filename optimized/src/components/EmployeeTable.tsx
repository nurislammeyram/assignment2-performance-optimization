import { memo, useEffect, useMemo } from 'react';
import { List, type RowComponentProps } from 'react-window';
import type { Employee, SortKey, SortState } from '../types';
import { markOnce, useRenderCount } from '../perf/instrumentation';
import EmployeeRow from './EmployeeRow';
import TableHeader from './TableHeader';

const ROW_HEIGHT = 52; // must match --row-height in CSS
const VIEWPORT_HEIGHT = 508; // 560px table minus the header row (same visible area as the initial version)

interface RowData {
  rows: Employee[];
  selectedIds: ReadonlySet<number>;
  departmentAverages: Record<string, number>;
  onToggle: (id: number) => void;
  onOpen: (employee: Employee) => void;
}

/**
 * Row renderer used by react-window. It only positions the row (the `style` object from react-window
 * changes while scrolling); the memoized <EmployeeRow> inside receives stable props, so rows that did
 * not change are skipped even when react-window re-renders this wrapper.
 */
function VirtualRow({ index, style, rows, selectedIds, departmentAverages, onToggle, onOpen }: RowComponentProps<RowData>) {
  const employee = rows[index];
  return (
    <div style={style} role="presentation">
      <EmployeeRow
        employee={employee}
        selected={selectedIds.has(employee.id)}
        departmentAverage={departmentAverages[employee.department]}
        onToggle={onToggle}
        onOpen={onOpen}
      />
    </div>
  );
}

interface EmployeeTableProps extends RowData {
  sort: SortState;
  onSort: (key: SortKey) => void;
  onToggleAll: () => void;
  stale?: boolean;
}

function EmployeeTable({ rows, sort, onSort, selectedIds, onToggle, onToggleAll, departmentAverages, onOpen, stale }: EmployeeTableProps) {
  useRenderCount('EmployeeTable');
  useEffect(() => markOnce('table-mounted'), []);

  // ✅ O(rows) with Set.has instead of O(rows × selected) with Array.includes; memoized.
  const allSelected = useMemo(() => rows.length > 0 && rows.every((r) => selectedIds.has(r.id)), [rows, selectedIds]);

  // ✅ Stable rowProps object: react-window re-renders the visible rows only when one of these changes.
  const rowProps = useMemo<RowData>(
    () => ({ rows, selectedIds, departmentAverages, onToggle, onOpen }),
    [rows, selectedIds, departmentAverages, onToggle, onOpen],
  );

  return (
    <div className={`table${stale ? ' stale' : ''}`} role="table" aria-rowcount={rows.length}>
      <div className="table-hscroll">
        <div className="table-inner">
          <TableHeader sort={sort} onSort={onSort} allSelected={allSelected} onToggleAll={onToggleAll} />
          {rows.length === 0 ? (
            <div className="empty" style={{ height: VIEWPORT_HEIGHT }}>
              No employees match the current filters.
            </div>
          ) : (
            // ✅ Virtualization: only the ~10 visible rows (+ overscan) exist in the DOM instead of 10,000.
            <List
              data-testid="table-scroll"
              rowComponent={VirtualRow}
              rowCount={rows.length}
              rowHeight={ROW_HEIGHT}
              rowProps={rowProps}
              overscanCount={6}
              style={{ height: VIEWPORT_HEIGHT }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(EmployeeTable);
