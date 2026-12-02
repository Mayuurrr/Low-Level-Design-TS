class Employee {
  private readonly name: string;
  readonly id: string;
  private readonly salaryInPaise: number;

  constructor(name : string, id : string, salaryInPaise: number) {
    if (!name.trim()) {
      throw new Error("Name cannot be empty");
    }
    if (!id.trim()) {
      throw new Error("Id cannot be empty");
    }
    if (!Number.isSafeInteger(salaryInPaise) || salaryInPaise < 0) {
      throw new Error("Salary must be a non-negative integer");
    }
    this.name = name;
    this.id = id;
    this.salaryInPaise = salaryInPaise;
  }

  calculateMonthlyPay(): number {
    return this.salaryInPaise;
  }

  describe() : string {
    return `${this.name} (${this.id}): ${this.calculateMonthlyPay()} paise`;
  }
}

class Developer extends Employee {
  private readonly monthlyAllowance: number;
  constructor(name : string, id : string, salaryInPaise: number, monthlyAllowance : number) {
    if (!Number.isSafeInteger(monthlyAllowance) || monthlyAllowance < 0) {
      throw new Error("monthlyAllowance must be a non-negative integer");
    }
    super(name, id, salaryInPaise);
    this.monthlyAllowance = monthlyAllowance;
  }
  override calculateMonthlyPay(): number {
    return super.calculateMonthlyPay() + this.monthlyAllowance;
  }
}

class Manager extends Employee {
  private readonly bonusPerReport : number;
  private readonly reports: Map<string, Employee> = new Map();
  constructor(name : string, id : string, salaryInPaise: number, bonusPerReport : number) {
    if (!Number.isSafeInteger(bonusPerReport) || bonusPerReport < 0) {
      throw new Error("bonusPerReport must be a non-negative integer");
    }
    super(name, id, salaryInPaise);
    this.bonusPerReport = bonusPerReport;
  }
  override calculateMonthlyPay(): number {
    return super.calculateMonthlyPay() + this.reports.size * this.bonusPerReport;
  }
  addReport(employee : Employee) : void {
    if (employee === this) {
      throw new Error("A manager cannot be their own report");
    }
    if (this.reports.has(employee.id)) {
      throw new Error("Employee is already a report");
    }
    if (employee instanceof Manager && employee.hasReport(this.id)) {
      throw new Error("Circular reporting is not allowed");
    }
    this.reports.set(employee.id, employee);
  }
  hasReport(employeeId: string): boolean {
    return this.reports.has(employeeId);
  }
}

const dev1 = new Developer("Mayur", "123XYZ", 120000, 12000);
const dev2 = new Developer("Pooja", "QWE678", 460000, 12000);

const manager1 = new Manager("Manasa", "ASD123", 240000, 3000);

manager1.addReport(dev1);
manager1.addReport(dev2);

const employees: Employee[] = [dev1, dev2, manager1];

for (const employee of employees) {
  console.log(employee.describe());
}

// @ts-expect-error
console.log(manager1.salaryInPaise);

try {
  manager1.addReport(manager1);
} catch (error) {
  console.log((error as Error).message);
}