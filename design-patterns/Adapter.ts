/**
 * DESIGN PATTERN 9: ADAPTER
 *
 * TASK: Two Payment Gateways (15 minutes)
 * Let CheckoutService charge an order through either SDK using one
 * PaymentGateway interface. Leave both third-party SDKs unchanged.
 *
 * Build:
 *   - LegacyPayAdapter receives LegacyPaySdk and converts rupees to integer
 *     paise. For example, 19.99 becomes 1999. Assume at most two decimals.
 *   - SwiftPayAdapter receives SwiftPaySdk and sends rupees with currency INR.
 *   - Both implement charge(orderId, amountInRupees): Promise<PaymentResult>.
 *   - CheckoutService receives a PaymentGateway. Its checkout() resolves to
 *     "Paid <orderId>: <transactionId>" or "Failed <orderId>: <error>".
 *
 * CONSTRAINTS
 * 1. Validate once in checkout(). Reject with an Error for a blank order ID
 *    or a non-finite or non-positive amount before calling either SDK.
 * 2. charge() never rejects. Return { ok: false, error } on failure.
 *    - LegacyPay code 1 uses msg. SwiftPay FAILED uses reason.
 *    - Fall back to "Unknown error" when the message is missing.
 *    - LegacyPay code 0 without txn returns "Missing transaction id".
 *    - For a throw or rejection, use the Error message or "Unknown error"
 *      if the thrown value is not an Error.
 * 3. Keep SDK names, adapter names and provider checks out of CheckoutService.
 * 4. No libraries. Must compile under strict TypeScript.
 *
 * DEMO
 * - LegacyPay with 19.99, 20000 and order CRASH.
 * - SwiftPay with 500, 6000 and order CRASH.
 * - Print the validation error for a negative amount.
 */

// --- Third-party SDKs (given) ---

type LegacyResponse = { code: 0 | 1; txn?: string; msg?: string };

class LegacyPaySdk {
  makePayment(amountInPaise: number, ref: string): LegacyResponse {
    if (ref === "CRASH") throw new Error("Network down");
    if (!Number.isInteger(amountInPaise)) return { code: 1, msg: "Amount must be integer paise" };
    if (amountInPaise > 1_000_000) return { code: 1, msg: "Limit exceeded" };
    return { code: 0, txn: `LP-${ref}-${amountInPaise}` };
  }
}

type SwiftRequest = { reference: string; amount: { value: number; currency: "INR" } };
type SwiftResponse = { status: "SUCCESS" | "FAILED"; id: string; reason?: string };

class SwiftPaySdk {
  async pay(req: SwiftRequest): Promise<SwiftResponse> {
    if (req.reference === "CRASH") throw new Error("Timeout");
    if (req.amount.value > 5000) return { status: "FAILED", id: "", reason: "Insufficient funds" };
    return { status: "SUCCESS", id: `SP-${req.reference}` };
  }
}

// --- Implementation ---

type PaymentResult =
  | { ok: true; transactionId: string }
  | { ok: false; error: string };

interface PaymentGateway {
  charge(orderId: string, amountInRupees: number): Promise<PaymentResult>;
}

function paymentFailure(error: unknown): PaymentResult {
  return { ok: false, error: error instanceof Error ? error.message : "Unknown error" };
}

class LegacyPayAdapter implements PaymentGateway {
  private readonly legacyPaySdk: LegacyPaySdk;

  constructor(legacyPaySdk: LegacyPaySdk) {
    this.legacyPaySdk = legacyPaySdk;
  }

  async charge(orderId: string, amountInRupees: number): Promise<PaymentResult> {
    try {
      const amountInPaise = Math.round(amountInRupees * 100);
      const res = this.legacyPaySdk.makePayment(amountInPaise, orderId);
      if (res.code !== 0) return { ok: false, error: res.msg ?? "Unknown error" };
      if (!res.txn) return { ok: false, error: "Missing transaction id" };
      return { ok: true, transactionId: res.txn };
    } catch (error) {
      return paymentFailure(error);
    }
  }
}

class SwiftPayAdapter implements PaymentGateway {
  private readonly swiftPaySdk: SwiftPaySdk;

  constructor(swiftPaySdk: SwiftPaySdk) {
    this.swiftPaySdk = swiftPaySdk;
  }

  async charge(orderId: string, amountInRupees: number): Promise<PaymentResult> {
    try {
      const res = await this.swiftPaySdk.pay({
        reference: orderId,
        amount: { value: amountInRupees, currency: "INR" }
      });
      if (res.status !== "SUCCESS") return { ok: false, error: res.reason ?? "Unknown error" };
      return { ok: true, transactionId: res.id };
    } catch (error) {
      return paymentFailure(error);
    }
  }
}

class CheckoutService {
  private readonly gateway: PaymentGateway;

  constructor(gateway: PaymentGateway) {
    this.gateway = gateway;
  }

  async checkout(orderId: string, amountInRupees: number): Promise<string> {
    if (!orderId.trim()) throw new Error("Invalid order ID");
    if (!Number.isFinite(amountInRupees) || amountInRupees <= 0) throw new Error("Invalid amount");
    const result = await this.gateway.charge(orderId, amountInRupees);
    if (result.ok) return `Paid ${orderId}: ${result.transactionId}`;
    return `Failed ${orderId}: ${result.error}`;
  }
}

// --- Demo ---

async function demo(): Promise<void> {
  const legacy = new CheckoutService(new LegacyPayAdapter(new LegacyPaySdk()));
  const swift = new CheckoutService(new SwiftPayAdapter(new SwiftPaySdk()));

  console.log(await legacy.checkout("ORD1", 19.99));
  console.log(await legacy.checkout("ORD2", 20000));
  console.log(await legacy.checkout("CRASH", 100));

  console.log(await swift.checkout("ORD3", 500));
  console.log(await swift.checkout("ORD4", 6000));
  console.log(await swift.checkout("CRASH", 100));

  try {
    await legacy.checkout("ORD5", -100);
  } catch (error) {
    if (error instanceof Error) console.log(error.message);
  }
}

demo().catch(console.error);

/*
Expected output:
Paid ORD1: LP-ORD1-1999
Failed ORD2: Limit exceeded
Failed CRASH: Network down
Paid ORD3: SP-ORD3
Failed ORD4: Insufficient funds
Failed CRASH: Timeout
Invalid amount
*/
