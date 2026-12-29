/**
 * OOPS 2: ENCAPSULATION
 *
 * TASK
 * A food-delivery app has a customer Wallet. Customers top it up, and it pays for orders.
 * Build the Wallet class so that it is IMPOSSIBLE for outside code to put it into an
 * invalid state.
 *
 * RULES (invariants)
 * - Balance can never go negative.
 * - Top-up and debit amounts must be positive.
 * - A debit larger than the balance is rejected.
 * - The transaction history (a record of every top-up and debit) can only grow through
 *   the wallet's own operations. Nobody outside can edit, remove or reorder it.
 * - A new wallet may start with an opening balance, but not a negative one.
 *
 * CONSTRAINTS
 * 1. No public balance field and no setBalance of any kind.
 * 2. Outside code can READ the balance and history but has no path (in normal,
 *    type-checked TypeScript) to change either except through your operations.
 * 3. Choose private or # for the internals, and justify it.
 * 4. Demo: run a few legal operations, then show each of these FAILING:
 *      - `wallet.balance = 999` as a line that fails to compile (// @ts-expect-error)
 *      - an illegal debit (overdraw), caught and logged
 *      - an attempt to modify the history you get back (push/pop), then print the
 *        wallet's real history to prove it was not affected
 *
 * SUBMIT: code, demo output, 1-2 lines on design choices (private vs #, and what exactly
 * you return for the history and why).
 */

// --- Implementation ---

type Transaction = Readonly<{
  type: "CREDIT" | "DEBIT";
  amountInPaise: number;
  timestamp: Date;
}>;

function assertSafeInteger(value: number, label: string, min: number): void {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new Error(`${label} must be an integer >= ${min}`);
  }
}

class Wallet {
  private balanceInPaise: number;
  private transactionHistory: Transaction[] = [];
  private readonly now: () => Date;

  constructor(openingBalanceInPaise: number, now: () => Date = () => new Date()) {
    assertSafeInteger(openingBalanceInPaise, "Opening balance", 0);
    this.now = now;
    this.balanceInPaise = openingBalanceInPaise;

    if (openingBalanceInPaise > 0) {
      this.transactionHistory.push({
        type: "CREDIT",
        amountInPaise: openingBalanceInPaise,
        timestamp: new Date(this.now())
      });
    }
  }

  get balance(): number {
    return this.balanceInPaise;
  }

  topUpWallet(amountInPaise: number): void {
    assertSafeInteger(amountInPaise, "Top-up amount", 1);

    if (!Number.isSafeInteger(this.balanceInPaise + amountInPaise)) {
      throw new Error("Balance exceeds the safe integer limit");
    }

    const timestamp = new Date(this.now());
    this.balanceInPaise += amountInPaise;
    this.transactionHistory.push({ type: "CREDIT", amountInPaise, timestamp });
  }

  pay(amountInPaise: number): void {
    assertSafeInteger(amountInPaise, "Payment amount", 1);

    if (amountInPaise > this.balanceInPaise) {
      throw new Error("Insufficient balance");
    }

    const timestamp = new Date(this.now());
    this.balanceInPaise -= amountInPaise;
    this.transactionHistory.push({ type: "DEBIT", amountInPaise, timestamp });
  }

  getTransactionHistory(): readonly Transaction[] {
    // Dates are mutable, so copy each timestamp along with its transaction.
    return this.transactionHistory.map(transaction => ({
      ...transaction,
      timestamp: new Date(transaction.timestamp)
    }));
  }

  toJSON(): { readonly balanceInPaise: number } {
    return { balanceInPaise: this.balanceInPaise };
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertThrows(fn: () => unknown, messageIncludes: string, label: string): void {
  try {
    fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    assert(msg.includes(messageIncludes), `${label}: expected "${messageIncludes}", got "${msg}"`);
    return;
  }
  throw new Error(`Assertion failed: expected "${label}" to throw`);
}

function main(): void {
  let tick = 1_700_000_000_000;
  const fixedClock = () => new Date((tick += 1000));

  const wallet = new Wallet(100000, fixedClock);
  wallet.topUpWallet(10000);
  wallet.pay(20000);

  console.log("Balance in paise:", wallet.balance);
  assert(wallet.balance === 90000, "Balance should be 90000 after 100000 + 10000 - 20000");

  // Transaction history reconciles to balance
  const history = wallet.getTransactionHistory();
  const netFromHistory = history.reduce(
    (sum, tx) => (tx.type === "CREDIT" ? sum + tx.amountInPaise : sum - tx.amountInPaise),
    0
  );
  assert(netFromHistory === wallet.balance, "History sum must reconcile to current balance");
  assert(history.length === 3, "Opening credit + topUp + pay = 3 transactions");

  // Validation checks
  assertThrows(() => new Wallet(-1), "Opening balance", "Negative opening balance");
  assertThrows(() => wallet.pay(200000), "Insufficient balance", "Overdraft");
  assertThrows(() => wallet.topUpWallet(NaN), "Top-up amount", "NaN top-up");
  assertThrows(() => wallet.topUpWallet(10.5), "Top-up amount", "Float top-up");
  assertThrows(() => wallet.topUpWallet(0), "Top-up amount", "Zero top-up");

  // Runtime copy-on-read proof: mutating returned array or Date does not affect Wallet
  const mutableCopy = wallet.getTransactionHistory() as Transaction[];
  mutableCopy.push({ type: "CREDIT", amountInPaise: 999999, timestamp: new Date() });
  mutableCopy[0]!.timestamp.setFullYear(2000);

  const freshHistory = wallet.getTransactionHistory();
  assert(freshHistory.length === 3, "External array push must not mutate internal history");
  assert(freshHistory[0]!.timestamp.getUTCFullYear() !== 2000, "External Date mutation must not mutate internal timestamp");
  assert(wallet.balance === 90000, "Balance must remain 90000");

  // JSON serialization does not expose internal transactionHistory
  const serialized = JSON.stringify(wallet);
  assert(serialized === '{"balanceInPaise":90000}', `Unexpected JSON output: ${serialized}`);

  console.log("PASS");
}

main();

export {};

/*
Expected output:
Balance in paise: 90000
PASS
*/
