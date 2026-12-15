# Low-Level Design (LLD) in TypeScript

A structured collection of **Low-Level Design (LLD)** theory notes, interview Q&As, and runnable **TypeScript** examples covering OOP fundamentals, SOLID principles, design patterns, and real-world design problems.

---

## Metadata

| Property | Details |
| --- | --- |
| **Repository** | `Low-Level-Design-TS` |
| **Language** | TypeScript |
| **Topics** | OOP, SOLID Principles, Design Patterns, LLD Problems |
| **Prerequisites** | Node.js (v22.18+ for unflagged native type-stripping, or any Node.js LTS with `tsx` / `tsc`) |
| **Format** | Concept notes + interview Q&As in `NOTES.md` alongside standalone `.ts` examples per folder |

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
├── design-patterns/          # Upcoming
└── PROBLEMS/                 # Upcoming
```

---

## Contents

### 1. [OOPS](./OOPS/NOTES.md)
| # | Topic | Code Example |
| --- | --- | --- |
| 1 | [Abstraction](./OOPS/NOTES.md#1-abstraction) | [Abstraction.ts](./OOPS/Abstraction.ts) |
| 2 | [Encapsulation](./OOPS/NOTES.md#2-encapsulation) | [Encapsulation.ts](./OOPS/Encapsulation.ts) |
| 3 | [Inheritance](./OOPS/NOTES.md#3-inheritance) | [Inheritance.ts](./OOPS/Inheritance.ts) |
| 4 | [Polymorphism](./OOPS/NOTES.md#4-polymorphism) | [Polymorphism.ts](./OOPS/Polymorphism.ts) |
| 5 | [Composition vs Inheritance](./OOPS/NOTES.md#5-composition-vs-inheritance) | [Composition.ts](./OOPS/Composition.ts) |

### 2. [SOLID](./SOLID/NOTES.md)
| # | Topic | Code Example |
| --- | --- | --- |
| 1 | [Single Responsibility Principle (SRP)](./SOLID/NOTES.md#1-single-responsibility-principle-srp) | [SingleResponsibility.ts](./SOLID/SingleResponsibility.ts) |
| 2 | [Open/Closed Principle (OCP)](./SOLID/NOTES.md#2-openclosed-principle-ocp) | [OpenClosedPrinciple.ts](./SOLID/OpenClosedPrinciple.ts) |
| 3 | [Liskov Substitution Principle (LSP)](./SOLID/NOTES.md#3-liskov-substitution-principle-lsp) | [LiskovSubstitutionPrinciple.ts](./SOLID/LiskovSubstitutionPrinciple.ts) |
| 4 | [Interface Segregation Principle (ISP)](./SOLID/NOTES.md#4-interface-segregation-principle-isp) | [InterfaceSegregationPrinciple.ts](./SOLID/InterfaceSegregationPrinciple.ts) |
| 5 | [Dependency Inversion Principle (DIP)](./SOLID/NOTES.md#5-dependency-inversion-principle-dip) | [DependencyInversionPrinciple.ts](./SOLID/DependencyInversionPrinciple.ts) |

### 3. design-patterns *(Planned)*
- Creational, Structural, and Behavioural patterns in TypeScript.

### 4. PROBLEMS *(Planned)*
- End-to-end machine-coding & LLD case studies.

---

## How to Run

Clone the repository:

```bash
git clone https://github.com/Mayuurrr/Low-Level-Design-TS.git
cd Low-Level-Design-TS
```

Each `.ts` file is self-contained, uses `erasableSyntaxOnly`-compatible TypeScript (no runtime-only syntax like parameter properties or enums), and has no external package dependencies.

### Option 1: Run all tests (`npm test`)

Runs every example file and verifies its built-in assertions:

```bash
npm test
```

### Option 2: Run any file directly with Node.js (v22.18+)

```bash
node OOPS/Abstraction.ts
node OOPS/Encapsulation.ts
node OOPS/Inheritance.ts
node OOPS/Polymorphism.ts
node OOPS/Composition.ts
node SOLID/SingleResponsibility.ts
node SOLID/OpenClosedPrinciple.ts
node SOLID/LiskovSubstitutionPrinciple.ts
node SOLID/InterfaceSegregationPrinciple.ts
node SOLID/DependencyInversionPrinciple.ts
```

*(On Node.js v22.6–v22.17, pass `--experimental-strip-types`.)*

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

Verify strict TypeScript compilation across the entire repository (`strict`, `noImplicitOverride`, `noUnusedParameters`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly`):

```bash
npm run typecheck
```
