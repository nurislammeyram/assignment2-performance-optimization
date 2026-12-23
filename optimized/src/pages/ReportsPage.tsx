import { useCallback, useMemo, useState } from 'react';
import type { Employee } from '../types';
import { computeStats, toCsv, topPerformers as getTopPerformers } from '../utils/employees';
import { formatCurrency, formatNumber } from '../utils/format';
import { useRenderCount } from '../perf/instrumentation';

export default function ReportsPage({ employees }: { employees: Employee[] }) {
  useRenderCount('ReportsPage');
  const stats = useMemo(() => computeStats(employees), [employees]);
  const topPerformers = useMemo(() => getTopPerformers(employees, 10), [employees]);
  const [exporting, setExporting] = useState(false);

  // ✅ jsPDF (~350 KB + html2canvas/dompurify) is loaded with dynamic import() only when the user
  // actually exports a PDF, instead of being part of the initial bundle.
  const exportPdf = useCallback(async () => {
    setExporting(true);
    const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    setExporting(false);
    const doc = new jsPDF();
    doc.text('Department report', 14, 16);
    autoTable(doc, {
      startY: 22,
      head: [['Department', 'Headcount', 'Average salary', 'Avg. rating', 'Payroll']],
      body: stats.byDepartment.map((d) => [
        d.department,
        d.headcount,
        formatCurrency(d.averageSalary),
        d.averagePerformance.toFixed(2),
        formatCurrency(d.payroll),
      ]),
    });
    doc.save('department-report.pdf');
  }, [stats]);

  const exportCsv = useCallback(() => {
    const blob = new Blob([toCsv(employees)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employees.csv';
    a.click();
    URL.revokeObjectURL(url);
  }, [employees]);

  return (
    <>
      <h1>Reports</h1>
      <p className="subtitle">Department summary and exports.</p>
      <div className="reports">
        <div className="report-actions">
          <button className="btn btn-primary" onClick={exportPdf} disabled={exporting}>
            {exporting ? 'Loading PDF module…' : 'Export PDF'}
          </button>
          <button className="btn" onClick={exportCsv}>
            Export CSV ({formatNumber(employees.length)} rows)
          </button>
        </div>
        <div className="card">
          <h2>Department summary</h2>
          <table className="report-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Headcount</th>
                <th>Average salary</th>
                <th>Avg. rating</th>
                <th>Monthly payroll</th>
              </tr>
            </thead>
            <tbody>
              {stats.byDepartment.map((d) => (
                <tr key={d.department}>
                  <td>{d.department}</td>
                  <td>{formatNumber(d.headcount)}</td>
                  <td>{formatCurrency(d.averageSalary)}</td>
                  <td>{d.averagePerformance.toFixed(2)}</td>
                  <td>{formatCurrency(d.payroll)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2>Top 10 performers</h2>
          <table className="report-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Department</th>
                <th>Position</th>
                <th>Rating</th>
                <th>Salary</th>
              </tr>
            </thead>
            <tbody>
              {topPerformers.map((e) => (
                <tr key={e.id}>
                  <td>
                    {e.firstName} {e.lastName}
                  </td>
                  <td>{e.department}</td>
                  <td>{e.position}</td>
                  <td>{e.performance.toFixed(1)}</td>
                  <td>{formatCurrency(e.salary)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
