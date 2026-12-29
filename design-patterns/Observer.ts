/**
 * DESIGN PATTERN 4: OBSERVER
 *
 * TASK: Stock Price Alerts
 * Build a typed Subject (`StockTicker`) plus two independent observers (`PriceAlert`
 * and `MovingAverage`) using the push model.
 *
 * Types:
 *   type PriceEvent = { symbol: string; price: number; previous: number | null };
 *   interface Observer<T> { update(event: T): void; }
 *
 * Subject (`StockTicker`):
 *   - constructor(onError?: (error: unknown, observer: Observer<PriceEvent>) => void)
 *   - subscribe(observer: Observer<PriceEvent>): () => void
 *   - setPrice(symbol: string, price: number): void
 *
 * Observers (both ignore events for other symbols):
 *   - PriceAlert(symbol, threshold): `readonly alerts: string[]`. Fires only on an
 *     upward crossing: previous !== null && previous <= threshold && price > threshold.
 *     Message format: `ALERT TCS crossed 4000: 4010`.
 *   - MovingAverage(symbol, windowSize): `average(): number | null` over the last
 *     up-to-windowSize prices. `windowSize` must be an integer >= 1.
 *
 * TICKER BEHAVIOUR
 * - Remembers last price per symbol (`previous` is null on the first price).
 * - Equal price notifies nobody.
 * - Subscribing the same observer instance twice is ignored (returns a no-op unsubscribe).
 * - Each unsubscribe function takes effect at most once (safe to call repeatedly and
 *   cannot remove a later re-subscription).
 * - Self-unsubscribe during update() leaves remaining observers notified.
 * - Subscribing during update() does not receive the current event.
 *
 * FAILURE BEHAVIOUR
 * - Blank/whitespace symbol or non-finite / <= 0 price throws Error without notifying
 *   anyone or changing stored state.
 * - If an observer's update() throws, remaining observers are still notified, setPrice
 *   does not throw, and the error is passed to onError (if provided).
 *
 * DESIGN NOTE
 * - A Set prevents duplicate subscriptions and a Map tracks last price per symbol.
 *   Snapshot iteration (`[...this.observers]`) with per-observer try/catch and a
 *   per-subscription `isSubscribed` flag keeps notification safe and isolated.
 */

// --- Implementation ---

type PriceEvent = Readonly<{
  symbol: string;
  price: number;
  previous: number | null;
}>;

interface Observer<T> {
  update(event: T): void;
}

class StockTicker {
  private observers = new Set<Observer<PriceEvent>>();
  private prices = new Map<string, number>();
  private onError?: (error: unknown, observer: Observer<PriceEvent>) => void;

  constructor(onError?: (error: unknown, observer: Observer<PriceEvent>) => void) {
    this.onError = onError;
  }

  subscribe(observer: Observer<PriceEvent>): () => void {
    if (this.observers.has(observer)) return () => {};

    this.observers.add(observer);
    // An old unsubscribe must never remove a later subscription.
    let isSubscribed = true;

    return () => {
      if (!isSubscribed) return;

      isSubscribed = false;
      this.observers.delete(observer);
    };
  }

  setPrice(symbol: string, price: number): void {
    if (!symbol.trim()) throw new Error("Symbol cannot be blank");
    if (!Number.isFinite(price) || price <= 0) throw new Error("Invalid price");

    const previous = this.prices.get(symbol) ?? null;
    if (previous === price) return;

    this.prices.set(symbol, price);

    const event: PriceEvent = Object.freeze({ symbol, price, previous });
    // Subscribers added during this update start with the next price.
    const snapshot = [...this.observers];

    for (const observer of snapshot) {
      try {
        observer.update(event);
      } catch (error) {
        try {
          this.onError?.(error, observer);
        } catch {
          // Keep notifying listeners even if error reporting fails.
        }
      }
    }
  }
}

class PriceAlert implements Observer<PriceEvent> {
  readonly alerts: string[] = [];
  private readonly symbol: string;
  private readonly threshold: number;

  constructor(symbol: string, threshold: number) {
    this.symbol = symbol;
    this.threshold = threshold;
  }

  update(event: PriceEvent): void {
    if (event.symbol !== this.symbol) return;

    const crossed = event.previous !== null &&
      event.previous <= this.threshold &&
      event.price > this.threshold;

    if (crossed) {
      this.alerts.push(`ALERT ${this.symbol} crossed ${this.threshold}: ${event.price}`);
    }
  }
}

class MovingAverage implements Observer<PriceEvent> {
  private prices: number[] = [];
  private readonly symbol: string;
  private readonly windowSize: number;

  constructor(symbol: string, windowSize: number) {
    if (!Number.isInteger(windowSize) || windowSize < 1) {
      throw new Error("Window size must be at least 1");
    }

    this.symbol = symbol;
    this.windowSize = windowSize;
  }

  update(event: PriceEvent): void {
    if (event.symbol !== this.symbol) return;

    this.prices.push(event.price);

    if (this.prices.length > this.windowSize) {
      this.prices.shift();
    }
  }

  average(): number | null {
    if (this.prices.length === 0) return null;

    const total = this.prices.reduce((sum, price) => sum + price, 0);
    return total / this.prices.length;
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertThrows(fn: () => unknown, messageIncludes: string, label: string): void {
  try {
    fn();
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    assert(msg.includes(messageIncludes), `${label}: expected "${messageIncludes}", got "${msg}"`);
    return;
  }
  throw new Error(`Assertion failed: expected "${label}" to throw`);
}

function main(): void {
  const capturedErrors: string[] = [];
  const ticker = new StockTicker(error => {
    const msg = error instanceof Error ? error.message : String(error);
    capturedErrors.push(msg);
    console.log("onError:", msg);
  });

  const priceAlert = new PriceAlert("TCS", 4000);
  const average = new MovingAverage("TCS", 3);
  assert(average.average() === null, "MovingAverage should start as null");

  ticker.subscribe(priceAlert);
  ticker.subscribe(average);

  // Price updates
  ticker.setPrice("TCS", 3950);
  ticker.setPrice("TCS", 4010);
  ticker.setPrice("TCS", 4020);
  ticker.setPrice("TCS", 4030);

  console.log("Average:", average.average());
  console.log("Alerts:", priceAlert.alerts);
  assert(average.average() === 4020, "Average of 4010, 4020, 4030 should be 4020");
  assert(
    JSON.stringify(priceAlert.alerts) === JSON.stringify(["ALERT TCS crossed 4000: 4010"]),
    "Alert should fire once on upward crossing"
  );

  // Throwing observer
  const throwingObserver: Observer<PriceEvent> = {
    update() {
      throw new Error("Observer update failed");
    }
  };
  const unsubscribeThrowing = ticker.subscribe(throwingObserver);
  ticker.setPrice("TCS", 4040);

  console.log("Average after 4040:", average.average());
  assert(average.average() === 4030, "Other observers must still run when one throws");
  assert(capturedErrors[0] === "Observer update failed", "onError should receive the thrown error");
  // Keep the throwing observer subscribed so a duplicate event is detectable.
  ticker.setPrice("TCS", 4040);
  assert(capturedErrors.length === 1, "Unchanged price must not notify observers");
  unsubscribeThrowing();

  // Self-unsubscribing observer
  let selfCount = 0;
  let unsubscribeSelf: () => void = () => {};
  const selfObserver: Observer<PriceEvent> = {
    update(event) {
      if (event.symbol !== "INFY") return;
      selfCount++;
      unsubscribeSelf();
    }
  };
  unsubscribeSelf = ticker.subscribe(selfObserver);
  ticker.setPrice("INFY", 100);
  ticker.setPrice("INFY", 110);
  ticker.setPrice("INFY", 120);

  console.log("Self unsubscribe count:", selfCount);
  assert(selfCount === 1, "Self-unsubscribing observer should receive exactly 1 event");

  // Duplicate subscription
  let duplicateCount = 0;
  const duplicateObserver: Observer<PriceEvent> = {
    update(event) {
      if (event.symbol === "WIPRO") duplicateCount++;
    }
  };
  const unsubscribeDuplicate = ticker.subscribe(duplicateObserver);
  const noopUnsubscribe = ticker.subscribe(duplicateObserver);
  noopUnsubscribe();
  ticker.setPrice("WIPRO", 100);
  ticker.setPrice("WIPRO", 110);

  console.log("Duplicate subscription count:", duplicateCount);
  assert(duplicateCount === 2, "Duplicate subscription should notify once per event");
  unsubscribeDuplicate();

  // Subscribe during notification
  let lateCount = 0;
  let subscribed = false;
  const lateObserver: Observer<PriceEvent> = {
    update() {
      lateCount++;
    }
  };
  const newObserver: Observer<PriceEvent> = {
    update(event) {
      if (event.symbol === "RELIANCE" && !subscribed) {
        subscribed = true;
        ticker.subscribe(lateObserver);
      }
    }
  };
  ticker.subscribe(newObserver);
  ticker.setPrice("RELIANCE", 100);
  ticker.setPrice("RELIANCE", 110);

  console.log("New observer count:", lateCount);
  assert(lateCount === 1, "Observer subscribed during update should only get future events");

  // Old unsubscribe should not affect a new subscription
  const testTicker = new StockTicker();
  let testCount = 0;
  const testObserver: Observer<PriceEvent> = {
    update() {
      testCount++;
    }
  };
  const oldUnsubscribe = testTicker.subscribe(testObserver);
  oldUnsubscribe();
  testTicker.subscribe(testObserver);
  oldUnsubscribe();
  testTicker.setPrice("TCS", 3500);

  console.log("Re-subscription count:", testCount);
  assert(testCount === 1, "Stale unsubscribe must not remove a later re-subscription");

  // Invalid price & edge validation
  try {
    ticker.setPrice("TCS", 0);
    throw new Error("Expected invalid price to throw");
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.log("Invalid price:", msg);
    assert(msg === "Invalid price", "Price <= 0 should throw Invalid price");
  }
  assertThrows(() => ticker.setPrice("   ", 100), "Symbol cannot be blank", "Blank symbol");
  assertThrows(() => new MovingAverage("TCS", 0), "Window size must be at least 1", "Bad windowSize");

  // Throwing onError handler must not break notification
  const resilientTicker = new StockTicker(() => {
    throw new Error("onError exploded");
  });
  let resilientCount = 0;
  resilientTicker.subscribe({ update() { throw new Error("boom"); } });
  resilientTicker.subscribe({ update() { resilientCount++; } });
  resilientTicker.setPrice("TCS", 100);
  assert(resilientCount === 1, "Throwing onError must not stop remaining observers");

  console.log("PASS");
}

main();

export {};

/*
Expected output:
Average: 4020
Alerts: [ 'ALERT TCS crossed 4000: 4010' ]
onError: Observer update failed
Average after 4040: 4030
Self unsubscribe count: 1
Duplicate subscription count: 2
New observer count: 1
Re-subscription count: 1
Invalid price: Invalid price
PASS
*/
