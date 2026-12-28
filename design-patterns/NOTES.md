# Design Patterns Notes

## Table of Contents

1. [Strategy Pattern](#1-strategy-pattern) — [Strategy.ts](./Strategy.ts)
2. [Decorator Pattern](#2-decorator-pattern) — [Decorator.ts](./Decorator.ts)
3. [Factory Pattern](#3-factory-pattern) — [Factory.ts](./Factory.ts)
4. [Observer Pattern](#4-observer-pattern) — [Observer.ts](./Observer.ts)
5. [Command Pattern](#5-command-pattern) — [Command.ts](./Command.ts)
6. [State Pattern](#6-state-pattern) — [State.ts](./State.ts)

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

---

## 4. Observer Pattern

### What it is and why it exists

**Observer** defines a one-to-many relationship: when one object (the **subject**) changes, every object that subscribed to it (the **observers**) is notified automatically. The subject only knows that observers implement a small interface—it doesn't know who they are or what they do.

It exists to stop a subject from hard-coding calls to everything that cares about it. Without it, a class like `Order` ends up calling the email service, the SMS service, and analytics directly, and every new interested party means editing `Order`. With Observer, you add a new subscriber and the subject is untouched. It's **Open/Closed (OCP)** again, and **Dependency Inversion (DIP)** too, since the subject depends on an interface rather than concrete listeners.

### Real-world analogy

A YouTube channel. Viewers subscribe or unsubscribe whenever they like. When the creator uploads, every current subscriber gets notified. The creator never knows who the subscribers are or what each does with the notification.

### Structure

```text
┌────────────────────┐   notifies   ┌──────────────────┐
│      Subject       │─────────────▶│ <<interface>>    │
│ observers: []      │   (many)     │    Observer      │
│ subscribe(o)       │              │ update(event)    │
│ unsubscribe(o)     │              └────────▲─────────┘
│ notify(event)      │                       │ implements
└────────────────────┘             ┌─────────┴─────────┐
                              ObserverA           ObserverB
```

- **Subject:** holds the observer list and exposes `subscribe` / `unsubscribe`.
- **Observer:** the interface with an `update(event)` method.
- **ConcreteObservers:** react to the event in their own way.

### TypeScript example

**Bad: subject hard-codes its dependents**

```ts
class Order {
  constructor(
    private email: EmailService,
    private sms: SmsService,
    private analytics: Analytics
  ) {}

  markShipped(id: string) {
    this.email.send(`Order ${id} shipped`);
    this.sms.send(`Order ${id} shipped`);
    this.analytics.track("shipped", id);
    // New requirement (push notification)? Edit Order again.
  }
}
```

**Good: Observer**

```ts
interface Observer<T> {
  update(event: T): void;
}

class Subject<T> {
  private observers = new Set<Observer<T>>();

  subscribe(observer: Observer<T>): () => void {
    this.observers.add(observer);
    return () => this.observers.delete(observer); // unsubscribe function
  }

  protected notify(event: T): void {
    for (const o of [...this.observers]) o.update(event); // iterate a copy
  }
}

class OrderTracker extends Subject<string> {
  markShipped(id: string) { this.notify(id); }
}

const tracker = new OrderTracker();
const stop = tracker.subscribe({ update: id => console.log(`Email: order ${id} shipped`) });
tracker.subscribe({ update: id => console.log(`Analytics: shipped ${id}`) });

tracker.markShipped("A1"); // both react
stop();                    // email observer leaves; the other keeps working
```

### When to use it, and when NOT to

**Use it when:**

- A change in one object must trigger updates in others, and you don't know (or want to know) how many.
- Listeners should be addable and removable at runtime.
- You want to decouple a producer of events from the things reacting to them (UI updates, audit logs, alerts).

**Don't use it when:**

- There is exactly one fixed dependent—a direct call is clearer.
- Notification order matters or updates cascade (`A` triggers `B` triggers `C`)—it becomes very hard to trace and debug.
- Observers are heavy and events are frequent—notify cost grows with every subscriber.
- You can't guarantee cleanup—forgotten subscribers leak memory and keep reacting.

### TypeScript, Node and React notes

- **Node's `EventEmitter`** (`on`, `off`, `emit`) is Observer. Remove listeners you add, or you get leaks and `MaxListenersExceededWarning`.
- **Generic events:** type your events with generics (`Subject<PriceEvent>`) so `update()` gets a real type instead of `any`.
- **Return an unsubscribe closure** from `subscribe()`. It's easier to use correctly than a separate `unsubscribe(observer)` and works nicely with cleanup functions.
- **React:** `useEffect` that subscribes must return a cleanup. `useSyncExternalStore` is the official hook for subscribing to an external store; Redux's `store.subscribe` and RxJS Observables use the same idea.

### What I Got Wrong the First Time

- **Stale unsubscribe removing a later re-subscription:** Calling the same unsubscribe twice was safe, but `u1 = subscribe(o); u1(); subscribe(o); u1();` removed the *new* subscription and dropped events. Adding a per-subscription `isSubscribed` flag (and returning a no-op for duplicate subscribes) prevents an old handle from ever touching a newer subscription.
- **Global name clash in script mode:** Naming the demo variable `const alert` clashed with the DOM global `alert` (`TS2451`) before making the file a module with `export {}` and renaming it to `priceAlert`.
- **Publicly mutable `alerts` field:** Marking `readonly alerts: string[]` prevents callers from reassigning the array reference (and a getter/copy would go even further if external pushes must be blocked).

### Interview Questions & Answers

**1. Observer vs Pub/Sub: what is the difference?**

| Aspect | Observer | Pub/Sub |
| --- | --- | --- |
| **Coupling** | Subject holds direct references to observers | Broker / event bus sits in between; neither side knows the other |
| **Scope** | In-process | Can be in-process or distributed across services (Kafka, SNS, Redis) |
| **Delivery** | Usually synchronous | Often asynchronous, queued, or retryable |
| **Filtering** | Subject broadcasts to all subscribers (or subscribers filter) | Broker typically routes by topic or channel |

**2. Push vs Pull model in Observer: which should you choose?**

- **Push model:** The subject passes the event data directly to `update(event)`. Simpler and more decoupled because observers never hold a reference to the subject or poll it.
- **Pull model:** The subject sends a minimal signal (or a reference to itself), and observers query only the fields they need. Useful when different observers need completely different slices of a large state object.

**3. What is the lapsed listener problem, and how do you prevent it?**

Because the subject holds strong references to subscribed observers, any observer that forgets to unsubscribe **cannot be garbage collected**—it leaks memory and keeps reacting to future events. Prevent it by returning an idempotent unsubscribe function from `subscribe()`, wiring cleanup in component/service teardown (`useEffect` cleanup, `onModuleDestroy`), or using `WeakRef` where appropriate.

**4. What if an observer throws, subscribes, or unsubscribes during notification?**

- **Mutating the list mid-loop:** Iterate over a **snapshot copy** (`[...this.observers]`) so a self-unsubscribing observer doesn't break iteration, and a newly subscribed observer doesn't receive the in-flight event.
- **Failure isolation:** Wrap each `observer.update(event)` call in its own `try/catch` (and guard the optional `onError` handler too) so one failing observer never blocks the remaining observers or crashes the subject.
- **Stale unsubscribe handles:** Guard each returned unsubscribe closure with a per-subscription `isSubscribed` boolean so calling an old handle later cannot accidentally remove a re-subscription.

**5. Observer vs Mediator: how do they differ?**

- **Observer** is **one-way, one-to-many** broadcasting: one subject emits events to independent observers that don't coordinate with one another.
- **Mediator** centralises **many-to-many** communication: multiple peers send messages through a single coordinator that contains the interaction rules between them (e.g., a chat room or form controller).

> **Remember:** Decouple event producers from listeners by iterating a snapshot copy with per-observer error isolation—and return an idempotent, per-subscription unsubscribe function to prevent lapsed listeners and stale unsubscribes.

---

## 5. Command Pattern

### What it is and why it exists

**Command** turns a request (`"insert this text here"`, `"charge this card"`) into a standalone object. That object carries everything needed to perform the action: what to do, which object to do it on (the **receiver**), and with what parameters. Because the request is now an object, you can store it, queue it, log it, pass it around, run it later, and—if it knows how to reverse itself—undo it.

It exists to decouple the thing that triggers an action (a button, shortcut, scheduler) from the thing that performs it. The **invoker** just calls `execute()` and has no idea what happens inside. This is also the standard way to build undo/redo, macros, and job queues.

### Real-world analogy

A restaurant order slip. The customer tells the waiter (invoker), who writes a ticket (command) and hands it to the kitchen (receiver). The ticket can be queued, reordered, or cancelled, and the waiter never cooks. The customer never talks to the chef.

### Structure

```text
Client ──creates──▶ ConcreteCommand(receiver, params)
                           │ implements
                           ▼
  Invoker ──calls──▶ <<interface>> Command
(history stack)         execute()
                        undo()
                           │
       ConcreteCommand.execute() ──calls──▶ Receiver.action()
```

- **Command:** the interface (`execute`, usually `undo`).
- **ConcreteCommand:** holds the receiver and parameters, and remembers what it needs to undo itself.
- **Receiver:** the object that does the real work.
- **Invoker:** triggers commands and often keeps the history.

### TypeScript example

**Bad: undo built from a type switch**

```ts
class Editor {
  text = "";
  private log: { type: "insert" | "delete"; pos: number; value: string }[] = [];

  undo() {
    const last = this.log.pop();
    if (!last) return;
    if (last.type === "insert") {
      this.text = this.text.slice(0, last.pos) + this.text.slice(last.pos + last.value.length);
    } else if (last.type === "delete") {
      this.text = this.text.slice(0, last.pos) + last.value + this.text.slice(last.pos);
    }
    // Every new action type means editing undo().
  }
}
```

**Good: Command**

```ts
interface Command {
  execute(): void;
  undo(): void;
}

class Doc { text = ""; }

class AppendCommand implements Command {
  constructor(private doc: Doc, private value: string) {}
  execute() { this.doc.text += this.value; }
  undo() { this.doc.text = this.doc.text.slice(0, -this.value.length); }
}

class History {
  private done: Command[] = [];
  run(cmd: Command) { cmd.execute(); this.done.push(cmd); }
  undo() { this.done.pop()?.undo(); }
}

const doc = new Doc();
const history = new History();
history.run(new AppendCommand(doc, "Hello"));
history.run(new AppendCommand(doc, " World"));
history.undo();
console.log(doc.text); // Hello
```

New actions are new classes. The invoker never changes, and each command knows how to reverse itself.

### When to use it, and when NOT to

**Use it when:**

- You need undo/redo, or a history of actions.
- Actions must be queued, scheduled, retried, or logged (job queues, audit trails).
- You want macros or transactions (several actions as one).
- You want to decouple UI triggers (buttons, shortcuts, menu items) from the logic.

**Don't use it when:**

- The action is a simple call and you'll never need to queue, log, or undo it—a plain function is enough.
- The action can't be reversed (like sending an email) and you need undo—you'd need a compensating action instead.
- It would create dozens of tiny classes for trivial operations—in TypeScript, a closure is often enough.

### TypeScript, Node and React notes

- **Closures vs classes:** a command can be just a function (`() => void`) or an object with `execute`/`undo` closures. Use a class when it needs state for undo.
- **Serializable commands:** plain data like `{ type: "insert", pos, text }` can be persisted, sent over a network, or replayed. Closures can't.
- **Node:** job queues (BullMQ, SQS messages) are serialized commands run later by a worker. Database migrations with `up`/`down` are commands too.
- **React:** Redux actions are command-like—data describing "what to do" that a reducer executes. Undo/redo is typically `past`/`present`/`future` stacks in a `useReducer`. A shortcut map `Record<string, Command>` decouples keys from actions.

### What I Got Wrong the First Time

- **Empty `catch {}` hiding rollback failures:** During `MacroCommand.execute()`, silently swallowing errors thrown by a child's `undo()` left the document partially modified while only reporting the original error. Collecting rollback failures and throwing `MacroRollbackError(original, rollbackErrors)` when any undo fails (while still rethrowing the original error untouched on a clean rollback) makes partial rollbacks explicit.
- **Unused `document` field in `Editor`:** Storing `private document: TextDocument` when `Editor` never reads it was dead state; renaming the parameter to `_document` keeps the constructor signature while satisfying `noUnusedParameters`.
- **Casting errors instead of narrowing:** Replacing `(error as Error).message` with `error instanceof Error` narrowing ensures runtime safety.

### Interview Questions & Answers

**1. Command vs Strategy: how do they differ?**

- **Strategy** encapsulates *how* to perform one operation (an interchangeable algorithm, such as shipping pricing or sorting). You pick a strategy and run it immediately.
- **Command** encapsulates *what* action to perform as an object (receiver + arguments + optional inverse) so it can be decoupled from the trigger, queued, logged, retried, composed into macros, or undone/redone later.

**2. How do you implement undo/redo with Command?**

Use **two stacks** (`undoStack` and `redoStack`):

- **Execute a new command:** call `cmd.execute()`. Only if it succeeds, push it onto `undoStack` and **clear** `redoStack` (because a new branch of edits invalidates the old future).
- **Undo:** pop the top command from `undoStack`, call `cmd.undo()`, and push it onto `redoStack`.
- **Redo:** pop the top command from `redoStack`, call `cmd.execute()` again (so commands must be safely re-executable after `undo()`), and push it back onto `undoStack`.

Each command stores whatever state it needs to reverse itself (for example, `DeleteCommand` remembers the exact substring it removed).

**3. Command vs Memento for undo: when would you pick each?**

| Aspect | Command | Memento |
| --- | --- | --- |
| **What is stored** | The inverse operation (delta) | A snapshot of the object's state |
| **Memory cost** | Usually small (only what changed) | Can be large if the whole state is copied on every edit |
| **Complexity** | Harder for complex actions that are tricky to invert | Simple to restore accurately |

In real editors, the two are often **combined**: use commands for lightweight incremental edits and periodic mementos/checkpoints to bound replay cost.

**4. How do you build a macro or transaction with Command?**

Create a **composite command** (e.g., `MacroCommand`) that holds `Command[]` and implements `Command` itself:

- **`execute()`:** runs children in order (`0..n-1`). If child `i` throws, roll back the children already executed in **reverse order** (`i-1..0` calling `undo()`), then rethrow the original error so the invoker never records a failed macro.
- **`undo()`:** undoes all children in reverse order (`n-1..0`).

**5. Where does Command show up in real systems?**

- GUI menu items, toolbar buttons, and keyboard shortcuts (`Record<string, Command>`).
- Undo/redo histories in text editors, design tools, and Redux (`past`/`present`/`future`).
- Job queues and event-driven workers (BullMQ, SQS, background tasks).
- Database migrations (`up()` / `down()`).
- CQRS write commands, audit logs, and database transaction/WAL logs.

> **Remember:** Package requests as objects with `execute()` and `undo()` to decouple invokers from receivers—pair two stacks (`undo`/`redo`) with rollback-safe macros to handle failures cleanly.

---

## 6. State Pattern

### What it is and why it exists

**State** lets an object change its behaviour when its internal state changes. The object that clients use (the **context**) delegates each action to its current state. Each state decides how to handle the action and whether to move to another state.

When several methods repeat the same status checks, adding a state means revisiting every method. It's easy to miss a branch and allow an invalid transition. With State, you can read the rules for one state together. For example, cancelling a created order and cancelling a paid order both end in `Cancelled`, but only the paid order needs a refund.

### Real-world analogy

Think of the side button on a phone. Press it while the screen is asleep and the lock screen appears. Press it while the phone is unlocked and the screen locks. The same button triggers different behaviour depending on the phone's current state.

### Structure

```text
┌──────────────┐   delegates to   ┌──────────────────┐
│   Context    │─────────────────▶│ <<interface>>    │
│ state: State │                  │      State       │
│ action()     │◀─────────────────│ action(context)  │
└──────────────┘  sets new state  └────────▲─────────┘
                                           │ implements
                               ┌───────────┼───────────┐
                            StateOne    StateTwo    StateThree
```

- The **context** holds the current state and forwards calls to it.
- The **state interface** lists the actions that the context can delegate.
- Each **concrete state** defines what those actions do and which state comes next.

### TypeScript example

**Bad: status checks everywhere**

```ts
class Turnstile {
  private status: "locked" | "unlocked" = "locked";

  coin() {
    if (this.status === "locked") {
      this.status = "unlocked";
      return "Unlocked";
    }
    return "Already unlocked, coin returned";
  }

  push() {
    if (this.status === "unlocked") {
      this.status = "locked";
      return "Walk through";
    }
    return "Blocked";
  }

  // Adding "out of order" means revisiting both methods.
}
```

**Good: State**

```ts
interface TurnstileState {
  coin(t: Turnstile): string;
  push(t: Turnstile): string;
}

class Locked implements TurnstileState {
  coin(t: Turnstile) {
    t.setState(new Unlocked());
    return "Unlocked";
  }

  push() { return "Blocked"; }
}

class Unlocked implements TurnstileState {
  coin() { return "Already unlocked, coin returned"; }

  push(t: Turnstile) {
    t.setState(new Locked());
    return "Walk through";
  }
}

class Turnstile {
  private state: TurnstileState = new Locked();

  setState(state: TurnstileState) { this.state = state; }
  coin() { return this.state.coin(this); }
  push() { return this.state.push(this); }
}

const gate = new Turnstile();
console.log(gate.push()); // Blocked
console.log(gate.coin()); // Unlocked
console.log(gate.push()); // Walk through
console.log(gate.push()); // Blocked
```

The turnstile forwards every push to its current state. Only an unlocked turnstile lets someone through, and that push locks it again.

### When to use it, and when NOT to

**Use it when:**

- Several methods branch on the same status.
- A workflow has clear transition rules, such as order fulfilment or document approval.
- You expect to add states with distinct behaviour.

**Don't use it when:**

- Two or three states have trivial behaviour that fits in a simple conditional.
- You only need to check which transitions are legal. A table such as `Record<Status, Status[]>` can be enough.
- A single switch makes the flow easier to follow than several classes would.

### TypeScript, Node and React notes

- **TypeScript** lets you model smaller workflows with a discriminated union and an exhaustive switch. A `never` check catches missing cases when you add a state.
- **Persistence** usually involves storing a status string and using a small factory to rebuild the corresponding state object when loading an order.
- **Node** applications can handle concurrent requests by making the database update conditional on the previous status. Check the affected row count before treating a transition as successful.
- **React** components can use a single status in `useReducer` to avoid impossible combinations of flags like `isLoading` and `isError`. XState is an option for larger state machines.

### What I Got Wrong the First Time

- **Public state changes.** The short turnstile example lets any caller run `gate.setState(new Unlocked())` and bypass payment. In [State.ts](./State.ts), `Order` passes a private `OrderContext` to its states so callers only have access to actions such as `pay()` and `ship()`.
- **Validation order.** Checking a tracking ID before delegating would give the wrong error for an unpaid order. Only `Paid.ship()` validates the ID. In `Created`, the inherited method rejects the transition immediately.

### Interview Questions & Answers

**1. How does State differ from Strategy?**

Both delegate to an object behind an interface. With **Strategy**, the client typically chooses an algorithm. With **State**, an action can change which implementation handles the next call. Inserting a coin changes what the next push does.

**2. Who should own transitions?**

Concrete states can choose their successors, keeping related behaviour together. The context can centralise transitions if you need to see the whole flow in one place. A transition table works well when the rules are mostly data.

**3. Can several contexts share a state object?**

Yes, if the state holds no per-object data. Keep counters and timestamps on the context or create a separate state instance for each context. Two orders should never share a failed-delivery count.

**4. How does State support the Open/Closed Principle?**

A new state gets its own class. Update the transitions that lead to it and, in this example, the `Status` union. Adding a new action has a wider impact because every state must handle it or inherit a default.

**5. Where does State show up in real systems?**

Order and payment lifecycles, TCP connections, document approvals, vending machines and media players all have actions whose effects depend on the current state.

> **Remember:** The context delegates each action to its current state. That state decides what happens now and which state handles the next action.
