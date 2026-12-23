import { useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Employee } from '../types';
import { formatCurrency, formatDate } from '../utils/format';
import { salaryHistory } from '../utils/employees';
import { useRenderCount } from '../perf/instrumentation';

// ✅ Loaded on demand with React.lazy (see EmployeesPage): recharts is not needed until a row is opened.
export default function EmployeeDetailsModal({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  useRenderCount('EmployeeDetailsModal');
  const history = useMemo(() => salaryHistory(employee), [employee]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Employee details" onClick={(e) => e.stopPropagation()}>
        <h2>
          {employee.firstName} {employee.lastName}
        </h2>
        <div className="subtitle">
          {employee.position} · {employee.department}
        </div>
        <dl>
          <dt>Email</dt>
          <dd>{employee.email}</dd>
          <dt>City</dt>
          <dd>{employee.city}</dd>
          <dt>Salary</dt>
          <dd>{formatCurrency(employee.salary)} / month</dd>
          <dt>Hired</dt>
          <dd>{formatDate(employee.hireDate)}</dd>
          <dt>Rating</dt>
          <dd>{employee.performance.toFixed(1)} / 5</dd>
          <dt>Status</dt>
          <dd>{employee.status}</dd>
        </dl>
        <div style={{ height: 160 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="year" fontSize={11} />
              <YAxis fontSize={11} width={50} />
              <Tooltip />
              <Area type="monotone" dataKey="salary" stroke="#2f5bea" fill="#e8eeff" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <footer>
          <button className="btn" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
