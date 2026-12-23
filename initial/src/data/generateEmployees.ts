import { DEPARTMENTS, type Department, type Employee, type EmployeeStatus } from '../types';

export const EMPLOYEE_COUNT = 10_000;

const FIRST_NAMES = [
  'Aigerim', 'Alikhan', 'Anna', 'Arman', 'Aruzhan', 'Asel', 'Bauyrzhan', 'Daniyar', 'Dana', 'Dmitry',
  'Elena', 'Erlan', 'Gulnara', 'Ivan', 'Kamila', 'Madina', 'Maksat', 'Maria', 'Marat', 'Nurlan',
  'Olga', 'Rustam', 'Saule', 'Sergey', 'Timur', 'Togzhan', 'Yerzhan', 'Zarina', 'Alex', 'Emily',
  'James', 'Laura', 'Michael', 'Sofia', 'David', 'Nina', 'Oscar', 'Paula', 'Victor', 'Yasmin',
];

const LAST_NAMES = [
  'Abenov', 'Akhmetov', 'Baimukhanov', 'Dzhaksybekov', 'Ermekov', 'Ivanov', 'Kassymov', 'Kim', 'Kuznetsov',
  'Mukhamedov', 'Nurlanov', 'Omarov', 'Petrov', 'Sadykov', 'Seitkali', 'Smirnov', 'Suleimenov', 'Tokayev',
  'Utepov', 'Zhakupov', 'Anderson', 'Brown', 'Clark', 'Davis', 'Evans', 'Garcia', 'Harris', 'Johnson',
  'Lee', 'Martin', 'Miller', 'Nelson', 'Parker', 'Robinson', 'Scott', 'Taylor', 'Turner', 'Walker',
  'White', 'Young',
];

const CITIES = ['Almaty', 'Astana', 'Shymkent', 'Karaganda', 'Aktobe', 'Atyrau', 'Pavlodar', 'Taraz', 'Remote'];

const POSITIONS: Record<Department, string[]> = {
  Engineering: ['Junior Developer', 'Developer', 'Senior Developer', 'Tech Lead', 'Engineering Manager'],
  Sales: ['Sales Associate', 'Account Executive', 'Senior AE', 'Sales Manager', 'Head of Sales'],
  Marketing: ['Marketing Assistant', 'Content Manager', 'SEO Specialist', 'Marketing Manager', 'CMO'],
  Finance: ['Accountant', 'Financial Analyst', 'Senior Analyst', 'Controller', 'CFO'],
  HR: ['HR Assistant', 'Recruiter', 'HR Business Partner', 'HR Manager', 'Head of People'],
  Support: ['Support Agent', 'Support Specialist', 'Support Engineer', 'Support Lead', 'Support Manager'],
  Operations: ['Operations Assistant', 'Coordinator', 'Operations Analyst', 'Operations Manager', 'COO'],
  Legal: ['Paralegal', 'Legal Counsel', 'Senior Counsel', 'Compliance Manager', 'General Counsel'],
};

const BASE_SALARY: Record<Department, number> = {
  Engineering: 2400,
  Sales: 1700,
  Marketing: 1600,
  Finance: 2000,
  HR: 1400,
  Support: 1200,
  Operations: 1500,
  Legal: 2200,
};

const STATUSES: EmployeeStatus[] = ['Active', 'Active', 'Active', 'Active', 'Active', 'Active', 'On leave', 'Probation'];

/** Small deterministic PRNG (mulberry32) so that every run produces exactly the same dataset. */
function createRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a deterministic list of employees.
 * The generator is intentionally not trivial (string building, date math),
 * which makes calling it repeatedly a visible cost in the profiler.
 */
export function generateEmployees(count: number = EMPLOYEE_COUNT, seed = 42): Employee[] {
  const random = createRandom(seed);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const start = Date.UTC(2010, 0, 1);
  const end = Date.UTC(2026, 11, 1);

  const employees: Employee[] = [];
  for (let i = 0; i < count; i++) {
    const firstName = pick(FIRST_NAMES);
    const lastName = pick(LAST_NAMES);
    const department = pick(DEPARTMENTS);
    const level = Math.min(4, Math.floor(random() ** 1.8 * 5));
    const salary = Math.round((BASE_SALARY[department] * (1 + level * 0.45) * (0.85 + random() * 0.3)) / 10) * 10;
    const hireDate = new Date(start + random() * (end - start)).toISOString().slice(0, 10);

    employees.push({
      id: i + 1,
      firstName,
      lastName,
      email: `${firstName}.${lastName}${i + 1}@company.kz`.toLowerCase(),
      department,
      position: POSITIONS[department][level],
      city: pick(CITIES),
      salary,
      hireDate,
      performance: Math.round((1 + random() * 4) * 10) / 10,
      status: pick(STATUSES),
    });
  }
  return employees;
}
