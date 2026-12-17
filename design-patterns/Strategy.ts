/**
 * DESIGN PATTERN 1: STRATEGY
 *
 * TASK: Shipping Cost Calculator
 * Build a ShippingCalculator that computes the shipping cost for an order using a
 * swappable strategy.
 *
 * Strategies:
 *   - StandardShipping: ₹50 flat
 *   - ExpressShipping:  ₹100 + ₹10 per kg
 *   - FreeShipping:     ₹0
 *
 * CONSTRAINTS
 * 1. ShippingCalculator takes a strategy in its constructor, swaps it via setStrategy(),
 *    and exposes calculate(weightKg: number): number.
 * 2. No if/switch on a shipping type anywhere in the code.
 * 3. Use an interface for the strategy; strategies must not know about each other or
 *    about ShippingCalculator.
 * 4. Plain TypeScript, no libraries.
 *
 * EDGE CASES
 * - If weightKg is negative, NaN, or Infinity, calculate() must throw an Error (validate
 *   once in ShippingCalculator, not in each strategy).
 * - A weight of 0 is valid.
 *
 * DESIGN NOTE
 * - Using an interface keeps ShippingCalculator decoupled from concrete shipping rules via
 *   composition, so new shipping strategies can be added without modifying the calculator.
 */

// --- Implementation ---

interface ShippingStrategy {
  // Returns shipping cost in INR for a validated non-negative finite weight in kg.
  calculate(weightKg: number): number;
}

class StandardShipping implements ShippingStrategy {
  calculate(_weightKg: number): number {
    return 50;
  }
}

class ExpressShipping implements ShippingStrategy {
  calculate(weightKg: number): number {
    return 100 + weightKg * 10;
  }
}

class FreeShipping implements ShippingStrategy {
  calculate(_weightKg: number): number {
    return 0;
  }
}

class ShippingCalculator {
  private strategy: ShippingStrategy;

  constructor(strategy: ShippingStrategy) {
    this.strategy = strategy;
  }

  setStrategy(strategy: ShippingStrategy): void {
    this.strategy = strategy;
  }

  calculate(weightKg: number): number {
    if (!Number.isFinite(weightKg) || weightKg < 0) {
      throw new Error("Invalid weight");
    }
    return this.strategy.calculate(weightKg);
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertThrows(fn: () => unknown, expectedMessage: string, label: string): void {
  try {
    fn();
  } catch (error) {
    if (error instanceof Error) {
      assert(error.message === expectedMessage, `${label}: expected "${expectedMessage}", got "${error.message}"`);
      return;
    }
    throw error;
  }
  throw new Error(`Assertion failed: expected "${label}" to throw`);
}

function main(): void {
  const calculator = new ShippingCalculator(new StandardShipping());

  const standardCost = calculator.calculate(2);
  console.log(standardCost);
  assert(standardCost === 50, "Standard shipping at 2kg should be 50");

  calculator.setStrategy(new ExpressShipping());
  const expressCost = calculator.calculate(2);
  console.log(expressCost);
  assert(expressCost === 120, "Express shipping at 2kg should be 120");
  assert(calculator.calculate(0) === 100, "Express shipping at 0kg should be 100");

  calculator.setStrategy(new FreeShipping());
  const freeCost = calculator.calculate(2);
  console.log(freeCost);
  assert(freeCost === 0, "Free shipping at 2kg should be 0");

  // Print the actual narrowed Error.message on invalid weight, and verify NaN/Infinity too
  try {
    calculator.calculate(-2);
    throw new Error("Expected negative weight to throw");
  } catch (error) {
    if (error instanceof Error) {
      console.log(error.message);
      assert(error.message === "Invalid weight", "Negative weight should throw Invalid weight");
    } else {
      throw error;
    }
  }

  assertThrows(() => calculator.calculate(NaN), "Invalid weight", "NaN weight");
  assertThrows(() => calculator.calculate(Infinity), "Invalid weight", "Infinity weight");

  // Openness check: structural fake strategy plugged in without modifying ShippingCalculator
  const droneShipping: ShippingStrategy = {
    calculate: (weightKg: number) => weightKg * 25
  };
  calculator.setStrategy(droneShipping);
  assert(calculator.calculate(4) === 100, "Swapped custom strategy should compute 100");

  console.log("PASS");
}

main();

export {};

/*
Expected output:
50
120
0
Invalid weight
PASS
*/
