import { memo, type ChangeEvent } from 'react';
import { DEPARTMENTS } from '../types';
import { useRenderCount } from '../perf/instrumentation';

interface ToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  department: string;
  onDepartmentChange: (value: string) => void;
  resultCount: number;
  selectedCount: number;
  onRaise: () => void;
  onClearSelection: () => void;
}

// ✅ React.memo with stable (useCallback / useState setter) callbacks from the parent.
function Toolbar({
  search,
  onSearchChange,
  department,
  onDepartmentChange,
  resultCount,
  selectedCount,
  onRaise,
  onClearSelection,
}: ToolbarProps) {
  useRenderCount('Toolbar');
  return (
    <div className="toolbar">
      <input
        type="search"
        placeholder="Search by name, email, position, city…"
        aria-label="Search employees"
        value={search}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onSearchChange(e.target.value)}
      />
      <select aria-label="Department" value={department} onChange={(e) => onDepartmentChange(e.target.value)}>
        <option value="All">All departments</option>
        {DEPARTMENTS.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <span className="count">{resultCount.toLocaleString('en-US')} results</span>
      <span className="spacer" />
      <span className="count">{selectedCount} selected</span>
      <button className="btn" onClick={onClearSelection} disabled={selectedCount === 0}>
        Clear
      </button>
      <button className="btn btn-primary" onClick={onRaise} disabled={selectedCount === 0}>
        +5% salary
      </button>
    </div>
  );
}

export default memo(Toolbar);
