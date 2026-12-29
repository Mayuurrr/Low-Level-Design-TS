/**
 * DESIGN PATTERN 6: STATE
 *
 * TASK: Order Lifecycle
 * Build an Order that delegates each action to its current state.
 *
 * Context (`Order`):
 *   - new Order(id) starts in Created.
 *   - status returns the current state name.
 *   - history returns a copy of the state names, starting with Created.
 *   - refundAmount starts at 0.
 *
 * Allowed transitions:
 *   - Created + pay(amount) -> Paid
 *   - Created + cancel() -> Cancelled (no refund)
 *   - Paid + ship(trackingId) -> Shipped
 *   - Paid + cancel() -> Cancelled (full refund)
 *   - Shipped + deliver() -> Delivered
 *   - Shipped + failDelivery() -> stay Shipped on the first two attempts
 *     without adding history entries, then return the order on the third
 *     attempt (Returned, full refund).
 *   - Delivered, Returned and Cancelled are final.
 *
 * Errors leave status, history and refund unchanged:
 *   - Reject unsupported actions with InvalidTransitionError before checking
 *     the input, e.g. "Cannot cancel an order in Delivered state".
 *   - Reject non-finite or non-positive payments and blank tracking IDs
 *     with Error.
 *
 * CONSTRAINTS
 * 1. Use one class per state. No if/switch on the state name.
 * 2. Keep transitions private. Callers cannot set the state directly.
 * 3. No libraries. Must compile under strict TypeScript.
 *
 * DEMO
 * - Print the history after payment, shipping and delivery.
 * - Try to cancel the delivered order and print the error.
 * - Pay 500 and cancel, then print the status and refund.
 * - Ship before paying, then print the error and status.
 * - Ship a paid order with a blank tracking ID, then print the error and status.
 * - Fail delivery three times on a 500 order, then print the status and refund.
 */

// --- Implementation ---

type Status = "Created" | "Paid" | "Shipped" | "Delivered" | "Returned" | "Cancelled";

class Order {
  public readonly id: number;
  private state: OrderState = new Created();
  private stateHistory: Status[] = ["Created"];
  private refund: number = 0;
  private paidAmount: number = 0;
  private failedAttempts: number = 0;

  constructor(id: number) {
    this.id = id;
  }

  // Only the current state receives these operations. Order has no public setter.
  private readonly ctx: OrderContext = {
    transitionTo: (state: OrderState): void => {
      this.state = state;
      this.stateHistory.push(state.name);
    },

    recordPayment: (amount: number): void => {
      this.paidAmount = amount;
    },

    refundPayment: (): void => {
      this.refund = this.paidAmount;
    },

    recordFailedDelivery: (): number => {
      return ++this.failedAttempts;
    }
  };

  get status(): Status {
    return this.state.name;
  }

  get history(): readonly Status[] {
    return [...this.stateHistory];
  }

  get refundAmount(): number {
    return this.refund;
  }

  pay(amount: number): void {
    this.state.pay(this.ctx, amount);
  }

  ship(trackingId: string): void {
    this.state.ship(this.ctx, trackingId);
  }

  deliver(): void {
    this.state.deliver(this.ctx);
  }

  failDelivery(): void {
    this.state.failDelivery(this.ctx);
  }

  cancel(): void {
    this.state.cancel(this.ctx);
  }
}

interface OrderState {
  readonly name: Status;
  pay(ctx: OrderContext, amount: number): void;
  ship(ctx: OrderContext, trackingId: string): void;
  deliver(ctx: OrderContext): void;
  failDelivery(ctx: OrderContext): void;
  cancel(ctx: OrderContext): void;
}

interface OrderContext {
  transitionTo(state: OrderState): void;
  recordPayment(amount: number): void;
  refundPayment(): void;
  recordFailedDelivery(): number;
}

class InvalidTransitionError extends Error {
  constructor(action: string, state: Status) {
    super(`Cannot ${action} an order in ${state} state`);
    this.name = "InvalidTransitionError";
  }
}

// Each state overrides only the actions it allows.
abstract class BaseOrderState implements OrderState {
  abstract readonly name: Status;

  pay(_ctx: OrderContext, _amount: number): void {
    throw new InvalidTransitionError("pay", this.name);
  }

  ship(_ctx: OrderContext, _trackingId: string): void {
    throw new InvalidTransitionError("ship", this.name);
  }

  deliver(_ctx: OrderContext): void {
    throw new InvalidTransitionError("deliver", this.name);
  }

  failDelivery(_ctx: OrderContext): void {
    throw new InvalidTransitionError("failDelivery", this.name);
  }

  cancel(_ctx: OrderContext): void {
    throw new InvalidTransitionError("cancel", this.name);
  }
}

class Created extends BaseOrderState {
  readonly name: Status = "Created";

  override pay(ctx: OrderContext, amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Invalid payment amount");
    }

    ctx.recordPayment(amount);
    ctx.transitionTo(new Paid());
  }

  override cancel(ctx: OrderContext): void {
    ctx.transitionTo(new Cancelled());
  }
}

class Paid extends BaseOrderState {
  readonly name: Status = "Paid";

  override ship(ctx: OrderContext, trackingId: string): void {
    if (trackingId.trim() === "") {
      throw new Error("Invalid tracking ID");
    }

    ctx.transitionTo(new Shipped());
  }

  override cancel(ctx: OrderContext): void {
    ctx.refundPayment();
    ctx.transitionTo(new Cancelled());
  }
}

class Shipped extends BaseOrderState {
  readonly name: Status = "Shipped";

  override deliver(ctx: OrderContext): void {
    ctx.transitionTo(new Delivered());
  }

  override failDelivery(ctx: OrderContext): void {
    const attempts = ctx.recordFailedDelivery();

    if (attempts === 3) {
      ctx.refundPayment();
      ctx.transitionTo(new Returned());
    }
  }
}

class Delivered extends BaseOrderState {
  readonly name: Status = "Delivered";
}

class Returned extends BaseOrderState {
  readonly name: Status = "Returned";
}

class Cancelled extends BaseOrderState {
  readonly name: Status = "Cancelled";
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertRejected(
  order: Order,
  action: () => void,
  expectedMessage: string,
  expectedError: typeof Error | typeof InvalidTransitionError = Error
): string {
  const { status, history, refundAmount } = order;

  try {
    action();
  } catch (error) {
    assert(error instanceof expectedError, `Expected ${expectedError.name}`);
    assert(error.message === expectedMessage, `Unexpected error: ${error.message}`);
    assert(order.status === status, "Rejected action changed the status");
    assert(order.history.join() === history.join(), "Rejected action changed the history");
    assert(order.refundAmount === refundAmount, "Rejected action changed the refund");
    return error.message;
  }

  throw new Error(`Assertion failed: expected "${expectedMessage}"`);
}

function main(): void {
  // Successful order lifecycle
  const delivered = new Order(1);
  delivered.pay(500);
  delivered.ship("TRK123");
  delivered.deliver();
  console.log(delivered.history);
  assert(delivered.history.join() === "Created,Paid,Shipped,Delivered", "Unexpected delivery history");

  // Cancel a delivered order
  console.log(assertRejected(
    delivered,
    () => delivered.cancel(),
    "Cannot cancel an order in Delivered state",
    InvalidTransitionError
  ));

  // Cancel a paid order
  const cancelled = new Order(2);
  cancelled.pay(500);
  cancelled.cancel();
  console.log(cancelled.status, cancelled.refundAmount);
  assert(cancelled.status === "Cancelled" && cancelled.refundAmount === 500, "Expected a full refund");

  // Ship before payment
  const unpaid = new Order(3);
  console.log(assertRejected(
    unpaid,
    () => unpaid.ship("TRK456"),
    "Cannot ship an order in Created state",
    InvalidTransitionError
  ));
  console.log(unpaid.status);

  // Blank tracking ID
  const paid = new Order(4);
  paid.pay(500);
  console.log(assertRejected(paid, () => paid.ship("   "), "Invalid tracking ID"));
  console.log(paid.status);

  // Three failed delivery attempts
  const returned = new Order(5);
  returned.pay(500);
  returned.ship("TRK789");
  returned.failDelivery();
  returned.failDelivery();
  assert(returned.history.join() === "Created,Paid,Shipped", "Retries should leave history unchanged");
  const refundBeforeReturn = returned.refundAmount;
  assert(refundBeforeReturn === 0, "No refund before the third attempt");
  returned.failDelivery();
  console.log(returned.status, returned.refundAmount);
  assert(returned.status === "Returned" && returned.refundAmount === 500, "Expected a refunded return");

  // Invalid actions take precedence over input validation
  assertRejected(unpaid, () => unpaid.ship(""), "Cannot ship an order in Created state", InvalidTransitionError);
  for (const amount of [0, -1, NaN, Infinity]) {
    assertRejected(unpaid, () => unpaid.pay(amount), "Invalid payment amount");
  }

  // Cancelling before payment and modifying a history snapshot
  unpaid.cancel();
  assert(unpaid.status === "Cancelled" && unpaid.refundAmount === 0, "Unpaid cancellation should refund zero");
  const snapshot = unpaid.history;
  Reflect.set(snapshot, 0, "Paid");
  assert(unpaid.history.join() === "Created,Cancelled", "Callers must not change internal history");

  console.log("PASS");
}

main();

export {};

/*
Expected output:
[ 'Created', 'Paid', 'Shipped', 'Delivered' ]
Cannot cancel an order in Delivered state
Cancelled 500
Cannot ship an order in Created state
Created
Invalid tracking ID
Paid
Returned 500
PASS
*/
