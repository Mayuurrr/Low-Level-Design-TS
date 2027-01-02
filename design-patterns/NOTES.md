# Design Patterns Notes

## Table of Contents

**What is changing in the food delivery app?** Read the first column, try to name the pattern, then check the answer. Follow the link for a worked example and interview questions.

| Requirement | Pattern | What it does | Practice |
| --- | --- | --- | --- |
| Choose standard **or** express delivery | [Strategy](#1-strategy-pattern) | Pick one pricing rule. | [Strategy.ts](./Strategy.ts) |
| Add milk **and** an extra shot | [Decorator](#2-decorator-pattern) | Add one feature at a time. | [Decorator.ts](./Decorator.ts) |
| Create the right exporter for a receipt | [Factory](#3-factory-pattern) | Turn a format name into an object. | [Factory.ts](./Factory.ts) |
| Alert the customer and rider when food is ready | [Observer](#4-observer-pattern) | Tell everyone who subscribed. | [Observer.ts](./Observer.ts) |
| Queue a request to print a receipt | [Command](#5-command-pattern) | Save an action and its inputs for later. | [Command.ts](./Command.ts) |
| Refund a paid order but reject cancellation after delivery | [State](#6-state-pattern) | Use the current status to decide what happens. | [State.ts](./State.ts) |
| Assemble a sandwich with optional extras | [Builder](#7-builder-pattern) | Collect choices before creating the result. | [Builder.ts](./Builder.ts) |
| Share a database pool within one app instance | [Singleton](#8-singleton-pattern) | Give callers the same object. | [Singleton.ts](./Singleton.ts) |
| Use a new payment provider that expects paise | [Adapter](#9-adapter-pattern) | Translate between two interfaces. | [Adapter.ts](./Adapter.ts) |
| Let the website and support team place orders the same way | [Facade](#10-facade-pattern) | Put several calls behind one operation. | [Facade.ts](./Facade.ts) |
| Import CSV and JSON through the same steps | [Template Method](#11-template-method-pattern) | Fix the order and vary selected steps. | [TemplateMethod.ts](./TemplateMethod.ts) |

| Pattern family | Main question | Patterns in this guide |
| --- | --- | --- |
| Creational | How do we make an object? | Factory, Builder, Singleton |
| Structural | How do objects fit together? | Decorator, Adapter, Facade |
| Behavioural | Who does the work, and when? | Strategy, Observer, Command, State, Template Method |

The **client** is the code that uses a pattern. The **interface** lists the operations it can call. A **concrete implementation** supplies the code that does the work.

## How to answer a design question

Start with the requirement. Then explain what changes, who makes the decision and one downside of your design.

> “Standard and express shipping use different formulas. I’d give the calculator a pricing rule so checkout can choose one. If the only difference were a flat fee, I’d use a price table.”

**Can one feature use several patterns?** Follow a cancellation request.

```text
Command     Save the request to cancel order 42.
   ↓
State       Is cancellation allowed now? A paid order needs a refund.
   ↓
Adapter     Convert the refund amount to the units the payment provider expects.
   ↓
Observer    After cancellation succeeds, notify billing and support.
```

If cancellation always runs immediately and you never store or undo the request, a direct method call is enough. Add a pattern when you can explain which problem it solves.

---

## 1. Strategy Pattern

### Core idea

**Strategy lets you choose between different ways of doing the same job.** Checkout chooses a pricing rule. The calculator calls that rule.

<details>
<summary>Try it first · What should express delivery cost for 3 kg? Who knows the formula?</summary>

The express strategy calculates 100 + 10 × 3 = 130. Switching to free shipping changes the result to 0 without changing the calculator.

[Read the example](./Strategy.ts)

</details>

**Analogy.** A maps app offers walking, cycling and driving. Your destination stays the same. Each choice gives you a different route.

### How it works

**How much does it cost to ship the same 2 kg parcel?** Standard shipping charges a flat ₹50. Express charges ₹100 plus ₹10 per kg. The calculator can call `calculate(2)` for either choice.

#### [Strategy.ts](./Strategy.ts)

| Same call | Selected strategy | Result |
| --- | --- | ---: |
| `calculate(2)` | Standard | ₹50 |
| `calculate(2)` | Express | ₹100 + 2 × ₹10 = ₹120 |
| `calculate(2)` | Free | ₹0 |

The calculator rejects negative or non-finite weights before calling any rule. Even free shipping rejects an invalid weight.

#### Who does what?

```text
Client picks ExpressShipping
            │
            ▼
ShippingCalculator.calculate(2)
            └─▶ ExpressShipping.calculate(2) → 100 + 2 × 10 → ₹120
```

The calculator is the **context**. It holds one **strategy**, the pricing rule. Call `setStrategy(new ExpressShipping())` and the same calculator now charges ₹120 instead of ₹50 for the same parcel.

```text
Before    calculate(weight, mode) → branch on every mode
After     calculate(weight)       → selectedStrategy.calculate(weight)
```

### TypeScript example

<details>
<summary>Switch between UPI and card payments without changing checkout</summary>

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

</details>

### Design choices

Use Strategy when you expect to add or replace rules for pricing, routing or validation. If two variants only differ by a constant, a small configuration table is easier to read.

**Where does the choice go?** Checkout picks a strategy from the user's selection. Give each strategy its own settings, such as an express surcharge, through its constructor. Every rule can then accept just the weight.

| Question | Strategy | [Template Method](#11-template-method-pattern) |
| --- | --- | --- |
| What varies? | The rule given to the calculator | Selected steps in a shared sequence |
| How? | Pass in a function or object | Override steps in a subclass |
| Can one instance switch? | Yes, if the calculator allows a new rule | Usually you need a different subclass instance |

If many requests share one calculator, changing its strategy for each request can affect other callers. Supplying the choice per calculation avoids shared mutable configuration.

#### TypeScript, Node and React notes

- **TypeScript.** One function such as `type PriceRule = (weight: number) => number` can be a strategy. Think of the comparison function in `array.sort(compareFn)`. Use a class if several operations share settings.
- **Node and React.** A service can choose a validator per request. A list can accept a `renderItem` function.

### What I Got Wrong the First Time

- **Testing the wrong failure.** Catching any error can hide a broken algorithm. Verify the expected error and message.
- **Naming.** `ShippingStrategy` describes behaviour. `ShippingType` sounds like a label that callers will switch on.
- **Unused inputs.** A flat rate can ignore the weight. `_weightKg` signals that choice to readers and satisfies `noUnusedParameters`.

### Interview Questions & Answers

**1. Strategy or State?** In Strategy the caller picks a way to do the job. In State the previous action can change how the next call behaves.

**2. What changes if we add drone shipping?**

- **Open/Closed Principle (OCP).** Add a `DroneShipping` class and a checkout option. The calculator stays the same.
- **Dependency Inversion Principle (DIP).** The calculator asks for a `ShippingStrategy`. It never has to construct `DroneShipping` itself.

**3. Strategy or [Template Method](#11-template-method-pattern)?** Strategy delegates an algorithm to another object. Template Method keeps the steps in a base class and lets subclasses customise particular steps.

**4. Does Strategy remove every `if`?** No. Checkout can still use a switch or lookup table to select the rule. The calculator no longer branches on shipping type.

**5. What does it cost?** More objects or functions to wire together. If only one variant needs extra data, pass that configuration when constructing it.

> **Remember** — Same job, different algorithm.

---

## 2. Decorator Pattern

### Core idea

**Decorator adds a feature by wrapping an object.** The wrapper supports the same operations, so you can wrap it again.

<details>
<summary>Try it first · Does adding milk twice replace the first serving?</summary>

Each wrapper adds its own charge. The demo starts at 100 and adds 20 twice, so the total is 140. The description should mention milk twice.

[Read the example](./Decorator.ts)

</details>

**Analogy.** Start with an espresso. Add milk, then sugar. The cashier can still ask for the price of a coffee, whatever you added.

### How it works

**Why does a ₹100 espresso end up costing ₹125?** Milk asks the espresso for its price and adds ₹20. Sugar asks the milk layer for its price and adds ₹5. Each layer needs to know only its own extra cost.

#### Read [Decorator.ts](./Decorator.ts) from the inside out

| Layer | Description | Cost |
| --- | --- | ---: |
| Base | Espresso | ₹100 |
| Add milk | Espresso, Milk | ₹120 |
| Add sugar | Espresso, Milk, Sugar | ₹125 |

`Coffee` is the shared interface, sometimes called the **component**. `Espresso` is the plain coffee. Each topping is a **decorator** because it holds a coffee and also acts like one.

```text
Calls     Client ──▶ AddSugar ──▶ AddMilk ──▶ Espresso
Returns   ₹125   ◀── add ₹5   ◀── add ₹20 ◀── ₹100
```

Read the first line from left to right, then follow the money back. `AddMilk` gets ₹100 from `super.cost()` and returns ₹120. `AddSugar` gets ₹120 and returns ₹125. A base decorator can pass other calls straight through.

### TypeScript example

<details>
<summary>Follow a message through two wrappers and see which runs first</summary>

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

</details>

### Design choices

Use it for optional, stackable features such as toppings, logging or timing. A single fixed choice often needs only configuration. When order is critical, provide a factory that builds the correct sequence.

**Why it scales.** With n independent yes/no options you can have 2ⁿ combinations. A wrapper per option gives n reusable layers. You can also repeat a layer or combine it with another base coffee.

**Trade-off.** A caller sees only the methods on `Coffee`. If it keeps reaching through the layers for espresso-specific methods, check whether wrapping is helping.

**Does order matter?** Flat toppings give the same total in either order. A percentage fee works differently.

| Start at ₹100 | After step 1 | After step 2 |
| --- | ---: | ---: |
| ₹10 discount, then 10% fee | ₹90 | ₹99 |
| 10% fee, then ₹10 discount | ₹110 | ₹100 |

#### TypeScript, Node and React notes

`withLogging(fn)` wraps a function. Middleware can add work before and after a handler. A React higher-order component wraps another component. TypeScript’s `@decorator` syntax is a separate language feature.

### What I Got Wrong the First Time

- **Skipping delegation.** A topping that returns its own price alone loses the base cost. Call `super.cost()` before adding the extra amount.
- **Checking price alone.** Reversing milk and sugar keeps the total but changes the description. Test both, plus repeated toppings.

### Interview Questions & Answers

**1. Why prefer this to a subclass per combination?** Three independent yes/no add-ons give eight possible combinations. Three wrappers can express those combinations and repeated layers.

**2. Decorator, Proxy or Adapter?**

| Pattern | Interface | Intent |
| --- | --- | --- |
| **Decorator** | Same interface as wrapped object | Adds a feature, such as timing a call |
| **Proxy** | Same interface as wrapped object | Controls access, for example by checking permissions or loading a service on demand |
| **Adapter** | Interface the client needs | Translates calls, such as `pay()` into a vendor’s `chargeCard()` |

**3. Does order matter?** Yes. `AddSugar(AddMilk(...))` appends milk first. Changing the nesting changes which result the next layer sees.

**4. Why does `AddMilk` both implement `Coffee` and hold a `Coffee`?** It implements `Coffee` so the next topping can wrap it. It holds a `Coffee` so it can ask for the price so far.

**5. What are the downsides?** Deep wrapper chains are harder to debug. A wide interface also needs more forwarding methods.

**6. Where else does it appear?** Buffered readers, retry wrappers and the [audited report service](../SOLID/OpenClosedPrinciple.ts).

> **Remember** — Keep the interface, add a layer.

---

## 3. Factory Pattern

### Core idea

**A factory chooses and creates an object for the caller.** You ask for `"csv"` and get an exporter ready to use.

<details>
<summary>Try it first · Who turns a format name into an exporter?</summary>

The factory looks up a creator and calls it. The exporter handles the rows. This example uses a registry, so adding a format needs no subclass of the factory.

[Read the example](./Factory.ts)

</details>

**Analogy.** You order a margherita. The kitchen picks the ingredients and equipment. You only need to know what to order.

### How it works

**What happens when a user selects CSV?** The app passes `"csv"` to the factory. The factory looks up the code that creates a CSV exporter. The app gets an exporter and calls `export(rows)`.

#### [Factory.ts](./Factory.ts)

A **registry** is a lookup table. Here each entry stores a **creator**, a function that makes an exporter. The exporter it returns is the **product**.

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

**What exactly is in the registry?**

| Registry entry | What happens on lookup? |
| --- | --- |
| `() => new CsvExporter()` in this factory | Call the function to get a fresh exporter. |
| `new CsvExporter()` in the [OCP example](../SOLID/NOTES.md#2-openclosed-principle-ocp) | Reuse an existing exporter. This works when it keeps no data from the last request. |

### TypeScript example

<details>
<summary>Choose an email or SMS sender from a typed list of creators</summary>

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

</details>

### Design choices

Use a factory when runtime input selects a product or construction requires several dependencies. Direct construction is fine for one simple, stable type.

**Which factory is this?** The runnable file is a registry-based **Simple Factory**. The Gang of Four named **Factory Method** and **Abstract Factory** as separate creational patterns.

```text
Simple Factory     create("csv") ───────────▶ CsvExporter
Factory Method     ReportJob.run() ────────▶ this.createExporter()
                                               └─ CsvJob chooses CSV
Abstract Factory   DarkThemeFactory ────────▶ dark button + dark menu
```

**What about an unknown format?**

1. Trim the input and convert it to lowercase so `" CSV "` and `"csv"` mean the same thing.
2. Look it up in a `Map` or an object created with `Object.create(null)`. That way, inherited names like `constructor` cannot accidentally match.
3. Reject missing formats with a clear error. When registering a format, reject duplicates so the original creator stays in place.

#### TypeScript, Node and React notes

A function is enough for simple creation. Use a `Record` when all keys are known in advance. A `Map` lets you register plugins later. The same idea works for choosing React components by name or creating services at startup.

### What I Got Wrong the First Time

- **Error types.** An unknown format and a duplicate registration are different errors. Test both and verify that a duplicate leaves the original creator intact.
- **Side effects.** Copy the list of supported formats before sorting it for the error message.
- **Output shape.** A comma in a CSV header and a pipe in Markdown can create extra columns. Escape headers and values consistently.

### Interview Questions & Answers

**1. Which factory do you mean?**

| Variant | How it works | When to use |
| --- | --- | --- |
| **Simple Factory** | One function chooses a product by key | Pick an exporter from a format string |
| **Factory Method** | A base workflow calls a creation method that subclasses override | A CSV job supplies the exporter for a shared report workflow |
| **Abstract Factory** | One factory creates several related products | A dark theme creates a matching button, menu and modal |

**2. Factory or Strategy?** A factory creates the exporter. The exporter supplies the algorithm that turns rows into a string.

**3. How would you add PDF?** Implement `PdfExporter` and call `factory.register("pdf", () => new PdfExporter())` during setup. The lookup in `create()` stays the same.

**4. Why centralise construction?** If building an exporter starts requiring configuration, update its creator instead of every caller.

**5. What does it cost?** To find out how CSV is built, you now have to look up its registration. Keep registrations together and give each creator the settings it needs.

> **Remember** — A factory answers “Which object should I build?”

---

## 4. Observer Pattern

### Core idea

**Observer lets several listeners react to one event.** The object that announces the change keeps track of who has signed up.

<details>
<summary>Try it first · A listener subscribes while a price change is being announced. Does it see this change?</summary>

It starts with the next change. The ticker takes a snapshot before it calls the listeners, so new subscriptions cannot extend the current round.

[Read the example](./Observer.ts)

</details>

**Analogy.** When a restaurant marks an order ready, the customer gets an alert and the rider sees a new pickup. The kitchen announces the change once.

### How it works

**Can the same price update trigger an alert and update a chart?** Yes. Each listener gets the price and makes its own decision. Adding another listener leaves the price publisher unchanged.

#### [Observer.ts](./Observer.ts)

For one symbol, the alert fires only when the price crosses from 4,000 or below to above 4,000. The chart averages up to three recent updates. Consecutive repeats produce no event.

| Price | Alert | Moving average |
| ---: | --- | ---: |
| 3,950 | First price, no crossing | 3,950 |
| 4,010 | Crossed 4,000 | 3,980 |
| 4,020 | Already above | 3,993.33… |
| 4,030 | Already above | 4,020 |
| 4,030 | No event | 4,020 |

#### Who does what?

```text
StockTicker receives 4,010 after 3,950
  ├─▶ PriceAlert     3,950 ≤ 4,000 and 4,010 > 4,000 → alert
  └─▶ MovingAverage  (3,950 + 4,010) ÷ 2             → 3,980
```

`StockTicker` is the **subject** that sends the event. `PriceAlert` and `MovingAverage` are the **observers** that receive it. Each event includes the symbol, price and previous price.

**What if the listener list changes during an event?** Make a copy of the list before sending. That copy is called a snapshot.

```text
Start of event 1       Snapshot [A, B]
A unsubscribes itself  Live set [B]
B subscribes C         Live set [B, C]
Event 1 recipients     A, B
Event 2 recipients     B, C
```

Even if A removes B before B’s turn, B still receives event 1. The snapshot answers “Who was listening when this event started?”

### TypeScript example

<details>
<summary>Subscribe two listeners to an order update and remove one</summary>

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

</details>

### Design choices

Use it when listeners can come and go independently. Prefer explicit calls for a workflow that must run in order, such as charging before shipping.

| Question | Direct Observer | Brokered Pub/Sub |
| --- | --- | --- |
| Who knows the listeners? | The subject | The broker or event bus |
| How is data routed? | Registered callbacks | Often a topic or channel |
| Where can it run? | Usually in one process | In one process or across services |
| What delivery guarantee applies? | Depends on the callback policy | Depends on the broker and configuration |

**Does Observer make the work asynchronous?** No. This ticker calls each listener in turn. A slow chart delays the next listener even if the chart never throws.

**How much work does one update take?**

- With n listeners, copying the list takes O(n) space. Visiting each listener takes O(n) time plus the work each one does.
- The chart adds up the latest prices each time it calculates the average. To make this O(1), keep a running sum. Subtract the oldest price and add the newest. A circular buffer lets you replace the oldest price in one step.

**What if I subscribe twice?** This ticker stores each observer object once. The second call returns a cleanup function that does nothing. Only the first subscription owns removal.

**How does a listener leave?** Call the cleanup function returned by `subscribe()`. Calling it twice has the same effect as calling it once. That is *idempotence*.

**What if a listener sends a new event?** Decide whether to handle it immediately or queue it until every listener has received the current event.

#### TypeScript, Node and React notes

- **Node.** Remove listeners from an `EventEmitter` when their owner goes away.
- **React.** An effect that subscribes can return the unsubscribe function as its cleanup.
- **Errors.** A synchronous `try/catch` handles synchronous errors. Handle rejected promises separately for async listeners.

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

**Command packages an action with the information needed to run it.** “Delete the first six characters of this document” becomes an object you can save, run or undo.

<details>
<summary>Try it first · Why must a delete command remember the removed text?</summary>

A position and a length tell you what to remove. Undo needs the actual characters to insert at that position. A macro undoes completed commands in reverse order.

[Read the example](./Command.ts)

</details>

**Analogy.** A waiter writes a kitchen ticket with the dish and instructions. The kitchen can read the ticket and prepare the dish later.

### How it works

**How can an editor undo a deletion after the text is gone?** Before deleting, the command knows the position. When it runs, it keeps the removed text. Undo puts that exact text back at that position.

#### [Command.ts](./Command.ts)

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

After undo, you have a choice. Redo the deletion or type something new. Typing `!` takes the second path and clears the old redo history.

| Role | In this editor | Job |
| --- | --- | --- |
| Client | Code handling a delete request | Chooses the document, position and length |
| Command | `DeleteCommand` | Stores the request and the deleted text |
| Invoker | `Editor` | Calls `execute()` and manages history |
| Receiver | `TextDocument` | Changes the text |

**How does redo work?** Each stack is a list where the last item added comes off first. Undo moves an edit to the redo stack. Redo moves it back. A fresh edit clears the redo stack.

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

<details>
<summary>Trace two appends and one undo in a text editor</summary>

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

</details>

### Design choices

Use it for undo, delayed actions, retries or grouping operations into a macro. A direct call is simpler for a one-off action. Undo is optional. A print job can be a command even if you cannot take back the printed page.

**Command vs Memento.** Deleting a sentence can store its position and removed text. Restoring a complex drawing may be easier with a snapshot. A long-running editor can combine small edits with occasional snapshots.

**What if one command runs three edits?** This group is a **macro**. If edit C fails, undo the completed edits in reverse order. This is called **rollback**.

```text
Execute   A ───▶ B ───▶ C fails
Rollback  undo B ──▶ undo A
```

If C changes the document and then throws, C must clean up its own partial change. The macro only knows that A and B finished successfully.

**Is retrying a command safe?** A worker might send an email and crash before marking the job complete. Reuse the same request ID on retry and have the email service ignore IDs it already processed. An ID alone cannot prevent duplicates.

#### TypeScript, Node and React notes

A closure works for a local command. For a persisted job, store plain data and resolve a handler when the job runs. A React reducer can also keep past, present and future snapshots.

### What I Got Wrong the First Time

- **Reusing a delete.** Deleting twice at position zero in `abcd` removes `a`, then `b`. Undo must restore `b`, then `a`. Each execution needs its own saved text.
- **Mutable macros.** Copy the list of commands so changing the caller's array cannot change what undo will reverse.
- **Rollback errors.** If undo works, report the original failure. If undo also fails, the document may be partly changed. `MacroRollbackError` keeps both errors. Use `instanceof` before reading its fields.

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

**State lets the current status decide what an action does.** Calling `cancel()` on a paid order triggers a refund. Calling it after delivery fails.

<details>
<summary>Try it first · Two orders are shipped. One delivery fails twice. What should the other order remember?</summary>

Zero failures. The order holds its own attempt count. The state only decides what to do when a delivery fails.

[Read the example](./State.ts)

</details>

**Analogy.** Push a locked turnstile and it blocks you. Pay, push again and it lets you through. Once you pass, the gate locks again.

### How it works

**Who decides whether a refund is due?** The caller always calls `cancel()`. The order passes that request to its current state. A new order can cancel immediately because no money has changed hands.

#### [State.ts](./State.ts)

```text
Created ──pay──▶ Paid ──ship──▶ Shipped ──deliver──▶ Delivered
   │              │                │
 cancel         cancel        3 failed deliveries
   ▼              ▼                ▼
Cancelled      Cancelled        Returned
(no refund)    (full refund)    (full refund)
```

Read across the top for a successful order. Follow a downward arrow to see when the order ends early and whether the customer gets money back.

#### Who does what?

```text
Caller → order.cancel() → currentState.cancel(context)
                              ├─ Created   → cancel
                              ├─ Paid      → refund, then cancel
                              └─ Delivered → reject
```

The order is the **context**. It holds the current state. The **state interface** lists the actions. Each **concrete state**, such as `Paid`, decides how to handle those actions.

| Term | Meaning | Example |
| --- | --- | --- |
| State | Where the order is now | Paid |
| Event | What someone asks to do | Ship the order |
| Guard | What must be true first | The tracking ID has text |
| Transition | How the state changes | Paid → Shipped |
| Effect | Extra work caused by an action | Recording a refund on cancellation |

```text
Paid + ship(trackingId)
  ├─ Blank ID       → error, stay Paid
  └─ Valid ID       → Shipped
                         ├─ First or second failure → stay Shipped
                         └─ Third failure → refund and enter Returned
```

**Where are the invalid actions handled?** `BaseOrderState` rejects every action by default. `Paid` overrides `ship()` and `cancel()`. A second `pay()` still reaches the default error, so it cannot overwrite the original payment.

Delivered, Returned and Cancelled are **terminal states** in this exercise. They accept no further lifecycle actions.

### TypeScript example

<details>
<summary>Compare status checks with separate Locked and Unlocked classes</summary>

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

</details>

### Design choices

**How much structure do you need?**

| Problem | Start with |
| --- | --- |
| A few fixed statuses | A union of statuses and a switch that covers every case |
| You only need to check which moves are legal | A table of allowed transitions |
| Many actions repeat the same status checks | A class for each state that groups its rules |

In this example, `Paid` knows that shipping leads to `Shipped`. That keeps the rule beside the action. Putting all transitions in `Order` makes the whole flow easier to see but gives the order more work.

**State vs Strategy.** A shipping strategy changes the price of an order. The order's lifecycle decides whether shipping is legal. They can vary independently.

**Persistence.** Store enough information to resume the rules. Loading only `Shipped` loses the failed-attempt count. An order with two failed attempts needs a refund on the next failure, so retain the count and the amount paid.

#### TypeScript, Node and React notes

- **Node.** If two requests read one failed attempt, both may save two. Checking `Shipped` misses the conflict because the status stays the same. Save only if the record version still matches. Otherwise reload and apply the rule again.
- **React.** A single status in a reducer prevents contradictory flags like `isDelivered` and `isCancelled` both being true.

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

---

## 7. Builder Pattern

### Core idea

**Builder collects choices one step at a time.** Think of the builder as a draft. `build()` checks the draft and returns the finished object.

<details>
<summary>Try it first · If you add a filter after building the first query, do its parameters change?</summary>

The first query keeps its original SQL and values. Each build creates a new parameter array, then freezes both the array and the result.

[Read the example](./Builder.ts)

</details>

**Analogy.** At a sandwich counter, you choose bread, filling and sauce. You can skip the sauce. Changing your next order won’t change the sandwich you already received.

### How it works

**What if a search form has several optional filters?** Start with the table. Add a condition only when the user supplies a filter. At the end, build one query with the conditions in the right order.

In [Builder.ts](./Builder.ts), the **client** calls each step. `QueryBuilder` remembers the choices. The **product** is a `Query` containing the SQL and its parameter values.

```text
Client                     What the builder remembers
  │
  ├─ select("id", "name")  Columns → id, name
  ├─ from("users")         Table   → users
  ├─ where("age", ">", 18) Filter  → age > ?     Value → 18
  ├─ limit(10)             Limit   → 10
  └─ build()
       ▼
     Query
       ├─ sql     SELECT id, name FROM users WHERE age > ? LIMIT 10
       └─ params  [18]
```

**Why return `this`?** Each step returns the same builder so the next call can continue working on it. This is called method chaining. Only `build()` returns a finished query.

| Method | What happens if you call it again? |
| --- | --- |
| `select()` | Appends columns. With no columns, the query selects `*`. |
| `where()` | Adds a condition joined with `AND`. Each value gets its own `?`. |
| `from()`, `orderBy()`, `limit()` | Replaces the previous choice for that clause. |
| `build()` | Returns a fresh snapshot and keeps the builder's choices. |

**Does `build()` clear the filters?** Start a new example with just an age filter. Build once, add a city filter and build again.

```text
First query     WHERE age > ?                  [18]
Second query    WHERE age > ? AND city = ?     [18, "Bangalore"]
```

The first query keeps its original filter. The builder remembers the age filter and adds the city filter for the second query. Start a fresh builder for an unrelated search.

### TypeScript example

<details>
<summary>Replace a long list of HTTP request arguments with named steps</summary>

A long list of positional arguments makes it hard to tell what each value means. You may have to pass `undefined` just to reach a later option. Adding a separate constructor overload for each longer list of options leads to **telescoping constructors**.

```text
new HttpRequest("/users", "POST", undefined, '{"a":1}', 5000)
                                     ▲                  ▲
                              Which option?       Which unit?
```

Named steps make each choice easier to read. This smaller example leaves out the timeout. The URL is required, GET is the default and calling `post()` sets the method and body together.

```ts
interface HttpRequest {
  readonly url: string;
  readonly method: "GET" | "POST";
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
}

class HttpRequestBuilder {
  private readonly url: string;
  private readonly headers: Record<string, string> = {};
  private body?: string;

  constructor(url: string) {
    this.url = url;
  }

  header(key: string, value: string): this {
    this.headers[key] = value;
    return this;
  }

  post(body: string): this {
    this.body = body;
    return this;
  }

  build(): HttpRequest {
    return {
      url: this.url,
      method: this.body === undefined ? "GET" : "POST",
      headers: { ...this.headers },
      body: this.body
    };
  }
}

const request = new HttpRequestBuilder("/users")
  .header("Content-Type", "application/json")
  .post('{"a":1}')
  .build();

console.log(request.method, request.url); // POST /users
```

The builder copies the headers so later edits stay separate. The SQL example goes one step further and freezes its result at runtime.

</details>

### Design choices

| Situation | Simple choice | Example |
| --- | --- | --- |
| A few required values | Constructor | `new Point(2, 3)` |
| Optional settings known upfront | Typed options object | `new Client({ url, timeoutMs: 5000 })` |
| Choices arrive gradually or depend on earlier choices | Builder | Add filters only when a user selects them |
| A common sequence repeats | A preset function or optional Director | Build the same JSON POST request for several endpoints |

**Is every chain of calls a Builder?** No. Returning `this` makes chaining possible. Collecting choices to produce a separate `Query` is what makes this a Builder. The steps could return `void` and still work.

**When should validation happen?**

- **Right away** if the value can never work. Reject `limit(0)` immediately.
- **At build time** if a required step is still missing. After `select("id")`, the caller still has time to supply `from("users")`.

#### TypeScript, Node and React notes

- Returning `this` keeps the specific builder type available when chaining methods.
- A **step builder** can expose `build()` only after a required step. It adds more types, so start with a constructor or a clear error in `build()`.
- In Node, query builders such as Knex and TypeORM use this style. In React projects, builders can help prepare test data such as `aUser().withRole("admin").build()`.

### What I Got Wrong the First Time

- **Partial updates.** If `select("id", "bad name")` throws after adding `id`, the next query has an unexpected column. Validate the whole list before appending anything.
- **Values out of order.** In `age > ? AND city = ?`, the first `?` must receive `18` and the second must receive `"Bangalore"`. Storing each condition with its value keeps them in sync.
- **Shared data.** `readonly` helps at compile time. `Object.freeze()` is shallow, so the SQL builder creates a new parameter array and freezes both the array and the query.
- **Unchecked input.** A type assertion cannot validate a value from an API. The builder checks the operator and sort direction before adding them to the SQL.

### Interview Questions & Answers

**1. Builder or Factory?** A [Factory](#3-factory-pattern) answers “Which object should I create?” A Builder answers “Which parts should this object contain?” A factory could choose a query builder for a database, then the builder could assemble the query.

**2. Why not use an options object?** Use one when the caller already knows all the settings. Builder helps when the caller adds parts over time or several steps must work together.

**3. How do you enforce required fields?** Require them in the constructor, check them in `build()`, or use a step builder. Here `from()` can come before or after `select()`, so checking it in `build()` keeps the order flexible.

**4. What is a Director?** It runs a familiar sequence of builder steps. Think of ordering a preset sandwich by name. A function is enough for a simple recipe, and this query builder needs no Director.

**5. What can go wrong when you reuse a builder?** Old choices can carry into a new query, and shared arrays can change a previous result. Decide whether the builder resets or retains choices, and copy mutable data when building.

**6. Why doesn't `req.query.sort as "ASC" | "DESC"` validate the input?** The assertion changes what TypeScript believes. The runtime value stays the same. Check that it equals `"ASC"` or `"DESC"` before using it. The existing `orderBy()` method does this.

> **Remember** — The builder keeps the choices. The product captures them at the moment you call `build()`.

---

## 8. Singleton Pattern

### Core idea

**Singleton gives callers one shared object and one way to get it.** Here, every caller using the same `Database` class gets the same database until a test calls `reset()`.

<details>
<summary>Try it first · Three calls arrive before the first connection opens. How many attempts run?</summary>

One. All three callers wait for the pending attempt. If it fails, they get the same error and the next call can retry. A test reset clears the shared connection, so old references can see a later connection.

[Read the example](./Singleton.ts)

</details>

**Analogy.** An office has one printer queue. Everyone sends jobs to it. If the printer is starting up, the next person waits for the same startup to finish.

### How it works

**What if three requests arrive before the database connects?** If we save only the finished database, all three can see an empty cache and start three connections. Save the work in progress as well.

In [Singleton.ts](./Singleton.ts), `configure(connector)` tells the class how to connect. The first `getInstance()` starts the work. This is **lazy initialisation**.

```text
Caller A ── starts connection ──┐
Caller B ── joins it ───────────┼── one pending attempt
Caller C ── joins it ───────────┘        │
                                        ├─ success → all get the same Database
                                        └─ failure → all get the same error
```

| What exists when `getInstance()` runs? | What happens? |
| --- | --- |
| A ready `instance` | Return it. No connection work. |
| A `pending` attempt | Wait for that attempt. |
| Only a `connector` | Save a pending promise and run the connector once. |
| Nothing configured | Reject with `Database not configured`. |

**Read the promise chain in three steps.**

1. **Start.** `Promise.resolve().then(this.connector)` schedules the connector to run after `pending` is set. Other callers can join immediately.
2. **Finish.** Success stores the database in `instance`. A throw or rejection becomes a failed promise for everyone waiting. The `async` method also rejects if configuration is missing.
3. **Clean up.** `finally()` clears `pending` either way. The next caller gets the saved database or starts a fresh attempt.

```text
A and B call together  → attempt 1 fails → both see "Connection failed"
C calls later          → attempt 2 works → C gets connection 102
D calls later          → reuse 102       → still only two attempts
```

### TypeScript example

<details>
<summary>Start with a synchronous Config before adding promises</summary>

If each module creates its own `new Config()`, setting the region in one map leaves the other map empty. The private constructor stops TypeScript callers from creating separate copies. The static field belongs to the class and holds the shared object.

```ts
class Config {
  private static instance?: Config;
  readonly values = new Map<string, string>();

  private constructor() {}

  static getInstance(): Config {
    if (!this.instance) {
      this.instance = new Config();
    }
    return this.instance;
  }
}

const a = Config.getInstance();
const b = Config.getInstance();
a.values.set("region", "ap-south-1");

console.log(a === b);                 // true
console.log(b.values.get("region"));  // ap-south-1
```

`readonly` prevents replacing `values` in TypeScript. Both callers can still edit the map. This is why shared mutable settings can make tests affect each other.

</details>

### Design choices

| Need | Simple choice |
| --- | --- |
| Always use the same logger | Export `const logger = new Logger()` from a module. This creates it when the module runs. |
| Connect only if a feature is used | Create the resource on first use and share the pending attempt. |
| Share a dependency but swap it in tests | Create it once at startup and pass it into each service. Tests can pass a fake. |
| Store a user's cart | Keep it per user or request. A shared cart could expose another user's data. |

In a real app, the shared resource is often a **connection pool**. One pool can manage several connections. Creating a new pool for every request can exhaust the database's connection limit.

#### TypeScript, Node and React notes

- **TypeScript.** `private` checks access at compile time. A class is useful here because it controls configuration and retries.
- **Node.** Imports of the same cached module share its exports. Separate package copies, workers, processes and containers can each have their own instance.
- **Development.** Hot reload can rerun module setup. Some apps keep a database client on `globalThis` during development to avoid opening extra pools.
- **React and server rendering.** Create user-specific state per request and pass it through a provider. A provider that reads the same global store still shares that store.

### What I Got Wrong the First Time

- **Checking promise identity.** An `async` method can return different promises that resolve to the same object. Compare the awaited databases and count connector calls.
- **Caching a failure.** Keeping a rejected promise would make every retry fail immediately. Clear it when the attempt ends.
- **Changing configuration mid-connection.** This exercise allows replacement before connecting or after failure. It rejects changes while connecting or after success.
- **Resetting a live resource.** `reset()` clears references for tests. It assumes no attempt is running. A real pool also needs a shutdown step to close connections.

### Interview Questions & Answers

**1. How do you implement Singleton in TypeScript?** Make construction private, store the instance in a static field and expose `getInstance()`. For simple shared objects, exporting one instance from a module is enough.

**2. Can two calls race in Node?** Yes. A synchronous check and assignment run together in one worker. Put `await` between them and another request can see an empty cache. Save the pending promise first.

**3. Why do people call Singleton an anti-pattern?** Calling `Database.getInstance()` inside a service hides a dependency. Tests can affect one another. Pass the shared database into the constructor so a test can supply a fake.

**4. Singleton or static methods?** A singleton is an object you can pass around and use through an interface. Static methods live on the class. A stateless helper such as a unit converter may need only a function.

**5. Does it guarantee one instance across services?** No. If only one worker may process a particular job, coordinate through a shared system, for example by atomically claiming the job in a database.

> **Remember** — Share the finished object. If creation takes time, share the attempt too.

---

## 9. Adapter Pattern

### Core idea

**Adapter translates between two interfaces.** Checkout speaks in rupees. A payment service expects paise. The adapter converts the amount and translates the reply.

<details>
<summary>Try it first · What does each provider receive for ₹19.99? What if SwiftPay replies PENDING?</summary>

LegacyPay receives 1999 paise. SwiftPay receives 19.99 INR. Only an explicit success confirms payment. An unfamiliar response leaves payment unconfirmed, even if it includes an ID.

[Read the example](./Adapter.ts)

</details>

**Analogy.** Your charger has a two-pin plug and the hotel has a three-pin socket. A travel adapter fits between them. You keep the same charger and the hotel keeps the same socket.

### How it works

**What if checkout charges ₹19.99 but the new payment provider expects integer paise?** Keep checkout working in rupees. Put the conversion in the adapter for that provider.

In [Adapter.ts](./Adapter.ts), checkout calls `charge("ORD1", 19.99)`. The app chooses one adapter when it creates `CheckoutService`.

```text
CheckoutService
      │
      ▼
PaymentGateway.charge("ORD1", 19.99)
      │
      ├─ LegacyPayAdapter → makePayment(1999, "ORD1")
      │                     returns { code: 0, txn: "LP-ORD1-1999" }
      │
      └─ SwiftPayAdapter  → pay({ reference: "ORD1",
                                  amount: { value: 19.99, currency: "INR" } })
                            resolves to { status: "SUCCESS", id: "SP-ORD1" }
```

Only one provider gets the payment. LegacyPay calls the payment ID `txn` and SwiftPay calls it `id`. Both adapters give checkout `{ ok: true, transactionId }`.

| Interview term | In this example | Job |
| --- | --- | --- |
| Client | `CheckoutService` | Calls `charge()` |
| Target | `PaymentGateway` | Defines the contract checkout expects |
| Adapter | `LegacyPayAdapter` or `SwiftPayAdapter` | Implements the target and translates both ways |
| Adaptee | `LegacyPaySdk` or `SwiftPaySdk` | Provides the existing payment operation |

**Who handles a failure?**

| Situation | What happens |
| --- | --- |
| Blank order ID, zero, negative, `NaN` or infinite amount | Checkout rejects before calling a gateway. |
| LegacyPay returns code 1 or SwiftPay returns `FAILED` | The adapter returns `{ ok: false, error }` using `msg` or `reason`, with `"Unknown error"` as the fallback. |
| LegacyPay reports success without `txn` | The adapter returns a failure with `"Missing transaction id"`. |
| An SDK throws or rejects | The adapter uses the `Error` message or `"Unknown error"` for other thrown values. |

For this exercise, `checkout()` rejects invalid input. A provider failure is a normal result, so checkout resolves to a message such as `Failed ORD4: Insufficient funds`.

### TypeScript example

<details>
<summary>Keep a logging vendor’s field names out of the signup service</summary>

**Before.** Every caller writes `cloud.send({ severity: 3, body: message, ts: Date.now() })`. Each one has to know that this vendor uses `3` for an info message.

**With Adapter.** Signup calls `info(message)`. Only the adapter knows how to build the vendor's log entry.

```ts
interface Logger {
  info(message: string): void;
}

class CloudLogger {
  send(entry: { severity: number; body: string; ts: number }) {
    console.log(entry.body);
  }
}

class CloudLoggerAdapter implements Logger {
  private readonly cloud: CloudLogger;

  constructor(cloud: CloudLogger) {
    this.cloud = cloud;
  }

  info(message: string): void {
    this.cloud.send({ severity: 3, body: message, ts: Date.now() });
  }
}

class SignupService {
  private readonly logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger;
  }

  signup(email: string): void {
    this.logger.info(`signup ${email}`);
  }
}

const logger = new CloudLoggerAdapter(new CloudLogger());
new SignupService(logger).signup("a@b.com"); // signup a@b.com
```

</details>

### Design choices

Use an adapter when a vendor, partner API or legacy class does the job but speaks a different format. If you control both sides, first see whether you can agree on one interface. Each extra adapter adds a mapping to maintain and test.

**Where should a rule live?** Ask whether it would still apply if you changed providers.

- **Checkout** checks the order ID and amount once. A discount policy would also belong in the application.
- **Adapter** converts rupees to paise only for LegacyPay. It also translates provider-specific errors.
- **Application setup** chooses the gateway and passes it into checkout. This is dependency inversion in practice. Checkout depends on its own `PaymentGateway` contract.

#### TypeScript, Node and React notes

- **TypeScript.** A matching object can satisfy an interface without `implements`. Check the meaning too. Rupees and paise are both `number`.
- **Node.** A function can adapt an API. `util.promisify` converts an error-first callback API into a promise API. Similarly, `serverless-http` can adapt an Express app to a Lambda handler.
- **React.** Map an API field such as `full_name` to `displayName` in one place. If the API renames it, update the mapping once.

### What I Got Wrong the First Time

- **Dropping a paise.** JavaScript can represent `19.99 * 100` as `1998.9999999999998`. Truncating gives 1998. With at most two decimal places, `Math.round` gives the expected 1999.
- **Missing an async failure.** Await `swiftPaySdk.pay()` inside the `try` block so the local `catch` handles a rejected promise.
- **Trusting a success flag alone.** A fake LegacyPay SDK returning `{ code: 0 }` lets you check the missing-ID case even though the supplied SDK always includes an ID on success.

### Interview Questions & Answers

**1. Adapter, Decorator or Facade?**

| Pattern | Goal | Payment example |
| --- | --- | --- |
| Adapter | Fit an existing contract | Translate `charge()` into `makePayment()` |
| [Decorator](#2-decorator-pattern) | Add behaviour while keeping the contract | Log how long `charge()` takes |
| [Facade](#10-facade-pattern) | Offer a simpler entry point to several operations | Let `placeOrder()` reserve stock, collect payment and arrange shipping |

**2. Object adapter or class adapter?** An object adapter holds the SDK and delegates to it. A class adapter extends the SDK and implements the target. Composition makes it easy to pass in a fake SDK for a test.

**3. Is this also Strategy?** The adapters are interchangeable at checkout. [Strategy](#1-strategy-pattern) explains the choice between implementations. Adapter explains how each incompatible SDK fits the same contract.

**4. How would you add a third provider?** Implement `PaymentGateway`, translate its inputs, results and errors, then pass the new adapter to checkout. No provider switch is needed in `CheckoutService`.

**5. How would you test it?**

- Give checkout a fake gateway. Invalid input should make zero calls.
- Give each adapter a fake SDK. Check that ₹19.99 arrives as 1999 paise or 19.99 rupees. Try both a throw and a rejected promise. Each should give a failure result.

> **Remember** — Checkout speaks one language. Each adapter translates for one provider.

---

## 10. Facade Pattern

### Core idea

**A facade gives callers one simple way to run a workflow.** You call `placeOrder()` once. The facade knows which services to call and in what order.

<details>
<summary>Try it first · A shop reserves one of three books and charges the card. Shipping fails. What happens next?</summary>

Refund the charge, then release the book. Stock returns to three. If only email fails after shipping succeeds, the order stands and stock stays at two.

[Read the example](./Facade.ts)

</details>

**Analogy.** Press the start button in a car. The car coordinates the battery, fuel system and starter motor. You only need to know how to start the car.

### How it works

**What if both the website and the support team can place orders?** If each writes its own checkout flow, one might forget to release stock when a card is declined. Give both callers the same `placeOrder()` method.

In [Facade.ts](./Facade.ts), the **client** submits an order. The **facade** coordinates the steps. Each **subsystem** does its own job and can work without knowing about `OrderFacade`.

```text
Website ───────┐
               ├──▶ OrderFacade.placeOrder(request)
Support tool ──┘       │
                       ├─ 1. Inventory.reserve()        Hold the items
                       ├─ 2. Payments.charge()          Get a payment ID
                       ├─ 3. Shipping.createShipment()  Get a shipment ID
                       └─ 4. Notifier.send()            Send confirmation
```

**What if shipping fails after payment?** The customer has paid and the shop has set aside a book. The facade needs to undo both effects. It saves an undo function after each successful step that can be reversed.

```text
Action                          Saved undo functions
Reserve one book                [release]
Charge the customer             [release, refund]
Shipping fails                  Run the list backwards
                                  1. Refund the payment
                                  2. Release the book
```

This is called **compensation**. A refund is a new operation that offsets a charge. The payment history can still show both. The [Command example](#5-command-pattern) uses the same reverse order to undo completed steps in a macro.

**Trace the demo.** All six requests use the same inventory. Start with five books and zero pens.

| Request | What happens | Books left |
| --- | --- | ---: |
| `u1` buys two books | Success. Return the payment and shipment IDs. | 3 |
| `u2` wants a pen | Reservation fails. Skip payment and shipping. | 3 |
| `u3` has a declined card | Release the reserved book. No charge succeeded, so there is no refund. | 3 |
| `remote` has an unsupported address | Refund the payment, then release the book. The refund count rises to one. | 3 |
| `noemail` cannot receive email | Log a warning. The shipment exists, so the order succeeds. | 2 |
| `u4` requests zero books | Throw `Invalid quantity` before calling any service. | 2 |

### TypeScript example

<details>
<summary>Give a controller and an admin tool the same signup workflow</summary>

**Before.** Each caller creates a user, sends a welcome email and records a signup event. If a step changes, every caller needs the same edit.

**With Facade.** Both callers can use `register(email)`. This small example shows the successful path.

```ts
interface UserRepo {
  create(email: string): { id: string; email: string };
}

interface Mailer {
  sendWelcome(email: string): void;
}

interface Analytics {
  track(event: string, userId: string): void;
}

class SignupFacade {
  private readonly users: UserRepo;
  private readonly mailer: Mailer;
  private readonly analytics: Analytics;

  constructor(users: UserRepo, mailer: Mailer, analytics: Analytics) {
    this.users = users;
    this.mailer = mailer;
    this.analytics = analytics;
  }

  register(email: string): string {
    const user = this.users.create(email);
    this.mailer.sendWelcome(user.email);
    this.analytics.track("signup", user.id);
    return user.id;
  }
}

const signup = new SignupFacade(
  { create: email => ({ id: "u1", email }) },
  { sendWelcome: email => console.log("Welcome", email) },
  { track: (event, id) => console.log(event, id) }
);

console.log(signup.register("a@b.com")); // Welcome a@b.com, then signup u1, then u1
```

</details>

### Design choices

Use a facade when callers repeat a workflow or need only a small part of a complex library. Skip it if it just forwards a call. Let advanced callers use the services directly when they need finer control.

**Which class owns each decision?**

| Question | Owner |
| --- | --- |
| Is enough stock available? | `Inventory` checks the stock. |
| Should the payment be declined? | `Payments` applies the payment rule. |
| What should happen to stock if payment fails? | `OrderFacade` knows which steps already succeeded. |

#### TypeScript, Node and React notes

- **TypeScript.** Check `result.ok` first. TypeScript then knows whether you can read the two IDs or `failedStep` and `error`.
- **Node and NestJS.** An application service can give HTTP controllers and background jobs one way to run a use case.
- **AWS.** `Upload` in `@aws-sdk/lib-storage` hides the steps of a multipart upload.
- **React.** A `useCheckout()` hook can give components one way to place an order while it coordinates stores and API calls.

### What I Got Wrong the First Time

- **Saving an undo too early.** If you schedule a release before reserving a pen, a failed reservation could turn zero pens into one.
- **Reporting the wrong step.** Set `failedStep` before the call that might throw. Otherwise a shipping error could be reported as a payment error.
- **Treating every failure alike.** Invalid input throws. A required step that fails returns `{ ok: false, failedStep, error }`. Notification has its own `try/catch` because email is optional.

### Interview Questions & Answers

**1. Facade or [Adapter](#9-adapter-pattern)?** A facade makes a workflow easier to call. An adapter makes an existing API fit a contract. You can use both. An order facade could call a payment adapter that converts rupees to paise.

**2. Facade or Mediator?** A facade lets the client call several services in one step. Inventory never has to call the facade. A mediator lets peers talk through it, like participants sending messages through a chat room.

**3. Does a facade violate [SRP](../SOLID/NOTES.md#1-single-responsibility-principle-srp)?** Placing an order is one job. Keep pricing, stock checks and email formatting in their own services. A facade that takes over all these jobs can grow into a *god object*.

**4. Can callers still use a subsystem directly?** Yes. An inventory screen can call `available()` without placing an order. The facade itself does not restrict access.

**5. Is the order all-or-nothing?** Only if the recovery steps work. This exercise assumes they do. A real refund can fail. Record the pending refund so it survives a crash, make retries safe and flag unresolved failures.

**6. How would you test it?** Make shipping throw and record the calls. Expect `reserve → charge → ship → refund → release` with no notification. Then make only notification throw. Expect success, one less item in stock and no refund.

> **Remember** — The caller knows what it wants. The facade knows the sequence. Each service knows its own job.

---

## 11. Template Method Pattern

### Core idea

**Template Method puts the order of steps in a base class.** Subclasses fill in the steps that change. The method that calls the steps in order is the *template method*.

<details>
<summary>Try it first · The first save fails. The next row has the same email in a different case. Does JSON import retry it?</summary>

Yes. The importer checks the lowercase address against successful saves only. The first failure calls `onSaveError()`. If the retry works, the report shows one saved, zero skipped and one failed.

[Read the example](./TemplateMethod.ts)

</details>

**Analogy.** Tea and coffee both need hot water. You brew them differently, pour the drink, then add any extras. The recipe has the same order even when the drink changes.

### How it works

**What breaks when each drink has its own copy of the recipe?** If every drink now needs a clean cup before pouring, you have to find and update every copy. With one shared `make()` method you add the step once.

```text
HotDrink.make()         Tea                 Coffee
      │
      ├─ Boil water     Boil water          Boil water
      ├─ brew()         Steep tea           Drip coffee
      ├─ Pour           Pour                Pour
      └─ addExtras()    Do nothing          Add milk
```

| Part | Who writes it? | Example |
| --- | --- | --- |
| Template method | The base class sets the order. | `make()` |
| Shared step | The base class does the same work for everyone. | Boil water and pour |
| Abstract step | Each concrete subclass must supply it. | `brew()` |
| Hook | The base class gives a default. A subclass may replace it. | `addExtras()` |

The same idea appears in [Inheritance.ts](../OOPS/Inheritance.ts). `Employee.calculateMonthlyPay()` adds base pay and extra pay. A developer supplies an allowance. A manager supplies a bonus. The base class still checks the total.

### TypeScript example

<details>
<summary>Follow new Coffee().make() from the base class into Coffee</summary>

```ts
abstract class HotDrink {
  make(): void {
    console.log("Boil water");
    this.brew();
    console.log("Pour");
    this.addExtras();
  }

  protected abstract brew(): void;
  protected addExtras(): void {} // Optional hook
}

class Tea extends HotDrink {
  protected brew() { console.log("Steep tea"); }
}

class Coffee extends HotDrink {
  protected brew() { console.log("Drip coffee"); }
  protected override addExtras() { console.log("Add milk"); }
}

new Coffee().make();
```

The caller runs `make()` once. Inside it, `this` is the coffee object, so `this.brew()` calls `Coffee.brew()`. Tea inherits the empty hook and stops after pouring.

</details>

### Design choices

Use Template Method when the sequence is stable and several versions repeat it. A file importer might always open, read, process and close a file, while each format needs its own reader.

In the [User Import Pipeline](./TemplateMethod.ts), CSV supplies the parser and prints the final count. JSON supplies its own parser, lowercases emails and reports failed saves. Both use the same validation and retry rules.

```text
importUsers(raw)
  ├─ Parse once                 CSV reads rows, JSON reads an array
  ├─ For each record
  │    ├─ Validate and trim     Shared rule
  │    ├─ Transform             JSON lowercases the email
  │    ├─ Check for duplicates  Compare the transformed email
  │    └─ Save                  Remember successful emails. Call onSaveError on failure.
  └─ afterImport(report)        CSV prints the saved count
```

If a new format must reorder the whole process, reconsider the base class. If only the parser changes at runtime, pass it in as a [Strategy](#1-strategy-pattern). A function that accepts callbacks can also keep the order fixed without a class hierarchy.

#### TypeScript, Node and React notes

- **TypeScript.** `protected` keeps the individual steps out of the caller's public API. TypeScript has no `final` keyword for methods. Document which method must keep its order and test the sequence.
- **Node.** A `Transform` stream controls when it calls your `_transform()` and optional `_flush()` methods.
- **React.** A component can decide where a caller's `renderItem` function runs. This uses a callback to customise one step.

### What I Got Wrong the First Time

- **Checking duplicates too early.** JSON records with `A@X.COM` and `a@x.com` become the same address after transformation. Compare them then.
- **Remembering a failed save.** If the first save fails, the next copy of that email must still get a chance. Two attempts can give one failure and one success.
- **Confusing a bad file with a bad row.** An invalid header stops the import before any save or final hook. A bad row counts as skipped and the import continues.

### Interview Questions & Answers

**1. Template Method or Strategy?** Template Method uses inheritance. The base class decides when to call each step. Strategy uses composition. The caller can give the importer a different parser without creating a subclass.

**2. Abstract step or hook?** An abstract step has no implementation yet. A hook already works, even if the default is to do nothing.

**3. What is the Hollywood principle?** “Don’t call us, we’ll call you.” The importer calls the subclass's `parse()` when it needs records. The subclass supplies the code and the base controls when it runs. This is inversion of control.

**4. What can go wrong?** A change to the base class can break subclasses that depend on its order. This is the fragile base class problem. If a subclass skips promised validation, it also breaks [LSP](../SOLID/NOTES.md#3-liskov-substitution-principle-lsp). Many special cases or deep inheritance are signs to consider composition.

**5. Where would you use it?** Import pipelines, framework lifecycle methods and a test runner that runs setup, the test and cleanup in a fixed order.

> **Remember** — The base class decides **when**. Subclasses decide **how** for selected steps.
