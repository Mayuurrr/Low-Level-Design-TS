# Design Patterns Notes

## Table of Contents

Imagine a food-delivery app. Read the middle columns first, then try naming the pattern before looking at the answer.

| Topic | What needs to vary? | Food delivery example | Run the example |
| --- | --- | --- | --- |
| [Strategy Pattern](#1-strategy-pattern) | How a task is done | Calculate a delivery fee using standard or express pricing. | [Strategy.ts](./Strategy.ts) |
| [Decorator Pattern](#2-decorator-pattern) | Which extras apply | Wrap a coffee with milk, then an extra shot. | [Decorator.ts](./Decorator.ts) |
| [Factory Pattern](#3-factory-pattern) | Which object gets built | Create a receipt exporter from the requested format. | [Factory.ts](./Factory.ts) |
| [Observer Pattern](#4-observer-pattern) | Who reacts to an event | Tell the customer and rider that the food is ready. | [Observer.ts](./Observer.ts) |
| [Command Pattern](#5-command-pattern) | Which request to run later | Queue a print-receipt request. | [Command.ts](./Command.ts) |
| [State Pattern](#6-state-pattern) | Which actions are allowed now | Cancelling a paid order triggers a refund. A delivered order rejects cancellation. | [State.ts](./State.ts) |

---

**Common interview mix-up.** A factory can **create** an express pricing strategy. Checkout **uses** that strategy to calculate a fee. The order's **state** decides whether checkout is still allowed. These patterns can work together.

**Pattern families.** Creational patterns decide how objects are made (Factory). Structural patterns describe how objects fit together (Decorator). Behavioural patterns organise who does what and when (Strategy, Observer, Command and State).

**Quick revision.** Read the core idea, trace the diagram and try answering the questions aloud. Use the design choices to explain when a simpler solution would work.

---

## 1. Strategy Pattern

### Core idea

**Strategy puts interchangeable ways of doing one job behind a common operation.** The caller picks a strategy and the context delegates to it.

**Analogy.** Think of directions in a maps app. You choose walking, cycling or driving. The destination stays the same, but the route changes.

### How it works

#### Trace [Strategy.ts](./Strategy.ts)

| Same call | Selected strategy | Result |
| --- | --- | ---: |
| `calculate(2)` | Standard | ₹50 |
| `calculate(2)` | Express | ₹100 + 2 × ₹10 = ₹120 |
| `calculate(2)` | Free | ₹0 |

The calculator checks the weight once. The strategy owns the pricing formula. Adding drone shipping only requires another implementation and a place to select it.

#### Structure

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

The **context** is `ShippingCalculator`. It holds one **strategy** and calls its `calculate` method. The three shipping classes are **concrete strategies**. The **client** chooses which one to supply.

```text
Before    calculate(weight, mode) → branch on every mode
After     calculate(weight)       → selectedStrategy.calculate(weight)
```

### TypeScript example

**Before.** Checkout branches on every payment type. A new method requires another branch.

**With Strategy**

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
  pay(amount: number) { return `Wallet: charged ${Math.max(0, amount - 10)}`; }
}

class Checkout {
  private strategy: PaymentStrategy;
  constructor(strategy: PaymentStrategy) { this.strategy = strategy; }
  setStrategy(strategy: PaymentStrategy) { this.strategy = strategy; }
  pay(amount: number) { return this.strategy.pay(amount); }
}

const checkout = new Checkout(new UpiPayment());
console.log(checkout.pay(500));          // UPI: charged 500
checkout.setStrategy(new CardPayment());
console.log(checkout.pay(500));          // Card: charged 510
```

### Design choices

Use Strategy for independently changing algorithms such as pricing, routing and validation. If two variants only differ by a constant, a small configuration table is easier to read.

**Where does the choice go?** A registry can map a request value to an algorithm. The caller still has to choose a valid option. If a strategy needs its own settings, pass those when building it so other strategies can keep a simple method signature.

| Question | Strategy | Template Method |
| --- | --- | --- |
| What varies? | A whole algorithm | Selected steps in a shared sequence |
| How? | Delegate to a collaborator | Override hooks in a subclass |
| Can one instance switch? | Yes, if the context allows replacement | Usually the hooks belong to the chosen subclass |

If many requests share one calculator, changing its strategy for each request can affect other callers. Supplying the choice per calculation avoids shared mutable configuration.

#### TypeScript, Node and React notes

A function can be a strategy. Think of `array.sort(compareFn)`, a form validator or a React `renderItem` prop. A class becomes useful when a strategy needs configuration or related operations.
Node authentication handlers and form validators can also use this approach. A simple type such as `type PriceRule = (amount: number) => number` is enough for a single calculation.

### What I Got Wrong the First Time

- **Testing the wrong failure.** Catching any error can hide a broken algorithm. Verify the expected error and message.
- **Naming.** `ShippingStrategy` describes behaviour. `ShippingType` sounds like a label that callers will switch on.
- **Unused inputs.** A flat rate can ignore the weight. `_weightKg` signals that choice to readers and satisfies `noUnusedParameters`.

### Interview Questions & Answers

**1. Strategy or State?** In Strategy the caller picks a way to do the job. In State the previous action can change how the next call behaves.

**2. How does it support OCP and DIP?** The calculator depends on a pricing contract. A new formula can implement that contract without changing the calculator.

**3. Strategy or Template Method?** Strategy delegates an algorithm to another object. Template Method keeps the steps in a base class and lets subclasses customise particular steps.

**4. Where does selection happen?** At the application boundary, often through a registry keyed by the user's choice. The pricing code stays independent of the selection rule.

**5. What does it cost?** More objects or functions to wire together. If only one variant needs extra data, pass that configuration when constructing it.

> **Remember** — Same job, different algorithm.

---

## 2. Decorator Pattern

### Core idea

**Decorator adds behaviour by wrapping an object that already implements the same interface.** Each layer can do work before or after delegating.

**Analogy.** Think of a coffee order. A second helping of milk costs another ₹20. You can add it without inventing a new coffee type.

### How it works

#### Read [Decorator.ts](./Decorator.ts) from the inside out

| Layer | Description | Cost |
| --- | --- | ---: |
| Base | Espresso | ₹100 |
| Add milk | Espresso, Milk | ₹120 |
| Add sugar | Espresso, Milk, Sugar | ₹125 |

The **component** is the common `Coffee` interface. `Espresso` is the base component. Each decorator also implements `Coffee` and stores another `Coffee`.

```text
Calls     Client ──▶ AddSugar ──▶ AddMilk ──▶ Espresso
Returns   ₹125   ◀── add ₹5   ◀── add ₹20 ◀── ₹100
```

Calls go inward. Each layer adds its price on the way back. A common base decorator can forward operations that a particular topping leaves unchanged.

### TypeScript example

**Before.** A separate subclass for every message combination quickly leads to names like `EncryptedCompressedMessage`.

**With Decorator**

```ts
interface Message {
  send(): string;
}

class PlainMessage implements Message {
  private readonly text: string;
  constructor(text: string) { this.text = text; }
  send() { return this.text; }
}

abstract class MessageDecorator implements Message {
  private readonly inner: Message;
  constructor(inner: Message) { this.inner = inner; }
  send() { return this.inner.send(); }
}

class Encrypted extends MessageDecorator {
  override send() { return `enc(${super.send()})`; }
}

class Compressed extends MessageDecorator {
  override send() { return `zip(${super.send()})`; }
}

const msg = new Encrypted(new Compressed(new PlainMessage("Hello")));
console.log(msg.send()); // enc(zip(Hello))
```

Here `enc` and `zip` are labels to show the order of calls.

### Design choices

Use it for optional, stackable features such as toppings, logging or timing. A single fixed choice often needs only configuration. When order is critical, provide a factory that builds the correct sequence.

**Why it scales.** With n independent yes/no options you can have 2ⁿ combinations. A wrapper per option gives n reusable layers. You can also repeat a layer or combine it with another base coffee.

**Trade-off.** The client sees the shared contract. If it repeatedly needs the original object's special methods or must unwrap five layers to debug a price, reconsider the boundary.

**Order can change the result.** On ₹100, a ₹10 discount followed by a 10% fee gives ₹99. Applying the fee first and then the discount gives ₹100. Decide and document the order.

#### TypeScript, Node and React notes

A higher-order function like `withLogging(fn)` can wrap a function. React higher-order components wrap components. TypeScript's `@decorator` syntax is a separate language feature that can modify a class or its members when the class is defined. Middleware can use a similar structure when one layer runs code before and after the next handler.

### What I Got Wrong the First Time

- **Skipping delegation.** A topping that returns its own price alone loses the base cost. Call `super.cost()` before adding the extra amount.
- **Checking price alone.** Reversing milk and sugar keeps the total but changes the description. Test both, plus repeated toppings.

### Interview Questions & Answers

**1. Why prefer this to a subclass per combination?** Three independent yes/no add-ons give eight possible combinations. Three wrappers can express those combinations and repeated layers.

**2. Decorator, Proxy or Adapter?**

| Pattern | Interface | Intent |
| --- | --- | --- |
| **Decorator** | Same interface as wrapped object | Adds extra behaviour/responsibilities and is stacked by the client |
| **Proxy** | Same interface as wrapped object | Controls access (lazy loading, auth, rate limiting, caching) and often manages the target's lifecycle |
| **Adapter** | Different (target) interface | Translates an incompatible interface into the one the client expects |

**3. Does order matter?** Yes. `AddSugar(AddMilk(...))` appends milk first. Changing the nesting changes which result the next layer sees.

**4. What are the downsides?** Deep wrapper chains are harder to debug. A wide interface also needs more forwarding methods.

**5. Where else does it appear?** Buffered readers, retry wrappers and the [audited report service](../SOLID/OpenClosedPrinciple.ts).

> **Remember** — Keep the interface, add a layer.

---

## 3. Factory Pattern

### Core idea

**A factory chooses and creates an object for a caller.** The caller needs to know what it wants and how to use the result. Construction details stay in one place.

**Analogy.** At a pizza counter you order a margherita. The kitchen chooses the ingredients and equipment. You receive a pizza.

### How it works

#### Trace [Factory.ts](./Factory.ts)

The **client** asks the **factory** for a product. All concrete products implement `Exporter`, so the client can call `export` without knowing which class was created.

```text
registerDefaults(factory)                Client
        │                                  │ create("csv")
        ▼                                  ▼
   Creator registry ◀────────────── ExporterFactory
      ├─ csv  → CsvExporter          returns an Exporter
      ├─ json → JsonExporter
      └─ md   → MarkdownExporter
```

**Trace one request**

```text
create(" CSV ") → normalise to "csv" → call the creator
                                      └─ new CsvExporter()
```

A registry of **creator functions** can build a fresh exporter on each request. The [OCP example](../SOLID/OpenClosedPrinciple.ts) registers **existing exporters** and reuses them. Pick based on the lifetime you need.

### TypeScript example

**Before.** Each caller branches on the requested channel and creates its own notifier.

**With a factory**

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

Adding push here means extending `Channel` and providing a matching creator. The compiler checks that every known channel has an entry.

### Design choices

Use a factory when runtime input selects a product or construction requires several dependencies. Direct construction is fine for one simple, stable type.

**Which factory is this?** The runnable file is a registry-based **Simple Factory**. The Gang of Four named **Factory Method** and **Abstract Factory** as separate creational patterns.

```text
Simple Factory     create("csv") ───────────▶ CsvExporter
Factory Method     ReportJob.run() ────────▶ this.createExporter()
                                               └─ CsvJob chooses CSV
Abstract Factory   DarkThemeFactory ────────▶ dark button + dark menu
```

**Runtime input.** A TypeScript union only checks typed callers. For a value from a request, normalise the key and handle an unknown key explicitly. A `Map` or a registry built with `Object.create(null)` keeps inherited keys like `constructor` out of the lookup. Keep a duplicate registration from silently replacing an existing creator.

#### TypeScript, Node and React notes

Use a function for simple creation. A `Record` works for a fixed union. A `Map` works for runtime plugins. A component registry can choose a React component by name. A provider factory can also assemble dependencies once at application startup.

### What I Got Wrong the First Time

- **Error types.** An unknown format and a duplicate registration are different errors. Test both and verify that a duplicate leaves the original creator intact.
- **Side effects.** Copy the list of supported formats before sorting it for the error message.
- **Output shape.** A comma in a CSV header and a pipe in Markdown can create extra columns. Escape headers and values consistently.

### Interview Questions & Answers

**1. Which factory do you mean?**

| Variant | How it works | When to use |
| --- | --- | --- |
| **Simple Factory** | A single function or class method (`create(type)`) that selects and returns a concrete implementation | Most everyday cases (e.g., `ExporterFactory.create(format)`) when one lookup covers creation |
| **Factory Method** | A base class defines a creation method that subclasses override to decide which product to instantiate | Frameworks where a base workflow stays fixed and subclasses plug in the object it creates |
| **Abstract Factory** | An interface defining multiple creation methods for a **family** of related products that must be used together | UI themes (`LightFactory` / `DarkFactory` creating matching button + input + modal) or DB driver families |

**2. Factory or Strategy?** A factory creates the exporter. The exporter supplies the algorithm that turns rows into a string.

**3. How do you keep creation extensible?** Register creators outside `create()`. A new product changes registration while the lookup stays the same.

**4. Why centralise construction?** If building an exporter starts requiring configuration, update its creator instead of every caller.

**5. What does it cost?** More indirection and a choice about where to pass configuration. A creator can capture its own dependencies.

> **Remember** — A factory answers “Which object should I build?”

---

## 4. Observer Pattern

### Core idea

**Observer lets one object announce a change to many independent listeners.** The subject knows how to notify them. Each listener decides how to react.

**Analogy.** A restaurant marks an order ready. The customer's app shows an alert and the rider's app updates the pickup list. The kitchen does not need to know what either app displays.

### How it works

#### Trace [Observer.ts](./Observer.ts)

A stock ticker has two listeners for TCS. One watches for an upward crossing of 4,000. The other averages the last three updates, ignoring consecutive repeats.

| Price | Alert | Moving average |
| ---: | --- | ---: |
| 3,950 | First price, no crossing | 3,950 |
| 4,010 | Crossed 4,000 | 3,980 |
| 4,020 | Already above | 3,993.33… |
| 4,030 | Already above | 4,020 |
| 4,030 | No event | 4,020 |

#### Structure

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

The **subject** is `StockTicker`. The **observers** are `PriceAlert` and `MovingAverage`. The **event** carries the symbol, current price and previous price. In the runnable code, `subscribe` returns a function that removes that subscription.

```text
Start of event 1       Snapshot [A, B]
A unsubscribes itself  Live set [B]
B subscribes C         Live set [B, C]
Event 1 recipients     A, B
Event 2 recipients     B, C
```

The snapshot fixes the recipients for one event. It also means a listener removed by someone else during that event can still receive it.

### TypeScript example

**Before.** Adding a new alert requires editing the order service. With subscriptions, the new listener registers itself.

**With Observer**

```ts
interface Observer<T> {
  update(event: T): void;
}

class Subject<T> {
  private observers = new Set<Observer<T>>();

  subscribe(observer: Observer<T>): () => void {
    if (this.observers.has(observer)) return () => {};
    this.observers.add(observer);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      this.observers.delete(observer);
    };
  }

  protected notify(event: T): void {
    for (const observer of [...this.observers]) {
      try { observer.update(event); }
      catch (error) { console.error(error); }
    }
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

### Design choices

Use it when listeners can come and go independently. Prefer explicit calls for a workflow that must run in order, such as charging before shipping.

| Question | Direct Observer | Brokered Pub/Sub |
| --- | --- | --- |
| Who knows the listeners? | The subject | The broker or event bus |
| How is data routed? | Registered callbacks | Often a topic or channel |
| Where can it run? | Usually in one process | In one process or across services |
| What delivery guarantee applies? | Depends on the callback policy | Depends on the broker and configuration |

**Cost.** With n subscribers, copying the set and visiting each recipient takes O(n) time and O(n) temporary space before counting listener work. The sample recalculates a moving average over its window. A running sum and a circular buffer can make each update and average lookup O(1).

**Lifecycle.** Cleanup should be *idempotent*, meaning repeated calls have the same effect as one. The callback returned for a duplicate subscription should leave the original subscription alone. If listeners can publish another event immediately, decide whether nested events should run at once or wait in a queue.

#### TypeScript, Node and React notes

Node's `EventEmitter` and React subscriptions use this idea. Unsubscribe when the listener's owner goes away. A synchronous `try/catch` handles synchronous throws. Async listeners need a separate policy for rejected promises. In React, an effect that subscribes can return the unsubscribe function as its cleanup.

### What I Got Wrong the First Time

- **Stale unsubscribe.** Subscribe, unsubscribe, subscribe again, then call the first unsubscribe again. The new subscription must survive.
- **Shared event.** A copy of the listener list protects iteration. A frozen event protects the data that later listeners receive.
- **Duplicate events.** To verify an equal price sends no event, keep the observer subscribed during both calls.
- **Read-only references.** `readonly alerts: string[]` still permits `alerts.push(...)`. Expose a copy if callers must never modify the alert list.

### Interview Questions & Answers

**1. Observer or Pub/Sub?** In Observer the subject holds references to listeners. In Pub/Sub an event bus or broker routes messages between publishers and subscribers.

**2. Push or pull?** Push sends the data with the event. Pull sends a signal and lets the listener query what it needs.

**3. What is a lapsed listener?** A long-lived subject still references a listener that should have gone away. Return a cleanup function and call it on teardown.

**4. What if a listener throws or changes the list?** Iterate a snapshot and isolate each callback's failure. New subscriptions start with the next event.

**5. Observer or Mediator?** Observer broadcasts changes. Mediator coordinates how several participants interact.

> **Remember** — One event, many independent reactions.

---

## 5. Command Pattern

### Core idea

**Command packages a request as an object so you can run it later, queue it or undo it.**

**Analogy.** A restaurant ticket carries the dish and special instructions. The waiter submits it and the kitchen prepares it. The ticket can wait in a queue before anyone acts on it.

### How it works

#### Trace [Command.ts](./Command.ts)

```text
Editor (invoker) → DeleteCommand (request) → TextDocument (receiver)
                       └─ remembers what was removed for undo
```

| Action | Text | Next undo | Next redo |
| --- | --- | --- | --- |
| Insert “Hello” | `Hello` | Insert “Hello” | None |
| Append “ World” | `Hello World` | Append “ World” | None |
| Delete first six characters | `World` | Delete | None |
| Undo | `Hello World` | Append “ World” | Delete |
| Append “!” | `Hello World!` | Append “!” | None |

The last edit starts a new history branch. Replaying the old deletion would apply it to a different edit sequence.

A **client** builds the command with its receiver and arguments. The **invoker** calls `execute()`. The **receiver** changes the document. Undo is optional in the general pattern. This editor requires it.

```text
History after executing A, B, C     Top is on the right
                       Undo stack      Redo stack
Start                  [A, B, C]       []
Undo C                 [A, B]          [C]
Undo B                 [A]             [C, B]
Redo B                 [A, B]          [C]
Execute D              [A, B, D]       []
```

Move a command between stacks only after the operation succeeds. If an action throws, keep the history in place.

### TypeScript example

**Before.** A central `undo()` switches on every kind of edit. Each new edit makes that switch longer.

**With Command**

```ts
interface Command {
  execute(): void;
  undo(): void;
}

class Doc { text = ""; }

class AppendCommand implements Command {
  private readonly doc: Doc;
  private readonly value: string;

  constructor(doc: Doc, value: string) {
    this.doc = doc;
    this.value = value;
  }

  execute() { this.doc.text += this.value; }
  undo() { this.doc.text = this.doc.text.slice(0, this.doc.text.length - this.value.length); }
}

class History {
  private done: Command[] = [];
  run(cmd: Command) { cmd.execute(); this.done.push(cmd); }
  undo() {
    const last = this.done.at(-1);
    if (!last) return;
    last.undo();
    this.done.pop();
  }
}

const doc = new Doc();
const history = new History();
history.run(new AppendCommand(doc, "Hello"));
history.run(new AppendCommand(doc, " World"));
history.undo();
console.log(doc.text); // Hello
```

### Design choices

Use it for undo, delayed actions, retries or grouping operations into a macro. A direct call is simpler for a one-off action. Some effects, such as sending a message, cannot be undone.

**Command vs Memento.** Deleting a sentence can store its position and removed text. Restoring a complex drawing may be easier with a snapshot. A long-running editor can combine small edits with occasional snapshots.

**Macro rollback** reverses completed steps in the opposite order. An undo that also fails means the document may be only partly restored.

```text
Execute   A ───▶ B ───▶ C fails
Rollback  undo A ◀──── undo B
```

The third command must leave its own work consistent if it throws. The editor can only roll back the children that reported success. A remote effect like sending an email may need a follow-up correction. Retrying a queued command safely may require a request ID to prevent duplicate work.

#### TypeScript, Node and React notes

A closure works for a local command. For a persisted job, store plain data and resolve a handler when the job runs. A React reducer can also keep past, present and future snapshots.

### What I Got Wrong the First Time

- **Reusing a delete.** Deleting twice at position zero in `abcd` removes `a`, then `b`. Undo must restore `b`, then `a`. Each execution needs its own saved text.
- **Mutable macros.** Copy the list of commands so changing the caller's array cannot change what undo will reverse.
- **Rollback errors.** A clean rollback rethrows the original error. If undo also fails, `MacroRollbackError` carries both the original failure and the rollback errors. Narrow a caught value with `instanceof` before reading error-specific fields.

### Interview Questions & Answers

**1. Command or Strategy?** Command represents a particular request, such as deleting three letters. Strategy supplies a way to do a job, such as choosing a sorting algorithm.

**2. How do the two stacks work?** On a successful edit, push onto undo and clear redo. On undo or redo, run the operation first and move the entry only after it succeeds.

**3. Command or Memento?** A reversible command stores what it needs to undo an edit. A memento stores a snapshot. Snapshots simplify complicated reversals but can use more memory.

**4. How does a macro handle failure?** Run children in order. If the third fails, undo the second and then the first. Each child must leave its own work consistent if it throws.

**5. Where would you use it?** Keyboard shortcuts, a print queue, editor history or a batch of changes that a user can undo together.

> **Remember** — Turn a request into something you can keep.

---

## 6. State Pattern

### Core idea

**State lets the same action behave differently as an object's lifecycle changes.** The object forwards each action to its current state, which can choose the next state.

**Analogy.** Think of a turnstile. Push before paying and the gate blocks you. Insert a coin and the same push lets you pass. Passing through locks it again.

### How it works

#### Trace [State.ts](./State.ts)

```text
Created ──pay──▶ Paid ──ship──▶ Shipped ──deliver──▶ Delivered
   │              │                │
 cancel         cancel        3 failed deliveries
   ▼              ▼                ▼
Cancelled      Cancelled        Returned
(no refund)    (full refund)    (full refund)
```

**Try the same call on three different orders.** `cancel()` on a new order simply cancels it. On a paid order it also refunds the payment. After delivery it throws and leaves the order unchanged.

#### Structure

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

A **state** describes the current situation. An **event** is a request such as `ship`. A **guard** checks a condition such as a nonblank tracking ID. A **transition** changes the state, and an **effect** performs associated work such as recording a refund.

```text
Paid + ship(trackingId)
  ├─ Blank ID       → error, stay Paid
  └─ Valid ID       → Shipped
                         ├─ First or second failure → stay Shipped
                         └─ Third failure → refund and enter Returned
```

Delivered, Returned and Cancelled are **terminal states** in this exercise. They accept no further lifecycle actions.

### TypeScript example

**Before.** Every method checks the status.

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

**With State**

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

The short version exposes `setState()` so the transition is easy to see. A caller could also use it to unlock the gate without paying. The order exercise keeps the transition operation inside the order.

### Design choices

Choose State when several actions branch on the same status and each status has meaningful behaviour. Use a transition table if you only need to check which moves are legal. For a few fixed cases, try a discriminated union and an exhaustive switch.

**Who controls the next state?** Letting a state create its successor keeps the rule nearby but couples those classes. Centralising transitions makes the whole graph visible, at the cost of a larger context. A transition table works well when there are many edges and little behaviour.

**State vs Strategy.** A shipping strategy changes the price of an order. The order's lifecycle decides whether shipping is legal. They can vary independently.

**Persistence.** Store enough information to resume the rules. Loading only `Shipped` loses the failed-attempt count. An order with two failed attempts needs a refund on the next failure, so retain the count and the amount paid.

#### TypeScript, Node and React notes

With concurrent requests, update only if the stored status still matches the expected old value. In React, one status in a reducer can prevent contradictory flags.

### What I Got Wrong the First Time

- **Public transitions.** The order exposes actions such as `pay()` and `ship()`. Its `private` context keeps transitions out of the public TypeScript API. See [encapsulation](../OOPS/NOTES.md#2-encapsulation) for the difference between compile-time and runtime privacy.
- **Validation order.** Shipping an unpaid order with a blank tracking ID should fail because the order is unpaid. Only `Paid.ship()` needs to validate a tracking ID.
- **Retries.** The first two failures leave the order shipped. History records state changes, so only the third failure adds a new entry.

### Interview Questions & Answers

**1. State or Strategy?** Strategy lets a caller choose an algorithm. State lets an action change how the object responds next time.

**2. Who owns transitions?** States can choose successors, or the context can centralise them. A table is useful when seeing every legal transition together matters most.

**3. Can states be shared?** Yes, when they carry no per-order data. Keep each order's failed-delivery count separate.

**4. How does State support OCP?** A new state gets a class. Update the incoming transitions and the status union. A new action has a wider impact because each state must handle it or inherit a default.

**5. Where does it fit?** Order fulfilment, document approvals, media players and vending machines.

> **Remember** — Same action, different outcome depending on what happened earlier.
