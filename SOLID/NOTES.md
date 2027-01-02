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

## How to spot a SOLID problem

Start with what went wrong. The same class can have more than one problem.

| Symptom in a code review | Principle | First change to try |
| --- | --- | --- |
| Changing an email template can break password validation. | SRP | Move the wording into its own template. |
| Adding PDF means editing every place that exports a report. | OCP | Let the report service look up an exporter by format. |
| Replacing a file store silently changes saved text. | LSP | Run the same read and write checks on both stores. |
| A profile screen needs a fake delete method just to display a name. | ISP | Ask for a lookup interface. |
| A reminder test has to wait three days. | DIP | Give the reminder service a clock it can ask for the time. |

**Why can the same cache break both ISP and LSP?** A read-only cache is forced to offer `save()` because the interface is too wide (**ISP**). A caller relies on that promise, but the cache always throws (**LSP**). A read-only contract lets the cache do exactly what it supports.

---

## 1. Single Responsibility Principle (SRP)

### Core idea

**SRP means a class should have one reason to change.** Ask who owns the rule. Marketing can rewrite a welcome email without changing the rules for passwords.

<details>
<summary>Try it first · Marketing changes the welcome message. Which code should you have to retest first?</summary>

Start with the email template. The registration sequence and password rules have separate reasons to change.

[Read the example](./SingleResponsibility.ts)

</details>

**Analogy.** In a restaurant the chef owns the recipe, the cashier owns the bill and the waiter coordinates the order. Changing the recipe leaves the billing rules alone.

### How it works

**Can registration do several things and still follow SRP?** Yes. The service owns the order of the steps. Each step can have a separate owner.

#### Follow a registration

Follow `RegistrationService.register()` in [SingleResponsibility.ts](./SingleResponsibility.ts).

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

**Which failures should stop registration?**

| Failure | What happens |
| --- | --- |
| The template cannot build the email | Stop before saving. There is no new account. |
| The repository rejects a duplicate email | Skip both the welcome email and the audit entry. |
| Sending the email fails after saving | Keep the account, report the error and still try the audit. |

The service uses `Promise.allSettled()` so it can check the email and audit results independently. Retrying the entire registration could create a duplicate.

### TypeScript example

<details>
<summary>Compare actual hours with paid hours when overtime rates change</summary>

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

</details>

### Design choices

#### Spot a violation

An employee works eight regular hours and two overtime hours. Finance changes the overtime rate. What should change on the attendance report?

| Overtime rate | Paid hours | Hours worked |
| --- | --- | --- |
| 1.5× | 8 + 2 × 1.5 = 11 | 10 |
| 2× | 8 + 2 × 2 = 12 | 10 |

Only payroll changes. That is a reason to keep the two calculations separate.

An **actor** is the group that owns a rule, such as Finance or Operations. Ask “Who would request this change?” and “What else could it accidentally break?”

| What you see | What to try |
| --- | --- |
| A payroll calculation needs a database connection | Separate the calculation from storage |
| A wording change requires edits in several files | Keep related wording together. Scattered edits are called *shotgun surgery*. |
| A service only decides which step runs next | Keep that coordination together. It is a responsibility of its own. |

In React, a component might render a list while a separate hook fetches the data. Split them when changes to the data source and the layout happen independently.

### What I Got Wrong the First Time

- **Different email identities.** Normalise once at the boundary and pass the same address to storage, email and audit.
- **Hidden failures.** Give the workflow an error reporter so delivery failures are observable in tests.
- **Partial registration.** Prepare the message before saving. Test what happens when preparation fails.
- **Weak input checks.** Include blank passwords and malformed addresses in the validation cases.

### Interview Questions & Answers

**1. Does SRP mean one method per class?** No. A wallet can credit, debit and show its balance. All three serve the same balance rules.

**2. Who prevents duplicate accounts?** The repository enforces uniqueness when saving. Two requests can both check an address, see it is free and then try to save it. A unique database constraint can stop the second write.

**3. When should you stop splitting?** When the pieces always change together and separation adds only forwarding. A plain function is often enough for one small policy.

**4. What are cohesion and coupling?** High cohesion means the methods belong together, like credit and debit in a wallet. Low coupling means changing the email template leaves the wallet alone.

**5. How does this apply in NestJS?** A controller that reads HTTP requests, calculates discounts and runs SQL changes for three separate reasons. Keep HTTP in the controller, pricing in a service and storage in a repository.

**6. How do you anticipate change?** Start with real requests. Ask whether the same person would ask for both changes for the same reason.

> **Remember** — A change to email wording should leave registration and storage rules untouched.

---

## 2. Open/Closed Principle (OCP)

### Core idea

**Open for extension** means you can add another exporter. **Closed for modification** means the report service already knows how to use it.

<details>
<summary>Try it first · A customer requests Markdown export. What should stay unchanged?</summary>

Keep the code that requests an export. Add a Markdown exporter and register it where formats are configured.

[Read the example](./OpenClosedPrinciple.ts)

</details>

**Analogy.** A new appliance comes with a plug that fits the existing socket. The electrician can leave the wall wiring alone.

### How it works

**How do you add Markdown to a CSV and JSON exporter?** Write an exporter that handles Markdown and register it under a new name. The report service already knows how to find an exporter and call it.

#### See the change in [OpenClosedPrinciple.ts](./OpenClosedPrinciple.ts)

Now suppose you also need to record every successful export. Compare what changes in each case.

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

**Where does a new format go?** At startup, call `service.addExportFormat("markdown", new MarkdownExporter())`. This setup code is the **composition root**, the place where the app creates and connects its objects. The service still calls `export()` the same way.

### TypeScript example

<details>
<summary>Add payment logging without editing the payment providers</summary>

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

</details>

### Design choices

#### Three ways to extend behaviour

- **Strategy** supplies another algorithm behind the same contract.
- **Registry** maps an input key to an implementation. Use a `Map` for dynamic registration or a `Record` for a known set of keys.
- **Decorator** wraps an existing operation to add work before or after it.

**What should stay stable?** Pick the change you expect. Here we expect new formats, so adding Markdown is easy. Changing the data in every row could still affect every exporter. This choice of what to protect is called **strategic closure**.

```text
Repeated branching                 One place to select
Controller ── if CSV / JSON        Controller ──▶ ReportService
Scheduler  ── if CSV / JSON        Scheduler  ──▶      │
                                                       ▼
                                                Format registry
                                               CSV / JSON / MD
```

**Warning signs.** Repeated type checks, a growing list of boolean flags, or a new format that requires edits to every caller. One small switch in the composition root may be enough.

**How should I store the formats?**

- **Known at compile time.** Use `satisfies Record<Format, Exporter>` so TypeScript flags a missing format.
- **Added while the program runs.** Use a registry. The example trims names, ignores case and rejects duplicates. Asking for an unknown format throws `UnsupportedFormatError`.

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

**LSP means a replacement must keep the original promises.** If the caller has to handle a surprise after swapping implementations, check which promise changed.

<details>
<summary>Try it first · A file store trims spaces on every write. Does it still satisfy the contract?</summary>

Write `'  hello  '` and read it back. If the contract promises exact content, getting `'hello'` breaks it even when both methods have the right types.

[Read the example](./LiskovSubstitutionPrinciple.ts)

</details>

**Analogy.** A replacement printer accepts every job but silently drops the last page. The buttons still work, yet the printer fails its most important promise.

### How it works

**Can a store that trims spaces replace an ordinary file store?** Try saving `"  hi  "` and reading it back. If the contract promises the exact text, getting `"hi"` breaks it. The method signatures can still match perfectly.

#### Diagnose the file stores

[Phase 1](./LiskovSubstitutionPrinciple.ts) promises that valid writes succeed and reads return the exact content.

| Replacement | What the caller sees | Broken promise |
| --- | --- | --- |
| Read-only store | Write always throws | An advertised operation must work |
| Three-file quota | Fourth valid write fails | The caller now has to check capacity |
| Trimming store | `"  hi  "` comes back as `"hi"` | Exact content must survive |

**Phase 2 splits the jobs.** A backup needs two things from the source, listing and reading. The destination only needs to write. A read-only store can now be a source without pretending it can save files.

```text
backup(source, destination)
         │           └─ needs write(name, content)
         └─ needs list() and read(name)

ReadOnlyFileStore  ──▶ valid source
WriteOnlyFileStore ──▶ valid destination
MemoryFileStore    ──▶ either role
```

**Why does the same quota pass in Phase 2?** The promise changed.

```text
Phase 1   All valid writes must work. A fourth write that fails breaks the promise.
Phase 2   Two files must fit. A later write may throw StorageWriteError.
          If a write fails, every earlier file must still be intact.
```

Also check that overwriting a file keeps its place in the list. A store that sorts filenames changes what callers see, even if it never loses a file.

A backup can still stop after copying two files. If the caller needs all files copied together or none at all, that is a stronger promise.

### TypeScript example

<details>
<summary>See a single shared check that catches unwanted trimming</summary>

Run the same suite against a fresh instance of every implementation. Include an intentionally broken implementation to check the tests themselves.

```ts
function checkExactWrite(store: { write(name: string, text: string): void; read(name: string): string }) {
  store.write("note", "  hi  ");
  if (store.read("note") !== "  hi  ") throw new Error("Content changed");
}
```

</details>

### Design choices

#### Five checks for a replacement

| Check | Ask yourself |
| --- | --- |
| Preconditions (before the call) | Does it accept every input the original accepted? |
| Postconditions (after the call) | On success, does it deliver every promised result? |
| Invariants | Can a failed write damage an existing file? |
| Errors | Can the caller handle every new failure under the existing contract? |
| History | Can a new operation change a value the caller expects to stay fixed? |

A common warning sign is a caller that checks `instanceof ReadOnlyFileStore` before writing. Split the capabilities with [ISP](#4-interface-segregation-principle-isp) or change the contract explicitly. A silent no-op can break a promise just as easily as an unexpected exception.

#### Variance in plain language

Imagine a pet clinic that accepts every dog and returns a treatment record.

| Part | Safe replacement | Unsafe replacement |
| --- | --- | --- |
| Input, **contravariance** | Accept any animal, including every dog | Accept only puppies |
| Output, **covariance** | Return a detailed treatment record with all promised fields | Return a summary with required fields missing |

**Memory aid.** A replacement may accept more inputs or give a stronger guarantee. It must never demand more from the caller or promise less.

**Where can TypeScript miss a mistake?**

- TypeScript sometimes accepts a method that only treats puppies where a method for all dogs is required. This is called **bivariance**. With `strictFunctionTypes`, a function property such as `treat: (dog: Dog) => RecordOfCare` catches that mistake.
- Giving someone your `Dog[]` as an `Animal[]` lets them add a cat. If they only need to look at the animals, accept a read-only array.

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

**ISP means a caller should depend only on the operations it uses.** A screen that shows a profile needs to find a user. It has no reason to ask for a delete operation.

<details>
<summary>Try it first · Does `registerIfNew()` need the ability to delete a user?</summary>

It only looks up an ID and saves a new user. `UserLookup & UserWriter` describes those two needs and lets a small test double provide just those methods.

[Read the example](./InterfaceSegregationPrinciple.ts)

</details>

**Analogy.** A hotel guest needs a key to one room. Housekeeping needs access to several rooms. Reception can issue keys. One hotel supports several roles.

### How it works

**Can a cache and a full repository serve the same screen?** Yes. Both have `findById()`. The screen can ask for `UserLookup` and use either one.

#### Start with the clients in [InterfaceSegregationPrinciple.ts](./InterfaceSegregationPrinciple.ts)

| Client | Needs | Contract |
| --- | --- | --- |
| `showProfile` | Find one user | `UserLookup` |
| `countUsers` | List users in this exercise | `UserListing` |
| `registerUser` | Save a user | `UserWriter` |
| `registerIfNew` | Look up and save | `UserLookup & UserWriter` |
| `removeUser` | Delete a user | `UserDeleter` |

One class can support several roles. Follow each row from the function on the left to the objects that can help it.

```text
Clients               Roles              Implementations
showProfile ────────▶ UserLookup   ◀──── Cache and repository
countUsers ─────────▶ UserListing  ◀──── Cache and repository
registerUser ───────▶ UserWriter   ◀──── Repository
removeUser ─────────▶ UserDeleter  ◀──── Repository
```

`registerIfNew` needs both `findById()` and `save()`. The `&` in `UserLookup & UserWriter` means one object must provide both. The repository qualifies. The cache can read but cannot save.

### TypeScript example

<details>
<summary>Use a one-method fake to display a profile</summary>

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

</details>

### Design choices

**How small should a contract be?** Look at the methods a caller uses together. For `showProfile`, one lookup is enough. The contract also says what a missing user means. `findById()` returns `undefined`, so the screen can show a fallback.

| Problem with a wide interface | Consequence |
| --- | --- |
| A read-only cache has to provide `save` | It may throw “unsupported” and violate LSP |
| A new write operation becomes mandatory | Read-only fakes must change too |
| A caller only needs a count | Fetching every record wastes time and memory |

For a small in-memory exercise, `findAll().length` is fine. If counting users becomes a frequent database operation, offer a `count()` role backed by a count query.

**When should you stop splitting?** If every client uses the same three methods together, keep them in one interface. Splitting them creates extra types without simplifying any caller.

**Is a narrow interface an access control rule?** No. It tells TypeScript what the caller needs. The service must still check who is allowed to delete a user.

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

**DIP lets business code define what it needs from outside services.** The reminder service needs the current time. A real clock and a test clock can both supply it. Both follow the same contract.

<details>
<summary>Try it first · How would you test a reminder that should go out tomorrow without waiting a day?</summary>

Give the notifier a fake clock and a sender that records messages. Move the clock across the deadline and check what was sent.

[Read the example](./DependencyInversionPrinciple.ts)

</details>

**Analogy.** A lamp expects power through a socket. A battery inverter or the grid can supply it. The lamp works with either source.

### How it works

**How do you test a reminder due in three days without waiting?** Give the reminder service a clock you can set and a sender that records messages. The service still makes the real decision about when to send.

#### Follow the arrows in [DependencyInversionPrinciple.ts](./DependencyInversionPrinciple.ts)

```text
                  needs                  implements
Expiry notifier ─────────▶ Clock ◀──────────────────── SystemClock / FakeClock
                └────────▶ NotificationSender ◀────── EmailSender / FakeSender
```

1. The **clock** tells the notifier what time it is.
2. The **notifier** checks the expiry date and decides whether to send.
3. The **sender** handles delivery. The test sender saves the message so you can inspect it.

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

<details>
<summary>Replace the system clock with a fixed time using one small interface</summary>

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

</details>

### Design choices

**What is inverted?** If the notifier creates an `EmailSender`, the business rule depends on a particular email provider. Reverse that dependency. Let the notifier define `send(to, body)` and ask providers to support it. If a provider already matches, use it directly. Otherwise an [Adapter](../design-patterns/NOTES.md#9-adapter-pattern) translates the call.

```text
Source dependencies
  Notifier ── uses ──▶ NotificationSender ◀── implements ── EmailSender

Runtime call
  Notifier ── send(to, body) ──▶ EmailSender
```

The top line shows which types the code depends on. The bottom line shows who calls whom. The notifier still starts delivery, even though it no longer needs to import a specific sender.

#### DIP, DI and IoC

| Term | Question | Example |
| --- | --- | --- |
| Dependency inversion (DIP) | What does the policy depend on? | A `Clock` contract it defines |
| Dependency injection (DI) | How does the object receive it? | Pass a clock to the constructor |
| Inversion of control (IoC) | Who controls an operation or its setup? | A framework constructs the notifier |
| Service locator | Where does the object find a dependency? | It calls a global container itself |

**Can I use DI and still break DIP?** Yes. Handing the notifier a vendor SDK is injection. If the notifier still builds vendor-specific requests, a new provider means editing the business code. Passing a `NotificationSender` keeps those details outside.

**What does the sender promise?**

| Outcome | What the caller knows |
| --- | --- |
| Success | The provider accepted the message. Delivery may happen later. |
| `invalid-recipient` | Correct the address before trying again. |
| `unavailable` | A later attempt may work. |
| `timeout` | The message might already have gone out. Retrying could send it twice. |

The sender handles its own timeout. Only the sender knows how to stop its underlying request. The notifier passes failures to its caller.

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

**6. Service locator or DI container?** A locator hides dependencies inside registry calls. Constructor injection makes them visible. You can pass them in manually. A container helps with many dependencies but adds setup and requires runtime tokens for interfaces.

**7. What makes a contract leaky?** `query(sql)` forces checkout to understand SQL. `getTotalMinor(orderId)` expresses the value checkout needs.

**8. How does this relate to hexagonal architecture?** A port is a contract at the boundary. An adapter connects that port to infrastructure such as SMTP.

**9. What if `Orders` needs `Users` and `Users` needs `Orders`?** Creating either one now requires the other. Move the shared workflow into a service that calls both, or give one side a smaller contract so it no longer imports the other class.

> **Remember** — The notifier owns the decision. The clock and sender supply the details.
