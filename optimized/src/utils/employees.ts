// ✅ Named imports from the ES-module build of lodash: only the used functions are bundled (tree-shaking).
import { countBy, groupBy, meanBy, orderBy, sortBy, sumBy, take } from 'lodash-es';
import type { DashboardStats, Department, Employee, SortState } from '../types';

export interface SearchEntry {
  employee: Employee;
  /** Pre-built lower-case text of all searchable fields. */
  text: string;
}

/** ✅ Built once per dataset (memoized by the caller) instead of on every keystroke. */
export function createSearchIndex(employees: Employee[]): SearchEntry[] {
  return employees.map((employee) => ({
    employee,
    text: `${employee.firstName} ${employee.lastName} ${employee.email} ${employee.position} ${employee.city} ${employee.department}`.toLowerCase(),
  }));
}

export function filterEmployees(index: SearchEntry[], search: string, department: string): Employee[] {
  const query = search.trim().toLowerCase();
  const result: Employee[] = [];
  for (const entry of index) {
    if (department !== 'All' && entry.employee.department !== department) continue;
    if (query && !entry.text.includes(query)) continue;
    result.push(entry.employee);
  }
  return result;
}

// ✅ One shared collator instead of String.localeCompare (which sets up collation on each call).
const collator = new Intl.Collator('en', { sensitivity: 'base' });

export function sortEmployees(employees: Employee[], sort: SortState): Employee[] {
  const factor = sort.direction === 'asc' ? 1 : -1;
  const key = sort.key;
  let compare: (a: Employee, b: Employee) => number;
  switch (key) {
    case 'id':
    case 'salary':
    case 'performance':
      compare = (a, b) => a[key] - b[key];
      break;
    case 'hireDate':
      // ✅ ISO dates ("2019-04-12") sort correctly as plain strings – no Date parsing per comparison
      compare = (a, b) => (a.hireDate < b.hireDate ? -1 : a.hireDate > b.hireDate ? 1 : 0);
      break;
    default:
      compare = (a, b) => collator.compare(a[key], b[key]);
  }
  return [...employees].sort((a, b) => compare(a, b) * factor || a.id - b.id);
}

export function computeStats(employees: Employee[]): DashboardStats {
  const groups = groupBy(employees, 'department');
  const byDepartment = sortBy(
    Object.entries(groups).map(([department, list]) => ({
      department: department as Department,
      headcount: list.length,
      averageSalary: meanBy(list, 'salary'),
      averagePerformance: meanBy(list, 'performance'),
      payroll: sumBy(list, 'salary'),
    })),
    'department',
  );
  return {
    headcount: employees.length,
    averageSalary: employees.length ? meanBy(employees, 'salary') : 0,
    averagePerformance: employees.length ? meanBy(employees, 'performance') : 0,
    payroll: sumBy(employees, 'salary'),
    byDepartment,
  };
}

export function computeDepartmentAverages(employees: Employee[]): Record<string, number> {
  const totals: Record<string, { sum: number; count: number }> = {};
  for (const e of employees) {
    const t = (totals[e.department] ??= { sum: 0, count: 0 });
    t.sum += e.salary;
    t.count += 1;
  }
  const result: Record<string, number> = {};
  for (const [department, t] of Object.entries(totals)) result[department] = t.sum / t.count;
  return result;
}

export function hiresPerYear(employees: Employee[]): { year: string; hires: number }[] {
  const counts = countBy(employees, (e) => e.hireDate.slice(0, 4));
  return sortBy(Object.entries(counts), 0).map(([year, hires]) => ({ year, hires }));
}

export function performanceDistribution(employees: Employee[]): { bucket: string; count: number }[] {
  const counts = countBy(employees, (e) => Math.min(4, Math.floor(e.performance - 1)));
  return [0, 1, 2, 3, 4].map((b) => ({ bucket: `${b + 1}–${b + 2}`, count: counts[b] ?? 0 }));
}

export function statusCounts(employees: Employee[]): { status: string; count: number }[] {
  return Object.entries(countBy(employees, 'status')).map(([status, count]) => ({ status, count }));
}

export function topPerformers(employees: Employee[], n: number): Employee[] {
  return take(orderBy(employees, ['performance', 'salary'], ['desc', 'desc']), n);
}

export function salaryHistory(employee: Employee): { year: number; salary: number }[] {
  const startYear = Number(employee.hireDate.slice(0, 4));
  const points: { year: number; salary: number }[] = [];
  const years = 2026 - startYear;
  for (let y = startYear; y <= 2026; y++) {
    const progress = years === 0 ? 1 : (y - startYear) / years;
    points.push({ year: y, salary: Math.round(employee.salary * (0.6 + 0.4 * progress)) });
  }
  return points;
}

export function toCsv(employees: Employee[]): string {
  const header = 'id,firstName,lastName,email,department,position,city,salary,hireDate,performance,status';
  const lines = employees.map((e) =>
    [e.id, e.firstName, e.lastName, e.email, e.department, e.position, e.city, e.salary, e.hireDate, e.performance, e.status].join(','),
  );
  return [header, ...lines].join('\n');
}
