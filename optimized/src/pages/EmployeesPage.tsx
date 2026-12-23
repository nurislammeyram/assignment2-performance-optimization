import { lazy, Suspense, useCallback, useDeferredValue, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import type { Employee, SortKey, SortState } from '../types';
import { computeDepartmentAverages, computeStats, createSearchIndex, filterEmployees, sortEmployees } from '../utils/employees';
import { useRenderCount } from '../perf/instrumentation';
import StatsPanel from '../components/StatsPanel';
import Toolbar from '../components/Toolbar';
import EmployeeTable from '../components/EmployeeTable';

// ✅ Component-level code splitting: the modal (and recharts, which it uses) is downloaded only
// the first time a user opens an employee.
const EmployeeDetailsModal = lazy(() => import('../components/EmployeeDetailsModal'));

interface EmployeesPageProps {
  employees: Employee[];
  search: string;
  setSearch: (value: string) => void;
  department: string;
  setDepartment: (value: string) => void;
  sort: SortState;
  setSort: Dispatch<SetStateAction<SortState>>;
  selectedIds: ReadonlySet<number>;
  setSelectedIds: Dispatch<SetStateAction<ReadonlySet<number>>>;
  onToggle: (id: number) => void;
  onRaise: (ids: ReadonlySet<number>) => void;
}

export default function EmployeesPage({
  employees,
  search,
  setSearch,
  department,
  setDepartment,
  sort,
  setSort,
  selectedIds,
  setSelectedIds,
  onToggle,
  onRaise,
}: EmployeesPageProps) {
  useRenderCount('EmployeesPage');
  const [openEmployee, setOpenEmployee] = useState<Employee | null>(null);

  // ✅ useDeferredValue: the input updates immediately (urgent render), while filtering/sorting
  // 10,000 rows happens in a lower-priority render that React can interrupt on the next keystroke.
  const deferredSearch = useDeferredValue(search);

  // ✅ useMemo: each derived value is recomputed only when its own inputs change.
  const searchIndex = useMemo(() => createSearchIndex(employees), [employees]);
  const filtered = useMemo(
    () => filterEmployees(searchIndex, deferredSearch, department),
    [searchIndex, deferredSearch, department],
  );
  const rows = useMemo(() => sortEmployees(filtered, sort), [filtered, sort]);
  const stats = useMemo(() => computeStats(filtered), [filtered]);
  const departmentAverages = useMemo(() => computeDepartmentAverages(employees), [employees]);

  // ✅ useCallback: referentially stable handlers so memoized children (Toolbar, TableHeader,
  // EmployeeRow) are not re-rendered just because the parent rendered.
  const handleSort = useCallback(
    (key: SortKey) =>
      setSort((prev) => ({ key, direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc' })),
    [setSort],
  );
  const handleToggleAll = useCallback(
    () =>
      setSelectedIds((prev) => {
        const allSelected = rows.length > 0 && rows.every((r) => prev.has(r.id));
        return allSelected ? new Set<number>() : new Set(rows.map((r) => r.id));
      }),
    [rows, setSelectedIds],
  );
  const handleRaise = useCallback(() => onRaise(selectedIds), [onRaise, selectedIds]);
  const handleClearSelection = useCallback(() => setSelectedIds(new Set<number>()), [setSelectedIds]);
  const handleOpen = useCallback((employee: Employee) => setOpenEmployee(employee), []);
  const handleClose = useCallback(() => setOpenEmployee(null), []);

  return (
    <>
      <h1>Employees</h1>
      <p className="subtitle">Search, sort and manage the company directory.</p>
      <StatsPanel stats={stats} />
      <Toolbar
        search={search}
        onSearchChange={setSearch}
        department={department}
        onDepartmentChange={setDepartment}
        resultCount={rows.length}
        selectedCount={selectedIds.size}
        onRaise={handleRaise}
        onClearSelection={handleClearSelection}
      />
      <EmployeeTable
        rows={rows}
        sort={sort}
        onSort={handleSort}
        selectedIds={selectedIds}
        onToggle={onToggle}
        onToggleAll={handleToggleAll}
        departmentAverages={departmentAverages}
        onOpen={handleOpen}
        stale={search !== deferredSearch}
      />
      {openEmployee && (
        <Suspense fallback={null}>
          <EmployeeDetailsModal employee={openEmployee} onClose={handleClose} />
        </Suspense>
      )}
    </>
  );
}
