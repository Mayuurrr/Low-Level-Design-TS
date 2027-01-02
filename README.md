# Low-Level Design (LLD) in TypeScript

Start with one of the [21 TypeScript examples](#contents). Read its core idea, predict the answer to the short question, then expand the answer and run the example. The longer explanations and interview questions are there for revision.

---

## Metadata

| Property | Details |
| --- | --- |
| **Repository** | `Low-Level-Design-TS` |
| **Language** | TypeScript |
| **Topics** | OOP, SOLID Principles, Design Patterns, LLD Problems |
| **Prerequisites** | Node.js v22.18+ (for native type-stripping, or any Node.js LTS with `tsx` / `tsc`) |
| **Format** | Concept notes + interview Q&As in `NOTES.md` alongside standalone `.ts` examples per folder |

---

## Progress

| Stage | Status | What is covered |
| --- | --- | --- |
| 1. [OOPS](./OOPS/NOTES.md) | Done (5 of 5) | Abstraction, Encapsulation, Inheritance, Polymorphism, Composition vs Inheritance |
| 2. [SOLID](./SOLID/NOTES.md) | Done (5 of 5) | SRP, OCP, LSP, ISP, DIP |
| 3. [design-patterns](./design-patterns/NOTES.md) | In Progress | Strategy, Decorator, Factory, Observer, Command, State, Builder, Singleton, Adapter, Facade, Template Method |
| 4. PROBLEMS | Planned | Classic machine-coding / LLD problems |

---

## Interview warm-up

**Design a food order in five minutes.** A customer pays ₹500. They can cancel before shipping. A paid cancellation refunds the full amount. The restaurant and customer both need updates. Tomorrow the app will offer express delivery.

Before opening the answers, sketch the objects, name the rule each owns and write three tests.

<details>
<summary>1. Which object protects the refund rule?</summary>

The order owns cancellation. Call `order.cancel()` and let the order decide whether a refund is due. Keep its payment amount and status private. The caller needs a small [abstraction](./OOPS/NOTES.md#1-abstraction), and the order uses [encapsulation](./OOPS/NOTES.md#2-encapsulation) to prevent a second refund.

</details>

<details>
<summary>2. Which parts should vary independently?</summary>

Delivery pricing can be a [Strategy](./design-patterns/NOTES.md#1-strategy-pattern). Order status changes what cancellation does, which suggests [State](./design-patterns/NOTES.md#6-state-pattern). A small transition table is enough if the rules stay simple. Independent listeners can use [Observer](./design-patterns/NOTES.md#4-observer-pattern) to react after a successful change.

</details>

<details>
<summary>3. How would you test the design?</summary>

| Given | When | Expect |
| --- | --- | --- |
| A new order | Cancel | Cancelled with no refund |
| A paid order | Cancel twice | One ₹500 refund, second cancellation rejected |
| A shipped order | Cancel | Rejected, unchanged history, no refund |

Use a fake refund service to count calls. Let the order workflow define the refund operation it needs, then inject the fake. That is [dependency inversion](./SOLID/NOTES.md#5-dependency-inversion-principle-dip) in the design and dependency injection in the setup.

</details>

**Machine-coding follow-up.** Implement cancellation first. Then add express pricing and show which tests passed without changes. Compare your solution with [State.ts](./design-patterns/State.ts) and [Strategy.ts](./design-patterns/Strategy.ts).

---

## Repository Structure

```text
Low-Level-Design-TS/
├── README.md
├── package.json
├── tsconfig.json
├── .gitignore
├── OOPS/
│   ├── NOTES.md
│   ├── Abstraction.ts
│   ├── Encapsulation.ts
│   ├── Inheritance.ts
│   ├── Polymorphism.ts
│   └── Composition.ts
├── SOLID/
│   ├── NOTES.md
│   ├── SingleResponsibility.ts
│   ├── OpenClosedPrinciple.ts
│   ├── LiskovSubstitutionPrinciple.ts
│   ├── InterfaceSegregationPrinciple.ts
│   └── DependencyInversionPrinciple.ts
├── design-patterns/
│   ├── NOTES.md
│   ├── Strategy.ts
│   ├── Decorator.ts
│   ├── Factory.ts
│   ├── Observer.ts
│   ├── Command.ts
│   ├── State.ts
│   ├── Builder.ts
│   ├── Singleton.ts
│   ├── Adapter.ts
│   ├── Facade.ts
│   └── TemplateMethod.ts    # CSV and JSON user import
└── PROBLEMS/                 # Upcoming
```

---

## Contents

### 1. [OOPS](./OOPS/NOTES.md)
| # | Topic | Key idea | Code Example |
| --- | --- | --- | --- |
| 1 | [Abstraction](./OOPS/NOTES.md#1-abstraction) | Call a simple operation without knowing its internal steps | [Abstraction.ts](./OOPS/Abstraction.ts) |
| 2 | [Encapsulation](./OOPS/NOTES.md#2-encapsulation) | Keep data and the rules for changing it together | [Encapsulation.ts](./OOPS/Encapsulation.ts) |
| 3 | [Inheritance](./OOPS/NOTES.md#3-inheritance) | Let a child reuse a parent’s behaviour while keeping its promises | [Inheritance.ts](./OOPS/Inheritance.ts) |
| 4 | [Polymorphism](./OOPS/NOTES.md#4-polymorphism) | Call the same method on different objects and let each supply its own behaviour | [Polymorphism.ts](./OOPS/Polymorphism.ts) |
| 5 | [Composition vs Inheritance](./OOPS/NOTES.md#5-composition-vs-inheritance) | Combine parts that change independently, such as a formatter and a log destination | [Composition.ts](./OOPS/Composition.ts) |

### 2. [SOLID](./SOLID/NOTES.md)
| # | Topic | Key idea | Code Example |
| --- | --- | --- | --- |
| 1 | [Single Responsibility Principle (SRP)](./SOLID/NOTES.md#1-single-responsibility-principle-srp) | Group rules that change for the same reason | [SingleResponsibility.ts](./SOLID/SingleResponsibility.ts) |
| 2 | [Open/Closed Principle (OCP)](./SOLID/NOTES.md#2-openclosed-principle-ocp) | Add another format without rewriting the report service | [OpenClosedPrinciple.ts](./SOLID/OpenClosedPrinciple.ts) |
| 3 | [Liskov Substitution Principle (LSP)](./SOLID/NOTES.md#3-liskov-substitution-principle-lsp) | Swap implementations and check that the caller still gets the promised behaviour | [LiskovSubstitutionPrinciple.ts](./SOLID/LiskovSubstitutionPrinciple.ts) |
| 4 | [Interface Segregation Principle (ISP)](./SOLID/NOTES.md#4-interface-segregation-principle-isp) | Give each caller only the methods it needs | [InterfaceSegregationPrinciple.ts](./SOLID/InterfaceSegregationPrinciple.ts) |
| 5 | [Dependency Inversion Principle (DIP)](./SOLID/NOTES.md#5-dependency-inversion-principle-dip) | Let business rules define what they need from outside services | [DependencyInversionPrinciple.ts](./SOLID/DependencyInversionPrinciple.ts) |

### 3. [design-patterns](./design-patterns/NOTES.md)
| # | Pattern | Key idea | Code Example |
| --- | --- | --- | --- |
| 1 | [Strategy](./design-patterns/NOTES.md#1-strategy-pattern) | Choose a pricing rule and let the calculator use it | [Strategy.ts](./design-patterns/Strategy.ts) |
| 2 | [Decorator](./design-patterns/NOTES.md#2-decorator-pattern) | Wrap a coffee to add extras one at a time | [Decorator.ts](./design-patterns/Decorator.ts) |
| 3 | [Factory](./design-patterns/NOTES.md#3-factory-pattern) | Create the right exporter from a format name | [Factory.ts](./design-patterns/Factory.ts) |
| 4 | [Observer](./design-patterns/NOTES.md#4-observer-pattern) | Notify all interested listeners when a price changes | [Observer.ts](./design-patterns/Observer.ts) |
| 5 | [Command](./design-patterns/NOTES.md#5-command-pattern) | Save an edit as an object so the editor can run or undo it | [Command.ts](./design-patterns/Command.ts) |
| 6 | [State](./design-patterns/NOTES.md#6-state-pattern) | Let the current order status decide what an action does | [State.ts](./design-patterns/State.ts) |
| 7 | [Builder](./design-patterns/NOTES.md#7-builder-pattern) | Assemble a query step by step and return an immutable snapshot with `build()` | [Builder.ts](./design-patterns/Builder.ts) |
| 8 | [Singleton](./design-patterns/NOTES.md#8-singleton-pattern) | Share one database instance, including the first connection attempt | [Singleton.ts](./design-patterns/Singleton.ts) |
| 9 | [Adapter](./design-patterns/NOTES.md#9-adapter-pattern) | Let checkout use two payment SDKs through one `charge()` method | [Adapter.ts](./design-patterns/Adapter.ts) |
| 10 | [Facade](./design-patterns/NOTES.md#10-facade-pattern) | Place an order through one call that coordinates stock, payment, shipping and notification | [Facade.ts](./design-patterns/Facade.ts) |
| 11 | [Template Method](./design-patterns/NOTES.md#11-template-method-pattern) | Keep the steps in order and let subclasses fill in the differences | [TemplateMethod.ts](./design-patterns/TemplateMethod.ts) |

### 4. PROBLEMS *(Planned)*
- End-to-end machine-coding & LLD case studies.

---

## How to Run

Clone the repository:

```bash
git clone https://github.com/Mayuurrr/Low-Level-Design-TS.git
cd Low-Level-Design-TS
npm install
```

Each `.ts` file is self-contained, uses `erasableSyntaxOnly`-compatible TypeScript (no runtime-only syntax like parameter properties or enums), and has no external runtime dependencies.

### Option 1: Everything at once

```bash
npm run check      # type-check, then run every example file
```

or separately:

```bash
npm run typecheck  # strict TypeScript across the whole repo
npm test           # runs all 21 examples, including the CSV and JSON importer
```

### Option 2: Run one file directly (Node.js v22.18+)

```bash
node SOLID/DependencyInversionPrinciple.ts
```

*(On Node.js v22.6 to v22.17, pass `--experimental-strip-types`.)*

### Option 3: Run with `tsx` or compile with `tsc`

```bash
npx tsx OOPS/Abstraction.ts
```

Or compile to `dist/` and run with Node:

```bash
npx tsc --noEmit false --outDir dist
node dist/OOPS/Abstraction.js
```

---

## Type-Checking

`npm run typecheck` verifies strict TypeScript across the entire repository (`strict`, `noImplicitOverride`, `noUnusedParameters`, `noUncheckedIndexedAccess`, `noFallthroughCasesInSwitch`, `erasableSyntaxOnly`, `verbatimModuleSyntax`).
