# Object-Oriented Programming (OOP) Notes

## Table of Contents

Imagine ordering dinner in an app. Follow the same order through five design decisions.

| Topic | Question to ask | Food delivery example | Run the example |
| --- | --- | --- | --- |
| [Abstraction](#1-abstraction) | What can I ask for? | Tap **Pay** without knowing how the bank works. | [Abstraction.ts](./Abstraction.ts) |
| [Encapsulation](#2-encapsulation) | Which rule must always hold? | The wallet rejects a payment that exceeds the balance. | [Encapsulation.ts](./Encapsulation.ts) |
| [Inheritance](#3-inheritance) | Can I use the child wherever I use the parent? | An hourly courier can be an employee if the same pay contract applies. | [Inheritance.ts](./Inheritance.ts) |
| [Polymorphism](#4-polymorphism) | What varies behind the same call? | Each coupon calculates its saving differently. | [Polymorphism.ts](./Polymorphism.ts) |
| [Composition vs Inheritance](#5-composition-vs-inheritance) | Which parts can I combine? | A receipt uses a formatter and a delivery channel. | [Composition.ts](./Composition.ts) |

**How the ideas fit together.** Abstraction defines the operation. Encapsulation protects the rules behind it. Polymorphism lets several objects answer the same call. Inheritance and composition are two ways to build those objects.

**Quick revision.** Read the core idea, trace the diagram and try answering the questions aloud. Use the design choices to explain when a simpler solution would work.

---

## 1. Abstraction

### Core idea

**Abstraction gives the caller a small set of operations and explains what each promises.** The implementation handles the details.

**Analogy.** Think of a lift. You choose a floor. The controller decides how to drive the motor and when to open the doors. If the motor changes, the buttons can stay the same.

### How it works

#### See it in [Abstraction.ts](./Abstraction.ts)

The shipping service creates one notification. Each channel knows how to deliver it.

```text
notifyOrderShipped → channel.send(user, notification)
                     ├─ Email  → build HTML and escape the text
                     ├─ SMS    → check the 160-character limit
                     └─ Push   → look up the device token
```

**Quick test.** Add WhatsApp. If the shipping service now needs a WhatsApp-specific branch, ask which detail leaked through the contract.

#### Abstraction vs encapsulation

| | Abstraction | Encapsulation |
| --- | --- | --- |
| Main question | What should a caller know? | How do we keep the object valid? |
| Wallet example | Call `pay(500)` | Check the funds and protect the balance |
| Common mistake | Making the caller choose which internal steps to run | Returning a mutable reference to internal data |

### TypeScript example

**Who knows about file rotation?** Compare these two callers.


```ts
// This caller must understand file rotation.
function recordToFile(logger: { writeToFile(s: string): void; rotateFile(): void }) {
  logger.writeToFile("Started");
  logger.rotateFile();
}

// The destination now handles rotation, buffering or delivery.
interface Logger { info(message: string): void; }
function recordStart(logger: Logger) {
  logger.info("Started");
}
```

### Design choices

A **contract** tells the caller which inputs are valid, what success means and which failures to expect. For example, a notification service should say whether success means “accepted by the provider” or “delivered to the phone”.

- Name the operation by intent, such as `send`. Put SMTP settings and other provider details in the implementation.
- Keep the shared contract small enough for every implementation to honour. A channel-specific branch in the caller is a clue to look for a missing operation.
- Start with a concrete function when it already hides the details well. An interface earns its place when it separates a real dependency or supports alternatives.

#### Interface or abstract class?


| Situation | Pick |
| --- | --- |
| Pure contract, implementations share nothing | `interface` |
| Implementations share real code or state | `abstract class` |
| Need a runtime token (e.g. NestJS DI) | `abstract class` (or an `interface` plus an injection `Symbol`) |
| Mixed capabilities across unrelated classes | `interface` (multiple `implements` allowed) |

TypeScript uses **structural typing**. An object with a compatible public shape can satisfy an interface without declaring `implements`. Writing `implements` puts the compiler check next to the class.

Interfaces disappear at runtime. A dependency injection container needs a runtime token such as a symbol or an abstract class. A class can implement many interfaces and extend one base class.

An abstract class can have a constructor, shared state, implemented methods and abstract methods that concrete subclasses must provide. You cannot directly instantiate it. An interface describes a shape and supplies no implementation. Use a type alias for alternatives such as a union of success and failure results.

### What I Got Wrong the First Time

- **Email formatting.** Both layers added a greeting. Build the message once. The email channel supplies a default for an omitted subject and escapes the HTML.
- **Missing contacts.** Keeping one field per channel made every new channel change `User`. A contacts map and `MissingContactError` make missing data explicit.
- **Long messages.** Truncation can hide important text. The exercise now reports a delivery failure so the caller can choose how to respond.

### Interview Questions & Answers

**1. What makes an abstraction leaky?** A caller needs a detail such as file rotation to use a supposedly generic logger.

**2. When is abstraction premature?** When the extra layer hides no meaningful complexity, variation or difficult dependency. Even one implementation can justify a boundary around a network call.

**3. What is a fat interface?** A contract that forces clients to depend on unrelated operations. Split it by the roles those clients need.

**4. What does abstracting the wrong thing look like?** Grouping email and SMS by how they format text when the caller only cares about sending a notification.

**5. What if one implementation throws “unsupported”?** Check the promise. If every sender must support attachments, a sender that always rejects them breaks it. A separate attachment capability can express the difference.

> **Remember** — Hide delivery details. Keep outcomes and errors visible.

---

## 2. Encapsulation

### Core idea

**Encapsulation puts the data and the rules that protect it together.** An **invariant** is a rule that must hold before and after every public operation.

**Analogy.** An ATM lets you withdraw money. The bank checks your funds and records the withdrawal. You never type in your new balance.

### How it works

```text
Caller ── pay(30) ──▶ Wallet
                        ├─ Check amount and available funds
                        ├─ Prepare the transaction timestamp
                        └─ Update balance and append the debit

Caller ◀── balance and a copy of the history
```

#### Trace a wallet payment

| Action | Balance in paise | Transaction history |
| --- | ---: | --- |
| Open with 100 | 100 | +100 |
| Pay 30 | 70 | +100, −30 |
| Try to pay 90 | 70 | Unchanged |
| Try to top up 10 when the clock fails | 70 | Unchanged |

In [Encapsulation.ts](./Encapsulation.ts), the balance must stay non-negative and equal credits minus debits. Prepare anything that can fail, including the timestamp, before changing the balance.

#### Three ways to break the rule

| Leak | What goes wrong | Better design |
| --- | --- | --- |
| Public balance | A caller assigns −1 | Expose a balance getter |
| Unchecked setter | `setBalance(-1)` still works | Offer `pay` and `topUpWallet` |
| Getter returns the actual history | A caller deletes a transaction | Copy the array and its mutable entries |

### TypeScript example

The same idea applies to an order. Give the caller actions that preserve the rules.

```ts
type OrderStatus = "NEW" | "PAID" | "SHIPPED";

class Order {
  private status: OrderStatus = "NEW";
  private items: string[] = [];

  addItem(item: string): void {
    if (this.status !== "NEW") throw new Error("Cannot modify a placed order");
    this.items.push(item);
  }

  pay(): void {
    if (this.status !== "NEW") throw new Error("Already paid");
    this.status = "PAID";
  }

  ship(): void {
    if (this.status !== "PAID") throw new Error("Must be paid before shipping");
    this.status = "SHIPPED";
  }

  getItems(): readonly string[] { return [...this.items]; } // a copy, typed read-only
}
```

`ship()` checks that payment happened. The caller can ask the order to ship without reproducing that rule.

### Design choices

**Tell, Don't Ask.** Ask the wallet to pay. If each caller reads the balance, checks funds and writes a new balance, every caller has to get the same rule right. A getter is fine when the goal is simply to display the balance.

**Protect both directions.** Copy mutable data you keep from a caller and mutable data you return. A fresh array still shares its elements. A copy of the wallet history takes O(n) time and space for n transactions. For a long history, offer a page of results.

#### TypeScript tools


| Tool | What it does | Catch |
| --- | --- | --- |
| `private` | Blocks access at compile time only | Erased at runtime. `obj["field"]` and `as any` bypass it, and plain JS can read it |
| `#field` (ES private) | Truly private at runtime | Only code in the declaring class can access that private name |
| `protected` | Visible to subclasses | Widens the surface you must keep stable, so use it deliberately |
| `readonly` | The reference can't be reassigned after construction | Shallow. `readonly items: string[]` still allows `items.push(...)` |
| `ReadonlyArray<T>` / `readonly T[]` | Blocks mutating methods at the type level | Compile-time only, and the underlying array is still mutable if you returned the real one |
| `Object.freeze` | Prevents changes to an object's own properties at runtime | Shallow. Nested objects may still change |

### What I Got Wrong the First Time

- **Shallow copies.** Copying the array still shares the `Date` objects. Change a returned timestamp, then read the history again to make sure the original survived.
- **Missing opening credit.** Include the opening balance in the history or the numbers never reconcile.
- **Incomplete checks.** Reject fractions, `NaN`, overflow and overdrafts. Test a failing dependency as well as invalid input.
- **Serialization.** `toJSON()` controls which fields appear in the public representation.

### Interview Questions & Answers

**1. Is a private array safe if a getter returns it?** The caller can still mutate it. Return a snapshot.

**2. When does `#` matter?** Use it for runtime privacy. TypeScript's `private` still allows access through a string key.

**3. Does `readonly` make an object immutable?** It protects the property assignment. With `readonly items: string[]`, `items.push("tea")` still works.

**4. Do getters and setters guarantee encapsulation?** Only if they preserve the rules. A setter that accepts any balance bypasses the payment policy.

**5. Where do you validate?** The constructor checks the initial state. Every operation checks its inputs and keeps the object valid on failure.

> **Remember** — Ask what must stay true even when an operation fails.

---

## 3. Inheritance

### Core idea

**Inheritance lets a subclass reuse and specialise a base class.** Use it when a caller can safely treat the child as the parent.

**Analogy.** Payroll can ask a manager and a developer for monthly pay. Both receive a base salary. The extra pay differs. A freelance vendor paid per invoice may need a separate contract.

### How it works

#### Trace [Inheritance.ts](./Inheritance.ts)

```text
employee.describe()
  └─ calculateMonthlyPay() = base salary + calculateAdditionalPay()
                                           ├─ Employee  → 0
                                           ├─ Developer → allowance
                                           └─ Manager   → reports × bonus
```

The base class owns validation and addition. Each subclass overrides one small **hook**, the step that varies. This is **Template Method**. Here `Employee` is concrete because a base-salary-only employee has a complete pay rule.


```text
                     Employee
                        ▲
                   is a │
             ┌──────────┴──────────┐
         Developer              Manager ── has reports ──▶ Employee
```

The upward arrow means **inheritance**. The horizontal relationship is an **association**. Reporting to a manager does not turn someone into a subclass of that manager.

### TypeScript example

**Constructor order trap.** Predict the output before reading the comment.


```ts
class Report {
  constructor() { this.init(); }          // runs while building the BASE part
  protected init(): void {}
}

class SalesReport extends Report {
  private title = "Sales";                // not assigned yet when init() runs!
  protected override init(): void {
    console.log(this.title);              // undefined
  }
}

new SalesReport();
```

The base constructor runs before the derived fields initialise. Call overridable behaviour after construction.



```text
new SalesReport()
  ├─ Initialise base fields and run the Report constructor
  │    └─ this.init() reaches SalesReport.init() too early
  ├─ Initialise derived fields, including title
  └─ Run the rest of the derived constructor
```

### Design choices

Inheritance gives you both **subtyping** (a child can stand in for the parent) and **code reuse**. Check the first claim with [LSP](../SOLID/NOTES.md#3-liskov-substitution-principle-lsp). If a behaviour changes independently, consider [composition](#5-composition-vs-inheritance). A promotion from developer to manager, for example, may be easier to model as a change of role.

#### TypeScript mechanics


- `extends` inherits implementation. `implements` checks a contract.
- `super(...)` runs the parent constructor. Call it before using `this` in a derived constructor.
- `super.method()` calls the parent's implementation. `this.method()` can reach an override.
- `protected` lets subclasses use a member. Keep data private when a small hook will do.
- `override` catches a renamed base method. TypeScript still lets a subclass override the public template method. A hook expresses the design, but cannot enforce a final method.
- A class with private or protected members has extra compatibility rules. Matching its public shape alone may be insufficient.


- A class can extend one base class. A parent can have several children (hierarchical inheritance), and a child can itself be extended (multilevel inheritance). Deep chains make it harder to follow an override.
- JavaScript looks up shared methods through the prototype chain. `instanceof` checks for a constructor's prototype in that chain. Implementing a TypeScript interface creates no runtime link.

#### When inheritance goes wrong


A stack promises access through its top. Extending `Array` gives callers `splice`, `sort` and `reverse`. A stack can [hold an array instead](#5-composition-vs-inheritance).

A second trap is the **fragile base class**. If your override depends on which methods the parent calls internally, a parent refactor can silently change your result. See the counting example below.

### What I Got Wrong the First Time

- **Indirect cycles.** Checking only direct reports misses a chain like A → B → C → A. Walk the reporting tree.
- **Identity.** Two objects can represent the same employee. Compare IDs when rejecting self-reporting and duplicate reports.
- **Overflow.** Valid salaries and allowances can still add up to an unsafe integer. Check the result too.

### Interview Questions & Answers

**1. When would you choose composition?** When you need a capability, such as storage, and the owning object should expose only part of it.

**2. Why avoid overridable calls in constructors?** An override can see uninitialised subclass fields.

**3. What is a fragile base class?** A parent whose internal changes can break subclasses that depend on those details.

**4. Why is `Stack extends Array` risky?** Clients can rearrange or remove items in the middle, breaking the stack's last-in, first-out rule.

**5. What does `extends` add over `implements`?** Inherited code and state. An interface only checks the required shape.

**6. What if a subclass needs private data?** First try a helper that performs the operation. A protected getter exposes more detail. A protected mutable field gives subclasses the most control.

**7. How do you avoid relying on a subclass to call `super`?** Put the shared steps in the base method and override only a hook. If callers need a guarantee that subclasses cannot bypass those steps, delegate the varying step to a separate collaborator.

> **Remember** — Test the relationship by asking whether a client of the parent can safely use the child.

---

## 4. Polymorphism

### Core idea

**Polymorphism lets a caller use the same operation on different objects.** Each object supplies its own behaviour.

**Analogy.** Think of a checkout counter. The cashier scans each coupon and asks how much it saves. The coupon knows the formula. The cashier compares the answers.

### How it works

```text
Checkout calls rule.calculateDiscountInPaise(cart)
   │
   ├─ PercentageOff  → percentage of the subtotal
   ├─ FlatOff        → fixed saving
   └─ BulkDiscount   → saving at or above the item threshold

Checkout caps each saving and selects the largest.
```

#### Predict the winner in [Polymorphism.ts](./Polymorphism.ts)

| Rule | ₹300 cart, 5 items | ₹1,000 cart, 15 items |
| --- | ---: | ---: |
| 10% off | ₹30 | ₹100 |
| Flat ₹50 off | **₹50** | ₹50 |
| 20% off for 10+ items | ₹0 | **₹200** |
| **Final total** | **₹250** | **₹800** |

Every rule implements `calculateDiscountInPaise(cart)`. Checkout validates the result, caps it at the subtotal and compares the savings. The new `FestivalOff` rule plugs into that same loop.

**Where does the rule belong?** A cap on every discount belongs in checkout. A festival-only cap belongs in `FestivalOff`.

### TypeScript example

**Dynamic dispatch.** The runtime object decides which method runs. This loop works with any rule that honours the contract.

```ts
interface Rule { saving(total: number): number; }

const rules: Rule[] = [
  { saving: total => Math.floor(total / 10) },
  { saving: total => Math.min(5000, total) }
];

for (const rule of rules) {
  console.log(rule.saving(30000)); // 3000, then 5000 paise
}
```

#### Polymorphism or a union?


| Likely change | Good fit | Why |
| --- | --- | --- |
| More coupon types, same calculation | Interface and implementations | Add a rule without touching checkout |
| Fixed shapes, more operations like area and perimeter | Discriminated union and functions | Add a function without editing each shape |


```ts
type Shape =
  | { kind: "circle"; r: number }
  | { kind: "rect"; w: number; h: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle": return Math.PI * shape.r ** 2;
    case "rect": return shape.w * shape.h;
    default: {
      const missed: never = shape;
      throw new Error("Unhandled shape " + JSON.stringify(missed));
    }
  }
}
```

Add a triangle to `Shape`. The assignment to `never` now fails until you handle the new case.

### Design choices

Adding variants versus adding operations is known as the **expression problem**. Choose the direction you expect to change most often. A central switch can be a good fit for a closed set of cases. Repeating that switch across several operations makes a new variant easy to miss.

#### TypeScript terms


- **Subtype polymorphism** uses the implementation on the actual object at runtime. This is the kind used by the coupon example.
- **Parametric polymorphism** uses one generic implementation for many types, such as `first<T>(items: T[]): T | undefined`.
- **Overloads** (a form of ad hoc polymorphism) give a function several call signatures. TypeScript emits one implementation, which handles the different inputs.
- **Structural typing** explains why an object literal with the right members can serve as a discount rule.

**Watch the receiver.** Passing a method as a callback can lose its `this`. Pass `() => rule.calculateDiscountInPaise(cart)` when the method depends on its receiver.

**Optional capabilities.** If only some channels support attachments, define a separate `AttachmentSupport` interface. Require that type when attachments are mandatory. When optional, a type guard can check that `sendWithAttachments` exists and is a function. The caller can then use the capability without naming a provider.

### What I Got Wrong the First Time

- **Rounding and ties.** Floor fractional paise once and document how equal savings are resolved. The example breaks positive ties by label.
- **Precision.** A floating-point calculation can land just below a whole paisa. Test 0.57% of 10,000 paise, which should give 57.
- **Unhelpful errors.** Identify the rule that produced an invalid saving. Keep currency formatting separate from calculation.

### Interview Questions & Answers

**1. When should a switch become polymorphism?** When new variants repeatedly make you edit the same branches in several places.

**2. Overriding vs overloading?** An override replaces inherited behaviour. Overloads describe several valid ways to call one function.

**3. How does dispatch work?** JavaScript looks for a method on the object and then walks its prototype chain. The first matching method runs with the object as its receiver.

**4. When is a union simpler?** When the set of variants is fixed and operations keep growing. An exhaustive switch makes missing cases visible.

**5. What if only some channels send attachments?** Define an attachment capability. Require it where needed, or check that the method exists before calling it.

**6. Does moving a switch into a class make it polymorphic?** A single class that still selects every algorithm by a tag still owns that decision. With polymorphism, each implementation supplies its behaviour.

> **Remember** — Let each coupon calculate. Let checkout compare.

---

## 5. Composition vs Inheritance

### Core idea

**Composition builds behaviour by combining objects.** Each part handles one job, and the owner delegates to it.

**Analogy.** Think of a camera with interchangeable lenses and memory cards. Changing the lens leaves the storage choice alone. A logger's format and destination are independent in the same way.

### How it works

#### Build a logger in [Composition.ts](./Composition.ts)

```text
log("INFO", "Ready")
  ├─ Below the minimum level? Stop here.
  └─ Otherwise → formatter.format(...) → destination.write(...)
```

| | Console | Memory |
| --- | --- | --- |
| Plain text | Print `[INFO] Ready` | Store `[INFO] Ready` |
| JSON | Print a JSON line | Store a JSON line |

Two formatters and two destinations give four combinations. Add a file destination and both formats can use it immediately. With a subclass for every combination, you would need two new subclasses.


```text
Logger
  ├─ has a Formatter   ──▶ PlainTextFormatter or JsonFormatter
  └─ has a Destination ──▶ ConsoleDestination or MemoryDestination
```

**Delegation** means that the logger asks the formatter to make a line and the destination to write it. A different pairing changes behaviour without changing the logger.

### TypeScript example

#### A stack that owns its array

```ts
class Stack<T> {
  private readonly items: T[] = [];   // has-a, hidden
  push(x: T): void { this.items.push(x); }
  pop(): T | undefined { return this.items.pop(); }
  get size(): number { return this.items.length; }
}
```

The caller gets `push`, `pop` and `size`. Keeping the array inside the stack prevents the caller from sorting the stack through its public API.

#### The fragile base class in one example

```ts
class Collection<T> {
  protected items: T[] = [];
  add(x: T): void { this.items.push(x); }
  addAll(xs: T[]): void { xs.forEach(x => this.add(x)); } // happens to call add()
}

class CountingCollection<T> extends Collection<T> {
  count = 0;
  override add(x: T) { this.count++; super.add(x); }
  override addAll(xs: T[]) { this.count += xs.length; super.addAll(xs); }
}

const c = new CountingCollection<number>();
c.addAll([1, 2, 3]);
console.log(c.count);  // 6, not 3: addAll counted once, then add() counted again
```

`addAll` counts three items and then calls the overridden `add` three times. A wrapper can count once per public call and delegate to an inner collection. The wrapper stays independent of how the inner collection implements `addAll`.

### Design choices

| Relationship | Example | What matters |
| --- | --- | --- |
| Association | A customer places an order | The objects know about each other |
| Aggregation | A team has players | Players can leave and join other teams |
| Composition in UML | An order owns its line items | A line item belongs to one order at a time and shares its lifetime |
| Inheritance | A developer is an employee | The developer must keep the employee contract |

**Coupling.** A subclass can depend on its parent's internal calls. A composed object can work through a small public contract. This is why composition is often described as black-box reuse.

**Law of Demeter.** A call like `logger.getDestination().getStream().write(...)` makes the caller depend on the whole chain. Prefer `logger.log(...)` when the logger owns the operation.

**Cost.** Every collaborator adds wiring. If most constructor arguments always change together, group the related work. If they serve unrelated policies, check [SRP](../SOLID/NOTES.md#1-single-responsibility-principle-srp). TypeScript mixins can combine class behaviours, but delegation is usually easier to trace.

### What I Got Wrong the First Time

- **Lost errors.** An empty catch hid failed writes. The logger now reports failures to a collaborator.
- **Formatting surprises.** Plain text escapes control characters. JSON preserves the caller's whitespace.
- **Level filtering.** Validate the minimum level and each incoming level using the same rule. Keep severity ordering explicit so adding `WARN` leaves the other levels in order.
- **Resource lifetime.** Decide who flushes and closes the destination. Closing a shared destination affects every logger using it.

### Interview Questions & Answers

**1. Why favour composition?** Each part can vary independently. You can pair any formatter with any destination. A hierarchy of `JsonFileLogger`, `JsonConsoleLogger` and similar combinations grows every time either choice expands.

**2. How does composition avoid the fragile base class problem, and what does it cost?** The wrapper depends on a public contract. A change to how the inner collection calls its own methods no longer changes the wrapper’s count. The trade-off is extra wiring and forwarding methods.

**3. How many classes for three independent features with three choices each?** A subclass per combination gives 3 × 3 × 3 = 27. Composition uses 3 + 3 + 3 = 9 behaviour classes and one owner.

**4. When is inheritance a better fit?** When the child can keep the parent's promises and the base was designed for extension. For example, a developer can participate in the employee payroll workflow.

**5. How does this simplify tests?** Inject a fake destination that saves lines to an array. Verify what the logger wrote without intercepting the console.

**6. Association, aggregation or composition?** In UML, association means objects are related. Aggregation describes a whole with independently existing parts. Strong composition means the whole owns its parts' lifetimes. The advice to “favour composition” uses the broader idea of building objects by delegation. An injected logger destination may have an independent lifetime.

> **Remember** — An employee **is a** kind of worker. A logger **has a** formatter.
