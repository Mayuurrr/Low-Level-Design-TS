/**
 * DESIGN PATTERN 2: DECORATOR
 *
 * TASK: Coffee Order Pricing
 * Model a coffee order with the Decorator pattern.
 *
 * Contract:
 *   interface Coffee { description(): string; cost(): number; }
 *   - Espresso (base component): description "Espresso", cost ₹100
 *
 * Decorators:
 *   - Milk:      adds ₹20, appends ", Milk" to the description
 *   - Sugar:     adds ₹5, appends ", Sugar" to the description
 *   - ExtraShot: adds ₹40, appends ", Extra Shot" to the description
 *
 * CONSTRAINTS
 * 1. No subclass per combination (no EspressoWithMilk).
 * 2. No if/switch anywhere.
 * 3. Decorators must work on top of any Coffee, including other decorators.
 * 4. Optional shared abstract base decorator class.
 * 5. Plain TypeScript, no libraries.
 *
 * EDGE CASES
 * - The same decorator may be stacked more than once (e.g. two Milk layers = +₹40 and
 *   ", Milk, Milk").
 * - Nothing in this task throws; there are no invalid inputs.
 */

// --- Implementation ---

interface Coffee {
  description(): string;
  cost(): number;
}

class Espresso implements Coffee {
  description(): string {
    return "Espresso";
  }

  cost(): number {
    return 100;
  }
}

abstract class CoffeeDecorator implements Coffee {
  private readonly coffee: Coffee;

  constructor(coffee: Coffee) {
    this.coffee = coffee;
  }

  description(): string {
    return this.coffee.description();
  }

  cost(): number {
    return this.coffee.cost();
  }
}

class AddMilk extends CoffeeDecorator {
  override description(): string {
    return super.description() + ", Milk";
  }

  override cost(): number {
    return super.cost() + 20;
  }
}

class AddSugar extends CoffeeDecorator {
  override description(): string {
    return super.description() + ", Sugar";
  }

  override cost(): number {
    return super.cost() + 5;
  }
}

class AddExtraShot extends CoffeeDecorator {
  override description(): string {
    return super.description() + ", Extra Shot";
  }

  override cost(): number {
    return super.cost() + 40;
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function main(): void {
  const espresso = new Espresso();
  const milkAndSugar = new AddSugar(new AddMilk(new Espresso()));
  const extraShot = new AddExtraShot(new Espresso());
  const doubleMilk = new AddMilk(new AddMilk(new Espresso()));

  console.log(espresso.description(), espresso.cost());
  console.log(milkAndSugar.description(), milkAndSugar.cost());
  console.log(extraShot.description(), extraShot.cost());
  console.log(doubleMilk.description(), doubleMilk.cost());

  assert(espresso.description() === "Espresso" && espresso.cost() === 100, "Plain Espresso should cost 100");
  assert(
    milkAndSugar.description() === "Espresso, Milk, Sugar" && milkAndSugar.cost() === 125,
    "Espresso + Milk + Sugar should cost 125"
  );
  assert(
    extraShot.description() === "Espresso, Extra Shot" && extraShot.cost() === 140,
    "Espresso + Extra Shot should cost 140"
  );
  assert(
    doubleMilk.description() === "Espresso, Milk, Milk" && doubleMilk.cost() === 140,
    "Double Milk should stack to 140"
  );

  // Order sensitivity: wrapping in reverse order changes description order while keeping cost equal
  const sugarThenMilk = new AddMilk(new AddSugar(new Espresso()));
  assert(
    sugarThenMilk.description() === "Espresso, Sugar, Milk" && sugarThenMilk.cost() === 125,
    "Reverse decorator order should append Sugar before Milk"
  );

  // Decorators wrap any Coffee implementation (structural fake base component)
  const customBase: Coffee = {
    description: () => "Cold Brew",
    cost: () => 150
  };
  const customOrder = new AddExtraShot(new AddMilk(customBase));
  assert(
    customOrder.description() === "Cold Brew, Milk, Extra Shot" && customOrder.cost() === 210,
    "Decorators should wrap any Coffee contract"
  );

  console.log("PASS");
}

main();

export {};

/*
Expected output:
Espresso 100
Espresso, Milk, Sugar 125
Espresso, Extra Shot 140
Espresso, Milk, Milk 140
PASS
*/
