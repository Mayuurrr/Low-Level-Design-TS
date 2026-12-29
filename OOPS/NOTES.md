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

**Picture a checkout screen.** Calling `pay(500)` is abstraction. Protecting the balance is encapsulation. Letting either a card or a wallet handle `pay` is polymorphism. Checkout *has a* payment method (composition). A savings account *is a* bank account (inheritance).

A **caller** is the code asking for something. A **contract** tells it what it can ask for, what it will get back and what can go wrong.

---

## 1. Abstraction

### Core idea

**Abstraction lets you ask for a result without knowing all the steps.** A caller needs to know what an operation does and what it promises.

**Analogy.** You press 5 in a lift. The controller runs the motor and opens the doors. Replacing the motor leaves the buttons unchanged.

### How it works

**What changes when a shop adds SMS to email notifications?** The shop already knows which order shipped and who should hear about it. A new SMS channel handles phone numbers and message length. The shop can keep calling `send`.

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

<details>
<summary>Compare a logger that exposes file rotation with one that handles it internally</summary>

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

</details>

### Design choices

**What should the caller know?** For a notification, agree on the recipient, message and result. Be precise about success. A provider accepting an email and a customer receiving it are two different events.

- Keep provider settings inside the channel. A caller that needs to check the channel type before sending may be doing the channel's job.
- A plain function can hide details too. Introduce an interface when you want to swap implementations or isolate an external dependency.

#### Interface or abstract class?

| Situation | Pick |
| --- | --- |
| Pure contract, implementations share nothing | `interface` |
| Implementations share real code or state | `abstract class` |
| Need a runtime token (e.g. NestJS DI) | `abstract class` (or an `interface` plus an injection `Symbol`) |
| Mixed capabilities across unrelated classes | `interface` (multiple `implements` allowed) |

**How TypeScript checks this.** An object that has the required methods can satisfy an interface, even without writing `implements`. This is **structural typing**. Writing `implements` helps catch mistakes at the class declaration.

**What exists at runtime?** An interface disappears when TypeScript runs as JavaScript. An abstract class remains. It can share a constructor, fields and methods. You cannot create it directly. Concrete subclasses must supply any missing abstract methods.

A class can extend one class and implement several interfaces. A dependency injection container can use a class or a symbol to identify a dependency at runtime.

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

**Encapsulation keeps data and the rules for changing it together.** A rule that must hold after every operation is called an **invariant**.

**Analogy.** An ATM lets you withdraw money. You enter how much you want, and the bank decides whether the withdrawal is allowed.

### How it works

**What if a payment fails halfway through?** Imagine a wallet with 100 paise. A payment of 30 should leave 70 and one debit for 30. If recording that debit fails, the balance and history must still agree.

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

[Encapsulation.ts](./Encapsulation.ts) prepares the timestamp before changing the balance. If the clock throws, the operation stops before any money moves. The two rules are **balance ≥ 0** and **balance = credits − debits**.

#### Three ways to break the rule

| Leak | What goes wrong | Better design |
| --- | --- | --- |
| Public balance | A caller assigns −1 | Expose a balance getter |
| Unchecked setter | `setBalance(-1)` still works | Offer `pay` and `topUpWallet` |
| Getter returns the actual history | A caller deletes a transaction | Copy the array and its mutable entries |

### TypeScript example

<details>
<summary>See how an order prevents shipping before payment</summary>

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

</details>

### Design choices

**Tell, Don't Ask.** Ask the wallet to pay. If each caller reads the balance, checks funds and writes a new balance, every caller has to get the same rule right. A getter is fine when the goal is simply to display the balance.

**Why copy the history?** A new array prevents a caller from removing a transaction from the wallet. It can still contain references to the original dates. Copy each mutable date too. The same rule applies to mutable objects you receive and keep.

Copying n transactions takes O(n) time and space. For a long history, return one page at a time.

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

**Inheritance lets a child class use and customise behaviour from a parent class.** The child should work anywhere the parent is expected.

**Analogy.** A company has a common payslip for employees. Developers get an allowance and managers get a bonus, but both still receive the same kind of payslip.

### How it works

**How does payroll calculate different salaries with one call?** Suppose both employees earn ₹50,000. A developer gets a ₹2,000 allowance. A manager gets ₹1,000 for each of three reports. Payroll calls `calculateMonthlyPay()` for both and gets ₹52,000 and ₹53,000.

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

<details>
<summary>Predict why a subclass prints undefined during construction</summary>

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

</details>

### Design choices

**Can the child keep the parent's promises?** A salaried developer fits the employee pay calculation. A freelancer who invoices per project may need a separate contract. This check is called [substitutability](../SOLID/NOTES.md#3-liskov-substitution-principle-lsp).

**Can the role change?** A developer can become a manager. If changing jobs should preserve the same employee object, give it a replaceable pay rule using [composition](#5-composition-vs-inheritance).

#### TypeScript mechanics

- `extends` inherits implementation. `implements` checks a contract.
- `super(...)` runs the parent constructor. Call it before using `this` in a derived constructor.
- `super.method()` calls the parent's implementation. `this.method()` can reach an override.
- `protected` lets subclasses use a member. Keep data private when a small hook will do.
- `override` catches a renamed base method. TypeScript still lets a subclass override the public template method. A hook expresses the design, but cannot enforce a final method.
- A class with private or protected members has extra compatibility rules. Matching its public shape alone may be insufficient.

- Several children can share one parent (hierarchical inheritance). A child can also have a child (multilevel inheritance). Keep the chain short so readers can find the method that runs.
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

**Polymorphism means the same call can run different behaviour depending on the object.** The caller only needs the shared operation.

**Analogy.** A cashier asks each coupon how much it saves. Each coupon knows its own formula. The cashier compares the answers.

### How it works

**Which coupon wins on a ₹300 cart with five items?** Ten percent saves ₹30. A flat ₹50 coupon saves ₹50. The bulk rule gives nothing because it needs ten items. Checkout picks ₹50 and charges ₹250.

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

<details>
<summary>Compare a loop over discount rules with a switch over a fixed set of shapes</summary>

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

</details>

### Design choices

**What will you add next?** If marketing keeps adding coupons, give each coupon its own calculation. If a drawing app has a fixed set of shapes but keeps adding operations like area and perimeter, a union and one function per operation can be simpler. This trade-off is called the **expression problem**.

#### TypeScript terms

| Term | What it means | Example |
| --- | --- | --- |
| Subtype polymorphism | Each object supplies its own method | Two coupons answer `saving()` differently |
| Parametric polymorphism | One generic function works with many types | `first<T>` can read the first user or the first price |
| Overloading | Several call signatures describe one implementation | A search accepts an ID or a name |
| Structural typing | An object qualifies by having the required members | A plain object with `saving()` can be a rule |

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

**Composition builds an object from smaller parts.** A logger *has a* formatter. Inheritance describes a different relationship. A developer *is an* employee.

**Analogy.** A camera has a lens and a memory card. You can change how you capture a photo without changing where you store it.

### How it works

**What happens when the app needs JSON logs in a file?** Give the logger a JSON formatter and a file destination. The formatter decides what the line looks like. The destination decides where it goes. Both can be reused in other combinations.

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

Two formats × two destinations give four combinations. Adding a file destination gives six. You write one new destination, and both existing formats work with it.

```text
Logger
  ├─ has a Formatter   ──▶ PlainTextFormatter or JsonFormatter
  └─ has a Destination ──▶ ConsoleDestination or MemoryDestination
```

**Delegation** means that the logger asks the formatter to make a line and the destination to write it. A different pairing changes behaviour without changing the logger.

### TypeScript example

<details>
<summary>See why a stack owns an array and why an inherited counter counts twice</summary>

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

</details>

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

**2. How does composition avoid a fragile base class?** A wrapper counts the calls it receives. A change to how the inner collection implements `addAll()` leaves that count alone. The cost is writing methods that forward work to the collection.

**3. How many classes for three independent features with three choices each?** A subclass per combination gives 3 × 3 × 3 = 27. Composition uses 3 + 3 + 3 = 9 behaviour classes and one owner.

**4. When is inheritance a better fit?** When the child can keep the parent's promises and the base was designed for extension. For example, a developer can participate in the employee payroll workflow.

**5. How does this simplify tests?** Inject a fake destination that saves lines to an array. Verify what the logger wrote without intercepting the console.

**6. How can I tell association, aggregation and composition apart?** Ask whether the objects simply interact, whether one groups the others, or whether one owns their lifetime. In everyday design discussions, “favour composition” also covers delegating to parts that live independently, such as a shared log destination.

> **Remember** — An employee **is a** kind of worker. A logger **has a** formatter.
