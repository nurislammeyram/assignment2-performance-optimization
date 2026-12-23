import _ from 'lodash'; // ❌ P7: default import pulls the whole lodash library into the main bundle
import type { DashboardStats, Department, Employee, SortState } from '../types';

/**
 * ❌ P4: builds and lower-cases a combined string for every employee on every call.
 * Called on every render of the page (no memoization).
 */
export function filterEmployees(employees: Employee[], search: string, department: string): Employee[] {
  const query = search.trim().toLowerCase();
  return employees.filter((e) => {
    if (department !== 'All' && e.department !== department) return false;
    if (!query) return true;
    const haystack = [e.firstName, e.lastName, e.email, e.position, e.city, e.department].join(' ').toLowerCase();
    return haystack.includes(query);
  });
}

/**
 * ❌ P4: the comparator parses dates and uses String.localeCompare (which creates
 * a collator internally) for each of the ~130,000 comparisons needed to sort 10,000 items.
 */
export function sortEmployees(employees: Employee[], sort: SortState): Employee[] {
  const factor = sort.direction === 'asc' ? 1 : -1;
  return [...employees].sort((a, b) => {
    let result: number;
    switch (sort.key) {
      case 'hireDate':
        result = new Date(a.hireDate).getTime() - new Date(b.hireDate).getTime();
        break;
      case 'id':
      case 'salary':
      case 'performance':
        result = a[sort.key] - b[sort.key];
        break;
      default:
        result = String(a[sort.key]).localeCompare(String(b[sort.key]));
    }
    return result * factor || a.id - b.id;
  });
}

export function computeStats(employees: Employee[]): DashboardStats {
  const groups = _.groupBy(employees, 'department');
  const byDepartment = _.sortBy(
    Object.entries(groups).map(([department, list]) => ({
      department: department as Department,
      headcount: list.length,
      averageSalary: _.meanBy(list, 'salary'),
      averagePerformance: _.meanBy(list, 'performance'),
      payroll: _.sumBy(list, 'salary'),
    })),
    'department',
  );
  return {
    headcount: employees.length,
    averageSalary: employees.length ? _.meanBy(employees, 'salary') : 0,
    averagePerformance: employees.length ? _.meanBy(employees, 'performance') : 0,
    payroll: _.sumBy(employees, 'salary'),
    byDepartment,
  };
}

export function computeDepartmentAverages(employees: Employee[]): Record<string, number> {
  return _.mapValues(_.groupBy(employees, 'department'), (list) => _.meanBy(list, 'salary'));
}

export function hiresPerYear(employees: Employee[]): { year: string; hires: number }[] {
  const counts = _.countBy(employees, (e) => e.hireDate.slice(0, 4));
  return _.sortBy(Object.entries(counts), 0).map(([year, hires]) => ({ year, hires }));
}

export function performanceDistribution(employees: Employee[]): { bucket: string; count: number }[] {
  const counts = _.countBy(employees, (e) => Math.min(4, Math.floor(e.performance - 1)));
  return [0, 1, 2, 3, 4].map((b) => ({ bucket: `${b + 1}–${b + 2}`, count: counts[b] ?? 0 }));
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
