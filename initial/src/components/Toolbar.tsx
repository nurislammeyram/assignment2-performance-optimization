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

export default function Toolbar(props: ToolbarProps) {
  useRenderCount('Toolbar');
  return (
    <div className="toolbar">
      <input
        type="search"
        placeholder="Search by name, email, position, city…"
        aria-label="Search employees"
        value={props.search}
        onChange={(e) => props.onSearchChange(e.target.value)}
      />
      <select aria-label="Department" value={props.department} onChange={(e) => props.onDepartmentChange(e.target.value)}>
        <option value="All">All departments</option>
        {DEPARTMENTS.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <span className="count">{props.resultCount.toLocaleString('en-US')} results</span>
      <span className="spacer" />
      <span className="count">{props.selectedCount} selected</span>
      <button className="btn" onClick={props.onClearSelection} disabled={props.selectedCount === 0}>
        Clear
      </button>
      <button className="btn btn-primary" onClick={props.onRaise} disabled={props.selectedCount === 0}>
        +5% salary
      </button>
    </div>
  );
}
