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