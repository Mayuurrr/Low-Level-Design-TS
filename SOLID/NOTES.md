# SOLID Principles Notes

## Table of Contents

1. [Single Responsibility Principle (SRP)](#1-single-responsibility-principle-srp) — [SingleResponsibility.ts](./SingleResponsibility.ts)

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
