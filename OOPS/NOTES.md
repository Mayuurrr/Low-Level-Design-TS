# Object-Oriented Programming (OOP) Notes

## Table of Contents

1. [Abstraction](#1-abstraction) — [Abstraction.ts](./Abstraction.ts)
2. [Encapsulation](#2-encapsulation) — [Encapsulation.ts](./Encapsulation.ts)
3. [Inheritance](#3-inheritance) — [Inheritance.ts](./Inheritance.ts)
4. [Polymorphism](#4-polymorphism) — [Polymorphism.ts](./Polymorphism.ts)
5. [Composition vs Inheritance](#5-composition-vs-inheritance) — [Composition.ts](./Composition.ts)

---

## 1. Abstraction

### What abstraction actually is

Abstraction is the act of deciding which details a caller needs to know and which it must not. It is not "hiding stuff" in general. You define a contract of what something does, and you keep how it does it behind that contract.

Every level of software works this way. `fetch(url)` hides TCP, TLS and retries. A repository's `findById(id)` hides SQL versus Mongo. You use both without caring what's underneath.

The payoff comes in three parts:

- Callers depend on a stable contract, not on a volatile detail. You can swap or add implementations without touching callers.
- Cognitive load drops. You reason about one level at a time.
- Testing gets easy. You can pass a fake that fulfils the contract.

A rough test for a good abstraction is this: can I add a new implementation without editing any caller? If yes, it's holding. If you have to edit callers, the abstraction is leaking.

### Abstraction vs Encapsulation

Interviewers love to blur these, so keep them separate:

- **Abstraction** works at the design level and asks "what should the outside world see?" It is about the shape of the contract.
- **Encapsulation** works at the implementation level and asks "how do I protect the internal state?" It is about `private`, invariants and controlled mutation.

They cooperate, but they are different questions (covered in the next section on Encapsulation).

### A leaky vs a clean abstraction

Take a logger as an example:

**Leaky:**

```ts
class FileLogger {
  constructor(private filePath: string) {}
  writeToFile(line: string) { /* fs.appendFileSync... */ }
  rotateFile() { /* ... */ }
}

// Caller
logger.writeToFile("started");
logger.rotateFile();
```

The caller now knows the logger writes to a file and that files rotate. If you switch to a cloud log service, every call site breaks, because the contract is the implementation.

**Clean:**

```ts
interface Logger {
  info(message: string): void;
  error(message: string, err?: Error): void;
}
```

The caller states intent ("log this") and knows nothing about files, rotation or HTTP. `ConsoleLogger`, `FileLogger` and `CloudLogger` all fit behind it. Rotation becomes `FileLogger`'s private business.

### TypeScript tools for abstraction

**1. `interface` (or `type`)**

- Pure contract with no implementation.
- TypeScript is structurally typed: any object with the right shape satisfies it, even without `implements`. `implements` just makes the compiler check your class early.
- It's erased at runtime. There is no `instanceof` for interfaces, and you can't use one as a runtime token.

**2. `abstract class`**

- A contract plus optional shared code and state.
- It can have constructor-initialised fields, concrete helper methods, and `protected` members for subclasses.
- It exists at runtime, so `instanceof` works and you can use it as a DI token.
- You cannot instantiate it directly, and a class can extend only one.

**When to pick which:**

| Situation | Pick |
| --- | --- |
| Pure contract, implementations share nothing | `interface` |
| Implementations share real code or state | `abstract class` |
| Need a runtime token (e.g. NestJS DI) | `abstract class` (or an `interface` plus an injection `Symbol`) |
| Mixed capabilities across unrelated classes | `interface` (multiple `implements` allowed) |

For example, in NestJS: `constructor(private logger: Logger)` with `Logger` as an interface does not work for DI, because the type vanishes at runtime. That is why Nest codebases often use abstract classes as injection tokens.

Don't reach for `abstract class` just because "OOP". If the implementations share nothing, you've bought a single-inheritance restriction for no benefit.

### How to design a good abstraction

- Name methods by intent, not mechanism. Use `send`, not `sendViaSmtp`.
- Keep the surface minimal. Every method you add is a promise every implementation must keep forever.
- Don't leak implementation parameters. If one implementation needs a file path or API key, that belongs in its constructor, not in the shared method signature.
- Callers never type-check. The moment a caller writes `if (x instanceof Foo)` or `if (x.type === "foo")`, the abstraction has failed.

### Common mistakes interviewers poke at

- **Leaky abstraction** (above).
- **Premature abstraction.** An interface with one implementation and no foreseeable second one is just indirection.
- **Fat contracts.** Methods that only some implementations can honestly support (this connects directly to ISP and LSP in SOLID).
- **Abstracting the wrong axis.** You split on what looks similar today, not on what varies over time.
- **Throwing "not supported" in an implementation.** That means your contract lied.

### What I Got Wrong the First Time

- **Double greeting & unescaped HTML:** `EmailChannel` wrapped `message` in `<h1>Hello ${user.name}</h1><p>${message}</p>`, while the caller already wrote `Hi ${user.name}, ...`, and interpolated raw input without HTML-escaping (allowing `<img src=x onerror=...>` injection).
- **Optional `subject` printing `undefined`:** `NotificationPayload.subject` was optional, yet `EmailChannel` logged `undefined` when omitted instead of supplying a fallback.
- **Silent SMS truncation & `User` coupling:** `SmsChannel` silently sliced messages past 160 characters without notifying the caller, `User` carried fields for every channel (`email`, `phone`, `deviceToken`), and every channel repeated the same `if (!user.x)` guard with plain `Error`.

### Interview Questions & Answers

**1. What is a leaky abstraction?**

When implementation details are exposed to the caller instead of being hidden behind a clean contract.

Example: Exposing `writeToFile()` instead of a generic `log()` method. The caller shouldn't care whether logs are stored in a file or cloud.

**2. What is premature abstraction?**

Creating an interface or abstract class when there is only one implementation and no foreseeable need for another.

It adds unnecessary complexity without providing real benefits.

**3. What is a fat contract?**

An interface containing too many methods, some of which certain implementations don't need or support.

Solution: Split it into smaller interfaces based on capabilities. This follows ISP (Interface Segregation Principle).

**4. What does abstracting the wrong axis mean?**

Creating abstractions based on what looks similar today rather than what is likely to change.

A good abstraction separates things based on how their behaviour or requirements vary over time.

**5. What if an implementation throws "Not Supported"?**

It usually means the abstraction is poorly designed because the implementation cannot fulfil the contract.

Instead, redesign the contract or separate that functionality into another interface.

> **Remember:** A good abstraction should have a clear, minimal contract that every implementation can genuinely fulfil.

---

## 2. Encapsulation

### What encapsulation actually is

Encapsulation means bundling data with the behaviour that operates on it, and controlling access so the object can guarantee its own correctness. The key word is **guarantee**. The point is not "make fields private". It's that an object protects its invariants, the rules that must always be true, so no code anywhere can put it into an invalid state.

An invariant looks like this: "balance is never negative", "an order can't ship before it's paid", "a stock count is never below zero". If those rules are enforced in one place (the class itself), you can trust every instance. If they are enforced by callers remembering to check, they aren't invariants, just conventions, and conventions break.

Recall the split from Abstraction:

- **Abstraction** asks what the outside world should see (the shape of the contract).
- **Encapsulation** asks how the object protects its state behind that contract.

They work together: abstraction defines the door, encapsulation locks everything that isn't the door.

### Why it matters

- Invariants live in one place. A bug that corrupts state can only come from inside the class, so the search space is small.
- You can change the representation freely. Switch an array to a `Map`, or store cents instead of rupees, and no caller is affected.
- Callers can't depend on internals. Whatever is visible gets depended on, so every public member is a promise.

### The classic failure: public fields are not the only leak

**Level 1 leak: public mutable state.**

```ts
class Order {
  status: "NEW" | "PAID" | "SHIPPED" = "NEW";
  items: string[] = [];
}

order.status = "SHIPPED"; // skipped payment entirely
```

Nothing stops any code in the app from jumping straight to `SHIPPED`. The rule "must be paid first" exists only in people's heads.

**Level 2 leak: getters and setters that change nothing.**

```ts
class Order {
  private _status = "NEW";
  get status() { return this._status; }
  set status(s: string) { this._status = s; } // same hole, with extra steps
}
```

A setter that assigns whatever it's given is a public field. Encapsulation is not "getters and setters". This is the classic Java-style trap, and interviewers ask about it directly.

**Level 3 leak: returning internal references.**

```ts
class Order {
  private items: string[] = [];
  getItems(): string[] { return this.items; } // hands out the actual array
}

order.getItems().push("free-gift"); // mutated internal state, bypassing every rule
```

The field is private, yet the invariant is broken. This is the most common leak in real code, because people think `private` is the whole story.

**Cleaner: expose behaviour instead of state.**

```ts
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

The rules now live inside the object. The caller says "pay" or "ship" (intent), and doesn't set a status. This is the principle often called "Tell, Don't Ask": instead of pulling data out and deciding for the object, tell it what you want and let it decide whether that's legal.

### TypeScript-specific tools

| Tool | What it does | Catch |
| --- | --- | --- |
| `private` | Blocks access at compile time only | Erased at runtime. `obj["field"]` and `as any` bypass it, and plain JS can read it |
| `#field` (ES private) | Truly private at runtime | Slightly heavier, and no access via `obj["field"]` even from TS tricks |
| `protected` | Visible to subclasses | Widens the surface you must keep stable, so use it deliberately |
| `readonly` | The reference can't be reassigned after construction | Shallow. `readonly items: string[]` still allows `items.push(...)` |
| `ReadonlyArray<T>` / `readonly T[]` | Blocks mutating methods at the type level | Compile-time only, and the underlying array is still mutable if you returned the real one |
| `Object.freeze` | Runtime immutability | Shallow too, with a small perf cost |

Two points interviewers like:

- `private` is a compile-time promise, not a security boundary. If it must hold at runtime (a library used from JS, or untrusted callers), use `#`.
- `readonly` does not make an object immutable. It stops reassigning the field, not mutating what the field points to. That's why Level 3 leaks survive `readonly`. Return a copy or a read-only view.

### Designing it well

- **Constructor validation.** An object should never exist in an invalid state. If a `Wallet` can be constructed with a negative balance, no later check can save you.
- **Minimal surface.** Every public member is a promise. Start private and open up only what a real caller needs.
- **Behaviour over data.** Prefer `wallet.debit(50)` to `wallet.balance -= 50`. Ask whether callers need the data, or whether they actually need an answer.
- **Return copies or read-only views** of internal collections.
- **Fail loudly.** An illegal operation should throw (or return an explicit result). Silently ignoring it hides bugs.

### What I Got Wrong the First Time

- **Dead-code "proof" of immutability:** Placing `@ts-expect-error` inside `if (false)` checked types at compile time only; it never verified at runtime that casting away `readonly` and mutating the returned array or `Date` left the `Wallet` intact.
- **`NaN` / non-integer gaps & repeated checks:** Earlier drafts let `NaN` and floats slip through until guarded by `Number.isSafeInteger`, and then repeated that check across constructor, `topUpWallet`, and `pay`.
- **Unreconciled history & `JSON.stringify` leak:** Recording only post-construction transactions meant `Wallet(100000)` + `topUp(5)` had a balance of `100005` while history summed to `5`, and `JSON.stringify(wallet)` exposed private fields (`balanceInPaise` and `transactionHistory`) without a `toJSON()` boundary.

### Interview Questions & Answers

**1. Your field is private, but your getter returns the internal array. Is it encapsulated?**

No. The caller receives the actual array and can modify it, bypassing the class's validation.

Solution: Return a copy of the array or a read-only view.

```ts
getItems(): readonly string[] {
  return [...this.items];
}
```

**2. Difference between `private` and `#` in TypeScript? When does it matter?**

- `private`: Restricts access at compile time only. Can be bypassed at runtime.
- `#`: Provides actual runtime privacy.

Use `#` when internal fields must remain inaccessible even at runtime.

**3. Does `readonly` make an object immutable?**

No. `readonly` prevents reassignment of a property, not modification of the object it references.

```ts
readonly items: string[] = [];

this.items = []; // Error
this.items.push("Item"); // Allowed
```

**4. You have getters and setters for every field. What did encapsulation buy you?**

Possibly nothing. If setters allow unrestricted modification, callers can still put the object into an invalid state.

Encapsulation means controlling how state changes, not simply using getters and setters.

**5. Where is an invariant enforced? What if someone constructs the object directly?**

Inside the class itself, especially in the constructor and methods that modify state.

For example, if a wallet cannot have a negative balance, validate the opening balance in the constructor and validate every debit operation.

This ensures every instance starts and remains in a valid state.

> **Remember:** Encapsulation means protecting an object's internal state and enforcing its invariants by controlling how outside code can access and modify that state.

---

## 3. Inheritance

### What inheritance actually is

Inheritance lets a class (the subclass) take on the structure and behaviour of another class (the base class) and then extend or specialise it. It gives you two things at once, and keeping them apart is the key to this topic:

- **Subtyping (`is-a`).** A `Manager` can be used anywhere an `Employee` is expected. This is the part that enables polymorphism, which is the next topic.
- **Code reuse.** The subclass gets the parent's fields and methods for free.

Beginners reach for inheritance for reason 2. Good designers use it only when reason 1 is true, and treat 2 as a bonus. If you want reuse but the `is-a` statement is false ("a `Stack` is an `Array`"), inheritance is the wrong tool. Composition is the alternative, and it gets its own topic later.

### How it works in TypeScript

```ts
class Employee {
  constructor(readonly name: string) {}
  describe(): string { return `Employee ${this.name}`; }
}

class Manager extends Employee {
  constructor(name: string, private reports: Employee[] = []) {
    super(name);              // must come before any use of `this`
  }
  override describe(): string {
    return `${super.describe()} (manages ${this.reports.length})`;
  }
}
```

**The mechanics:**

- `extends` gives single inheritance only. A class has at most one parent.
- `super(...)` must be called in a subclass constructor before you touch `this`. The base part of the object is built first.
- `super.method()` calls the parent's version, so you can extend behaviour instead of rewriting it.
- `override` marks an intentional override. Turn on `noImplicitOverride` in `tsconfig`: if the parent method is later renamed, your override stops compiling instead of silently becoming a brand-new method that nobody calls.
- Access: `private` members are invisible to the subclass. `protected` members are visible to it. Public is public.
- `abstract class`: a base that can't be instantiated and can declare `abstract` methods that every subclass must implement. Use it when the base is an incomplete concept ("a `Shape`" has no area until you say which shape).
- Under the hood this is JavaScript's prototype chain. A method lookup walks from the object to its class, then to the parent, and so on. Knowing that explains why `super.x()` works and why `instanceof` follows the chain.

Remember structural typing from Abstraction: in TypeScript, `extends` is not required for type compatibility. Any object with the right shape is assignable. So the only reason left to use `extends` is inherited implementation, never just "to satisfy the type".

### Constructor order, and a classic trap

Construction order is: base constructor body first, then the subclass's field initialisers, then the subclass constructor body. Combine that with an overridable method called from a constructor and you get a bug:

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
```

The overridden method runs before the subclass's fields exist. Never call an overridable method from a constructor. This is a standard interview question.

### Why inheritance is dangerous

**1. It's the tightest coupling in OOP.**

The subclass depends on how the parent works internally, not just on what it promises. This is the fragile base class problem. Suppose `Base.addAll()` happens to call `this.add()` for each item, and your subclass overrides `add()` to count items. If a later release of `Base` changes `addAll()` to write directly to storage, your count is silently wrong, and you never touched your code.

**2. It can break encapsulation.**

Remember the invariants from Encapsulation? Here is how inheritance undermines them:

```ts
class Stack<T> extends Array<T> {
  push(x: T) { return super.push(x); }
  pop() { return super.pop(); }
}

const s = new Stack<number>();
s.splice(0, 0, 99);     // inserts at the bottom, which a stack must never allow
s.sort();               // reorders it
```

A stack's invariant is "only touch the top", but by extending `Array` you inherited about 30 methods that violate it. You can't remove inherited members, so a subclass always exposes the parent's entire public surface. This is the textbook example of "uses inheritance for reuse, but the `is-a` is false". A `Stack` should contain an array, not be one.

**3. Deep hierarchies are hard to reason about.**

To know what `D.run()` does, you read `D`, `C`, `B` and `A`, and every override can change the flow. Past two or three levels, it becomes a maintenance cost.

**4. It is a permanent decision.**

Changing from `extends` to something else later forces every caller of the subtype to change.

### When inheritance IS the right choice

Use it when all of these hold:

- The `is-a` is true and stays true: every `Manager` is, at all times, an `Employee`.
- A subclass can honour everything the base promises. It never needs to throw "not supported" or weaken the base's rules. This is the Liskov Substitution Principle (covered in SOLID): if a subclass has to break a base rule to exist, it shouldn't extend that base.
- The base is designed to be extended, with its shared rules in one place and the variable parts clear.
- The hierarchy is shallow and stable.

Otherwise, prefer composition (covered in the final OOP section).

### Design guidance

- Keep shared invariants in the base, and enforce them there once. Subclasses should not re-validate base fields.
- Reuse parent behaviour via `super.method()`, not by re-reading the parent's data and redoing its calculation. Then a rule change in the base propagates to every subclass for free.
- Default to `private` in the base. Every `protected` member is a promise to every future subclass. Open one only when subclasses genuinely need it.
- Don't call overridable methods from constructors.
- Prefer a shallow hierarchy, and make the base abstract if it isn't a complete concept on its own.
- Always use `override` (with `noImplicitOverride` on).
- Guard against subclasses forgetting `super.method()` by using the **Template Method** pattern when base logic must always run.

### What I Got Wrong the First Time

- **One-level cycle check:** Checking only `employee.hasReport(this.id)` caught `A → B → A`, but silently allowed a 3-node cycle (`A → B → C → A`).
- **Mixed identity vs `id` checks & `instanceof`:** Self-reporting checked `employee === this`, while the map checked `employee.id` — allowing a second instance with the same `id`. Using `employee instanceof Manager` also excluded any future subclass with reports (like `TeamLead`).
- **Missing overflow guard & repeated validation:** `salary + allowance` and `reports.size * bonus` had no safe-integer overflow check, and the non-negative integer check was duplicated three times.

### Interview Questions & Answers

**1. When would you choose composition over inheritance? Give an example where inheritance looked right but wasn't.**

Choose composition when you only need another class's functionality, not its identity.

Example: `Stack extends Array` looks convenient, but a `Stack` is not an `Array`. It only needs an `Array` internally.

So, use composition: `Stack` HAS an `Array`.

**2. What happens if you call an overridable method in a constructor?**

The child class's overridden method can execute while the parent constructor is running.

But the child's properties are not initialized yet, so you might get `undefined` or unexpected behaviour.

Rule: Never call overridable methods inside constructors.

**3. Explain the fragile base class problem.**

It means changing the parent class can unexpectedly break its child classes because subclasses depend on the parent's internal call structure rather than just its public contract.

Example: Suppose `Base.addAll(xs)` happens to call `this.add(x)` in a loop, and `CountingSubclass` overrides `add(x)` and `addAll(xs)` to increment a counter. Calling `addAll([1, 2, 3])` double-counts to `6`. If a later version of `Base` stops calling `this.add()` inside `addAll()`, the subclass's count silently changes even though the subclass wasn't edited (see the `CountingCollection` example in [Composition vs Inheritance](#5-composition-vs-inheritance)).

**4. `Stack extends Array`: what's wrong with it?**

`Stack` inherits all `Array` methods, such as `splice()`, `sort()` and `reverse()`.

These methods allow users to modify elements in ways that break `Stack`'s rules.

A `Stack` should only allow adding and removing elements from the top.

Use composition instead.

**5. In TypeScript, what is `extends` giving you that `implements` doesn't?**

- `extends`: Inherits the parent's actual implementation (methods and properties).
- `implements`: Only checks whether a class follows a particular interface's structure. It doesn't provide implementation.

Example:

```ts
class Animal {
  eat() {
    console.log("Eating");
  }
}

class Dog extends Animal {} // Gets eat() automatically
```

```ts
interface Animal {
  eat(): void;
}

class Dog implements Animal {
  eat() {
    console.log("Eating");
  }
}
```

**6. Your subclass needs to read the base's private data. What are your options, and what does each cost?**

You have three main options, ordered from loosest to tightest encapsulation:

1. **Make the field `protected`:** Subclasses can read (and, unless `readonly`, mutate) it directly. Easiest, but widens the surface the base must keep stable forever.
2. **Add a `protected` (or `public`) getter:** Keeps the backing field `private` and allows controlled read-only access or computed views, at the cost of maintaining an extra accessor in the base contract.
3. **Keep the data `private` and expose a domain-specific helper method:** Instead of exposing raw state, the base exposes the *operation* or partial calculation the subclass needs (for example, `super.calculateMonthlyPay()`). Best encapsulation, though less flexible if future subclasses need different slices of that state.

**7. How do you prevent a subclass from forgetting to call `super.method()` when overriding?**

Use the **Template Method** pattern: make the public method on the base class non-overridable (it runs the invariant/base calculation itself) and have it call a `protected` hook or `abstract` helper method that subclasses override for their extra behaviour (e.g., `Employee.calculateMonthlyPay()` adds `this.salaryInPaise + this.calculateAdditionalPay()`).

- **Cost:** Adds an extra method/indirection to understand, and locks subclasses into the exact execution order chosen by the base class.

> **Remember:** Prefer keeping data private and exposing only what the child actually needs.

---

## 4. Polymorphism

### What polymorphism actually is

Polymorphism means **one interface, many behaviours**: the caller sends the same message to different objects, and each responds in its own way. The caller never asks "what kind are you?". It just asks "do your thing".

This is the payoff for everything so far. Abstraction gave you the contract, inheritance (or `implements`) gave you several things that honour it, and polymorphism is the moment the caller uses that fact. The Inheritance example ended on exactly this: a loop over a shared contract that works for any employee variant you add later, with no `instanceof`.

The test is familiar: can I add a new variant without editing the code that uses the contract?

### The four kinds (a common interview question)

| Kind | Meaning | TypeScript example |
| --- | --- | --- |
| Subtype (dynamic dispatch) | Same method call, behaviour chosen at runtime by the object's actual class | `employee.calculateMonthlyPay()` |
| Parametric | One piece of code works for any type | `function first<T>(xs: T[]): T` |
| Ad hoc (overloading) | Same name, different behaviour per argument types | Function overload signatures |
| Structural | Anything with the right shape fits, no declared relationship | TypeScript's duck typing |

When people say "polymorphism" in an LLD interview they mean the first one. Know the others exist, and know the TypeScript catch with overloading: it is type-level only. You write several signatures and one implementation that checks the arguments itself, so unlike Java there is no runtime dispatch on argument types.

### How dynamic dispatch works

When you call `shape.area()`, the engine doesn't know at compile time which `area` runs. At runtime it looks up `area` on the object's own class, and if it isn't there, walks up the prototype chain. The first match wins. That lookup is polymorphism, and it's why `super.area()` and `instanceof` also follow the chain.

A common trap: method references lose their `this`.

```ts
class Counter {
  private n = 0;
  inc() { this.n++; }
}
const c = new Counter();
button.onClick(c.inc);           // `this` is no longer c, so this breaks
button.onClick(() => c.inc());   // fine
```

The method is dispatched correctly only when it's called on the object. If you pass it around detached, dispatch is gone. In a polymorphic design, hand around objects, not their loose methods.

### The thing polymorphism replaces

Look at this. It's the code smell the topic exists to fix.

```ts
function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle": return Math.PI * shape.r ** 2;
    case "rect":   return shape.w * shape.h;
  }
}
```

Every new shape means editing this function, and every other function with the same switch (`perimeter`, `draw`, `describe`). The knowledge of "what shapes exist" is scattered across the codebase. With polymorphism, each shape owns its own `area()`, and adding a shape is one new class and zero edits elsewhere.

### But it isn't always the right answer (TypeScript-specific)

TypeScript offers another way to model variants: the discriminated union with an exhaustive switch.

```ts
type Shape =
  | { kind: "circle"; r: number }
  | { kind: "rect"; w: number; h: number };
```

This is a trade-off known as the expression problem, and an interviewer will ask you which to pick:

- **Classes + polymorphism:** adding a new type is easy (new class, no edits). Adding a new operation is hard (touch every class).
- **Union + switch:** adding a new operation is easy (a new function). Adding a new type is hard, although `never` exhaustiveness checking makes the compiler point at every switch you have to update.

Choose by asking what will grow. If new variants keep arriving (payment methods, discount rules, notification channels), use polymorphism. If the set of variants is fixed and new operations keep arriving (a parser's AST, state machines, API response types), a discriminated union is often the better TypeScript. Saying "polymorphism is always better than switch" is a junior answer.

### Designing it well

- The contract's input must carry enough for the most demanding variant. If one rule needs the item count and the contract only passes the total, you'll be tempted to add a type check or widen the contract later. Find the real needs before you fix the signature.
- Put rules that apply to every variant in the caller, once. Say every discount must never push a total below zero. If each implementation clamps for itself, you rely on every future author remembering, which is the same "convention, not invariant" problem as the `super` call discussed in Inheritance. Enforce it where all variants pass through.
- Callers never branch on type. No `instanceof`, no type string, no `if (x.constructor.name === ...)`.
- Variants must be substitutable. If one implementation throws "not supported" or returns something that breaks the caller's assumptions, the polymorphism is lying. This is the Liskov principle, and it's the bridge into SOLID.
- Don't build a hierarchy for one variant. Polymorphism needs at least two real implementations that differ in behaviour.

### What I Got Wrong the First Time

- **Array-order ties & customer-favourable rounding:** Two rules with the same discount returned whichever appeared first in the array, and `Math.round` turned `10%` of `15` paise (`1.5`) into `2` paise — giving a larger discount than the stated percentage without documenting the policy.
- **Unhelpful rule failures & leaked formatting:** A rule returning `NaN` failed the whole checkout with a generic `Invalid amount` message that didn't identify which rule broke, and `FlatOff` interpolated `Flat ₹${amount / 100} Off` (producing `Flat ₹50.5 Off` for `5050` paise).
- **Validator disguised as calculation:** Calling `percentageDiscount(0, percent)` inside constructors used a math helper purely for its side-effect validation instead of a named validator.

### Interview Questions & Answers

**1. When would you replace a switch with polymorphism? When not?**

- Use polymorphism when new variants are frequently added.
- Avoid it when variants are fixed and simple. A discriminated union with switch may be cleaner.

**2. Overriding vs Overloading?**

- **Overriding:** Child class provides its own implementation of a parent method.
- **Overloading:** Same method name with different parameter types or combinations.
- TypeScript supports compile-time overload signatures, not runtime overloading. It has one implementation.

**3. How does runtime decide which method to call?**

Through dynamic dispatch. It checks the actual object's class and finds the method in its prototype chain.

**4. Polymorphism vs Discriminated Union?**

| Polymorphism | Discriminated Union |
| --- | --- |
| Easy to add new variants | Easy to add new operations |
| Behaviour inside classes | Behaviour inside functions |
| Good for changing variants | Good for fixed variants |

**5. One implementation supports a capability others don't. What do you do?**

Create a separate capability interface (e.g., `AttachmentSupport`) instead of forcing every `NotificationChannel` to implement or throw `"Not supported"`.

To let callers discover that capability **without `instanceof`**, use a structural type guard (a capability check on the method/property) or look up a registered adapter:

```ts
interface AttachmentSupport {
  sendWithAttachments(user: User, files: Attachment[]): Promise<void>;
}

function supportsAttachments(ch: unknown): ch is AttachmentSupport {
  return typeof ch === "object" && ch !== null && "sendWithAttachments" in ch
    && typeof (ch as AttachmentSupport).sendWithAttachments === "function";
}
```

This keeps callers decoupled from concrete classes and follows the Interface Segregation Principle (ISP).

**6. Is a switch hidden inside a method polymorphism?**

No. Moving a switch into a class doesn't make it polymorphism.

True polymorphism means the actual object's implementation determines the behaviour, without the caller checking its type.

> **Remember:** Polymorphism allows us to write code against a common contract while letting different implementations provide their own behaviour.

---

## 5. Composition vs Inheritance

### What composition actually is

This is the last OOP topic, and it ties the previous four together. You've already met both halves of it: `Stack extends Array` was wrong because the `is-a` was false, and a subclass relying on `Base.addAll()` calling `this.add()` internally was the fragile base class problem. Now we turn those warnings into a design rule.

### The two relationships

- **Inheritance is `is-a`.** `Manager` is an `Employee`. You get the parent's behaviour by extending it.
- **Composition is `has-a`.** A `Logger` has a formatter and has a destination. You build a bigger behaviour by holding smaller objects and delegating to them.

```ts
class Logger {
  constructor(
    private readonly formatter: Formatter,   // has-a
    private readonly destination: Destination // has-a
  ) {}

  log(message: string): void {
    this.destination.write(this.formatter.format(message)); // delegation
  }
}
```

The well-known guideline (from the Gang of Four) is "favour composition over inheritance". Notice the word **favour**. It's a default, not a ban.

### Why composition usually wins

**1. Inheritance is fixed at class-definition time.**

`class A extends B` is decided when you write the code. The object can never change its parent. With composition you can pass in a different collaborator at construction (or swap it at runtime), so behaviour is configured, not hard-wired.

**2. Inheritance explodes combinatorially.**

Suppose a game has characters that can fly, swim or both, and attack with a sword, a bow or magic:

```text
Character
 ├─ FlyingSwordsman, FlyingArcher, FlyingMage
 ├─ SwimmingSwordsman, SwimmingArcher, SwimmingMage
 └─ FlyingSwimmingSwordsman, ...
```

Two independent axes (movement × attack) turn into a class for every combination. One more option on either axis multiplies the classes again. With composition, a `Character` holds a `Movement` and an `Attack`, so 3 + 3 small classes cover every combination.

The rule: if you see several independent things that vary, don't put them in one hierarchy. Each one becomes its own collaborator.

**3. Inheritance exposes the parent's internals (white-box reuse).**

Composition uses the other object only through its contract (black-box reuse). The classic proof is the fragile base class:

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

The subclass's author needed to know that `addAll` calls `add` internally. That's an implementation detail the contract never promised, and if the parent's next version stops doing it, the count silently changes. A composed version wraps a collection, forwards the calls, and counts in its own methods, so it can't be broken by parent internals.

**4. Composition makes testing easy.**

Because the collaborators come in through the constructor and are typed as contracts, a test can pass a tiny fake. In TypeScript's structural typing, the fake can be a plain object literal that matches the interface, with no mocking library. An inherited dependency is baked in and can't be replaced this way.

### Composition and the earlier topics

- **Abstraction:** the collaborator is held as a contract, never a concrete class, which makes the swapping possible. Holding a concrete class by composition buys you little.
- **Encapsulation:** collaborators are `private readonly` and not exposed. If you add `getDestination()` so callers can reach through, you've leaked the composition's internals (the "Law of Demeter" smell: `a.getB().getC().doIt()`).
- **Polymorphism:** composition is where polymorphism pays off. The held contract is the thing that varies, and the owner just delegates.

### The Stack, fixed

Earlier, `Stack extends Array` exposed `splice` and `sort`. The composed version:

```ts
class Stack<T> {
  private readonly items: T[] = [];   // has-a, hidden
  push(x: T): void { this.items.push(x); }
  pop(): T | undefined { return this.items.pop(); }
  get size(): number { return this.items.length; }
}
```

You expose only the operations a stack promises, and you decide what appears. That is the encapsulation guarantee inheritance couldn't give.

### When inheritance is still the right choice

Use it when all of these hold:

- The `is-a` is genuinely true and will stay true.
- The subclass can honour everything the base promises (Liskov, covered in SOLID).
- The base was designed for extension, and the hierarchy stays shallow.
- You really are modelling a type hierarchy, not just reusing code.

`Manager extends Employee` from Inheritance qualifies. The honest summary: **inheritance for substitutable types, composition for reusing behaviour.** And note that when you only need a shared contract with no shared code, you use `implements`, which gives the polymorphism without the coupling.

### TypeScript notes

- Constructor parameter properties (`constructor(private readonly x: X) {}`) make composition-by-injection very short, as in the logger above.
- Structural typing means test doubles need no base class and no `implements`, just the right shape.
- Mixins exist as a TypeScript escape hatch (functions that return a class extending a base). They simulate multiple inheritance and are fiddly, with awkward typing and `private` limits. In practice, reach for composition first.
- The forwarding cost: composition makes you write delegating methods. That boilerplate is real, and it's the price of not exposing the whole parent.

### Pitfalls of composition

- Holding the concrete class instead of the contract. You've composed, but you can't swap anything.
- Over-composition: twenty tiny classes for something that never varies. Compose along axes that actually change, not "just in case".
- The god-constructor: a class needing eight injected collaborators is usually doing too much (a Single Responsibility Principle smell, covered in SOLID).
- Leaking the parts through getters.

### What I Got Wrong the First Time

- **Silent failure with `catch {}`:** Swallowing `destination.write()` errors meant `log()` resolved normally when a destination failed, leaving zero trace of lost logs.
- **Incomplete escaping & silent trimming:** Escaping only `\r` and `\n` let `\t`, bell, and terminal escape codes pass through in `PlainTextFormatter`, while `JsonFormatter` silently trimmed caller messages.
- **Duplicated level checks & missing lifecycle:** Level validation was duplicated in constructor and `log()`, severity depended implicitly on array index, and `Destination` had no `flush()`/`close()` to express resource lifetime in code.

### Interview Questions & Answers

**1. Why favour composition over inheritance? Give a concrete example where inheritance goes wrong.**

Composition provides flexibility and reduces tight coupling. For example, a game character can have different movement and attack behaviours without creating separate subclasses for every combination.

**2. Explain the fragile base class problem.**

It occurs when a child class depends on the internal implementation details of its parent. If the parent implementation changes, the child can break unexpectedly.

**3. You have three independent features that vary. How many classes do you need with inheritance? With composition?**

- Inheritance: Potentially $3 \times 3 \times 3 = 27$ classes.
- Composition: $3 + 3 + 3 = 9$ behaviour classes.

Composition avoids creating a class for every combination.

**4. When is inheritance the right choice?**

When there is a genuine `is-a` relationship, the child can honour the parent's contract (Liskov Substitution Principle), and the hierarchy is reasonably shallow.

**5. How does composition help testing?**

Dependencies can be injected through constructors. During testing, we can pass fake objects instead of real dependencies, allowing us to test classes independently.

**6. What's the difference between composition, aggregation and association?**

- **Association:** Objects interact with or know about each other (a looser "uses" relationship).
- **Aggregation:** One object holds a reference to another, and both have independent lifetimes.
- **Composition:** One object owns another, and the contained object's lifetime depends on the owner.

> **Remember:** Favour composition over inheritance: use inheritance for genuinely substitutable `is-a` type hierarchies, and composition for reusing and swapping behaviour.
