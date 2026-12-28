/**
 * OOPS 3: INHERITANCE
 *
 * TASK
 * An HR tool computes monthly pay for staff. Model the staff with inheritance.
 *
 * CLASSES
 * - Employee: has name and id (neither may change after construction) and a base salary
 *   in paise. It can compute calculateMonthlyPay(): number and describe itself as a string
 *   like "Asha (E101): 85000000 paise".
 * - Developer extends Employee: pay = base salary + a fixed monthly allowance supplied at
 *   construction.
 * - Manager extends Employee: pay = base salary + (bonus-per-report x number of direct
 *   reports). A manager can addReport(employee). A manager can't be their own report.
 *
 * CONSTRAINTS
 * 1. The base owns its rules. Validating name, id and salary (a non-negative safe integer)
 *    happens ONCE, in Employee. Subclasses validate only their own fields.
 * 2. baseSalary is private in Employee. Subclasses must compute pay via
 *    super.calculateMonthlyPay(), not by reading the salary themselves.
 * 3. Use the `override` keyword. If you use `protected` anywhere, justify it. Default: none.
 * 4. describe() lives ONLY in Employee and must produce the right pay for every subclass
 *    without being overridden.
 * 5. Choose whether Employee is abstract or concrete, and justify it.
 * 6. A manager's list of reports must not be mutable from outside.
 *
 * DEMO
 * - One developer and one manager (two reports, one of them the developer), put in an
 *   Employee[] and print describe() for each.
 * - A line that fails to compile (// @ts-expect-error) showing a subclass cannot touch
 *   baseSalary directly.
 * - Show the self-report rule failing.
 *
 * SUBMIT: code, demo output, 1-2 lines on design choices (abstract vs concrete Employee,
 * AND name one kind of worker you would NOT model as a subclass of Employee, with the reason).
 *
 * FOLLOW-UP IMPLEMENTED BELOW
 * Instead of requiring each subclass to call super.calculateMonthlyPay(), Employee
 * owns the pay calculation and delegates only the extra pay to a protected hook.
 */

// --- Implementation ---

function assertNonNegativeSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer`);
  }
}

function safeAdd(a: number, b: number, label: string): number {
  const sum = a + b;
  if (!Number.isSafeInteger(sum)) {
    throw new Error(`${label} exceeds safe integer limit`);
  }
  return sum;
}

function safeMultiply(a: number, b: number, label: string): number {
  const product = a * b;
  if (!Number.isSafeInteger(product)) {
    throw new Error(`${label} exceeds safe integer limit`);
  }
  return product;
}

class Employee {
  private readonly name: string;
  readonly id: string;
  private readonly salaryInPaise: number;

  constructor(name: string, id: string, salaryInPaise: number) {
    if (!name.trim()) {
      throw new Error("Name cannot be empty");
    }
    if (!id.trim()) {
      throw new Error("Id cannot be empty");
    }
    assertNonNegativeSafeInteger(salaryInPaise, "Salary");
    this.name = name;
    this.id = id;
    this.salaryInPaise = salaryInPaise;
  }

  // Template Method: subclasses override calculateAdditionalPay() and cannot forget base salary.
  calculateMonthlyPay(): number {
    return safeAdd(this.salaryInPaise, this.calculateAdditionalPay(), "Monthly pay");
  }

  protected calculateAdditionalPay(): number {
    return 0;
  }

  hasTransitiveReport(_targetId: string, _visited: Set<string> = new Set()): boolean {
    return false;
  }

  describe(): string {
    return `${this.name} (${this.id}): ${this.calculateMonthlyPay()} paise`;
  }
}

class Developer extends Employee {
  private readonly monthlyAllowance: number;

  constructor(name: string, id: string, salaryInPaise: number, monthlyAllowance: number) {
    assertNonNegativeSafeInteger(monthlyAllowance, "monthlyAllowance");
    super(name, id, salaryInPaise);
    this.monthlyAllowance = monthlyAllowance;
  }

  protected override calculateAdditionalPay(): number {
    return this.monthlyAllowance;
  }
}

class Manager extends Employee {
  private readonly bonusPerReport: number;
  private readonly reports: Map<string, Employee> = new Map();

  constructor(name: string, id: string, salaryInPaise: number, bonusPerReport: number) {
    assertNonNegativeSafeInteger(bonusPerReport, "bonusPerReport");
    super(name, id, salaryInPaise);
    this.bonusPerReport = bonusPerReport;
  }

  protected override calculateAdditionalPay(): number {
    return safeMultiply(this.reports.size, this.bonusPerReport, "Manager bonus");
  }

  addReport(employee: Employee): void {
    if (employee.id === this.id) {
      throw new Error("A manager cannot be their own report");
    }
    if (this.reports.has(employee.id)) {
      throw new Error("Employee is already a report");
    }
    if (employee.hasTransitiveReport(this.id)) {
      throw new Error("Circular reporting is not allowed");
    }
    this.reports.set(employee.id, employee);
  }

  override hasTransitiveReport(targetId: string, visited: Set<string> = new Set()): boolean {
    if (visited.has(this.id)) return false;
    visited.add(this.id);

    for (const report of this.reports.values()) {
      if (report.id === targetId || report.hasTransitiveReport(targetId, visited)) {
        return true;
      }
    }
    return false;
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertThrows(fn: () => unknown, messageIncludes: string, label: string): void {
  try {
    fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    assert(msg.includes(messageIncludes), `${label}: expected "${messageIncludes}", got "${msg}"`);
    return;
  }
  throw new Error(`Assertion failed: expected "${label}" to throw`);
}

function main(): void {
  const dev1 = new Developer("Mayur", "123XYZ", 120000, 12000);
  const dev2 = new Developer("Pooja", "QWE678", 460000, 12000);
  const manager1 = new Manager("Manasa", "ASD123", 240000, 3000);

  manager1.addReport(dev1);
  manager1.addReport(dev2);

  const employees: Employee[] = [dev1, dev2, manager1];
  for (const employee of employees) {
    console.log(employee.describe());
  }

  assert(dev1.calculateMonthlyPay() === 132000, "dev1 pay should be 132000");
  assert(dev2.calculateMonthlyPay() === 472000, "dev2 pay should be 472000");
  assert(manager1.calculateMonthlyPay() === 246000, "manager1 pay should be 246000");

  // Self-report & identity-collision rejection
  assertThrows(() => manager1.addReport(manager1), "own report", "Self-report");
  const duplicateIdImpostor = new Developer("Clone", "ASD123", 100000, 0);
  assertThrows(() => manager1.addReport(duplicateIdImpostor), "own report", "Same-id impostor");

  // Duplicate direct report
  assertThrows(() => manager1.addReport(dev1), "already a report", "Duplicate report");

  // 2-node and 3-node cycle detection without instanceof
  const mgrA = new Manager("A", "M-A", 100000, 1000);
  const mgrB = new Manager("B", "M-B", 100000, 1000);
  const mgrC = new Manager("C", "M-C", 100000, 1000);
  mgrA.addReport(mgrB);
  assertThrows(() => mgrB.addReport(mgrA), "Circular reporting", "2-node cycle");
  mgrB.addReport(mgrC);
  assertThrows(() => mgrC.addReport(mgrA), "Circular reporting", "3-node cycle A->B->C->A");

  // Overflow protection
  const hugeDev = new Developer("Rich", "RICH1", Number.MAX_SAFE_INTEGER, 1);
  assertThrows(() => hugeDev.calculateMonthlyPay(), "safe integer limit", "Pay overflow");

  console.log("PASS");
}

main();

export {};

/*
Expected output:
Mayur (123XYZ): 132000 paise
Pooja (QWE678): 472000 paise
Manasa (ASD123): 246000 paise
PASS
*/
