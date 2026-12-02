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
