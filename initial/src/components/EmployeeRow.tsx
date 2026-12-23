import type { Employee } from '../types';
import { formatCurrency, formatDate } from '../utils/format';
import { useRenderCount } from '../perf/instrumentation';
import PerformanceBar from './PerformanceBar';

interface EmployeeRowProps {
  employee: Employee;
  selected: boolean;
  departmentAverage: number;
  onToggle: () => void;
  onOpen: () => void;
}

// ❌ P5: not wrapped in React.memo, and the parent passes new inline callbacks on every render,
// so every one of the 10,000 rows re-renders whenever anything in the app changes.
export default function EmployeeRow({ employee, selected, departmentAverage, onToggle, onOpen }: EmployeeRowProps) {
  useRenderCount('EmployeeRow');
  const diff = ((employee.salary - departmentAverage) / departmentAverage) * 100;

  return (
    <div role="row" className={`grid-row body-row${selected ? ' selected' : ''}`} onClick={onOpen} data-testid="employee-row">
      <div role="cell" onClick={(e) => e.stopPropagation()}>
        <input type="checkbox" checked={selected} onChange={onToggle} aria-label={`Select ${employee.firstName} ${employee.lastName}`} />
      </div>
      <div role="cell">{employee.id}</div>
      <div role="cell" className="name-cell">
        <span>
          {employee.firstName} {employee.lastName}
        </span>
        <span className="email">{employee.email}</span>
      </div>
      <div role="cell">
        <span className={`badge badge-${employee.department.toLowerCase()}`}>{employee.department}</span>
      </div>
      <div role="cell">{employee.position}</div>
      <div role="cell">{employee.city}</div>
      <div role="cell" className="num">
        {formatCurrency(employee.salary)}
      </div>
      <div role="cell" className={`num ${diff >= 0 ? 'pos' : 'neg'}`}>
        {diff >= 0 ? '▲' : '▼'} {Math.abs(diff).toFixed(1)}%
      </div>
      <div role="cell">{formatDate(employee.hireDate)}</div>
      <div role="cell">
        <PerformanceBar value={employee.performance} />
      </div>
    </div>
  );
}
