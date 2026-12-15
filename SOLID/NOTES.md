# SOLID Principles Notes

## Table of Contents

1. [Single Responsibility Principle (SRP)](#1-single-responsibility-principle-srp) — [SingleResponsibility.ts](./SingleResponsibility.ts)
2. [Open/Closed Principle (OCP)](#2-openclosed-principle-ocp) — [OpenClosedPrinciple.ts](./OpenClosedPrinciple.ts)
3. [Liskov Substitution Principle (LSP)](#3-liskov-substitution-principle-lsp) — [LiskovSubstitutionPrinciple.ts](./LiskovSubstitutionPrinciple.ts)
4. [Interface Segregation Principle (ISP)](#4-interface-segregation-principle-isp) — [InterfaceSegregationPrinciple.ts](./InterfaceSegregationPrinciple.ts)
5. [Dependency Inversion Principle (DIP)](#5-dependency-inversion-principle-dip) — [DependencyInversionPrinciple.ts](./DependencyInversionPrinciple.ts)

---

## 1. Single Responsibility Principle (SRP)

SOLID builds directly on the OOP principles. SRP is where "classes with clear boundaries" becomes a design rule you can check.

### What SRP actually says

The usual wording is: **"A class should have only one reason to change."**

The popular shortcut, "a class should do only one thing", is a misreading, and interviewers like to test it. A `Wallet` does many things (top up, pay, report history), and that's fine, because they all change for the same reason: the rules of what a wallet is. Robert Martin later restated the principle in a form that's easier to apply:

> Gather together the things that change for the same reason. Separate the things that change for different reasons.

The "reason to change" usually means a stakeholder or business concern (he calls it an **actor**): who would come to you and ask for a change? If two different people or teams could ask for changes to the same class, for unrelated reasons, that class has more than one responsibility.

### The classic example

```ts
class Employee {
  calculatePay(): number { /* rules owned by Finance */ }
  reportHours(): string  { /* format owned by Operations */ }
  save(): void           { /* schema owned by the DB/Platform team */ }
}
```

Three actors, one class. Why is that dangerous? Suppose `calculatePay` and `reportHours` both use a shared helper, `regularHours()`. Finance asks to change how overtime is counted, so you edit the helper, and Operations' report silently changes too. Nobody asked for that. When different reasons to change live in one class, a change for one actor can break another actor's behaviour. That hidden coupling is the real cost, and it is what the principle prevents.

### How to spot a violation

- **The "and" test.** Describe the class in one sentence. If you need "and" or "or" ("validates input and saves to the database and sends an email"), it probably has more than one responsibility.
- **Who would ask for a change?** List the people or teams. More than one means more than one responsibility.
- **Unrelated imports.** A single file importing an HTTP library, a database driver and an email client is mixing layers.
- **Merge conflicts.** Two teams constantly editing the same file for unrelated reasons.
- **Heavy tests.** A unit test needs six mocks, or you can't test a rule without a database.
- **Ripple retesting.** A change in one concern forces retesting of another.

### Real-world cases

- **NestJS:** controller (HTTP concerns), service (business rules), repository (persistence). A controller that validates, queries the database and sends email is the textbook violation.
- **React:** a component that fetches data, transforms it, manages form state and renders is four reasons to change. Hooks and presentational components exist largely to separate them.
- **Logger (from Composition):** formatting, destination, level filtering and failure policy each have a different reason to change. Composition is what lets you separate them, so SRP and composition work together.

### The mistake in the other direction

SRP does not mean "one method per class". Over-splitting causes:

- **Shotgun surgery:** one small change means editing nine tiny files.
- **Anemic classes:** a pile of classes that exist only to forward calls.
- **Scattered logic:** code that is harder to read because the logic is spread out.

The balance: split along real axes of change, not hypothetical ones. If two things have never changed independently and you can't name who would change one without the other, keeping them together is fine. A practical habit: don't split speculatively on day one. Split when a second reason to change actually appears, or when the "and" test is already obvious. Cohesion (things that belong together stay together) matters as much as separation.

### TypeScript notes

- A responsibility doesn't have to be a class. A plain function or a module is often the right unit, so don't wrap everything in a class to look "OOP".
- A file/module is a unit of SRP too. A 1,500-line `utils.ts` has no single reason to change.
- The orchestrating class (a service, a use case) legitimately depends on several collaborators. Its single responsibility is coordination, and it should contain no domain rules of its own.

### What I Got Wrong the First Time

- **Identity drift across collaborators:** `InMemoryUserRepository` trimmed and lowercased the email, while `RegistrationService` forwarded the raw email to `EmailTemplate`, `EmailSender`, and `AuditRecorder`. Canonicalising email in one shared helper prevents storage and notifications from disagreeing.
- **Swallowing failures with `console.error`:** Using `Promise.allSettled` and logging with `console.error` inside `RegistrationService` coupled a domain service to `console` and hid delivery/audit failures from callers and tests. Injecting an `ErrorReporter` keeps failure handling observable without coupling to a logger.
- **Template failure after persistence:** Building the welcome message *after* `repository.save()` meant a template error left the user persisted while telling the caller registration failed. Preparing the message before saving avoids partial registration.
- **Weak input checks:** Checking only `email.includes("@")` and `password.length >= 8` accepted `"@"`, `"a b@c"`, and `"        "`.

### Interview Questions & Answers

**1. State SRP. Is "a class should do only one thing" correct?**

SRP says a class should have only one reason to change. "A class should do only one thing" is an oversimplification. A class can have multiple methods as long as they belong to the same responsibility and change for the same reason.

**2. A class validates, hashes, saves and emails. Refactor it. Where does the duplicate-email check go?**

Separate the responsibilities into a credential validator, password hasher, user repository, email template, email sender, and audit recorder, coordinated by a registration service.

Enforce uniqueness inside the **repository's `save()`** (throwing `DuplicateEmailError` on conflict) rather than doing a check-then-act `findByEmail()` in the service before `save()`. A separate check-then-act in the service introduces a race condition when two concurrent requests register the same email at the same time; the persistence layer owns the atomic uniqueness constraint.

**3. Can SRP be taken too far? How do you decide where to stop?**

Yes. Splitting every method into a separate class creates unnecessary complexity and makes code harder to follow. I would separate responsibilities when they have genuinely different reasons to change, not just to create more classes.

**4. How do SRP, cohesion and coupling relate?**

SRP improves cohesion by keeping related responsibilities together. It also helps reduce coupling because unrelated concerns are separated. High cohesion means a class has closely related responsibilities, while low coupling means classes depend less on each other's internal details.

**5. Give a NestJS or React example of an SRP violation you've seen.**

In NestJS, a controller that handles HTTP requests, applies business rules, queries the database and sends emails has too many responsibilities. I would keep HTTP handling in the controller, business logic in the service, database operations in the repository and email delivery in a separate service.

**6. How do you know what the reasons to change are before the requirements change?**

I look at the business concerns and stakeholders involved. For example, Finance may change payment rules, while the database team may change the storage structure. If those changes affect the same class independently, that is a sign that the class may have multiple responsibilities.

> **Remember:** Gather together the things that change for the same reason, and separate the things that change for different reasons — apply the "and" test to spot multiple responsibilities without over-splitting.

---

## 2. Open/Closed Principle (OCP)

### What OCP actually says

Software entities (classes, modules, functions) should be **open for extension**, but **closed for modification**.

- **Open for extension:** you can add new behaviour.
- **Closed for modification:** you can add it without editing code that already works.

Why does this matter? Every time you edit working code, you risk breaking it, you must retest it, and you create merge conflicts with everyone else touching that file. If new requirements arrive as new code instead of edits to old code, the old code stays stable.

You've already done this, without the name:

- **Polymorphism topic:** `FestivalOff` was added after everything else and `applyBestDiscount` was never touched. That is OCP.
- **Composition topic:** adding `WARN` was an edit to a data/config map rather than a hunt through `if` chains.

### What a violation looks like

```ts
class PaymentProcessor {
  pay(method: "card" | "upi" | "wallet", amount: number): void {
    if (method === "card")        { /* card logic */ }
    else if (method === "upi")    { /* upi logic */ }
    else if (method === "wallet") { /* wallet logic */ }
  }
}
```

Add `"netbanking"` and you must open this working class and edit it. Every method you ever add goes through the same function, so every addition can break the existing ones, and every developer adding a method conflicts here.

**The fix:** make the thing that varies a contract, and give each variant its own class.

```ts
interface PaymentMethod { pay(amount: number): Promise<void>; }
class CardPayment implements PaymentMethod { /* ... */ }
class UpiPayment  implements PaymentMethod { /* ... */ }

class PaymentProcessor {
  constructor(private readonly method: PaymentMethod) {}
  pay(amount: number) { return this.method.pay(amount); }
}
```

`NetbankingPayment` is now a new class/file. Nothing existing changes.

### The honest catch: something has to change somewhere

New classes don't wire themselves in. Somewhere, the code that picks `CardPayment` or `NetbankingPayment` must know about both. So the real statement is:

> You can never be closed against everything. You choose which changes to be closed against, and make everything else absorb them in a small, clearly named place.

That place is usually one of:

- **A registry** with a `register(name, implementation)` method, so adding a variant is a call, not an edit.
- **A composition root** (the one place where objects are assembled). It's expected to change when you add variants, and keeping it the only place is the win.

Robert Martin calls this **strategic closure**: you don't try to protect against all change, only the changes you can reasonably expect. This is why *"OCP means never edit a file"* is a wrong answer. Fixing a bug is a modification, and that's fine. OCP is about new behaviour, not corrections.

### Three ways to achieve it

- **Polymorphism / Strategy:** the example above. A new variant means a new class behind a contract.
- **Registry / plugin map:** `Map<string, Exporter>` that callers extend with `register`. New variants can come from other modules, or even other packages.
- **Decoration (wrapping):** add behaviour around an existing implementation without touching it. A wrapper implements the same contract, holds the real implementation, and adds something before or after (logging, caching, retries, timing). Stack them freely:

```ts
class LoggedPayment implements PaymentMethod {
  constructor(private readonly inner: PaymentMethod) {}
  async pay(amount: number) {
    console.log("paying", amount);
    await this.inner.pay(amount);
  }
}
```

`CardPayment` was never modified, yet every card payment is now logged. This is the **Decorator** pattern, and cross-cutting additions like logging, caching, and auditing are its natural home.

### When NOT to apply it

OCP has a failure mode as real as the violation it cures:

- **Premature abstraction.** Making everything extensible "just in case" fills the codebase with contracts that have a single implementation. A widely quoted heuristic: write it simply the first time, and when the first change arrives, that's the signal where the axis of change is. Then refactor so the next one is cheap.
- **Guessing the wrong axis.** If you build a plugin system for export formats and the real change turns out to be what data gets exported, all that machinery protects nothing.
- **Small, stable decisions.** Two variants that haven't changed in years don't need a strategy hierarchy.

And remember the TypeScript alternative from Polymorphism: a discriminated union with an exhaustive `switch` is a legitimate choice when the set of variants is closed by nature and new operations keep arriving. The compiler's `never` check then tells you every place to update. OCP isn't *"classes beat `switch`"*, it's *"don't make me edit working code for the kind of change I expect."*

### How to spot violations

- `if/else` or `switch` chains on a `type`, `kind`, or `enum` that grow with every new feature.
- The same `switch` repeated in several places.
- A change request that touches many existing files for one new variant (shotgun surgery).
- `instanceof` in a caller.
- Boolean flags piling up on one function (`render(x, { compact, dark, mobile, legacy })`).
- Tests for old behaviour breaking whenever you add new behaviour.

### TypeScript and framework notes

- **Compiler-enforced registries:** `const handlers: Record<Kind, Handler> = {...}` makes adding a `Kind` without a handler a compile error. That's closure with a safety net.
- `satisfies` lets you keep precise literal types while still checking a registry's shape.
- **NestJS:** strategy providers collected through a multi-provider token (inject all `PaymentMethod` implementations as an array or map) are open for extension, since a new module registers its provider and no existing code changes.
- **React:** `<Button primary danger large outlined />` with ever-growing boolean props is the OCP smell. Composition (`children`, render props, slots) keeps components closed and extensible.
- **Module scale:** a module is also a unit of OCP. A giant `switch` in `utils.ts` that every feature team edits is the same problem at file scale.

### What I Got Wrong the First Time

- **Incomplete CSV quoting in Phase 1:** The initial `CsvExporter` escaped cell values for `[",\n]` but forgot to escape header names and missed `\r` in `\r\n` line endings.
- **Handling empty inputs inconsistently:** Without an explicit check for empty rows (`rows.length === 0`), `CsvExporter` risked emitting a blank header line while `MarkdownExporter` returned `""`.
- **Duplicate Phase 1 & Phase 2 code:** Instead of keeping Phase 1 intact and extending it structurally in Phase 2, Phase 1 was initially commented out and duplicated into Phase 2. Using a `Report` interface satisfied structurally by `ReportService` lets `AuditedReportService` decorate `ReportService` without editing Phase 1 at all.

### Interview Questions & Answers

**1. State OCP. Does it mean you can never modify a class?**

No. OCP means software entities should be open for extension and closed for modification—when adding new functionality, we should try to extend the existing system without repeatedly changing working code. However, fixing bugs or improving existing functionality is completely fine. The goal is to reduce the risk of breaking existing behaviour when adding new features.

**2. Here's a `switch` on payment type. Refactor it. Where does the new code get wired in, and doesn't that violate OCP?**

Create a common `PaymentMethod` interface and separate classes for `Card`, `UPI`, and `Wallet` payments. `PaymentProcessor` depends on the interface instead of checking payment types using a `switch`.

When adding a new payment method, create a new class implementing that interface. The new implementation is connected in the **composition root** (or a registry), where objects are created and configured. That wiring place changes, while the core payment-processing logic remains closed and unchanged.

**3. How do you decide which axis to keep open?**

Look at which part of the application is most likely to change based on current and expected requirements. For example, if payment methods are frequently added, make payment behaviour extensible behind an interface. Don't make everything extensible "just in case"—focus on the axes where changes are genuinely expected.

**4. Can OCP be overdone? What's the cost of premature abstraction?**

Yes. Creating interfaces, abstract classes, and multiple indirection layers before they are needed makes code unnecessarily complicated, increases the number of files, and hurts readability and maintenance. Prefer starting simple and introducing abstractions once a real axis of change emerges.

**5. How is OCP related to the Strategy and Decorator patterns?**

Both patterns are practical mechanisms for achieving OCP:

- **Strategy pattern:** Adds new behaviours by creating new implementations of a common interface without changing the context class that uses them (e.g., adding a new payment method or exporter).
- **Decorator pattern:** Adds extra behaviour around an existing object by wrapping the same interface without modifying the original implementation (e.g., adding logging, caching, or auditing around an exporter or payment method).

**6. When would you keep a `switch` and ignore OCP?**

Keep a `switch` when the set of variants is small, fixed, and unlikely to change—for example, three fixed payment statuses (`Pending`, `Success`, `Failed`) where new operations keep being added. In TypeScript, a discriminated union with an exhaustive `never` check is often cleaner and simpler than a class hierarchy.

> **Remember:** You can never be closed against every change—apply strategic closure along the axes that actually vary, using polymorphism, registries, or decorators, and keep wiring isolated to one composition root.

---

## 3. Liskov Substitution Principle (LSP)

LSP builds directly on Inheritance and Polymorphism (the contractor who isn't an employee, `Stack extends Array`, a discount rule returning `NaN`) and makes polymorphism safe.

### What LSP actually says

> If `S` is a subtype of `T`, you must be able to use an `S` anywhere a `T` is expected without the program becoming incorrect.

Barbara Liskov's point is **behavioural**, not syntactic. "It compiles" and "it's a subclass" don't make something substitutable. A subtype must keep every promise the base type made. A caller who was written against the base should never need to know, or ask, which subtype it got.

This is the principle that makes polymorphism safe. Polymorphism lets you plug in any subtype; LSP says plugging it in must not break anything.

### The classic violation

```ts
class Bird { fly(): void { /* ... */ } }
class Penguin extends Bird {
  override fly(): void { throw new Error("Penguins can't fly"); }
}

function migrate(birds: Bird[]) { birds.forEach(b => b.fly()); } // blows up for Penguin
```

`Penguin` `is-a` `Bird` in biology, but not in the program's contract, because `Bird` promised "can fly". Every subtype that has to throw `"not supported"` is telling you the abstraction is wrong. The honest fix is to model what's true: `Bird` has no `fly()`, and a separate `FlyingBird` interface carries `fly()`.

The famous version is **Rectangle / Square**. A rectangle's contract says width and height vary independently. A square can't keep that promise (setting width must change height too), so code that sets `width = 5`, `height = 4` and expects area `20` gets `16`. The math says a square is a rectangle, but the mutable object contract says otherwise. That's why *"is-a" in the real world* is a bad test, and *"can it keep every promise?"* is the right one.

### The rules, concretely

Think of a type as a contract with three parts. A subtype must obey:

- **Preconditions:** don't demand more. If the base accepts any non-empty string, the subtype can't suddenly require 8+ characters (e.g., a quota store that refuses writes the base store always accepted when the base contract didn't allow quota errors).
- **Postconditions:** don't promise less. If the base guarantees "after `write(x)`, `read` returns `x`", the subtype can't return a trimmed or truncated version.
- **Invariants:** keep them. What's always true about the base must stay true (balance never negative, IDs unique).
- **Errors:** don't invent new failure modes. If the base never throws, a subtype that throws breaks every caller. A subtype may throw less, or throw errors the base documented.
- **History:** don't mutate what the base made immutable. A subtype can't add mutators to something callers rely on being fixed.

> **Memory aid:** Be at least as accepting on the way in, and at least as helpful on the way out.

### Signature-level rules (TypeScript nuances)

- **Parameters are contravariant:** a subtype may accept wider input, never narrower.
- **Return types are covariant:** a subtype may return something more specific, never wider.

TypeScript checks these only partly, and has holes you should know:

- **Method parameter bivariance.** Methods written as `foo(x: Dog): void` are checked bivariantly even under `strict`, so a subclass can narrow a parameter and the compiler stays quiet. Property-style declarations (`foo: (x: Dog) => void`) are checked contravariantly under `strictFunctionTypes`.
- **Arrays are covariant.** `const animals: Animal[] = dogs` compiles, and then `animals.push(cat)` corrupts the `dogs` array. Use `readonly Animal[]` for read-only views.
- **`throw` isn't part of a signature.** The compiler can't see that a subtype throws `"not supported"`, so only tests and documentation can protect that part of the contract.

### How to spot a violation

- A subtype that throws `"not supported"` / `"not implemented"`, or silently does nothing, for a method it inherits.
- `instanceof` or type tags in callers (`if (store instanceof ReadOnlyStore)`): the caller is working around a broken abstraction.
- Overrides that tighten validation or change what the method returns.
- A subtype that ignores a parameter the base uses.
- Empty overrides (`override save() {}`) that quietly do nothing.
- Documentation that says *"except when used with X"*.

### How to fix a violation

- **Don't inherit—use composition.** If the `is-a` fails, `extends` was the wrong tool.
- **Make the abstraction honest.** Split a fat contract into smaller ones (`Readable`, `Writable`, `Deletable`, `Listable`). That leads directly into the Interface Segregation Principle (ISP).
- **Put the real promise in the contract.** If some writers can legitimately fail (quota), say so in the base contract and in its error type (`StorageWriteError`). Then failing is part of the promise, not a violation.
- **Make it immutable**, or make the problematic operation not exist on that type.
- **Reject the subtype.** Sometimes the right answer is *"this class shouldn't exist"*, because it can't keep the promises of the thing it pretends to be.

### The practical tool: contract tests

The best way to enforce LSP isn't a lecture—it's a shared test suite written against the base contract and run against every implementation:

```ts
function contractTests(make: () => Thing) { /* checks that every Thing must pass */ }
contractTests(() => new BaseThing());
contractTests(() => new SubThing());   // if this fails, SubThing isn't substitutable
```

A failing contract test is an LSP violation, caught automatically.

### What I Got Wrong the First Time

- **Broken hierarchy in Phase 1:** `ReadOnlyFileStore`, `QuotaFileStore`, and `TrimmingFileStore` all extended `FileStore`, forcing read-only views to throw on `write()`/`delete()`, quota stores to invent undocumented quota failures, and trimming stores to silently alter caller content.
- **Missing whitespace case in Phase 1 tests:** The initial `contractTests` only wrote `"Hello"` (with no leading/trailing spaces), so `TrimmingFileStore` passed the check even though it broke the exact-content postcondition.
- **Copy-pasted JSDoc on `TrimmingFileStore`:** Phase 1 originally carried a stale JSDoc from `ReadOnlyFileStore`/`QuotaFileStore` instead of stating `TrimmingFileStore`'s own trimming behaviour.

### Interview Questions & Answers

**1. State LSP. Why isn't "A Square is a Rectangle" good enough?**

LSP says a child class should be usable wherever its parent class is expected without breaking the program. A square is mathematically a rectangle, but in code, if changing the rectangle's width and height independently is expected, a square cannot follow that behaviour because both sides must remain equal. So inheritance should be based on behavioural substitutability, not just real-world relationships.

**2. Give an example of a subtype that violates LSP and how you'd fix it.**

A classic example is `Penguin extends Bird` when the `Bird` class has a `fly()` method. Penguins cannot fly, so overriding `fly()` to throw an error breaks the parent's behaviour. Fix it by keeping `Bird` as the base without `fly()`, and creating a separate `FlyingBird` capability/interface for birds that can fly.

**3. How does LSP relate to polymorphism and OCP?**

Polymorphism allows us to use different implementations through the same contract, and LSP ensures every implementation actually honours that contract. It directly supports OCP because we can plug in new implementations without changing existing callers. Without LSP, callers need `instanceof` checks or special-case branches to handle misbehaving subtypes, breaking OCP.

**4. Does TypeScript enforce LSP?**

No, TypeScript doesn't fully enforce LSP. It checks method signatures and types (and even there, method parameters are bivariant and arrays are covariant), but it cannot verify runtime behaviour, preconditions, postconditions, or thrown errors. Design discipline and shared contract tests are needed to enforce LSP.

**5. What's the difference between strengthening a precondition and weakening a postcondition?**

- **Strengthening a precondition:** A subtype demands more from the caller than the parent did (e.g., the parent accepts any non-empty file name, while the subtype requires at least 5 characters, or refuses writes above a quota the parent didn't document).
- **Weakening a postcondition:** A subtype delivers less than what the parent promised (e.g., the parent promises to store exact content, while the subtype trims whitespace or truncates it before storing).

In short: a subtype must not demand more on the way in or deliver less on the way out.

**6. How would you test that all implementations of an interface are substitutable?**

Write a shared contract test suite against the base interface checking every promised behaviour, postcondition, invariant, and documented error type, and run that exact suite against every implementation (such as `MemoryFileStore`, `LoggingFileStore`, and `QuotaFileStore`). If any implementation fails, it violates the contract.

> **Remember:** Substitutability is about behaviour, not syntax—keep contracts honest, split capabilities that don't apply everywhere, and verify every implementation with a shared contract test suite.

---

## 4. Interface Segregation Principle (ISP)

You already used this idea in LSP with `Readable`, `Writable`, `Deletable`, and `Listable`. ISP makes that rule explicit.

### What ISP actually says

> No client should be forced to depend on methods it does not use.

The important word is **client**: the code that consumes an interface. ISP is judged from the **consumer's** side, not the implementer's. If a function needs one method but is handed an interface with eight, it now depends on seven things it doesn't care about.

### Why a fat interface hurts

```ts
interface Worker {
  work(): void;
  eat(): void;
  sleep(): void;
}

class Robot implements Worker {
  work() { /* ... */ }
  eat()   { throw new Error("Robots don't eat"); }   // forced to implement
  sleep() { throw new Error("Robots don't sleep"); }
}
```

Three concrete costs:

- **Forced implementations.** Implementers must write methods they have no use for, usually as `throw new Error("not supported")` or empty bodies. That is a Liskov violation: a `Robot` used where a `Worker` is expected blows up. ISP violations are the usual cause of LSP violations.
- **Ripple effects.** Change `eat()`'s signature and every implementer, every test fake, and every consumer that merely holds a `Worker` is affected—even code that never calls `eat()`.
- **Heavy testing and coupling.** To test a function that needs one method, you must build a fake with eight. The function's real requirement is hidden behind a large type.

### The fix: role interfaces

Split the interface into small, role-based ones, each shaped by what a group of clients actually needs:

```ts
interface Workable  { work(): void; }
interface Eatable   { eat(): void; }
interface Sleepable { sleep(): void; }

class Human implements Workable, Eatable, Sleepable { /* all three */ }
class Robot implements Workable { /* only what it really does */ }

function assignTask(w: Workable) { w.work(); } // depends on one method
```

An implementer can still provide many roles (`implements A, B, C`), and a client asks for exactly the role it needs. A client that needs two roles takes an intersection: `Readable & Listable` (as in `backup`) or `UserLookup & UserWriter` (as in `registerIfNew`).

### ISP vs SRP

They sound similar and interviewers like to mix them:

- **SRP** asks: how many reasons does this *class* have to change?
- **ISP** asks: how much of this *contract* does each *client* actually use?

A class can satisfy SRP and still expose a fat interface, and a thin interface can sit on a class with several responsibilities. They reinforce each other, but check different things.

### Don't over-split

The failure mode is real. An interface per method makes everything unreadable and forces callers to juggle five types for one object. The test is the clients:

- Group methods that are always used together by the same clients (`read` and `list` for a backup reader).
- Split where different clients need different subsets. If every client uses every method, a single interface is correct, and splitting it is noise.
- A fat interface isn't wrong on its own. It's wrong when some client is forced to depend on more than it needs.

### TypeScript makes this cheap (and tempting to skip)

- **Structural typing:** a class doesn't have to declare `implements Readable` for an object to be passed as one. Any object with a `read` method fits. So a consumer can define the tiny interface it needs right next to where it uses it, without anyone else's cooperation. Accept the narrowest type.
- **`Pick<T, "a" | "b">`:** derives a narrower type from an existing interface without redefining it. Handy for a function that needs two methods of a big service, though a named role is clearer when the role recurs.
- **Intersection types (`A & B`):** compose roles at the point of use.
- **Parameter types as capability declarations:** `function render(user: Pick<User, "name" | "avatarUrl">)` tells the reader—and the compiler—exactly what `render` touches.
- **React and NestJS:** a component receiving the whole `User` object when it only uses `user.name` has a fat props interface, making it hard to test and reuse. A NestJS controller that injects a service with 20 methods to call one is the same smell; many Nest codebases fix it by injecting small provider interfaces.

### Where you'll see it in real code

- A `Repository<T>` with `find`, `save`, `delete`, `bulkInsert`, `export`, `migrate`, where read-only consumers get all of it.
- A `Logger` interface with `info`, `debug`, `audit`, `metrics`, `flush`, where the caller only needs `info`.
- Plugin or driver interfaces with 15 methods, where most plugins support 4.
- Test doubles that need 12 stubs to satisfy a type for a single call.

### What I Got Wrong the First Time

- **Untested `delete()` without a role interface:** `InMemoryUserRepository` exposed `delete(id)` without a matching `UserDeleter` role interface and left it unexercised in the demo.
- **Missing assertions & duplicate defensive copies:** The initial demo printed outputs via `console.log` without `assert` checks, repeated defensive-copy mapping across `CachedUserReader` and `InMemoryUserRepository`, and didn't validate non-empty `id`/`name` on `save()`.

### Interview Questions & Answers

**1. What is ISP? Who is the "client" in "no client should be forced to depend on methods it doesn't use"?**

ISP says that no client should be forced to depend on methods it doesn't use. Here, a **client** means the code that consumes an interface—such as a function, class, or service. For example, if a function only needs `work()`, it shouldn't depend on an interface that also contains `eat()` and `sleep()`. Instead, create smaller role interfaces based on what each client actually needs. This keeps dependencies minimal and makes code easier to maintain.

**2. How does ISP relate to LSP and SRP?**

- **ISP & LSP:** When a fat interface includes unnecessary methods, classes are forced to implement methods they don't support and often throw `"not supported"`, which breaks LSP when callers expect the full contract. Splitting fat interfaces via ISP prevents those forced LSP violations.
- **ISP & SRP:** SRP focuses on the *implementer* (a class should have one reason to change), whereas ISP focuses on the *consumer* (clients should depend only on the methods they use). They reinforce each other while answering different questions.

**3. An interface has 8 methods, and a class throws errors for 3. How would you refactor it?**

First examine which methods different clients actually use together, then split the 8-method interface into smaller role-based interfaces. For example, instead of one `Worker` interface with `work()`, `eat()`, and `sleep()`, define `Workable`, `Eatable`, and `Sleepable`. A `Human` implements all three, while a `Robot` implements only `Workable`—eliminating unsupported stubs and runtime errors.

**4. Can you take ISP too far? How do you decide how to split?**

Yes. Creating a separate interface for every single method makes code noisy and forces callers to juggle too many tiny types. Split based on **client usage**: keep methods together if the same clients always use them together, and separate methods only when different clients need different subsets. A large interface isn't wrong unless clients are forced to depend on methods they don't need.

**5. How does TypeScript's structural typing help with ISP?**

Because TypeScript is structurally typed, a class doesn't need to explicitly `implements` a client's tiny interface to satisfy it—any object with the matching shape works. Consumers can define narrow interfaces right at the call site, use `Pick<T, ...>` to slice an existing contract, or combine roles with intersections like `UserLookup & UserWriter`. A function's parameter type directly acts as a capability declaration.

**6. How would you apply ISP in React or NestJS?**

- **React:** If a component only displays a user's name and avatar, pass `{ name: string; avatarUrl: string }` (or `Pick<User, "name" | "avatarUrl">`) instead of the entire `User` object, making the component easier to test and reuse.
- **NestJS:** If a controller only calls one or two methods on a 15-method service, inject a narrower provider interface (or role token) rather than coupling the controller to the full service surface.

> **Remember:** Judge interfaces from the client's perspective—split fat contracts into cohesive role interfaces (or compose them with `&` and `Pick`) so no consumer or test fake pays for methods it never calls.

---

## 5. Dependency Inversion Principle (DIP)

### Definition and the "why"

The formal version has two parts:

1. **High-level modules** (business rules) should not depend on **low-level modules** (DB, HTTP, SMTP, SDKs). **Both should depend on abstractions.**
2. **Abstractions should not depend on details.** Details should depend on abstractions.

"High-level" means closer to the business policy, not "higher in the call stack". "Inversion" refers to the **source-code dependency arrow**. Naively, `Checkout → Postgres`. After DIP, `PostgresOrderSource → (interface owned by Checkout)`. The control flow still goes `Checkout → Postgres` at runtime, but the import arrow points the other way.

Why it matters:

- Business rules change for business reasons, and infrastructure changes for technical reasons. Without DIP, a Stripe SDK upgrade can force edits to your checkout rules.
- You can test the rules without a database or network.
- You can swap or add details (Razorpay next to Stripe) without touching the policy, which is OCP's "closure" made real.

### Violation example

```ts
import { Pool } from "pg";
import Stripe from "stripe";

class CheckoutService {
  private db = new Pool({ connectionString: process.env.DB_URL });
  private stripe = new Stripe(process.env.STRIPE_KEY!);

  async checkout(orderId: string) {
    const { rows } = await this.db.query("SELECT total FROM orders WHERE id=$1", [orderId]);
    await this.stripe.paymentIntents.create({ amount: rows[0].total, currency: "inr" });
  }
}
```

You can't unit test this without Postgres and Stripe. The SQL and SDK shapes are baked into the business class, and the class decides which concrete things it uses.

### How to spot it

- `new ConcreteThing()` inside business logic.
- Business code importing infra libraries (`pg`, `axios`, `fs`, `aws-sdk`, `nodemailer`).
- Hidden nondeterminism: `Date.now()`, `new Date()`, `Math.random()`, or `process.env` read deep inside logic.
- Singletons and static calls such as `Logger.getInstance()`.
- Your test needs a running service, or has to wait for real time.

### The fix

```ts
// Owned by the checkout module, shaped by what checkout needs
export interface OrderSource { getTotalMinor(orderId: string): Promise<number>; }
export interface PaymentTaker { charge(orderId: string, amountMinor: number): Promise<ChargeResult>; }

export class CheckoutService {
  constructor(
    private readonly orders: OrderSource,
    private readonly payments: PaymentTaker,
  ) {}
  async checkout(orderId: string) { /* pure rules only */ }
}

// infra/ imports the interfaces from checkout, never the reverse
class PgOrderSource implements OrderSource { /* pg lives here */ }
class StripePayments implements PaymentTaker { /* stripe lives here */ }

// Composition root (main.ts): the only place that knows the concrete classes
const svc = new CheckoutService(new PgOrderSource(pool), new StripePayments(stripe));
```

Three things matter here:

- **Ownership.** The interface lives with the consumer, not next to the implementation. If it sits beside `PgOrderSource`, you've only added indirection and the arrow still points the wrong way.
- **Shape.** The interface is named and shaped by the client's need (`getTotalMinor`), not by the technology.
- **Wiring.** One composition root does the `new`s. Everything else receives its collaborators.

### DIP vs DI vs IoC vs Service Locator

- **DIP** is the design principle about the direction of dependencies.
- **DI** is the technique of passing collaborators in (constructor, method, or setter injection). It's one way to achieve DIP.
- **IoC** is the broader idea that a framework or caller controls the flow, not your code.
- **Service Locator** means pulling dependencies from a global registry (`Container.get(X)` inside a method). It hides dependencies, so it's usually the weaker choice.

Prefer **constructor injection**. It makes dependencies explicit, and the object can't exist half-wired.

### When NOT to apply it

- Stable, pure, deterministic things: `Math`, `Array`, string helpers, your own value objects like `Money`.
- Scripts and prototypes with no test or swap pressure.
- `IUserService` for every class with exactly one implementation and no volatile boundary is ceremony. Abstract at boundaries that are volatile, slow, nondeterministic, or cross-process: DB, network, clock, randomness, filesystem, third-party SDKs.
- **Leaky abstraction trap:** `interface Db { query(sql: string): Promise<any> }` is shaped by the detail, so you can't swap in Mongo. That interface adds no value.

### TypeScript specifics

- Interfaces are erased at runtime, so DI containers can't use them as tokens. NestJS uses a `Symbol`/string token with `@Inject(TOKEN)`, or an `abstract class` as the token, since that survives compilation.
- **Structural typing:** an implementation doesn't need `implements`. Write it anyway, so a mismatch errors at the class and not at the distant wiring site.
- **`interface` vs `abstract class`:** use `interface` when it's purely a contract; use `abstract class` when you need a runtime token or shared behaviour.
- `import type` keeps abstractions free of runtime imports (and explicit `private readonly` fields keep files compatible with `erasableSyntaxOnly`).
- You don't need a DI container. Manual wiring in `main.ts` is often enough.

### NestJS / React connections

- **NestJS:** custom providers (`{ provide: PAYMENTS, useClass: StripePayments }`, `useFactory` for config), and `Test.createTestingModule(...).overrideProvider(PAYMENTS).useValue(fake)` in tests. Circular-dependency errors (`forwardRef`) usually mean the arrows point the wrong way.
- **React:** a component or hook that takes `api` as a prop, or from context at the app boundary, instead of importing `axios` directly (`useContext` everywhere is service-locator-ish).

### Links to earlier SOLID & OOP topics

- **ISP:** the abstraction the client owns should be a narrow role.
- **LSP:** every implementation must honour the contract, otherwise DIP gives you false safety.
- **OCP:** DIP is the mechanism that makes your closure choices possible.
- **Abstraction:** design the contract against the most demanding realistic implementation (async, can fail, typed errors), not the simplest fake.

### What I Got Wrong the First Time

- **Untested async failure path & production adapters:** `NotificationSender` documented that `send()` rejects on failure, yet the initial tests never verified failure propagation when `send()` rejects, nor wired/tested the production `EmailSender` and `SystemClock` adapters or boundary cases like `daysLeft === 0` and `daysLeft === 3`.
- **Missing input/clock guards & file conventions:** `notifyIfExpiring` didn't guard against blank email addresses or an invalid `Date` from `Clock`, and `runTests()` wasn't awaited at the top level or isolated as a module with `export {}`.

### Interview Questions & Answers

**1. DIP vs DI vs IoC. Why doesn't DI alone guarantee DIP?**

- **DIP** is a design principle stating that high-level modules should depend on abstractions, not concrete classes.
- **DI** is a technique of passing dependencies from outside instead of creating them inside a class.
- **IoC** is the broader concept of inverting control so an external caller or framework drives execution.

DI alone doesn't guarantee DIP because you can still inject a concrete class instead of an interface, keeping the dependency coupled to the concrete detail.

**2. Who owns the interface, and where should it live?**

The **consumer** (high-level module) owns the interface because it defines what the business policy needs, not what the implementation happens to expose. For example, if `UserService` needs users, it defines `UserRepository`; `MySQLUserRepository` lives in the infrastructure layer and imports and implements that contract.

**3. Isn't an interface per class overkill?**

Yes, creating an interface for every class is unnecessary ceremony. Introduce abstractions at volatile, slow, nondeterministic, or cross-process boundaries (databases, external APIs, clocks, randomness, payment gateways, filesystems). Stable, deterministic helpers or value objects don't need interfaces.

**4. How do you unit test without a DB, clock, or random source?**

Inject those boundaries through narrow interfaces (such as `OrderSource`, `Clock`, or `RandomGenerator`) instead of calling `pg`, `new Date()`, or `Math.random()` directly inside business logic. In unit tests, pass deterministic fakes so tests run fast and predictably without external services or real time.

**5. Constructor vs Setter vs Method Injection?**

- **Constructor injection:** Passes required dependencies when an object is created—preferred by default because dependencies are explicit and the object can't exist half-wired.
- **Setter injection:** Supplies dependencies after construction; useful only for optional or reconfigurable collaborators.
- **Method injection:** Passes a dependency only to the single method that needs it.

**6. Service Locator vs DI, and DI container pros and cons?**

- **DI** makes dependencies explicit in the constructor and trivial to substitute in tests.
- **Service Locator** pulls dependencies from a global container inside methods, hiding requirements behind an opaque lookup.
- **DI containers** automate wiring and lifecycles across large apps, at the cost of extra indirection and runtime/config complexity. For smaller applications, manual wiring in a composition root is often enough.

**7. What is a leaky abstraction, and how do you identify it?**

A leaky abstraction exposes implementation-specific details in its contract—for example, `interface Db { query(sql: string): Promise<any> }` bakes SQL into the abstraction, making it impossible to swap in MongoDB. A clean abstraction expresses the client's intent (such as `findUserById()`).

**8. How does DIP connect to Hexagonal / Clean Architecture?**

Both architectures apply DIP at the system boundary to keep domain rules independent of frameworks and infrastructure. In Hexagonal Architecture, **ports** are the consumer-owned interfaces and **adapters** are the concrete implementations connecting to databases, clocks, HTTP, or third-party SDKs.

**9. Why are circular dependencies a design smell?**

A circular dependency occurs when module A depends on B and B depends on A (e.g., `UserService` ↔ `OrderService`). It creates tight coupling, breaks layered direction, and complicates testing and initialization. Fix it by extracting shared policy, splitting responsibilities, or inverting one side with an interface so dependency arrows stay acyclic.

> **Remember:** High-level policy and low-level details should both depend on abstractions owned by the policy—use constructor injection and keep all concrete wiring in one composition root.
