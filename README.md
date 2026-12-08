# Low-Level Design (LLD) in TypeScript

A structured collection of **Low-Level Design (LLD)** theory notes, interview Q&As, and runnable **TypeScript** examples covering OOP fundamentals, SOLID principles, design patterns, and real-world design problems.

---

## Metadata

| Property | Details |
| --- | --- |
| **Repository** | `Low-Level-Design-TS` |
| **Language** | TypeScript |
| **Topics** | OOP, SOLID Principles, Design Patterns, LLD Problems |
| **Prerequisites** | Node.js (v22.6+ for native type-stripping, or any Node.js LTS with `tsx` / `tsc`) |
| **Format** | Concept notes + interview Q&As in `NOTES.md` alongside standalone `.ts` examples per folder |

---

## Repository Structure

```text
Low-Level-Design-TS/
├── README.md
├── OOPS/
│   ├── NOTES.md
│   ├── Abstraction.ts
│   ├── Encapsulation.ts
│   ├── Inheritance.ts
│   ├── Polymorphism.ts
│   └── Composition.ts
├── SOLID/
│   ├── NOTES.md
│   └── SingleResponsibility.ts
├── DESIGN PATTERNS/          # Upcoming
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

### 3. DESIGN PATTERNS *(Planned)*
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

Each `.ts` file is self-contained and has no external package dependencies.

### Option 1: Run any file with `tsx` (Recommended)

Works for **all** files (including files that use TypeScript constructor parameter properties such as `SOLID/SingleResponsibility.ts`):

```bash
npx tsx OOPS/Abstraction.ts
npx tsx SOLID/SingleResponsibility.ts
```

### Option 2: Compile with `tsc` and run with `node`

Works for **all** files:

```bash
npx tsc SOLID/SingleResponsibility.ts --target ES2022 --module commonjs --outDir dist
node dist/SingleResponsibility.js
```

### Option 3: Run directly with Node.js (type-stripping)

Node.js (v22.6+ / v24+ / v26+) can execute TypeScript files directly when they do not use TypeScript-only runtime syntax like constructor parameter properties:

```bash
node OOPS/Abstraction.ts
node OOPS/Encapsulation.ts
node OOPS/Inheritance.ts
node OOPS/Polymorphism.ts
node OOPS/Composition.ts
```

> **Note:** `SOLID/SingleResponsibility.ts` uses constructor parameter properties (`constructor(private ...)`), which Node's strip-only mode does not transform. Use **Option 1** or **Option 2** for it.

---

## Type-Checking

To verify strict TypeScript compilation on any file without emitting output:

```bash
npx tsc --noEmit --strict --noImplicitOverride OOPS/Inheritance.ts
```
