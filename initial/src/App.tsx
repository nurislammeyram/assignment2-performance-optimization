import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import type { SortState } from './types';
import { generateEmployees } from './data/generateEmployees';
import { useRenderCount } from './perf/instrumentation';
import Layout from './components/Layout';
// ❌ P7: every page (and its heavy dependencies: recharts, jsPDF, lodash) is imported eagerly
// and ends up in one big JavaScript bundle that must be downloaded and parsed before first paint.
import EmployeesPage from './pages/EmployeesPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ReportsPage from './pages/ReportsPage';

export default function App() {
  useRenderCount('App');

  // ❌ P4: generateEmployees() is evaluated on every App render (the result is thrown away after the
  // first one) because a value instead of a lazy initializer function is passed to useState.
  const [employees, setEmployees] = useState(generateEmployees());

  // ❌ P1: a live clock stored in the root component – the entire tree re-renders every second.
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // ❌ P3: all UI state is held at the very top, so typing a single character re-renders everything.
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All');
  const [sort, setSort] = useState<SortState>({ key: 'lastName', direction: 'asc' });
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const raiseSalary = (ids: number[]) => {
    setEmployees(employees.map((e) => (ids.includes(e.id) ? { ...e, salary: Math.round(e.salary * 1.05) } : e)));
  };

  return (
    <BrowserRouter>
      <Layout now={now} total={employees.length}>
        <Routes>
          <Route
            path="/"
            element={
              <EmployeesPage
                employees={employees}
                search={search}
                setSearch={setSearch}
                department={department}
                setDepartment={setDepartment}
                sort={sort}
                setSort={setSort}
                selectedIds={selectedIds}
                setSelectedIds={setSelectedIds}
                onRaise={raiseSalary}
              />
            }
          />
          <Route path="/analytics" element={<AnalyticsPage employees={employees} />} />
          <Route path="/reports" element={<ReportsPage employees={employees} />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
