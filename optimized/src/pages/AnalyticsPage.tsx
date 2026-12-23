import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Employee } from '../types';
import { computeStats, hiresPerYear, performanceDistribution, statusCounts as countStatuses } from '../utils/employees';
import { markOnce, useRenderCount } from '../perf/instrumentation';
import { useEffect, useMemo } from 'react';

const COLORS = ['#2f5bea', '#17a673', '#e4572e', '#f2a541', '#7b61ff', '#1fb5c4', '#a0785a', '#5c677d'];

export default function AnalyticsPage({ employees }: { employees: Employee[] }) {
  useRenderCount('AnalyticsPage');
  useEffect(() => markOnce('analytics-mounted'), []);

  // ✅ Chart data is memoized: recharts receives the same array references until the data really changes,
  // so charts are not re-computed / re-animated. (This page is a lazily loaded chunk – see routes.ts.)
  const stats = useMemo(() => computeStats(employees), [employees]);
  const hires = useMemo(() => hiresPerYear(employees), [employees]);
  const distribution = useMemo(() => performanceDistribution(employees), [employees]);
  const statusCounts = useMemo(() => countStatuses(employees), [employees]);

  return (
    <>
      <h1>Analytics</h1>
      <p className="subtitle">Workforce overview across {employees.length.toLocaleString('en-US')} employees.</p>
      <div className="charts">
        <div className="card">
          <h2>Average salary by department</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byDepartment}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="department" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v) => Math.round(Number(v))} />
                <Bar dataKey="averageSalary" fill="#2f5bea" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <h2>Headcount by department</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.byDepartment} dataKey="headcount" nameKey="department" outerRadius={100} innerRadius={55}>
                  {stats.byDepartment.map((d, i) => (
                    <Cell key={d.department} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend layout="vertical" align="right" verticalAlign="middle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <h2>Hires per year</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={hires}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="year" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Line type="monotone" dataKey="hires" stroke="#17a673" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <h2>Performance rating distribution</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distribution}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="bucket" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="count" fill="#7b61ff" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <h2>Employment status</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusCounts} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" fontSize={11} />
                <YAxis type="category" dataKey="status" fontSize={11} width={80} />
                <Tooltip />
                <Bar dataKey="count" fill="#f2a541" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  );
}
