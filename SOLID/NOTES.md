# SOLID Principles Notes

## Table of Contents

Use one food order to remember all five principles. Each question points to a different design problem.

| Topic | Question to ask | Food delivery example | Run the example |
| --- | --- | --- | --- |
| [Single Responsibility Principle (SRP)](#1-single-responsibility-principle-srp) | What changes together? | Changing receipt wording should leave pricing alone. | [SingleResponsibility.ts](./SingleResponsibility.ts) |
| [Open/Closed Principle (OCP)](#2-openclosed-principle-ocp) | What will we add next? | Add bike delivery without rewriting checkout. | [OpenClosedPrinciple.ts](./OpenClosedPrinciple.ts) |
| [Liskov Substitution Principle (LSP)](#3-liskov-substitution-principle-lsp) | Can a replacement keep the promise? | Every successful payment must return the promised receipt. | [LiskovSubstitutionPrinciple.ts](./LiskovSubstitutionPrinciple.ts) |
| [Interface Segregation Principle (ISP)](#4-interface-segregation-principle-isp) | What does this caller need? | A tracking screen only needs to read delivery status. | [InterfaceSegregationPrinciple.ts](./InterfaceSegregationPrinciple.ts) |
| [Dependency Inversion Principle (DIP)](#5-dependency-inversion-principle-dip) | Who defines the contract? | Checkout defines what charging means. An adapter calls the payment provider. | [DependencyInversionPrinciple.ts](./DependencyInversionPrinciple.ts) |

**Which principle is involved?** Suppose a cache has to implement `save()` and always throws. ISP explains why the role is too wide. LSP explains why the cache breaks the writer's promise. One design can have both problems.

**Quick revision.** Read the core idea, trace the diagram and try answering the questions aloud. Use the design choices to explain when a simpler solution would work.

---

## 1. Single Responsibility Principle (SRP)

### Core idea

**SRP gives a class one reason to change.** Group things that change for the same reason. A responsibility is a business concern. One concern can require several methods.

**Analogy.** In a restaurant, the chef cooks, the cashier bills and the waiter coordinates the order. Changing a recipe should leave the billing rules alone.

### How it works

#### Follow a registration

In [SingleResponsibility.ts](./SingleResponsibility.ts), `RegistrationService` decides **when** to perform each step. Each collaborator knows **how** to do its part.

```text
RegistrationService
  ├─ Normalise email, validate credentials and hash the password
  ├─ Prepare the welcome message
  ├─ Save the user once
  └─ After a successful save
       ├─ Send welcome email
       └─ Record audit entry
```

| Change request | Where it belongs |
| --- | --- |
| Increase the minimum password length | Credential validator |
| Change how passwords are hashed | Password hasher (the example uses a demo only) |
| Prevent duplicate accounts | Repository, during save |
| Rewrite the welcome email | Email template |
| Switch delivery providers | Email sender |
| Decide whether a failed email cancels registration | Registration workflow |

**Why this order?** A broken template fails before saving. After saving, a failed email should be reported without making a retry look like a fresh registration. The audit step should still run.

### TypeScript example

One class can have many small methods and still mix unrelated policies. Look at who asks for each change.

```text
Before                         After
Employee                       Employee data
  ├─ calculatePay()    →         ├─ Payroll       (Finance)
  ├─ reportHours()     →         ├─ HoursReport   (Operations)
  └─ save()            →         └─ Repository    (Storage)
```

Here the two policies use the same data. Finance changes the overtime multiplier without changing the hours report.

```ts
type Shift = { regular: number; overtime: number };

function paidHours(shift: Shift) {
  return shift.regular + 1.5 * shift.overtime;
}

function workedHours(shift: Shift) {
  return shift.regular + shift.overtime;
}

const shift = { regular: 8, overtime: 2 };
console.log(paidHours(shift), workedHours(shift)); // 11, 10
```

### Design choices

#### Spot a violation

Imagine `Employee` does payroll, attendance reporting and database storage. Finance changes how overtime is paid. If that change accidentally alters an operations report, two separate policies share code that should vary independently.

Ask who requested each change and why. A long class can be cohesive. Two short methods can still serve unrelated policies.

An **actor** is a person or group responsible for a policy. The “and” test is a clue. If you describe a class as “calculates salaries **and** writes SQL,” ask whether those policies change together.

- **Too much in one place.** Changing the database makes you retest payroll. Even a small calculation needs a database fake.
- **Too many pieces.** One wording change requires edits in several files. This is often called *shotgun surgery*. Keep related decisions together.
- **Coordination is a responsibility.** A service can call several collaborators while each collaborator owns a separate rule.

The same idea applies to a React component. Keep rendering together with presentation logic and move independently changing data access into a separate function or hook.

### What I Got Wrong the First Time

- **Different email identities.** Normalise once at the boundary and pass the same address to storage, email and audit.
- **Hidden failures.** Give the workflow an error reporter so delivery failures are observable in tests.
- **Partial registration.** Prepare the message before saving. Test what happens when preparation fails.
- **Weak input checks.** Include blank passwords and malformed addresses in the validation cases.

### Interview Questions & Answers

**1. Does SRP mean one method per class?** A wallet can credit, debit and show its balance. All three serve the same balance rules.

**2. How would you split registration, and where does the duplicate check go?** Let the service coordinate validation, hashing, storage and notifications. The repository must enforce uniqueness during the write. Two requests can both pass a separate lookup before either saves. A shared database can enforce a unique constraint.

**3. When should you stop splitting?** When the pieces always change together and separation adds only forwarding. A plain function is often enough for one small policy.

**4. How do cohesion and coupling relate?** Cohesion measures how closely a unit's responsibilities belong together. Coupling measures its dependence on other units. Aim for changes that stay local.

**5. How does this apply in NestJS?** A controller that reads HTTP requests, calculates discounts and runs SQL changes for three separate reasons. Keep HTTP in the controller, pricing in a service and storage in a repository.

**6. How do you anticipate change?** Start with real requests. Ask whether the same person would ask for both changes for the same reason.

> **Remember** — A change to email wording should leave registration and storage rules untouched.

---

## 2. Open/Closed Principle (OCP)

### Core idea

**Open for extension, closed for modification.** Add a new variation while keeping the code that uses it stable. Pick the part that is likely to grow.

**Analogy.** Think of a power socket. A new appliance needs a compatible plug. The electrician can leave the wall wiring alone.

### How it works

#### See the change in [OpenClosedPrinciple.ts](./OpenClosedPrinciple.ts)

Suppose the app exports CSV and JSON. Tomorrow it needs Markdown. Next week it needs an audit entry after every successful export.

| Request | What changes | Keep stable |
| --- | --- | --- |
| Markdown | An exporter and a registry entry | Format lookup, CSV and JSON |
| Audit every success | A wrapper around the report service | All exporters and the lookup |
| Change CSV quoting | Edit the CSV implementation | The other exporters |

```text
Client → AuditedReportService → ReportService → registry.get(format)
             │                                      └─ selected exporter
             └─ record the format and row count after success
```

The **composition root** is the place that constructs and connects the objects. It can change when a new format arrives. The stable part is the lookup and delegation logic.

### TypeScript example

A payment wrapper can log any successful payment without changing each provider.

```ts
interface PaymentMethod {
  pay(amount: number): Promise<void>;
}

class LoggedPayment implements PaymentMethod {
  private readonly inner: PaymentMethod;

  constructor(inner: PaymentMethod) {
    this.inner = inner;
  }

  async pay(amount: number): Promise<void> {
    await this.inner.pay(amount);
    console.log("Paid", amount);
  }
}
```

### Design choices

#### Three ways to extend behaviour

- **Strategy** supplies another algorithm behind the same contract.
- **Registry** maps an input key to an implementation. Use a `Map` for dynamic registration or a `Record` for a known set of keys.
- **Decorator** wraps an existing operation to add work before or after it.



**Strategic closure** means deciding which change to protect against. This exporter design absorbs new formats. Changing the row data model could still affect every exporter.

```text
Repeated branching                 One place to select
Controller ── if CSV / JSON        Controller ──▶ ReportService
Scheduler  ── if CSV / JSON        Scheduler  ──▶      │
                                                       ▼
                                                Format registry
                                               CSV / JSON / MD
```

**Warning signs.** Repeated type checks, a growing list of boolean flags, or a new format that requires edits to every caller. One small switch in the composition root may be enough.

**TypeScript choice.** `satisfies Record<Format, Exporter>` checks that all known keys have exporters while preserving the inferred types of the entries. For formats loaded at runtime, use a registry and decide how to handle unknown or duplicate keys.

See [Strategy](../design-patterns/NOTES.md#1-strategy-pattern) for replacing an algorithm and [Decorator](../design-patterns/NOTES.md#2-decorator-pattern) for adding behaviour around it.

### What I Got Wrong the First Time

- **CSV escaping.** Quote headers and values that contain commas, quotes or line breaks.
- **Empty input.** Choose an output per format. Here JSON returns `[]`, while CSV and Markdown return an empty string.
- **Duplicated versions.** A small `Report` contract lets the auditing wrapper reuse the original service.

### Interview Questions & Answers

**1. Does OCP forbid edits?** Fix bugs and change rules where they live. Protect the part that should stay stable when an expected variant arrives.

**2. Where does a new payment method get wired in?** Implement the payment contract and register it where the application is assembled.

**3. Which variation deserves an extension point?** Look for repeated changes. If new formats keep arriving, make formats easy to add. A fixed row shape can stay simple.

**4. Can OCP be overdone?** Yes. Building a plugin framework for two stable options costs time and makes the flow harder to trace.

**5. Strategy or Decorator?** Strategy changes how the job is done. Decorator adds a responsibility around the job, such as auditing.

**6. When is a switch fine?** When the set of cases is small and stable. An exhaustive switch is particularly useful when you add operations more often than variants.

> **Remember** — Name the next likely change and show which existing code will stay untouched.

---

## 3. Liskov Substitution Principle (LSP)

### Core idea

**LSP means a replacement must keep every promise its caller relies on.** Matching method names gets you through the compiler. Behaviour decides whether the substitution works.

**Analogy.** Imagine a replacement printer. It accepts the same print request, reports success, but drops the last page. It fits the plug and still breaks the job.

### How it works

#### Diagnose the file stores

[Phase 1](./LiskovSubstitutionPrinciple.ts) promises that valid writes succeed and reads return the exact content.

| Replacement | What the caller sees | Broken promise |
| --- | --- | --- |
| Read-only store | Write always throws | An advertised operation must work |
| Three-file quota | Fourth valid write fails | The caller now has to check capacity |
| Trimming store | `"  hi  "` comes back as `"hi"` | Exact content must survive |

**Phase 2 changes the contract explicitly.** A read-only source offers only reading and listing. A full store supports at least two files. Additional writes may fail with a documented `StorageWriteError`, and a failure leaves the files unchanged. A quota is now compatible with the contract.

```text
backup(source, destination)
         │           └─ needs write(name, content)
         └─ needs list() and read(name)

ReadOnlyFileStore  ──▶ valid source
WriteOnlyFileStore ──▶ valid destination
MemoryFileStore    ──▶ either role
```

Changing the contract also changes what callers must handle. If backup stops on a full destination, the files it copied earlier remain there. A caller that needs all-or-nothing backup needs a stronger contract.

### TypeScript example

Run the same suite against a fresh instance of every implementation. Include an intentionally broken implementation to check the tests themselves.

```ts
function checkExactWrite(store: { write(name: string, text: string): void; read(name: string): string }) {
  store.write("note", "  hi  ");
  if (store.read("note") !== "  hi  ") throw new Error("Content changed");
}
```

### Design choices

#### Five checks for a replacement

| Check | Ask yourself |
| --- | --- |
| Preconditions | Does it accept every input the original accepted? |
| Postconditions | On success, does it deliver every promised result? |
| Invariants | Do the rules that must always hold still hold? |
| Errors | Can the caller handle every new failure under the existing contract? |
| History | Can new operations change something the caller expects to stay fixed? |



A common warning sign is a caller that checks `instanceof ReadOnlyFileStore` before writing. Split the capabilities with [ISP](#4-interface-segregation-principle-isp) or change the contract explicitly. A silent no-op can break a promise just as easily as an unexpected exception.

#### Variance in plain language

Imagine a pet clinic that accepts every dog and returns a treatment record.

| Part | Safe replacement | Unsafe replacement |
| --- | --- | --- |
| Input, **contravariance** | Accept any animal, including every dog | Accept only puppies |
| Output, **covariance** | Return a detailed treatment record with all promised fields | Return a summary with required fields missing |

**Memory aid.** Accept at least as much and guarantee at least as much.

TypeScript can allow a method to narrow its input. This is called **bivariance**. Under `strictFunctionTypes`, a function property such as `treat: (dog: Dog) => RecordOfCare` gives stricter input checks than method syntax. Also watch mutable arrays. Treating a `Dog[]` as an `Animal[]` can let another caller push a cat. Use a read-only view when a client only reads.

### What I Got Wrong the First Time

- **Wrong hierarchy.** A store used only for reading should never need a fake write operation.
- **Weak test data.** Writing `"Hello"` cannot reveal trimming. Include leading and trailing spaces.
- **Incomplete failure checks.** After a failed write, check the entire list and contents. A store might add the new file and then throw.

### Interview Questions & Answers

**1. Why can a square break a rectangle contract?** If width and height can change independently, setting width to 5 and height to 4 should give area 20. A square that changes both sides gives 16. An immutable shape with only `area()` avoids this problem.

**2. How would you fix a penguin inheriting `fly()`?** Give flying birds a separate capability. A penguin can still be a bird.

**3. How does LSP relate to polymorphism and OCP?** Polymorphism lets the caller use a common operation. LSP makes the substitution safe. OCP benefits because new implementations can then work with unchanged callers.

**4. Does TypeScript enforce LSP?** It checks types but cannot prove the content was preserved, the call succeeded or only documented errors were thrown.

**5. Stronger precondition or weaker postcondition?** Requiring a longer file name demands more input. Truncating a stored file delivers less output.

**6. How do you test substitutability?** Exercise success, invalid input and failure on every implementation through the same interface. Keep quota-specific checks separate.

> **Remember** — Swap the implementation and rerun the caller's tests.

---

## 4. Interface Segregation Principle (ISP)

### Core idea

**ISP gives each caller a contract containing only the operations it needs.**

**Analogy.** A hotel guest gets a room key. Housekeeping needs access to several rooms. Reception can issue new keys. One building supports all three roles, but each person gets different access.

### How it works

#### Start with the clients in [InterfaceSegregationPrinciple.ts](./InterfaceSegregationPrinciple.ts)

| Client | Needs | Contract |
| --- | --- | --- |
| `showProfile` | Find one user | `UserLookup` |
| `countUsers` | List users in this exercise | `UserListing` |
| `registerUser` | Save a user | `UserWriter` |
| `registerIfNew` | Look up and save | `UserLookup & UserWriter` |
| `removeUser` | Delete a user | `UserDeleter` |

The repository can implement all four roles. A cache can implement just the two read roles. The profile screen works with either.

```text
Clients               Roles              Implementations
showProfile ────────▶ UserLookup   ◀──── Cache and repository
countUsers ─────────▶ UserListing  ◀──── Cache and repository
registerUser ───────▶ UserWriter   ◀──── Repository
removeUser ─────────▶ UserDeleter  ◀──── Repository
```

Read across a row. The profile screen can work with either implementation. It has no reason to know whether the object can delete a user.

### TypeScript example

```ts
interface UserLookup {
  findById(id: string): { name: string } | undefined;
}

function showProfile(users: UserLookup, id: string) {
  return users.findById(id)?.name ?? "Unknown";
}

const fake = { findById: () => ({ name: "Mayur" }) };
console.log(showProfile(fake, "18")); // Mayur
```

The one-method fake is a useful test of the design. If testing a profile screen requires a delete stub, check whether the screen receives too much.

### Design choices

**Start with a caller.** List its calls, group operations used together and name that role. Let a concrete class implement multiple roles. Combine them at the point of use if one workflow needs several.

| Problem with a wide interface | Consequence |
| --- | --- |
| A read-only cache has to provide `save` | It may throw “unsupported” and violate LSP |
| A new write operation becomes mandatory | Read-only fakes must change too |
| A caller only needs a count | Fetching every record wastes time and memory |

For a small in-memory exercise, `findAll().length` is fine. If counting users becomes a frequent database operation, offer a `count()` role backed by a count query.

**Trade-off.** A wide interface is fine when its clients use the whole contract. One interface per method adds noise when those methods always travel together. Narrowing a TypeScript interface helps callers at compile time. Access control still needs its own checks.

### What I Got Wrong the First Time

- **Missing role.** The repository exposed `delete` without a client or a role that described its behaviour.
- **Unverified copies.** Mutate a returned user and fetch again. The stored data should stay unchanged.
- **Check then save.** Two separate operations work in this synchronous example. For concurrent requests, expose an atomic `saveIfAbsent` if the caller needs that guarantee.

### Interview Questions & Answers

**1. Who is the client?** The function, component or service that uses the contract.

**2. How do SRP, ISP and LSP differ?** SRP asks what makes a unit change. ISP asks which operations a caller needs. LSP asks whether each implementation honours its promises.

**3. What if a class throws “unsupported” for three of eight methods?** Group the operations by actual use. A robot can implement `Workable` while a human also implements `Eatable` and `Sleepable`.

**4. Can you split too much?** Yes. Keep methods together if clients always need them together. Split when real clients need different subsets.

**5. How does TypeScript help?** Structural typing lets an existing class satisfy a smaller contract. Use `Pick<T, "findById">` for a local subset and `A & B` to combine roles.

**6. How does this apply in React or NestJS?** A React avatar needs only a name and photo URL. A NestJS profile controller can request a lookup provider through a token. Neither needs the whole account service.

> **Remember** — Read the caller first. Its job tells you which methods belong in its contract.

---

## 5. Dependency Inversion Principle (DIP)

### Core idea

**DIP keeps business rules and infrastructure dependent on abstractions.** The business rules define what they need. Infrastructure implements that contract. The policy can stay the same when the technology changes.

**Analogy.** A lamp needs power through a socket. The grid, a generator or a battery inverter can supply it. The lamp has no reason to know which one is running.

### How it works

#### Follow the arrows in [DependencyInversionPrinciple.ts](./DependencyInversionPrinciple.ts)

```text
                  needs                  implements
Expiry notifier ─────────▶ Clock ◀──────────────────── SystemClock / FakeClock
                └────────▶ NotificationSender ◀────── EmailSender / FakeSender
```

The notifier decides **whether** to send a reminder. The clock supplies the time. The sender decides **how** to submit the message. The notifier calls the sender at runtime, but its source code only needs the contract.

#### Why inject the clock?

| Expiry relative to the fixed clock | Expected result |
| --- | --- |
| One millisecond ago | Skip |
| Exactly now | Send, 0 days left |
| One millisecond from now | Send, 1 day left |
| Exactly 72 hours from now | Send, 3 days left |
| 72 hours plus one millisecond | Skip |

Check whether the expiry is already past **before** rounding up. Otherwise a recently expired subscription can round to zero days and receive a reminder.

### TypeScript example

The business function needs the current time. Only the wiring code chooses the clock.

```ts
interface Clock { nowMs(): number; }

function hasExpired(expiresAtMs: number, clock: Clock): boolean {
  return expiresAtMs < clock.nowMs();
}

const systemClock: Clock = { nowMs: () => Date.now() };
const fixedClock: Clock = { nowMs: () => 1000 };
console.log(hasExpired(999, fixedClock)); // true
```

This small example uses milliseconds. The runnable notifier takes `Date` objects and also checks the three-day window.

### Design choices

**Two rules.** The high-level policy and low-level adapters both depend on an abstraction. Keep the abstraction independent of implementation details. If a sender contract requires an SMTP connection or an SDK response type, the provider has leaked into the policy.

```text
Source dependencies
  Notifier ── uses ──▶ NotificationSender ◀── implements ── EmailSender

Runtime call
  Notifier ── send(to, body) ──▶ EmailSender
```

This is the **inversion**. The caller still initiates the request. The adapter now depends on the contract the caller defines.

#### DIP, DI and IoC

| Term | Question | Example |
| --- | --- | --- |
| Dependency inversion (DIP) | What does the policy depend on? | A `Clock` contract it defines |
| Dependency injection (DI) | How does the object receive it? | Pass a clock to the constructor |
| Inversion of control (IoC) | Who controls an operation or its setup? | A framework constructs the notifier |
| Service locator | Where does the object find a dependency? | It calls a global container itself |

Passing a concrete email SDK into a constructor is DI. If the business logic still uses that SDK's types and request format, it remains coupled to the provider.

- **Spot a hidden dependency.** Look for a real clock, random number, environment variable, singleton or network client created inside a business rule.
- **Wire it once.** Put construction in a composition root such as `main()`. TypeScript's `import type` lets an adapter refer to an interface without adding a runtime import.
- **Framework example.** In NestJS, use a symbol or an abstract class as the injection token. In React, pass a small API as a prop or supply it through context at a boundary.
- **Keep simple code simple.** A stable calculation like rounding an amount rarely needs a new interface.

### What I Got Wrong the First Time

- **Happy path only.** Test invalid dates, a broken clock, the exact boundaries and delivery rejection.
- **Unclear success.** A provider accepting a message does not guarantee that it reached the recipient. A timeout can leave the result unknown.
- **Unverified wiring.** Exercise the real object assembly as well as the fake-based policy tests. The sample sender only prints to the console.

### Interview Questions & Answers

**1. Does DI guarantee DIP?** No. The injected type can still expose a specific vendor's API.

**2. Who owns the interface?** The policy that consumes it defines the operations. An adapter imports that contract and translates to the external service.

**3. Should every class have an interface?** Start at boundaries such as time, storage, randomness and network calls. Stable value objects and pure helpers usually need none.

**4. How would you test without a database or SMTP?** Inject an in-memory implementation, a fixed clock and a sender that records messages or throws a chosen error.

**5. Constructor, method or setter injection?** Use a constructor for required dependencies, a method parameter for a single call and a setter for deliberate reconfiguration.

**6. Service locator or DI container?** A locator hides dependencies inside calls to a registry. Constructor injection makes them visible. Manual wiring in `main` is enough here. Containers manage larger dependency graphs and lifetimes but add configuration and make wiring errors harder to trace. Interface types disappear at runtime, so a container needs a runtime token.

**7. What makes a contract leaky?** `query(sql)` forces checkout to understand SQL. `getTotalMinor(orderId)` expresses the value checkout needs.

**8. How does this relate to hexagonal architecture?** A port is a contract at the boundary. An adapter connects that port to infrastructure such as SMTP.

**9. Why worry about a dependency cycle?** If `Orders` needs `Users` and `Users` needs `Orders`, each becomes harder to initialise and test independently. Identify the shared rule or workflow. Move it to a separate unit, or introduce a narrow contract so source dependencies flow in one direction.

> **Remember** — The notifier owns the decision. The clock and sender supply the details.
