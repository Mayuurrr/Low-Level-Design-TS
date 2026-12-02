// Polymorphism
// What polymorphism actually is

// Polymorphism means one interface, many behaviours: the caller sends the same message to different objects, and each responds in its own way. The caller never asks "what kind are you?". It just asks "do your thing".

// This is the payoff for everything so far. Abstraction gave you the contract, inheritance (or implements) gave you several things that honour it, and polymorphism is the moment the caller uses that fact. Last review ended on exactly this: a loop over a shared contract that works for any worker you add later, with no instanceof.

// The test is familiar: can I add a new variant without editing the code that uses the contract?

// The four kinds (a common interview question)
// Kind	Meaning	TypeScript example
// Subtype (dynamic dispatch)	Same method call, behaviour chosen at runtime by the object's actual class	employee.calculateMonthlyPay()
// Parametric	One piece of code works for any type	function first<T>(xs: T[]): T
// Ad hoc (overloading)	Same name, different behaviour per argument types	Function overload signatures
// Structural	Anything with the right shape fits, no declared relationship	TypeScript's duck typing

// When people say "polymorphism" in an LLD interview they mean the first one. Know the others exist, and know the TypeScript catch with overloading: it is type-level only. You write several signatures and one implementation that checks the arguments itself, so unlike Java there is no runtime dispatch on argument types.

// How dynamic dispatch works

// When you call shape.area(), the engine doesn't know at compile time which area runs. At runtime it looks up area on the object's own class, and if it isn't there, walks up the prototype chain. The first match wins. That lookup is polymorphism, and it's why super.area() and instanceof also follow the chain.

// A common trap: method references lose their this.

// ts
// class Counter {
//   private n = 0;
//   inc() { this.n++; }
// }
// const c = new Counter();
// button.onClick(c.inc);      // `this` is no longer c, so this breaks
// button.onClick(() => c.inc());   // fine

// The method is dispatched correctly only when it's called on the object. If you pass it around detached, dispatch is gone. In a polymorphic design, hand around objects, not their loose methods.

// The thing polymorphism replaces

// Look at this. It's the code smell the topic exists to fix.

// ts
// function area(shape: Shape): number {
//   switch (shape.kind) {
//     case "circle": return Math.PI * shape.r ** 2;
//     case "rect":   return shape.w * shape.h;
//   }
// }

// Every new shape means editing this function, and every other function with the same switch (perimeter, draw, describe). The knowledge of "what shapes exist" is scattered across the codebase. With polymorphism, each shape owns its own area(), and adding a shape is one new class and zero edits elsewhere.

// But it isn't always the right answer (TypeScript-specific)

// TypeScript offers another way to model variants: the discriminated union with an exhaustive switch.

// ts
// type Shape =
//   | { kind: "circle"; r: number }
//   | { kind: "rect"; w: number; h: number };

// This is a trade-off known as the expression problem, and an interviewer will ask you which to pick:

// Classes + polymorphism: adding a new type is easy (new class, no edits). Adding a new operation is hard (touch every class).
// Union + switch: adding a new operation is easy (a new function). Adding a new type is hard, although never exhaustiveness checking makes the compiler point at every switch you have to update.

// Choose by asking what will grow. If new variants keep arriving (payment methods, discount rules, notification channels), use polymorphism. If the set of variants is fixed and new operations keep arriving (a parser's AST, state machines, API response types), a discriminated union is often the better TypeScript. Saying "polymorphism is always better than switch" is a junior answer.

// Designing it well
// The contract's input must carry enough for the most demanding variant. If one rule needs the item count and the contract only passes the total, you'll be tempted to add a type check or widen the contract later. Find the real needs before you fix the signature.
// Put rules that apply to every variant in the caller, once. Say every discount must never push a total below zero. If each implementation clamps for itself, you rely on every future author remembering, which is the same "convention, not invariant" problem as the super call last time. Enforce it where all variants pass through.
// Callers never branch on type. No instanceof, no type string, no if (x.constructor.name === ...).
// Variants must be substitutable. If one implementation throws "not supported" or returns something that breaks the caller's assumptions, the polymorphism is lying. This is the Liskov principle, and it's the bridge into SOLID.
// Don't build a hierarchy for one variant. Polymorphism needs at least two real implementations that differ in behaviour.

// Polymorphism – Interview Questions
// 1. When would you replace a switch with polymorphism? When not?
// - Use polymorphism when new variants are frequently added.
// - Avoid it when variants are fixed and simple. A discriminated union with switch may be cleaner.
// 2. Overriding vs Overloading?
// - Overriding: Child class provides its own implementation of a parent method.
// - Overloading: Same method name with different parameter types or combinations.
// - TypeScript supports compile-time overload signatures, not runtime overloading. It has one implementation.
// 3. How does runtime decide which method to call?

// Through dynamic dispatch. It checks the actual object's class and finds the method in its prototype chain.

// 4. Polymorphism vs Discriminated Union?
// Polymorphism	Discriminated Union
// Easy to add new variants	Easy to add new operations
// Behaviour inside classes	Behaviour inside functions
// Good for changing variants	Good for fixed variants

// 5. One implementation supports a capability others don't. What do you do?

// Create a separate interface for that capability instead of forcing every implementation to support it.

// Example: NotificationChannel and AttachmentSupport.

// This follows the Interface Segregation Principle (ISP).

// 6. Is a switch hidden inside a method polymorphism?

// No. Moving a switch into a class doesn't make it polymorphism.

// True polymorphism means the actual object's implementation determines the behaviour, without the caller checking its type.

// Remember this one-liner for interviews:

// Polymorphism allows us to write code against a common contract while letting different implementations provide their own behaviour.


interface Cart {
  readonly subtotalInPaise: number;
  readonly itemCount: number;
}

interface DiscountRule {
  readonly label: string;
  calculateDiscountInPaise(cart: Cart): number;
}

interface DiscountResult {
  readonly label: string;
  readonly discountInPaise: number;
  readonly finalTotalInPaise: number;
}

function validateMoney(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("Invalid amount");
}

function percentageDiscount(subtotal: number, percent: number): number {
  validateMoney(subtotal);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new Error("Invalid percentage");
  return Math.round(subtotal * percent / 100);
}

class PercentageOff implements DiscountRule {
  readonly label: string;
  private readonly percent: number;
  constructor(percent: number) {
    percentageDiscount(0, percent);
    this.percent = percent;
    this.label = `${percent}% Off`;
  }
  calculateDiscountInPaise(cart: Cart): number {
    return percentageDiscount(cart.subtotalInPaise, this.percent);
  }
}

class FlatOff implements DiscountRule {
  readonly label: string;
  private readonly amount: number;
  constructor(amount: number) {
    validateMoney(amount);
    this.amount = amount;
    this.label = `Flat ₹${amount / 100} Off`;
  }
  calculateDiscountInPaise(cart: Cart): number {
    return this.amount;
  }
}

class BulkDiscount implements DiscountRule {
  readonly label: string;
  private readonly minItems: number;
  private readonly percent: number;
  constructor(minItems: number, percent: number) {
    if (!Number.isSafeInteger(minItems) || minItems < 0) throw new Error("Invalid minimum items");
    percentageDiscount(0, percent);
    this.minItems = minItems;
    this.percent = percent;
    this.label = `Bulk ${percent}% Off (${minItems}+ items)`;
  }
  calculateDiscountInPaise(cart: Cart): number {
    return cart.itemCount >= this.minItems ? percentageDiscount(cart.subtotalInPaise, this.percent) : 0;
  }
}

function applyBestDiscount(cart: Cart, rules: readonly DiscountRule[]): DiscountResult {
  validateMoney(cart.subtotalInPaise);
  if (!Number.isSafeInteger(cart.itemCount) || cart.itemCount < 0) throw new Error("Invalid item count");

  let bestLabel = "No Discount", bestDiscount = 0;

  for (const rule of rules) {
    const calculated = rule.calculateDiscountInPaise(cart);
    validateMoney(calculated);
    const discount = Math.min(cart.subtotalInPaise, calculated);
    if (discount > bestDiscount) {
      bestDiscount = discount;
      bestLabel = rule.label;
    }
  }

  return { label: bestLabel, discountInPaise: bestDiscount, finalTotalInPaise: cart.subtotalInPaise - bestDiscount };
}

class FestivalOff implements DiscountRule {
  readonly label: string;
  private readonly maxSaving: number;
  constructor(maxSaving: number) {
    validateMoney(maxSaving);
    this.maxSaving = maxSaving;
    this.label = "Festival 15% Off";
  }
  calculateDiscountInPaise(cart: Cart): number {
    return Math.min(percentageDiscount(cart.subtotalInPaise, 15), this.maxSaving);
  }
}

const rules: DiscountRule[] = [new PercentageOff(10), new FlatOff(5000), new BulkDiscount(10, 20)];

const smallCart: Cart = { subtotalInPaise: 30000, itemCount: 5 };
const largeCart: Cart = { subtotalInPaise: 100000, itemCount: 15 };
const festivalCart: Cart = { subtotalInPaise: 200000, itemCount: 5 };

console.log("Small Cart:", applyBestDiscount(smallCart, rules));
console.log("Large Cart:", applyBestDiscount(largeCart, rules));

const updatedRules: DiscountRule[] = [...rules, new FestivalOff(25000)];
console.log("Festival Cart:", applyBestDiscount(festivalCart, updatedRules));