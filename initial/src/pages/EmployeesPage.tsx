import { useState } from 'react';
import type { Employee, SortKey, SortState } from '../types';
import { computeDepartmentAverages, computeStats, filterEmployees, sortEmployees } from '../utils/employees';
import { useRenderCount } from '../perf/instrumentation';
import StatsPanel from '../components/StatsPanel';
import Toolbar from '../components/Toolbar';
import EmployeeTable from '../components/EmployeeTable';
import EmployeeDetailsModal from '../components/EmployeeDetailsModal'; // ❌ P7: eagerly imported (pulls recharts)

interface EmployeesPageProps {
  employees: Employee[];
  search: string;
  setSearch: (value: string) => void;
  department: string;
  setDepartment: (value: string) => void;
  sort: SortState;
  setSort: (sort: SortState) => void;
  selectedIds: number[];
  setSelectedIds: (ids: number[]) => void;
  onRaise: (ids: number[]) => void;
}

export default function EmployeesPage(props: EmployeesPageProps) {
  useRenderCount('EmployeesPage');
  const [openEmployee, setOpenEmployee] = useState<Employee | null>(null);

  // ❌ P4: all derived data is recomputed on EVERY render (every keystroke, every clock tick,
  // every checkbox click, opening the modal…) – filter + sort of 10,000 items + aggregates.
  const filtered = filterEmployees(props.employees, props.search, props.department);
  const rows = sortEmployees(filtered, props.sort);
  const stats = computeStats(filtered);
  const departmentAverages = computeDepartmentAverages(props.employees);

  return (
    <>
      <h1>Employees</h1>
      <p className="subtitle">Search, sort and manage the company directory.</p>
      <StatsPanel stats={stats} />
      <Toolbar
        search={props.search}
        onSearchChange={(v) => props.setSearch(v)}
        department={props.department}
        onDepartmentChange={(v) => props.setDepartment(v)}
        resultCount={rows.length}
        selectedCount={props.selectedIds.length}
        onRaise={() => props.onRaise(props.selectedIds)}
        onClearSelection={() => props.setSelectedIds([])}
      />
      <EmployeeTable
        rows={rows}
        sort={props.sort}
        onSort={(key: SortKey) =>
          props.setSort({
            key,
            direction: props.sort.key === key && props.sort.direction === 'asc' ? 'desc' : 'asc',
          })
        }
        selectedIds={props.selectedIds}
        onToggle={(id) =>
          props.setSelectedIds(
            props.selectedIds.includes(id) ? props.selectedIds.filter((x) => x !== id) : [...props.selectedIds, id],
          )
        }
        onToggleAll={() => {
          const allSelected = rows.every((r) => props.selectedIds.includes(r.id));
          props.setSelectedIds(allSelected ? [] : rows.map((r) => r.id));
        }}
        departmentAverages={departmentAverages}
        onOpen={(employee) => setOpenEmployee(employee)}
      />
      {openEmployee && <EmployeeDetailsModal employee={openEmployee} onClose={() => setOpenEmployee(null)} />}
    </>
  );
}
