// Inheritance
// What inheritance actually is

// Inheritance lets a class (the subclass) take on the structure and behaviour of another class (the base class) and then extend or specialise it. It gives you two things at once, and keeping them apart is the key to this topic:

// Subtyping (is-a). A Manager can be used anywhere an Employee is expected. This is the part that enables polymorphism, which is our next topic.
// Code reuse. The subclass gets the parent's fields and methods for free.

// Beginners reach for inheritance for reason 2. Good designers use it only when reason 1 is true, and treat 2 as a bonus. If you want reuse but the is-a statement is false ("a Stack is an Array"), inheritance is the wrong tool. Composition is the alternative, and it gets its own topic later.

// How it works in TypeScript
// ts
// class Employee {
//   constructor(readonly name: string) {}
//   describe(): string { return `Employee ${this.name}`; }
// }

// class Manager extends Employee {
//   constructor(name: string, private reports: Employee[] = []) {
//     super(name);              // must come before any use of `this`
//   }
//   override describe(): string {
//     return `${super.describe()} (manages ${this.reports.length})`;
//   }
// }

// The mechanics:

// extends gives single inheritance only. A class has at most one parent.
// super(...) must be called in a subclass constructor before you touch this. The base part of the object is built first.
// super.method() calls the parent's version, so you can extend behaviour instead of rewriting it.
// override marks an intentional override. Turn on noImplicitOverride in tsconfig: if the parent method is later renamed, your override stops compiling instead of silently becoming a brand-new method that nobody calls.
// Access: private members are invisible to the subclass. protected members are visible to it. Public is public.
// abstract class: a base that can't be instantiated and can declare abstract methods that every subclass must implement. Use it when the base is an incomplete concept ("a Shape" has no area until you say which shape).
// Under the hood this is JavaScript's prototype chain. A method lookup walks from the object to its class, then to the parent, and so on. Knowing that explains why super.x() works and why instanceof follows the chain.

// Remember structural typing from Abstraction: in TypeScript, extends is not required for type compatibility. Any object with the right shape is assignable. So the only reason left to use extends is inherited implementation, never just "to satisfy the type".

// Constructor order, and a classic trap

// Construction order is: base constructor body first, then the subclass's field initialisers, then the subclass constructor body. Combine that with an overridable method called from a constructor and you get a bug:

// ts
// class Report {
//   constructor() { this.init(); }          // runs while building the BASE part
//   protected init(): void {}
// }

// class SalesReport extends Report {
//   private title = "Sales";                // not assigned yet when init() runs!
//   protected override init(): void {
//     console.log(this.title);              // undefined
//   }
// }

// The overridden method runs before the subclass's fields exist. Never call an overridable method from a constructor. This is a standard interview question.

// Why inheritance is dangerous

// 1. It's the tightest coupling in OOP.
// The subclass depends on how the parent works internally, not just on what it promises. This is the fragile base class problem. Suppose Base.addAll() happens to call this.add() for each item, and your subclass overrides add() to count items. If a later release of Base changes addAll() to write directly to storage, your count is silently wrong, and you never touched your code.

// 2. It can break encapsulation.
// Remember the invariants from last topic? Here is how inheritance undermines them:

// ts
// class Stack<T> extends Array<T> {
//   push(x: T) { return super.push(x); }
//   pop() { return super.pop(); }
// }

// const s = new Stack<number>();
// s.splice(0, 0, 99);     // inserts at the bottom, which a stack must never allow
// s.sort();               // reorders it

// A stack's invariant is "only touch the top", but by extending Array you inherited about 30 methods that violate it. You can't remove inherited members, so a subclass always exposes the parent's entire public surface. This is the textbook example of "uses inheritance for reuse, but the is-a is false". A Stack should contain an array, not be one.

// 3. Deep hierarchies are hard to reason about.
// To know what D.run() does, you read D, C, B and A, and every override can change the flow. Past two or three levels, it becomes a maintenance cost.

// 4. It is a permanent decision.
// Changing from extends to something else later forces every caller of the subtype to change.

// When inheritance IS the right choice

// Use it when all of these hold:

// The is-a is true and stays true: every Manager is, at all times, an Employee.
// A subclass can honour everything the base promises. It never needs to throw "not supported" or weaken the base's rules. This is the Liskov Substitution Principle, which we'll do properly in SOLID. For now: if a subclass has to break a base rule to exist, it shouldn't extend that base.
// The base is designed to be extended, with its shared rules in one place and the variable parts clear.
// The hierarchy is shallow and stable.

// Otherwise, prefer composition (a topic coming up).

// Design guidance
// Keep shared invariants in the base, and enforce them there once. Subclasses should not re-validate base fields.
// Reuse parent behaviour via super.method(), not by re-reading the parent's data and redoing its calculation. Then a rule change in the base propagates to every subclass for free.
// Default to private in the base. Every protected member is a promise to every future subclass. Open one only when subclasses genuinely need it.
// Don't call overridable methods from constructors.
// Prefer a shallow hierarchy, and make the base abstract if it isn't a complete concept on its own.
// Always use override (with noImplicitOverride on).
// What interviewers poke at
// "When would you choose composition over inheritance? Give me an example where inheritance looked right but wasn't."
// "What happens if you call an overridable method in a constructor?"
// "Explain the fragile base class problem."
// "Stack extends Array: what's wrong with it?"
// "In TypeScript, what is extends giving you that implements doesn't?"
// "Your subclass needs to read the base's private data. What are your options, and what does each cost?"

// 1. When would you choose composition over inheritance? Give an example where inheritance looked right but wasn't.
// Choose composition when you only need another class's functionality, not its identity.

// Example: Stack extends Array looks convenient, but a Stack is not an Array. It only needs an Array internally.

// So, use composition: Stack HAS an Array.
// 2. What happens if you call an overridable method in a constructor?
// The child class's overridden method can execute while the parent constructor is running.

// But the child's properties are not initialized yet, so you might get undefined or unexpected behaviour.

// Rule: Never call overridable methods inside constructors.
// 3. Explain the fragile base class problem.
// It means changing the parent class can unexpectedly break its child classes.

// Example: A parent method changes its behaviour, but a child class depends on its old behaviour.

// Now the child might stop working correctly.
// 4. Stack extends Array: what's wrong with it?
// Stack inherits all Array methods, such as splice(), sort() and reverse().

// These methods allow users to modify elements in ways that break Stack's rules.

// A Stack should only allow adding and removing elements from the top.

// Use composition instead.
// 5. In TypeScript, what is extends giving you that implements doesn't?
// - extends: Inherits the parent's actual implementation (methods and properties).
// - implements: Only checks whether a class follows a particular interface's structure. It doesn't provide implementation.
// Example:
// class Animal {
//   eat() {
//     console.log("Eating");
//   }
// }

// class Dog extends Animal {} // Gets eat() automatically


// interface Animal {
//   eat(): void;
// }

// class Dog implements Animal {
//   eat() {
//     console.log("Eating");
//   }
// }


// 6. Your subclass needs to read the base's private data. What are your options, and what does each cost?
// You have three main options:
// 1. Make it protected: Child can access it directly, but you lose some encapsulation because subclasses can now access it.
// 2. Create a public/protected getter: Child reads the data through a method. Better encapsulation, but adds a method to maintain.
// 3. Keep it private and provide a method: Parent exposes only the information or operation the child needs. Best control over encapsulation.

// Remember: Prefer keeping data private and exposing only what the child actually needs.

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
      throw new Error("Salary must be a positive integer");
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
      throw new Error("monthlyAllowance must be a positive integer");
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
      throw new Error("bonusPerReport must be a non-negative safe integer");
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