import { useEffect } from 'react';
import type { Employee, SortKey, SortState } from '../types';
import { markOnce, useRenderCount } from '../perf/instrumentation';
import EmployeeRow from './EmployeeRow';
import TableHeader from './TableHeader';

interface EmployeeTableProps {
  rows: Employee[];
  sort: SortState;
  onSort: (key: SortKey) => void;
  selectedIds: number[];
  onToggle: (id: number) => void;
  onToggleAll: () => void;
  departmentAverages: Record<string, number>;
  onOpen: (employee: Employee) => void;
}

export default function EmployeeTable({
  rows,
  sort,
  onSort,
  selectedIds,
  onToggle,
  onToggleAll,
  departmentAverages,
  onOpen,
}: EmployeeTableProps) {
  useRenderCount('EmployeeTable');
  useEffect(() => markOnce('table-mounted'), []);

  // ❌ P6: O(rows × selected) – `includes` on an array for every row
  const allSelected = rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  return (
    <div className="table" role="table" aria-rowcount={rows.length}>
      <div className="table-scroll" data-testid="table-scroll">
        <TableHeader sort={sort} onSort={onSort} allSelected={allSelected} onToggleAll={onToggleAll} />
        {rows.length === 0 && <div className="empty">No employees match the current filters.</div>}
        {/* ❌ P2: all rows (up to 10,000 × ~15 DOM nodes) are rendered, no virtualization */}
        {rows.map((employee) => (
          <EmployeeRow
            key={employee.id}
            employee={employee}
            selected={selectedIds.includes(employee.id)}
            departmentAverage={departmentAverages[employee.department]}
            onToggle={() => onToggle(employee.id)}
            onOpen={() => onOpen(employee)}
          />
        ))}
      </div>
    </div>
  );
}
