import { Suspense, useCallback, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import type { SortState } from './types';
import { generateEmployees } from './data/generateEmployees';
import { useRenderCount } from './perf/instrumentation';
import Header from './components/Header';
// The landing route stays in the main bundle on purpose: lazy-loading the page the user lands on
// would only add a request waterfall (main chunk -> page chunk) before the first meaningful paint.
import EmployeesPage from './pages/EmployeesPage';
import { AnalyticsPage, ReportsPage } from './routes';

export default function App() {
  useRenderCount('App');

  // ✅ Lazy initializer: the 10,000 records are generated exactly once, on mount.
  const [employees, setEmployees] = useState(() => generateEmployees());

  // UI state is kept here so that it survives navigation between pages. This is affordable now because
  // every expensive child is memoized and receives stable props (the clock moved into <Clock/>).
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All');
  const [sort, setSort] = useState<SortState>({ key: 'lastName', direction: 'asc' });
  // ✅ Set instead of array: O(1) membership checks for every row.
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<number>>(() => new Set());

  // ✅ Functional state updates => the callbacks never need to change (empty dependency lists).
  const toggleSelected = useCallback(
    (id: number) =>
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    [],
  );

  const raiseSalary = useCallback(
    (ids: ReadonlySet<number>) =>
      setEmployees((prev) => prev.map((e) => (ids.has(e.id) ? { ...e, salary: Math.round(e.salary * 1.05) } : e))),
    [],
  );

  return (
    <BrowserRouter>
      <Header total={employees.length} />
      <main>
        {/* ✅ Suspense shows a lightweight fallback while a lazily loaded route chunk is downloading */}
        <Suspense fallback={<div className="page-loader">Loading page…</div>}>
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
                  onToggle={toggleSelected}
                  onRaise={raiseSalary}
                />
              }
            />
            <Route path="/analytics" element={<AnalyticsPage employees={employees} />} />
            <Route path="/reports" element={<ReportsPage employees={employees} />} />
          </Routes>
        </Suspense>
      </main>
    </BrowserRouter>
  );
}
