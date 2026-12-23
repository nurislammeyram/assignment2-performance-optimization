import { memo } from 'react';
import type { SortKey, SortState } from '../types';
import { useRenderCount } from '../perf/instrumentation';

const COLUMNS: { key: SortKey | null; label: string; numeric?: boolean }[] = [
  { key: 'id', label: 'ID' },
  { key: 'lastName', label: 'Name' },
  { key: 'department', label: 'Department' },
  { key: 'position', label: 'Position' },
  { key: 'city', label: 'City' },
  { key: 'salary', label: 'Salary', numeric: true },
  { key: null, label: 'vs dept', numeric: true },
  { key: 'hireDate', label: 'Hired' },
  { key: 'performance', label: 'Rating' },
];

interface TableHeaderProps {
  sort: SortState;
  onSort: (key: SortKey) => void;
  allSelected: boolean;
  onToggleAll: () => void;
}

function TableHeader({ sort, onSort, allSelected, onToggleAll }: TableHeaderProps) {
  useRenderCount('TableHeader');
  return (
    <div role="row" className="grid-row table-head">
      <div role="columnheader">
        <input type="checkbox" checked={allSelected} onChange={onToggleAll} aria-label="Select all visible" />
      </div>
      {COLUMNS.map((c) => (
        <div role="columnheader" key={c.label} className={c.numeric ? 'num' : undefined}>
          {c.key ? (
            <button onClick={() => onSort(c.key!)} data-sort={c.key}>
              {c.label}
              {sort.key === c.key ? (sort.direction === 'asc' ? ' ↑' : ' ↓') : ''}
            </button>
          ) : (
            c.label
          )}
        </div>
      ))}
    </div>
  );
}

export default memo(TableHeader);
