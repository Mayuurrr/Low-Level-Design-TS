// Composition vs Inheritance

// This is the last OOP topic, and it ties the previous four together. You've already met both halves of it: Stack extends Array was wrong because the is-a was false, and Intern forgetting super was the fragile base class problem. Now we turn those warnings into a design rule.

// The two relationships
// Inheritance is "is-a". Manager is an Employee. You get the parent's behaviour by extending it.
// Composition is "has-a". A Logger has a formatter and has a destination. You build a bigger behaviour by holding smaller objects and delegating to them.
// ts
// class Logger {
//   constructor(
//     private readonly formatter: Formatter,   // has-a
//     private readonly destination: Destination // has-a
//   ) {}

//   log(message: string): void {
//     this.destination.write(this.formatter.format(message)); // delegation
//   }
// }

// The well-known guideline (from the Gang of Four) is "favour composition over inheritance". Notice the word favour. It's a default, not a ban.

// Why composition usually wins

// 1. Inheritance is fixed at class-definition time.
// class A extends B is decided when you write the code. The object can never change its parent. With composition you can pass in a different collaborator at construction (or swap it at runtime), so behaviour is configured, not hard-wired.

// 2. Inheritance explodes combinatorially.
// Suppose a game has characters that can fly, swim or both, and attack with a sword, a bow or magic:

// Character
//  ├─ FlyingSwordsman, FlyingArcher, FlyingMage
//  ├─ SwimmingSwordsman, SwimmingArcher, SwimmingMage
//  └─ FlyingSwimmingSwordsman, ...

// Two independent axes (movement × attack) turn into a class for every combination. One more option on either axis multiplies the classes again. With composition, a Character holds a Movement and an Attack, so 3 + 3 small classes cover every combination.

// The rule: if you see several independent things that vary, don't put them in one hierarchy. Each one becomes its own collaborator.

// 3. Inheritance exposes the parent's internals (white-box reuse).
// Composition uses the other object only through its contract (black-box reuse). The classic proof is the fragile base class:

// ts
// class Collection<T> {
//   protected items: T[] = [];
//   add(x: T): void { this.items.push(x); }
//   addAll(xs: T[]): void { xs.forEach(x => this.add(x)); } // happens to call add()
// }

// class CountingCollection<T> extends Collection<T> {
//   count = 0;
//   override add(x: T) { this.count++; super.add(x); }
//   override addAll(xs: T[]) { this.count += xs.length; super.addAll(xs); }
// }

// const c = new CountingCollection<number>();
// c.addAll([1, 2, 3]);
// console.log(c.count);  // 6, not 3: addAll counted once, then add() counted again

// The subclass's author needed to know that addAll calls add internally. That's an implementation detail the contract never promised, and if the parent's next version stops doing it, the count silently changes. A composed version wraps a collection, forwards the calls, and counts in its own methods, so it can't be broken by parent internals.

// 4. Composition makes testing easy.
// Because the collaborators come in through the constructor and are typed as contracts, a test can pass a tiny fake. In TypeScript's structural typing, the fake can be a plain object literal that matches the interface, with no mocking library. An inherited dependency is baked in and can't be replaced this way.

// Composition and the earlier topics
// Abstraction: the collaborator is held as a contract, never a concrete class, which makes the swapping possible. Holding a concrete class by composition buys you little.
// Encapsulation: collaborators are private readonly and not exposed. If you add getDestination() so callers can reach through, you've leaked the composition's internals (the "Law of Demeter" smell: a.getB().getC().doIt()).
// Polymorphism: composition is where polymorphism pays off. The held contract is the thing that varies, and the owner just delegates.
// The Stack, fixed

// Last time Stack extends Array exposed splice and sort. The composed version:

// ts
// class Stack<T> {
//   private readonly items: T[] = [];   // has-a, hidden
//   push(x: T): void { this.items.push(x); }
//   pop(): T | undefined { return this.items.pop(); }
//   get size(): number { return this.items.length; }
// }

// You expose only the operations a stack promises, and you decide what appears. That is the encapsulation guarantee inheritance couldn't give.

// When inheritance is still the right choice

// Use it when all of these hold:

// The is-a is genuinely true and will stay true.
// The subclass can honour everything the base promises (Liskov, which is coming next).
// The base was designed for extension, and the hierarchy stays shallow.
// You really are modelling a type hierarchy, not just reusing code.

// Manager extends Employee from last topic qualifies. The honest summary: inheritance for substitutable types, composition for reusing behaviour. And note that when you only need a shared contract with no shared code, you use implements, which gives the polymorphism without the coupling.

// TypeScript notes
// Constructor parameter properties (constructor(private readonly x: X) {}) make composition-by-injection very short, as in the logger above.
// Structural typing means test doubles need no base class and no implements, just the right shape.
// Mixins exist as a TypeScript escape hatch (functions that return a class extending a base). They simulate multiple inheritance and are fiddly, with awkward typing and private limits. In practice, reach for composition first.
// The forwarding cost: composition makes you write delegating methods. That boilerplate is real, and it's the price of not exposing the whole parent.
// Pitfalls of composition
// Holding the concrete class instead of the contract. You've composed, but you can't swap anything.
// Over-composition: twenty tiny classes for something that never varies. Compose along axes that actually change, not "just in case".
// The god-constructor: a class needing eight injected collaborators is usually doing too much (an SRP smell, coming up).
// Leaking the parts through getters.

// Composition – Interview Questions
// "Why favour composition over inheritance? Give a concrete example where inheritance goes wrong."
// "Explain the fragile base class problem."
// "You have three independent features that vary. How many classes do you need with inheritance? With composition?"
// "When is inheritance the right call?"
// "How does composition help testing?"
// "What's the difference between composition, aggregation and association?" (Short version: composition means the parent owns the part's lifetime, aggregation means it merely holds a reference to something that lives independently, and association is a looser "uses". Interviewers ask this as a vocabulary check.)

// 1. Why favour composition over inheritance?
// Composition provides flexibility and reduces tight coupling. For example, a game character can have different movement and attack behaviours without creating separate subclasses for every combination.
// 2. Explain the fragile base class problem.
// It occurs when a child class depends on the internal implementation details of its parent. If the parent implementation changes, the child can break unexpectedly.
// 3. Three independent features that vary. How many classes?
// - Inheritance: Potentially \(3 \times 3 \times 3 = 27\) classes.
// - Composition: \(3 + 3 + 3 = 9\) behaviour classes.
// Composition avoids creating a class for every combination.
// 4. When is inheritance the right choice?
// When there is a genuine is-a relationship, the child can honour the parent's contract (Liskov Substitution Principle), and the hierarchy is reasonably shallow.
// 5. How does composition help testing?
// Dependencies can be injected through constructors. During testing, we can pass fake objects instead of real dependencies, allowing us to test classes independently.
// 6. Difference between composition, aggregation and association?
// - Association: Objects interact with or know about each other.
// - Aggregation: One object holds another, but both have independent lifetimes.
// - Composition: One object owns another, and the contained object's lifetime depends on the owner.