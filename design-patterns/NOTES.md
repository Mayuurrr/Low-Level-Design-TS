# Design Patterns Notes

## Table of Contents

1. [Strategy Pattern](#1-strategy-pattern) — [Strategy.ts](./Strategy.ts)

---

## 1. Strategy Pattern

### What it is and why it exists

**Strategy** lets you define a family of interchangeable algorithms, put each behind a common interface, and pick one at runtime. The class that uses them (the **context**) doesn't know or care which one it's running.

It exists to eliminate `if/else` or `switch` chains that choose behaviour by type. Those chains grow with every new variant, and every change forces you to edit tested code. Strategy is the **Open/Closed Principle (OCP)** applied directly: add a new strategy class and leave existing code alone. It also relies on **Dependency Inversion (DIP)**, since the context depends on an interface rather than concrete algorithms.

### Real-world analogy

Google Maps route modes. The destination is the same, but you choose driving, walking, or cycling, and each computes the route differently. The app (context) simply asks the chosen mode for a route.

### Structure

```text
┌───────────────┐   has-a    ┌──────────────────┐
│    Context    │──────────▶ │ <<interface>>    │
│ setStrategy() │            │    Strategy      │
│ doWork()      │            │ execute(data)    │
└───────────────┘            └────────▲─────────┘
                                      │ implements
                      ┌───────────────┼───────────────┐
               StrategyA          StrategyB       StrategyC
```

- **Strategy:** the common interface.
- **ConcreteStrategy:** one algorithm implementation each.
- **Context:** holds a strategy, delegates work to it, and can swap it at runtime.

### TypeScript example

**Bad: a conditional chain**

```ts
class Checkout {
  pay(method: "card" | "upi" | "wallet", amount: number): string {
    if (method === "card") return `Card: charged ${amount + amount * 0.02}`;
    if (method === "upi") return `UPI: charged ${amount}`;
    if (method === "wallet") return `Wallet: charged ${amount - 10}`;
    throw new Error("Unknown method");
  }
}
// New method (e.g. netbanking)? You must edit Checkout. Every method's logic lives in one class.
```

**Good: Strategy**

```ts
interface PaymentStrategy {
  pay(amount: number): string;
}

class CardPayment implements PaymentStrategy {
  pay(amount: number) { return `Card: charged ${amount + amount * 0.02}`; }
}

class UpiPayment implements PaymentStrategy {
  pay(amount: number) { return `UPI: charged ${amount}`; }
}

class WalletPayment implements PaymentStrategy {
  pay(amount: number) { return `Wallet: charged ${amount - 10}`; }
}

class Checkout {
  constructor(private strategy: PaymentStrategy) {}
  setStrategy(strategy: PaymentStrategy) { this.strategy = strategy; }
  pay(amount: number) { return this.strategy.pay(amount); }
}

const checkout = new Checkout(new UpiPayment());
console.log(checkout.pay(500));          // UPI: charged 500
checkout.setStrategy(new CardPayment());
console.log(checkout.pay(500));          // Card: charged 510
```

Adding netbanking means writing one new class. `Checkout` stays untouched.

### When to use it, and when NOT to

**Use it when:**

- You have multiple ways to do the same job (pricing, sorting, routing, validation, payment, compression).
- You see conditionals that switch on a `"type"` or `"mode"`.
- The algorithm needs to change at runtime or per request.
- You want each algorithm unit-tested in isolation.

**Don't use it when:**

- You have only two stable variants that will never grow—a plain `if` is clearer.
- The variants differ only by data, not behaviour—a config object is enough.
- Callers would need to understand every strategy's internals just to pick one—you've moved the complexity, not removed it.

### TypeScript, Node and React notes

- **Functions are strategies.** In TypeScript, a strategy is often just a function type: `type Discount = (price: number) => number`. Use a class only when the strategy needs state or multiple methods.
- **Lookup map instead of `switch`:** `const strategies: Record<PaymentMethod, PaymentStrategy> = {...}` selects the strategy from a string key, such as a request parameter. This is where Strategy meets Factory.
- **Node:** Passport.js authentication strategies are a textbook real-world example. `Array.prototype.sort(compareFn)` is Strategy too.
- **React:** Passing a render function or a component as a prop (`renderItem`, `as={Component}`) is Strategy, as is picking a validator or formatter function per form field.

### What I Got Wrong the First Time

- **Swallowing the error in `catch`:** Printing a fixed `"Invalid weight caught"` string ignored the actual caught `error`, so any unexpected exception inside a strategy would have been disguised as a validation failure. Narrowing `error instanceof Error` and asserting the message (and rethrowing unexpected errors) verifies the real cause.
- **Naming the role interface `ShippingType`:** `ShippingType` reads like an enum or category tag rather than a behavioural contract. Renaming it to `ShippingStrategy` makes the pattern and role clear.
- **Unused parameters under strict TypeScript:** `StandardShipping` and `FreeShipping` don't use `weightKg`, which fails `noUnusedParameters` unless prefixed with `_weightKg`.

### Interview Questions & Answers

**1. Strategy vs State: what is the difference if their UML structure looks almost identical?**

Both patterns delegate work from a `Context` to an interface, so their class diagrams look nearly identical, but their **intent and control flow** differ:

- **Strategy:** The *client* chooses which strategy to pass to the context, strategies are independent and unaware of one another, and each represents a different way to perform the same operation (e.g., `CardPayment` vs `UpiPayment`).
- **State:** The *context or the state objects themselves* manage transitions as the object's lifecycle evolves, and states often know about neighbouring states so they can transition the context to the next state (e.g., an `Order` moving from `Draft` → `Paid` → `Shipped`).

**2. How does Strategy relate to the Open/Closed Principle (OCP) and Dependency Inversion (DIP)?**

- **OCP:** Instead of modifying an `if/else` or `switch` inside `Checkout` or `ShippingCalculator` every time a new rule arrives, you extend the system by adding a new class implementing the strategy interface. The context remains closed for modification and open for extension.
- **DIP:** The context (high-level policy) depends on an abstraction (`ShippingStrategy`) that it owns rather than concrete implementations (`ExpressShipping`, `StandardShipping`). Any wiring happens in the composition root or a lookup registry.

**3. Strategy vs Template Method: when would you pick one over the other?**

| Aspect | Strategy | Template Method |
| --- | --- | --- |
| **Mechanism** | Composition (delegates to an injected object) | Inheritance (subclass overrides `protected` hook steps) |
| **Granularity** | Swaps the *entire* algorithm | Varies only *specific steps* inside a fixed skeleton |
| **When chosen** | Runtime (can swap dynamically via `setStrategy()`) | Compile-time (fixed by subclass instantiation) |
| **Coupling** | Loose (only depends on the interface) | Tighter (subclass coupled to base class lifecycle) |

Prefer **Strategy** by default for flexibility and easy testing; use **Template Method** when a base class must guarantee an invariant step order and subclasses only plug in small hooks.

**4. How do you pick a strategy at runtime without reintroducing a big `switch`?**

- **Direct injection:** The caller or composition root passes the chosen strategy into the constructor (`new ShippingCalculator(new ExpressShipping())`) or swaps it via `setStrategy(...)`.
- **Registry / lookup map:** When choosing from an input key (such as an API query parameter `"express"`), map keys to strategies in a `Map<string, ShippingStrategy>` or `Record<Mode, ShippingStrategy>` (often wrapped in a Factory). Adding a new mode is one entry in the registry, and TypeScript's `Record<UnionKey, Strategy>` enforces at compile time that no key is forgotten.

**5. What are the downsides of the Strategy pattern?**

- **Extra classes and indirection:** Over-engineering if you only have one or two simple, stable branches—a plain `if` or a single function type (`(weightKg: number) => number`) is cleaner in TypeScript.
- **Client awareness:** Callers (or a factory) must know which concrete strategies exist in order to pick the right one.
- **Contract pressure:** All strategies must share the same method signature; if one strategy needs extra data, you either widen the shared parameter object or pass strategy-specific config into its constructor.

> **Remember:** Use Strategy to replace growing type-based conditionals with interchangeable implementations behind a clean contract—and in TypeScript, reach for a plain function type whenever a strategy has no state or multiple methods.
