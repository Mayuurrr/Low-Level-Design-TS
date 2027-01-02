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

## How to explain OOP in an interview

A **class** describes what an object stores and what it can do. An **object** is one instance. Two wallets can use the same `Wallet` class and still have different balances.

Imagine checkout calls `wallet.pay(30)` on a wallet that holds 100 paise.

```text
Checkout ── pay(30) ──▶ Wallet
                         ├─ State before payment   100 paise
                         ├─ Behaviour              Check funds and record a debit
                         └─ State after payment     70 paise
```

Checkout is the **caller**. The **contract** tells it what inputs are valid, what success means and what can fail. Use the same payment to explain the four pillars.

- **Abstraction.** Checkout only needs to know how to call `pay`.
- **Encapsulation.** The wallet checks the balance and records the debit together.
- **Inheritance.** A specialised wallet can extend `Wallet` if it keeps the same payment promises.
- **Polymorphism.** A card and a wallet can both handle `pay` in their own way.

**Composition** connects the parts. Checkout holds a payment method and asks it to pay. It can use either a wallet or a card without inheriting from either one.

---

## 1. Abstraction

### Core idea

**Abstraction shows callers what they can do and hides how it works.** A shipping service can send a notification without knowing how to build an email.

<details>
<summary>Try it first · If SMS switches providers, which caller has to change?</summary>

The shipping code can keep calling `send()`. Only the SMS implementation needs to know how the new provider accepts a message.

[Read the example](./Abstraction.ts)

</details>

**Analogy.** You press 5 in a lift. The controller runs the motor and opens the doors. Replacing the motor leaves the buttons unchanged.

### How it works

**What changes when a shop adds SMS to email notifications?** The shop already knows which order shipped and who should hear about it. A new SMS channel handles phone numbers and message length. The shop can keep calling `send`.

#### See it in [Abstraction.ts](./Abstraction.ts)

The shipping service creates one message and asks each selected channel to send it.

```text
notifyOrderShipped → channel.send(user, notification)
                     ├─ Email  → build HTML and escape the text
                     ├─ SMS    → check the 160-character limit
                     └─ Push   → look up the device token
```

**What if SMS fails but email works?** `Promise.allSettled()` waits for all channels. The result lists email under `succeeded` and SMS under `failed` with the error. The caller can see which channel needs attention.

**Quick test.** Add WhatsApp. If the shipping service needs a WhatsApp-specific branch, check which detail leaked through the contract.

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
| Only the method signatures are shared | `interface` |
| Several classes share code, fields or a constructor | `abstract class` |
| A class needs several independent roles | Implement several interfaces. A class can extend only one base class. |
| A framework needs an identifier at runtime | An abstract class or a symbol. Interfaces disappear when TypeScript compiles. |

**Does every sender need to write `implements`?** No. TypeScript accepts an object with the required members. This is **structural typing**. Writing `implements` tells the compiler to check the class at its declaration.

**Can I create an abstract class directly?** TypeScript rejects `new` on an abstract class. Create a concrete subclass that fills in the missing methods. The base class still exists in JavaScript.

### What I Got Wrong the First Time

- **Email formatting.** Both layers added a greeting. Build the message once. The email channel supplies a default for an omitted subject and escapes the HTML.
- **Missing contacts.** Keeping one field per channel made every new channel change `User`. A contacts map and `MissingContactError` make missing data explicit.
- **Long messages.** Truncation can hide important text. The exercise now reports a delivery failure so the caller can choose how to respond.

### Interview Questions & Answers

**1. What makes an abstraction leaky?** If every caller of `logger.info()` also has to check the file size and rotate logs, the logger has leaked a storage detail.

**2. When is abstraction premature?** When the extra layer hides no meaningful complexity, variation or difficult dependency. Even one implementation can justify a boundary around a network call.

**3. What is a fat interface?** A contract that forces clients to depend on unrelated operations. Split it by the roles those clients need.

**4. What does abstracting the wrong thing look like?** Grouping email and SMS by how they format text when the caller only cares about sending a notification.

**5. What if one implementation throws “unsupported”?** Check the promise. If every sender must support attachments, a sender that always rejects them breaks it. A separate attachment capability can express the difference.

> **Remember** — Hide delivery details. Keep outcomes and errors visible.

---

## 2. Encapsulation

### Core idea

**Encapsulation keeps data and the rules for changing it together.** The wallet lets you pay or add money. It never lets you choose a new balance directly.

<details>
<summary>Try it first · A caller changes an entry from the wallet history. Can the original transaction change?</summary>

It must stay intact. Copying only the array still shares its entries. Protect the entries too, then check that a second read returns the original amount.

[Read the example](./Encapsulation.ts)

</details>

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

[Encapsulation.ts](./Encapsulation.ts) prepares the timestamp before changing the balance. If the clock throws, the operation stops before any money moves. A rule that must stay true after each operation is an **invariant**. This wallet has two.

- The balance never goes below zero.
- The balance equals all credits minus all debits. Here that gives `100 − 30 = 70`, even after the two rejected operations.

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

**Why copy both the array and each date?** A caller could remove an entry from a shared array or change a shared timestamp with `setTime(0)`. Copying the array protects against only the first change.

```text
Shallow copy    New array ──▶ original transaction ──▶ original date
Wallet snapshot New array ──▶ copied transaction   ──▶ copied date
```

Also copy mutable values you receive if callers could change them later.

Copying n transactions takes O(n) time and space. For a long history, return one page at a time.

#### TypeScript tools

| Tool | What it does | Catch |
| --- | --- | --- |
| `private` | TypeScript checks access | Plain JavaScript can still read the field. |
| `#field` | JavaScript enforces privacy at runtime | A subclass cannot directly access the parent's private name. |
| `protected` | The class and its subclasses can use it | A change can affect every subclass. |
| `readonly items: string[]` | Prevents assigning another array after construction | You can still call `items.push("tea")`. |
| `ReadonlyArray<T>` or `readonly T[]` | TypeScript blocks changes through this reference | Another reference can still change the same array. |
| `Object.freeze` | Locks the object's own properties at runtime | Nested objects can still change. |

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

<details>
<summary>Try it first · Where should a new employee type put its bonus rule?</summary>

Override `calculateAdditionalPay()`. The shared monthly pay calculation still applies the same checks to every employee.

[Read the example](./Inheritance.ts)

</details>

**Analogy.** A company has a common payslip for employees. Developers get an allowance and managers get a bonus, but both still receive the same kind of payslip.

### How it works

**How can payroll use the same method for two salaries?** Call `calculateMonthlyPay()` on both employees. The example below shows rupees for readability. The code stores paise.

| Employee | Base pay | Extra pay | Total |
| --- | ---: | ---: | ---: |
| Developer | ₹50,000 | ₹2,000 allowance | ₹52,000 |
| Manager | ₹50,000 | 3 direct reports × ₹1,000 | ₹53,000 |

#### Trace [Inheritance.ts](./Inheritance.ts)

```text
employee.describe()
  └─ calculateMonthlyPay() = base salary + calculateAdditionalPay()
                                           ├─ Employee  → 0
                                           ├─ Developer → allowance
                                           └─ Manager   → reports × bonus
```

The parent adds and checks the total. Each child can override `calculateAdditionalPay()`. This optional step is a **hook** in the [Template Method](../design-patterns/NOTES.md#11-template-method-pattern) pattern. An ordinary `Employee` uses the default of zero extra pay.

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
- If a type requires a private or protected member, that member must come from the same class declaration. Copying its name in an unrelated class is insufficient.
- Several children can share one parent (hierarchical inheritance). A child can also have a child (multilevel inheritance). Keep the chain short so readers can find the method that runs.
- JavaScript looks up shared methods through the prototype chain. `instanceof` checks for a constructor's prototype in that chain. Implementing a TypeScript interface creates no runtime link.

#### When inheritance goes wrong

A stack promises access through its top. Extending `Array` gives callers `splice`, `sort` and `reverse`. A stack can [hold an array instead](#5-composition-vs-inheritance).

A second trap is the **fragile base class**. If your override depends on which methods the parent calls internally, a parent refactor can silently change your result. See the [counting example in Composition](#5-composition-vs-inheritance).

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

**Polymorphism means different objects can answer the same call in different ways.** Checkout asks every coupon for its saving. The coupon supplies the formula.

<details>
<summary>Try it first · How can checkout compare a flat coupon with a percentage coupon?</summary>

Ask both for a discount in paise. Checkout compares two numbers and each rule owns its calculation.

[Read the example](./Polymorphism.ts)

</details>

**Analogy.** Press Play on a music player and you hear a song. Press Play on a video player and you see a film. Same request, different behaviour.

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

**What will you add next?** This trade-off is known as the **expression problem**.

| Design | Easy change | More work |
| --- | --- | --- |
| Each coupon implements a discount method | Add a new coupon | Add a required method to every coupon |
| One function switches over a fixed set of shapes | Add a perimeter function | Add a triangle and update every shape function |

#### TypeScript terms

| Term | What it means | Example |
| --- | --- | --- |
| Subtype polymorphism | Each object supplies its own method | Two coupons answer `saving()` differently |
| Parametric polymorphism | One generic function works with many types | `first<T>` can read the first user or the first price |
| Overloading | Several call signatures describe one implementation | A search accepts an ID or a name |
| Structural typing | An object qualifies by having the required members | A plain object with `saving()` can be a rule |

**Why can a callback lose `this`?** In `rule.calculateDiscountInPaise(cart)`, the object before the dot is `this`. Passing the method alone loses that connection. Pass `() => rule.calculateDiscountInPaise(cart)` to keep it.

**What if only some objects support an extra method?** Give channels that can send attachments a separate `AttachmentSupport` interface. If the feature is optional, check that `sendWithAttachments` is a function before calling it. This check is a *type guard*.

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

**Composition means giving an object parts it can use.** A logger *has a* formatter. Inheritance means specialising a type. A developer *is an* employee.

<details>
<summary>Try it first · You need JSON logs in memory and plain text on the console. How many logger classes do you need?</summary>

One. Give each logger a formatter and a destination. Changing the format leaves the destination alone.

[Read the example](./Composition.ts)

</details>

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

**Does “has a” always mean ownership?** In everyday code, composition includes using a shared formatter. In a UML diagram, composition has a stricter meaning. The owner controls the lifetime of its parts.

**Why is this called black-box reuse?** The logger calls `format()` and can ignore how the formatter works. A subclass can be more tightly coupled to the internal calls of its parent.

**Law of Demeter.** A call like `logger.getDestination().getStream().write(...)` makes the caller depend on the whole chain. Prefer `logger.log(...)` when the logger owns the operation.

**Cost.** More parts mean more objects to connect. Group parts that always change together. If a class handles unrelated rules, check [SRP](../SOLID/NOTES.md#1-single-responsibility-principle-srp). TypeScript mixins can also combine behaviours, but following a call to a helper is usually easier.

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
