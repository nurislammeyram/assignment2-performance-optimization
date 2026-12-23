import { memo } from 'react';
import type { DashboardStats } from '../types';
import { formatCurrency, formatNumber } from '../utils/format';
import { useRenderCount } from '../perf/instrumentation';

// ✅ React.memo + memoized `stats` object from the parent => renders only when the filtered set changes.
function StatsPanel({ stats }: { stats: DashboardStats }) {
  useRenderCount('StatsPanel');
  const maxHeadcount = Math.max(1, ...stats.byDepartment.map((d) => d.headcount));
  return (
    <>
      <section className="kpis">
        <div className="card">
          <div className="kpi-label">Employees (filtered)</div>
          <div className="kpi-value">{formatNumber(stats.headcount)}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Average salary</div>
          <div className="kpi-value">{formatCurrency(stats.averageSalary)}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Monthly payroll</div>
          <div className="kpi-value">{formatCurrency(stats.payroll)}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Avg. performance</div>
          <div className="kpi-value">{formatNumber(stats.averagePerformance, 2)} / 5</div>
        </div>
      </section>
      <section className="dept-strip">
        {stats.byDepartment.map((d) => (
          <div className="card" key={d.department}>
            <div className="name">{d.department}</div>
            <div className="value">{formatNumber(d.headcount)}</div>
            <div className="bar">
              <span style={{ width: `${(d.headcount / maxHeadcount) * 100}%` }} />
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

export default memo(StatsPanel);
