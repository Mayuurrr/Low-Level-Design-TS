export {};

/** All monetary values are non-negative safe integers in paise. */
interface Cart {
  readonly subtotalInPaise: number;
  readonly itemCount: number;
}

/**
 * Contract for a discount strategy.
 * `calculateDiscountInPaise` must return a non-negative safe integer in paise.
 */
interface DiscountRule {
  readonly label: string;
  calculateDiscountInPaise(cart: Cart): number;
}

interface DiscountResult {
  readonly label: string;
  readonly discountInPaise: number;
  readonly finalTotalInPaise: number;
}

function validateMoney(amount: number, context = "Amount"): void {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error(`${context} must be a non-negative safe integer`);
  }
}

function validatePercentage(percent: number): void {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new Error("Invalid percentage");
  }
}

/** Rounds down (Math.floor) so discounts never exceed the stated percentage. */
function percentageDiscount(subtotalInPaise: number, percent: number): number {
  validateMoney(subtotalInPaise, "Subtotal");
  validatePercentage(percent);
  return Math.floor((subtotalInPaise * percent) / 100);
}

function formatInrFromPaise(amountInPaise: number): string {
  return amountInPaise % 100 === 0
    ? `₹${amountInPaise / 100}`
    : `₹${(amountInPaise / 100).toFixed(2)}`;
}

class PercentageOff implements DiscountRule {
  readonly label: string;
  private readonly percent: number;

  constructor(percent: number) {
    validatePercentage(percent);
    this.percent = percent;
    this.label = `${percent}% Off`;
  }

  calculateDiscountInPaise(cart: Cart): number {
    return percentageDiscount(cart.subtotalInPaise, this.percent);
  }
}

class FlatOff implements DiscountRule {
  readonly label: string;
  private readonly amountInPaise: number;

  constructor(amountInPaise: number) {
    validateMoney(amountInPaise, "Flat discount");
    this.amountInPaise = amountInPaise;
    this.label = `Flat ${formatInrFromPaise(amountInPaise)} Off`;
  }

  calculateDiscountInPaise(_cart: Cart): number {
    return this.amountInPaise;
  }
}

class BulkDiscount implements DiscountRule {
  readonly label: string;
  private readonly minItems: number;
  private readonly percent: number;

  constructor(minItems: number, percent: number) {
    if (!Number.isSafeInteger(minItems) || minItems < 0) {
      throw new Error("Invalid minimum items");
    }
    validatePercentage(percent);
    this.minItems = minItems;
    this.percent = percent;
    this.label = `Bulk ${percent}% Off (${minItems}+ items)`;
  }

  calculateDiscountInPaise(cart: Cart): number {
    return cart.itemCount >= this.minItems
      ? percentageDiscount(cart.subtotalInPaise, this.percent)
      : 0;
  }
}

class FestivalOff implements DiscountRule {
  readonly label: string;
  private readonly maxSavingInPaise: number;

  constructor(maxSavingInPaise: number) {
    validateMoney(maxSavingInPaise, "Max saving");
    this.maxSavingInPaise = maxSavingInPaise;
    this.label = "Festival 15% Off";
  }

  calculateDiscountInPaise(cart: Cart): number {
    return Math.min(percentageDiscount(cart.subtotalInPaise, 15), this.maxSavingInPaise);
  }
}

function applyBestDiscount(cart: Cart, rules: readonly DiscountRule[]): DiscountResult {
  validateMoney(cart.subtotalInPaise, "Cart subtotal");
  if (!Number.isSafeInteger(cart.itemCount) || cart.itemCount < 0) {
    throw new Error("Invalid item count");
  }

  let bestLabel = "No Discount";
  let bestDiscount = 0;

  for (const rule of rules) {
    const calculated = rule.calculateDiscountInPaise(cart);
    validateMoney(calculated, `Discount from rule "${rule.label}"`);
    const discount = Math.min(cart.subtotalInPaise, calculated);

    // Deterministic tie-break: break equal non-zero discounts alphabetically by label.
    if (
      discount > bestDiscount ||
      (discount === bestDiscount && discount > 0 && rule.label.localeCompare(bestLabel) < 0)
    ) {
      bestDiscount = discount;
      bestLabel = rule.label;
    }
  }

  return {
    label: bestLabel,
    discountInPaise: bestDiscount,
    finalTotalInPaise: cart.subtotalInPaise - bestDiscount
  };
}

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
  const rules: DiscountRule[] = [new PercentageOff(10), new FlatOff(5000), new BulkDiscount(10, 20)];

  const smallCart: Cart = { subtotalInPaise: 30000, itemCount: 5 };
  const largeCart: Cart = { subtotalInPaise: 100000, itemCount: 15 };
  const festivalCart: Cart = { subtotalInPaise: 200000, itemCount: 5 };

  const smallResult = applyBestDiscount(smallCart, rules);
  const largeResult = applyBestDiscount(largeCart, rules);
  const updatedRules: DiscountRule[] = [...rules, new FestivalOff(25000)];
  const festivalResult = applyBestDiscount(festivalCart, updatedRules);

  console.log("Small Cart:", smallResult);
  console.log("Large Cart:", largeResult);
  console.log("Festival Cart:", festivalResult);

  assert(smallResult.label === "Flat ₹50 Off" && smallResult.discountInPaise === 5000, "Small cart picks Flat ₹50 Off");
  assert(largeResult.label === "Bulk 20% Off (10+ items)" && largeResult.discountInPaise === 20000, "Large cart picks Bulk 20%");
  assert(festivalResult.label === "Festival 15% Off" && festivalResult.discountInPaise === 25000, "Festival cart picks capped 25000");

  // Rounding policy: 10% of 15 paise floors to 1 paise (never exceeds 10%)
  const oddPaiseResult = applyBestDiscount({ subtotalInPaise: 15, itemCount: 1 }, [new PercentageOff(10)]);
  assert(oddPaiseResult.discountInPaise === 1, "10% of 15 paise must floor to 1 paise");

  // Deterministic tie-breaking regardless of array order
  const tieA = applyBestDiscount({ subtotalInPaise: 50000, itemCount: 1 }, [new PercentageOff(10), new FlatOff(5000)]);
  const tieB = applyBestDiscount({ subtotalInPaise: 50000, itemCount: 1 }, [new FlatOff(5000), new PercentageOff(10)]);
  assert(tieA.label === tieB.label && tieA.discountInPaise === tieB.discountInPaise, "Tie-break must not depend on array order");

  // Currency label formatting for non-whole rupees
  assert(new FlatOff(5050).label === "Flat ₹50.50 Off", "5050 paise should format as ₹50.50");

  // Broken rule identifies itself in the thrown error
  const brokenRule: DiscountRule = {
    label: "Broken NaN Rule",
    calculateDiscountInPaise: () => NaN
  };
  assertThrows(() => applyBestDiscount(smallCart, [brokenRule]), "Broken NaN Rule", "Broken rule names itself");

  console.log("PASS");
}

main();

/*
Expected output:
Small Cart: { label: 'Flat ₹50 Off', discountInPaise: 5000, finalTotalInPaise: 25000 }
Large Cart: {
  label: 'Bulk 20% Off (10+ items)',
  discountInPaise: 20000,
  finalTotalInPaise: 80000
}
Festival Cart: {
  label: 'Festival 15% Off',
  discountInPaise: 25000,
  finalTotalInPaise: 175000
}
PASS
*/
