# Design Patterns Notes

## Table of Contents

1. [Strategy Pattern](#1-strategy-pattern) — [Strategy.ts](./Strategy.ts)
2. [Decorator Pattern](#2-decorator-pattern) — [Decorator.ts](./Decorator.ts)
3. [Factory Pattern](#3-factory-pattern) — [Factory.ts](./Factory.ts)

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

---

## 2. Decorator Pattern

### What it is and why it exists

**Decorator** lets you add behaviour to an object by wrapping it in another object that implements the same interface. Each wrapper does its own bit of extra work, then delegates to the object it wraps. You can stack wrappers in any order and combination at runtime.

It exists to avoid **subclass explosion**. If you want a coffee with optional milk, sugar, and an extra shot, inheritance forces `EspressoWithMilk`, `EspressoWithMilkAndSugar`, and so on—one class per combination. Decorator gives you $N$ small wrappers instead of $2^N$ subclasses. It follows the **Open/Closed Principle (OCP)** (extend by wrapping, not editing) and favours **composition over inheritance**.

### Real-world analogy

Layers of clothing. You're still the same person, but a jacket adds warmth and a raincoat adds waterproofing. You can stack them in any order, and each layer works without knowing what's beneath it.

### Structure

```text
┌──────────────────┐
│ <<interface>>    │
│   Component      │◀──────────────────────┐
│ operation()      │                       │ wraps (has-a)
└────────▲─────────┘                       │
         │ implements                      │
┌────────┴──────────┐            ┌─────────┴──────────┐
│ ConcreteComponent │            │     Decorator      │
│ (the base object) │            │ inner: Component   │
└───────────────────┘            │ operation() → inner│
                                 └─────────▲──────────┘
                                           │ extends
                                  DecoratorA, DecoratorB
```

- **Component:** the shared interface.
- **ConcreteComponent:** the plain base object being wrapped.
- **Decorator:** implements `Component`, holds a `Component`, and forwards calls to it.
- **ConcreteDecorators:** add behaviour before or after forwarding.

### TypeScript example

**Bad: subclass per combination**

```ts
class Message { send() { return "Hello"; } }
class EncryptedMessage extends Message { send() { return `enc(${super.send()})`; } }
class CompressedMessage extends Message { send() { return `zip(${super.send()})`; } }
class EncryptedCompressedMessage extends Message {
  send() { return `enc(zip(${super.send()}))`; }
}
// Add logging? Now you need Logged, LoggedEncrypted, LoggedCompressed, LoggedEncryptedCompressed...
```

**Good: Decorator**

```ts
interface Message {
  send(): string;
}

class PlainMessage implements Message {
  constructor(private text: string) {}
  send() { return this.text; }
}

abstract class MessageDecorator implements Message {
  constructor(protected inner: Message) {}
  send() { return this.inner.send(); }
}

class Encrypted extends MessageDecorator {
  send() { return `enc(${this.inner.send()})`; }
}

class Compressed extends MessageDecorator {
  send() { return `zip(${this.inner.send()})`; }
}

const msg = new Encrypted(new Compressed(new PlainMessage("Hello")));
console.log(msg.send()); // enc(zip(Hello))
```

Any combination, any order, no new combination classes.

### When to use it, and when NOT to

**Use it when:**

- You need to add responsibilities to individual objects dynamically, without affecting other instances.
- Combinations of optional features would otherwise cause subclass explosion.
- You can't or shouldn't modify the original class (third-party or already-tested code).

**Don't use it when:**

- You have only one or two fixed variants—plain inheritance or a config option is simpler.
- Order of wrapping matters a lot and is easy to get wrong (e.g., encrypt-then-compress vs compress-then-encrypt)—document it or hide it behind a builder.
- The interface is large—every decorator must forward every method, which gets tedious.
- Callers need the concrete type back—wrapping hides the underlying concrete class behind the shared interface.

### TypeScript, Node and React notes

- **Functions can be decorators.** Higher-order functions are the idiomatic TypeScript/JS version: `withLogging(fn)`, `withRetry(fn)`, and `withCache(fn)` each take a function and return a function with the same signature.
- **Express/Koa middleware** is a decorator-like chain: each layer wraps the handler with extra behaviour.
- **React:** Higher-Order Components (`withAuth(Component)`) are literally this pattern (custom hooks have mostly replaced them, though interviewers still ask about them).
- **Don't confuse with `@decorator` syntax** (used in NestJS and Angular): `@Injectable()` / `@Get()` is a language feature for attaching metadata or modifying classes/methods at definition time, whereas the Decorator *pattern* is runtime object wrapping.

### What I Got Wrong the First Time

- **Naming decorators with action verbs vs noun layers:** Naming classes `AddMilk`, `AddSugar`, and `AddExtraShot` works, though in larger systems noun-style names (`MilkDecorator` or `WithMilk`) often read more naturally when stacked.
- **Keeping forwarding consistent:** In a base decorator (`CoffeeDecorator`), keeping the inner `coffee` `private readonly` and delegating via `super.description()` / `super.cost()` prevents subclasses from bypassing the base delegation contract—though subclasses must remember to call `super`.
- **Missing automated checks:** Relying on four `console.log` lines without `assert` checks wouldn't catch a wrong cost sum or flipped description order.

### Interview Questions & Answers

**1. Decorator vs Inheritance: why choose Decorator over subclassing?**

Inheritance adds behaviour **statically at compile time** to an entire class and quickly causes a **combinatorial explosion** when features can be mixed and matched ($2^N$ subclasses for $N$ independent add-ons). Decorator adds behaviour **dynamically at runtime** to individual object instances by wrapping them, so $N$ small decorator classes cover every combination and can even be stacked repeatedly (e.g., double milk).

**2. Decorator vs Proxy vs Adapter: how do they differ?**

All three wrap another object, so interviewers compare them directly:

| Pattern | Interface | Intent |
| --- | --- | --- |
| **Decorator** | Same interface as wrapped object | Adds extra behaviour/responsibilities and is stacked by the client |
| **Proxy** | Same interface as wrapped object | Controls access (lazy loading, auth, rate limiting, caching) and often manages the target's lifecycle |
| **Adapter** | Different (target) interface | Translates an incompatible interface into the one the client expects |

**3. Does the order of decorators matter?**

Often yes. Each decorator sees the result of the wrapper immediately inside it, so `Encrypted(Compressed(msg))` differs from `Compressed(Encrypted(msg))` (compressing already-encrypted random bytes barely shrinks anything). Even in `AddSugar(AddMilk(Espresso))`, the order changes the output string (`"Espresso, Milk, Sugar"` vs `"Espresso, Sugar, Milk"`). Always design and document the expected stacking order—or encapsulate standard combinations in a builder/factory.

**4. What are the downsides of the Decorator pattern?**

- **Lots of small wrapper classes and boilerplate:** If the component interface has 10 methods, every decorator must implement and forward all 10 (unless a base decorator forwards them).
- **Order sensitivity and debugging:** Deeply nested stacks (`new A(new B(new C(base)))`) can be harder to inspect in a debugger and break if stacked in the wrong order.
- **Loss of concrete identity:** Callers see only the interface (`Coffee`), not the concrete base class (`Espresso`).

**5. What are real-world examples of the Decorator pattern?**

- **Java I/O streams:** `new BufferedReader(new FileReader("data.txt"))`.
- **Node/TypeScript utilities:** `withRetry(fn)`, `withTimeout(fn)`, `withCache(fn)`, and logging/auditing wrappers (such as `LoggingFileStore` in LSP and `AuditedReportService` in OCP).
- **Web & UI:** Express/Koa middleware pipelines and React Higher-Order Components (`withAuth(Component)`).

> **Remember:** Decorator wraps an object behind the same interface to layer behaviour dynamically at runtime—giving you $N$ composable wrappers instead of $2^N$ subclasses, as long as the interface stays small and stacking order is clear.

---

## 3. Factory Pattern

### What it is and why it exists

A **Factory** moves the decision of which concrete class to create out of the client and into one dedicated place. The client asks for "a thing of kind X" and gets back an object through a common interface, without ever writing `new ConcreteClass()` itself.

It exists because scattered `new` calls and `if/switch` chains on a type tie your code to concrete classes. Every new variant forces edits in every place that creates objects. With a factory, creation logic lives in one spot, and client code depends only on the interface (**Dependency Inversion**).

You'll hear three related names in interviews:

- **Simple Factory:** one class or function with a `create(type)` method. Not an official GoF pattern, but the most common form.
- **Factory Method:** a base class declares `createProduct()`, and subclasses decide which product to make.
- **Abstract Factory:** creates families of related objects (e.g., a Dark theme's button, input, and modal) that must match.

### Real-world analogy

Ordering at a restaurant. You say "one margherita" from the menu. The kitchen decides how it's made and which ingredients and oven to use. You get a pizza, and you never touch the dough.

### Structure

```text
Client ──asks──▶ Factory.create(kind) ──returns──▶ <<interface>> Product
                        │                                 ▲
                        │ knows how to build              │ implements
                        ▼                        ┌────────┼────────┐
              (map / switch of kinds)       ProductA  ProductB  ProductC
```

- **Product:** the common interface.
- **ConcreteProducts:** the variants.
- **Factory:** picks and builds the right product.
- **Client:** uses only `Product` and the factory.

### TypeScript example

**Bad: client builds concrete classes itself**

```ts
class EmailNotifier { send(msg: string) { console.log(`Email: ${msg}`); } }
class SmsNotifier   { send(msg: string) { console.log(`SMS: ${msg}`); } }

function notify(channel: string, msg: string) {
  if (channel === "email") new EmailNotifier().send(msg);
  else if (channel === "sms") new SmsNotifier().send(msg);
  else throw new Error("Unknown channel");
}
// Every caller that creates notifiers repeats this switch. A new channel = edit all of them.
```

**Good: factory**

```ts
interface Notifier {
  send(msg: string): void;
}

class EmailNotifier implements Notifier {
  send(msg: string) { console.log(`Email: ${msg}`); }
}

class SmsNotifier implements Notifier {
  send(msg: string) { console.log(`SMS: ${msg}`); }
}

type Channel = "email" | "sms";

class NotifierFactory {
  private static creators: Record<Channel, () => Notifier> = {
    email: () => new EmailNotifier(),
    sms: () => new SmsNotifier(),
  };

  static create(channel: Channel): Notifier {
    return this.creators[channel]();
  }
}

NotifierFactory.create("sms").send("Your OTP is 4821"); // SMS: Your OTP is 4821
```

Callers only know `Notifier` and the factory. Adding push means one new class and one map entry (and `Record<Channel, ...>` makes the compiler force you to handle every channel).

### When to use it, and when NOT to

**Use it when:**

- The exact class depends on runtime input (config, env, request param, user choice).
- Construction is non-trivial (many dependencies, setup steps) and you don't want callers repeating it.
- You want to swap implementations in tests (e.g., a fake notifier).
- You need families of matching objects (Abstract Factory).

**Don't use it when:**

- There's one concrete class and no real variation—a plain `new` is fine.
- The factory just wraps a single constructor call and adds nothing.
- The "type" switch would live in the factory and leak back into clients, meaning the abstraction isn't real.

### TypeScript, Node and React notes

- **Lookup map beats `switch`.** `Record<Kind, () => Product>` is the idiomatic TS factory: type-safe and easy to extend. Use a mutable registry (`register(kind, creator)`) when plugins or new types need to be added without editing the factory.
- **Plain function:** a factory can be a function (`createLogger(env)`). You don't need a class unless it holds state.
- **Node & NestJS:** `axios.create(config)` and `express.Router()` are factories. NestJS custom providers use `useFactory` to build dependencies at startup.
- **React:** a component map (`const icons: Record<Kind, React.ComponentType> = {...}`) rendered with `React.createElement` or JSX is a factory for UI elements.

### What I Got Wrong the First Time

- **Casting errors instead of narrowing:** Writing `(error as Error).message` skipped runtime narrowing and didn't prove that unknown formats threw `UnknownFormatError` while duplicate registrations did not. Narrowing with `error instanceof Error` and checking `error instanceof UnknownFormatError` makes both explicit.
- **Mutating an input array in place:** Calling `supported.sort()` inside `UnknownFormatError` sorted the passed-in array in place. Copying first (`[...supported].sort()`) avoids surprising callers.
- **Not matching specified sample inputs:** Using different demo rows (`Mayur`/`Pooja`) than the spec's (`Asha`/`Ravi`) is harmless in a toy run, but sticking to requested sample inputs matters when specs define exact test vectors.

### Interview Questions & Answers

**1. Simple Factory vs Factory Method vs Abstract Factory: how do they differ?**

| Variant | How it works | When to use |
| --- | --- | --- |
| **Simple Factory** | A single function or class method (`create(type)`) that selects and returns a concrete implementation | Most everyday cases (e.g., `ExporterFactory.create(format)`) when one lookup covers creation |
| **Factory Method** | A base class defines a creation method that subclasses override to decide which product to instantiate | Frameworks where a base workflow stays fixed and subclasses plug in the object it creates |
| **Abstract Factory** | An interface defining multiple creation methods for a **family** of related products that must be used together | UI themes (`LightFactory` / `DarkFactory` creating matching button + input + modal) or DB driver families |

**2. Factory vs Strategy: what's the difference, and how do they work together?**

- **Factory** is *creational*: it decides **which** object to instantiate and hides construction details.
- **Strategy** is *behavioural*: it swaps **how** an existing context object performs an action behind an interface.

They pair naturally in real applications: a factory resolves the right strategy from runtime input (e.g., `"csv"` or `"upi"`), and the context delegates work to that strategy without knowing its concrete class.

**3. How do you keep a factory Open/Closed (OCP)?**

Replace a hard-coded `if/switch` inside `create()` with a **registry** (`register(format, creator)`) backed by a map (`Object.create(null)` or `Map<string, Creator>`). Keep default registrations outside the factory (for example, in `registerDefaults(factory)` or a composition root) so new products are added by calling `register()` without editing the factory itself.

Using `Object.create(null)` (or `Map`) also avoids prototype-pollution traps where keys like `"constructor"` or `"__proto__"` accidentally resolve on a plain `{}` object.

**4. Why not just call `new ConcreteClass()` everywhere?**

Calling `new` directly couples every caller to the concrete class, its constructor signature, and its dependencies. If construction changes or a new variant is introduced, every call site must be updated and retested. Centralising creation in a factory keeps callers coupled only to the interface, hides setup complexity, and makes swapping in test doubles straightforward.

**5. What are the downsides of the Factory pattern?**

- **Extra indirection:** Adds classes, interfaces, and wiring code—unnecessary overhead when there's only one concrete implementation with no foreseeable variation.
- **Modification hotspot:** A static `switch`-based factory still has to be edited for every new product unless backed by a registry or compiler-checked `Record<UnionKey, Creator>`.
- **Uniform constructor contract:** Callers using `create(kind)` share a generic creator signature; passing variant-specific configuration can become awkward unless each creator closes over its own config.

> **Remember:** Centralise object creation behind a factory so clients depend only on the product interface—and use a registry (`register` + `create`) with `Object.create(null)` or `Map` to keep the factory itself Open/Closed.
