// Encapsulation
// What encapsulation actually is

// Encapsulation means bundling data with the behaviour that operates on it, and controlling access so the object can guarantee its own correctness. The key word is guarantee. The point is not "make fields private". It's that an object protects its invariants, the rules that must always be true, so no code anywhere can put it into an invalid state.

// An invariant looks like this: "balance is never negative", "an order can't ship before it's paid", "a stock count is never below zero". If those rules are enforced in one place (the class itself), you can trust every instance. If they are enforced by callers remembering to check, they aren't invariants, just conventions, and conventions break.

// Recall the split from last topic:

// Abstraction asks what the outside world should see (the shape of the contract).
// Encapsulation asks how the object protects its state behind that contract.

// They work together: abstraction defines the door, encapsulation locks everything that isn't the door.

// Why it matters
// Invariants live in one place. A bug that corrupts state can only come from inside the class, so the search space is small.
// You can change the representation freely. Switch an array to a Map, or store cents instead of rupees, and no caller is affected.
// Callers can't depend on internals. Whatever is visible gets depended on, so every public member is a promise.
// The classic failure: public fields are not the only leak

// Level 1 leak: public mutable state.

// ts
// class Order {
//   status: "NEW" | "PAID" | "SHIPPED" = "NEW";
//   items: string[] = [];
// }

// order.status = "SHIPPED"; // skipped payment entirely

// Nothing stops any code in the app from jumping straight to SHIPPED. The rule "must be paid first" exists only in people's heads.

// Level 2 leak: getters and setters that change nothing.

// ts
// class Order {
//   private _status = "NEW";
//   get status() { return this._status; }
//   set status(s: string) { this._status = s; } // same hole, with extra steps
// }

// A setter that assigns whatever it's given is a public field. Encapsulation is not "getters and setters". This is the classic Java-style trap, and interviewers ask about it directly.

// Level 3 leak: returning internal references.

// ts
// class Order {
//   private items: string[] = [];
//   getItems(): string[] { return this.items; } // hands out the actual array
// }

// order.getItems().push("free-gift"); // mutated internal state, bypassing every rule

// The field is private, yet the invariant is broken. This is the most common leak in real code, because people think private is the whole story.

// Cleaner: expose behaviour instead of state.

// ts
// class Order {
//   private status: OrderStatus = "NEW";
//   private items: string[] = [];

//   addItem(item: string): void {
//     if (this.status !== "NEW") throw new Error("Cannot modify a placed order");
//     this.items.push(item);
//   }

//   pay(): void {
//     if (this.status !== "NEW") throw new Error("Already paid");
//     this.status = "PAID";
//   }

//   ship(): void {
//     if (this.status !== "PAID") throw new Error("Must be paid before shipping");
//     this.status = "SHIPPED";
//   }

//   getItems(): readonly string[] { return [...this.items]; } // a copy, typed read-only
// }

// The rules now live inside the object. The caller says "pay" or "ship" (intent), and doesn't set a status. This is the principle often called "Tell, Don't Ask": instead of pulling data out and deciding for the object, tell it what you want and let it decide whether that's legal.

// TypeScript-specific tools
// Tool	What it does	Catch
// private	Blocks access at compile time only	Erased at runtime. obj["field"] and as any bypass it, and plain JS can read it
// #field (ES private)	Truly private at runtime	Slightly heavier, and no access via obj["field"] even from TS tricks
// protected	Visible to subclasses	Widens the surface you must keep stable, so use it deliberately
// readonly	The reference can't be reassigned after construction	Shallow. readonly items: string[] still allows items.push(...)
// ReadonlyArray<T> / readonly T[]	Blocks mutating methods at the type level	Compile-time only, and the underlying array is still mutable if you returned the real one
// Object.freeze	Runtime immutability	Shallow too, with a small perf cost

// Two points interviewers like:

// private is a compile-time promise, not a security boundary. If it must hold at runtime (a library used from JS, or untrusted callers), use #.
// readonly does not make an object immutable. It stops reassigning the field, not mutating what the field points to. That's why Level 3 leaks survive readonly. Return a copy or a read-only view.
// Designing it well
// Constructor validation. An object should never exist in an invalid state. If a Wallet can be constructed with a negative balance, no later check can save you.
// Minimal surface. Every public member is a promise. Start private and open up only what a real caller needs.
// Behaviour over data. Prefer wallet.debit(50) to wallet.balance -= 50. Ask whether callers need the data, or whether they actually need an answer.
// Return copies or read-only views of internal collections.
// Fail loudly. An illegal operation should throw (or return an explicit result). Silently ignoring it hides bugs.
// What interviewers poke at
// "Your field is private, but your getter returns the array. Is it encapsulated?"
// "What's the difference between private and # in TypeScript, and when does it matter?"
// "Does readonly make this object immutable?"
// "You have a getter and a setter for every field. What did encapsulation buy you?"
// "Where is this invariant enforced? What if someone constructs the object directly?"

// Encapsulation – 5 Interview Questions & Answers
// 1. Your field is private, but your getter returns the internal array. Is it encapsulated?

// No. The caller receives the actual array and can modify it, bypassing the class's validation.

// Solution: Return a copy of the array or a read-only view.
// getItems(): readonly string[] {
//     return [...this.items];
// }


// 2. Difference between private and # in TypeScript? When does it matter?
// - private: Restricts access at compile time only. Can be bypassed at runtime.
// - #: Provides actual runtime privacy.
// Use # when internal fields must remain inaccessible even at runtime.

// 3. Does readonly make an object immutable?

// No. readonly prevents reassignment of a property, not modification of the object it references.
// readonly items: string[] = [];

// this.items = []; // Error
// this.items.push("Item"); // Allowed


// 4. You have getters and setters for every field. What did encapsulation buy you?

// Possibly nothing. If setters allow unrestricted modification, callers can still put the object into an invalid state.

// Encapsulation means controlling how state changes, not simply using getters and setters.

// 5. Where is an invariant enforced? What if someone constructs the object directly?

// Inside the class itself, especially in the constructor and methods that modify state.

// For example, if a wallet cannot have a negative balance, validate the opening balance in the constructor and validate every debit operation.

// This ensures every instance starts and remains in a valid state.

// Remember this for interviews:

// Encapsulation means protecting an object's internal state and enforcing its invariants by controlling how outside code can access and modify that state.

type Transaction = Readonly<{
  type: "CREDIT" | "DEBIT";
  amount: number;
  timestamp: Date;
}>;

class Wallet {
  private balanceInPaise: number;
  private transactionHistory: Transaction[] = [];

  constructor(openingBalance: number) {
    if (!Number.isSafeInteger(openingBalance) || openingBalance < 0) {
      throw new Error("Opening balance must be a non-negative integer");
    }

    this.balanceInPaise = openingBalance;
  }

  get balance(): number {
    return this.balanceInPaise;
  }

  topUpWallet(amount: number): void {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error("Top-up amount must be a positive integer");
    }

    if (!Number.isSafeInteger(this.balanceInPaise + amount)) {
      throw new Error("Balance exceeds the safe integer limit");
    }

    this.balanceInPaise += amount;

    this.transactionHistory.push({
      type: "CREDIT",
      amount,
      timestamp: new Date()
    });
  }

  pay(amount: number): void {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error("Payment amount must be a positive integer");
    }

    if (amount > this.balanceInPaise) {
      throw new Error("Insufficient balance");
    }

    this.balanceInPaise -= amount;
    this.transactionHistory.push({
      type: "DEBIT",
      amount,
      timestamp: new Date()
    });
  }

  getTransactionHistory(): readonly Transaction[] {
    return this.transactionHistory.map(transaction => ({
      ...transaction,
      timestamp: new Date(transaction.timestamp)
    }));
  }
}


const wallet = new Wallet(100000);

wallet.topUpWallet(10000);
wallet.pay(20000);

console.log("Balance in paise:", wallet.balance);

try {
  wallet.pay(200000);
} catch (error) {
  console.log((error as Error).message);
}

try {
  wallet.topUpWallet(NaN);
} catch (error) {
  console.log((error as Error).message);
}

try {
  wallet.topUpWallet(10.5);
} catch (error) {
  console.log((error as Error).message);
}

const transactionHistory = wallet.getTransactionHistory()

if (false) {
  // @ts-expect-error
  wallet.balance = 999;

  // @ts-expect-error
  transactionHistory.push({
    type: "CREDIT",
    amount: 500,
    timestamp: new Date()
  });

  // @ts-expect-error
  transactionHistory.pop();
}

console.log("Actual balance:", wallet.balance);
console.log("Actual history:", wallet.getTransactionHistory());
