import { jsPDF } from 'jspdf'; // ❌ P7: ~350 KB PDF library is part of the initial bundle,
import { autoTable } from 'jspdf-autotable'; //     although it is only needed when the user clicks "Export PDF"
import _ from 'lodash';
import type { Employee } from '../types';
import { computeStats, toCsv } from '../utils/employees';
import { formatCurrency, formatNumber } from '../utils/format';
import { useRenderCount } from '../perf/instrumentation';

export default function ReportsPage({ employees }: { employees: Employee[] }) {
  useRenderCount('ReportsPage');
  const stats = computeStats(employees);
  const topPerformers = _.take(_.orderBy(employees, ['performance', 'salary'], ['desc', 'desc']), 10);

  const exportPdf = () => {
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
  };

  const exportCsv = () => {
    const blob = new Blob([toCsv(employees)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employees.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <h1>Reports</h1>
      <p className="subtitle">Department summary and exports.</p>
      <div className="reports">
        <div className="report-actions">
          <button className="btn btn-primary" onClick={exportPdf}>
            Export PDF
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
