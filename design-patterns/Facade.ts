/**
 * DESIGN PATTERN 10: FACADE
 *
 * TASK: Order Placement Facade (15 minutes)
 * Give callers one placeOrder(request: OrderRequest): OrderResult method.
 * Pass Inventory, Payments, Shipping and Notifier to the OrderFacade
 * constructor. Leave the four supplied subsystems unchanged.
 *
 * Flow:
 *   - Reserve stock, charge the user and create a shipment, in that order.
 *   - Send "Order confirmed: <shipmentId>" and return both IDs on success.
 *
 * CONSTRAINTS
 * 1. Before calling any subsystem, throw an Error for a blank user ID or SKU,
 *    a quantity that is not a positive integer, or an amount that is not
 *    finite and positive.
 * 2. For a required step that fails, return { ok: false, failedStep, error }
 *    with the original error message. Assume release and refund always succeed.
 *    - reserve fails: stop immediately.
 *    - charge fails: release the reserved stock.
 *    - ship fails: refund the payment, then release the stock.
 * 3. If notification fails, keep the order successful. Undo nothing.
 * 4. No libraries. Must compile under strict TypeScript.
 *
 * DEMO
 * - Reuse the same instances for all six requests, starting with five books.
 * - Buy two books, try an out-of-stock pen, then trigger a declined payment.
 * - Try an unserviceable address, a failed notification and a zero quantity.
 * - Print the results, remaining book stock and refund count.
 */

// --- Subsystems (given) ---

class Inventory {
  private stock = new Map<string, number>([["book", 5], ["pen", 0]]);
  reserve(sku: string, qty: number): void {
    const left = this.available(sku);
    if (left < qty) throw new Error("Out of stock");
    this.stock.set(sku, left - qty);
  }
  release(sku: string, qty: number): void { this.stock.set(sku, this.available(sku) + qty); }
  available(sku: string): number { return this.stock.get(sku) ?? 0; }
}

class Payments {
  refunds = 0;
  charge(userId: string, amount: number): string {
    if (amount > 1000) throw new Error("Card declined");
    return `pay-${userId}`;
  }
  refund(_paymentId: string): void { this.refunds++; }
}

class Shipping {
  createShipment(userId: string, sku: string): string {
    if (userId === "remote") throw new Error("Address not serviceable");
    return `ship-${userId}-${sku}`;
  }
}

class Notifier {
  sent: string[] = [];
  send(userId: string, message: string): void {
    if (userId === "noemail") throw new Error("SMTP down");
    this.sent.push(`${userId}: ${message}`);
  }
}

// --- Implementation ---

type OrderRequest = { userId: string; sku: string; qty: number; amount: number };
type OrderResult =
  | { ok: true; paymentId: string; shipmentId: string }
  | { ok: false; failedStep: "reserve" | "charge" | "ship"; error: string };

class OrderFacade {
  private readonly inventory: Inventory;
  private readonly payments: Payments;
  private readonly shipping: Shipping;
  private readonly notifier: Notifier;

  constructor(inventory: Inventory, payments: Payments, shipping: Shipping, notifier: Notifier) {
    this.inventory = inventory;
    this.payments = payments;
    this.shipping = shipping;
    this.notifier = notifier;
  }

  placeOrder(request: OrderRequest): OrderResult {
    const { userId, sku, qty, amount } = request;
    if (!userId.trim()) throw new Error("Invalid user ID");
    if (!sku.trim()) throw new Error("Invalid SKU");
    if (!Number.isInteger(qty) || qty < 1) throw new Error("Invalid quantity");
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Invalid amount");

    let failedStep: "reserve" | "charge" | "ship" = "reserve";
    // Save an undo action only after its step succeeds.
    const rollback: (() => void)[] = [];

    try {
      this.inventory.reserve(sku, qty);
      rollback.push(() => this.inventory.release(sku, qty));

      failedStep = "charge";
      const paymentId = this.payments.charge(userId, amount);
      rollback.push(() => this.payments.refund(paymentId));

      failedStep = "ship";
      const shipmentId = this.shipping.createShipment(userId, sku);

      try {
        this.notifier.send(userId, `Order confirmed: ${shipmentId}`);
      } catch (error) {
        console.warn("Notification failed:", error instanceof Error ? error.message : "Unknown error");
      }

      return { ok: true, paymentId, shipmentId };
    } catch (error) {
      for (const undo of rollback.reverse()) undo();
      const message = error instanceof Error ? error.message : "Unknown error";
      return { ok: false, failedStep, error: message };
    }
  }
}

// --- Demo ---

const inventory = new Inventory();
const payments = new Payments();
const shipping = new Shipping();
const notifier = new Notifier();

const facade = new OrderFacade(inventory, payments, shipping, notifier);

console.log(facade.placeOrder({ userId: "u1", sku: "book", qty: 2, amount: 500 }));
console.log("Stock:", inventory.available("book"));

console.log(facade.placeOrder({ userId: "u2", sku: "pen", qty: 1, amount: 100 }));

console.log(facade.placeOrder({ userId: "u3", sku: "book", qty: 1, amount: 2000 }));
console.log("Stock:", inventory.available("book"));

console.log(facade.placeOrder({ userId: "remote", sku: "book", qty: 1, amount: 100 }));
console.log("Stock:", inventory.available("book"), "Refunds:", payments.refunds);

console.log(facade.placeOrder({ userId: "noemail", sku: "book", qty: 1, amount: 100 }));
console.log("Stock:", inventory.available("book"));

try {
  facade.placeOrder({ userId: "u4", sku: "book", qty: 0, amount: 100 });
} catch (error) {
  if (error instanceof Error) console.log(error.message);
}

/*
Expected output:
{ ok: true, paymentId: 'pay-u1', shipmentId: 'ship-u1-book' }
Stock: 3
{ ok: false, failedStep: 'reserve', error: 'Out of stock' }
{ ok: false, failedStep: 'charge', error: 'Card declined' }
Stock: 3
{ ok: false, failedStep: 'ship', error: 'Address not serviceable' }
Stock: 3 Refunds: 1
Notification failed: SMTP down
{ ok: true, paymentId: 'pay-noemail', shipmentId: 'ship-noemail-book' }
Stock: 2
Invalid quantity
*/
