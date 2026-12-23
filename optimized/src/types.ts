export const DEPARTMENTS = [
  'Engineering',
  'Sales',
  'Marketing',
  'Finance',
  'HR',
  'Support',
  'Operations',
  'Legal',
] as const;

export type Department = (typeof DEPARTMENTS)[number];
export type EmployeeStatus = 'Active' | 'On leave' | 'Probation';

export interface Employee {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  department: Department;
  position: string;
  city: string;
  salary: number;
  /** ISO date string, e.g. "2019-04-12" */
  hireDate: string;
  /** Performance rating 1.0 – 5.0 */
  performance: number;
  status: EmployeeStatus;
}

export type SortKey = 'id' | 'lastName' | 'department' | 'position' | 'city' | 'salary' | 'hireDate' | 'performance';
export type SortDirection = 'asc' | 'desc';

export interface SortState {
  key: SortKey;
  direction: SortDirection;
}

export interface DepartmentStats {
  department: Department;
  headcount: number;
  averageSalary: number;
  averagePerformance: number;
  payroll: number;
}

export interface DashboardStats {
  headcount: number;
  averageSalary: number;
  averagePerformance: number;
  payroll: number;
  byDepartment: DepartmentStats[];
}
