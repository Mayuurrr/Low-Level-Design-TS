/**
 * SOLID 5: DEPENDENCY INVERSION PRINCIPLE (DIP)
 *
 * ORIGINAL STARTING CODE (violates DIP: it creates its own mailer and reads the real clock)
 *
 *   class EmailSender {
 *     send(to: string, body: string): void { console.log(`SMTP -> ${to}: ${body}`); }
 *   }
 *
 *   class SubscriptionExpiryNotifier {
 *     private mailer = new EmailSender();
 *
 *     notifyIfExpiring(email: string, expiresAt: Date): boolean {
 *       const daysLeft = Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000);
 *       if (daysLeft < 0 || daysLeft > 3) return false;
 *       this.mailer.send(email, `Your plan expires in ${daysLeft} day(s)`);
 *       return true;
 *     }
 *   }
 *
 * TASK
 * Decouple a subscription expiry notifier from concrete email transport and the system
 * clock by having high-level business rules own narrow interfaces (`NotificationSender`,
 * `Clock`) and receive implementations through constructor injection.
 *
 * CONSTRAINTS
 * 1. `SubscriptionExpiryNotifier` must not instantiate `EmailSender` or call `new Date()`.
 * 2. Both `NotificationSender` and `Clock` are injected through the constructor.
 * 3. `NotificationSender.send()` is async and rejects on delivery failure.
 * 4. Business rules (notify only if expiring within 0..3 days; ignore expired or invalid
 *    dates) are tested deterministically using `FakeClock` and `FakeSender`, without
 *    real SMTP calls or waiting on wall-clock time.
 */

// --- Implementation ---

// Consumer-owned abstractions (ports).

type NotificationErrorKind = "invalid-recipient" | "unavailable" | "timeout";

class NotificationError extends Error {
  readonly kind: NotificationErrorKind;

  constructor(kind: NotificationErrorKind, message: string) {
    super(message);
    this.name = "NotificationError";
    this.kind = kind;
  }
}

interface NotificationSender {
  // Contract (owned by the notifier, not by any transport):
  // - Resolves once the provider has ACCEPTED the message. That does not guarantee delivery.
  // - Rejects with NotificationError when it cannot be accepted:
  //     "invalid-recipient": will never work, do not retry.
  //     "unavailable":       transport problem, a retry may work.
  //     "timeout":           no answer in time; the message may or may not have gone out.
  // - Never hangs: an adapter must settle within its own configured timeout. The adapter owns
  //   the timeout because only it can cancel the underlying connection; a timer wrapped around
  //   send() by the caller could not stop a send that is still in flight.
  send(to: string, body: string): Promise<void>;
}

interface Clock {
  getCurrentTime(): Date;
}

// High-level business policy.

class SubscriptionExpiryNotifier {
  private readonly sender: NotificationSender;
  private readonly clock: Clock;

  constructor(sender: NotificationSender, clock: Clock) {
    this.sender = sender;
    this.clock = clock;
  }

  // Input policy:
  // - A blank email or a Clock that returns an invalid Date is a bug in the caller or the
  //   infrastructure, so it throws.
  // - An invalid or past expiry date is ordinary data, so it means "nothing to notify" and returns false.
  // - A NotificationError from the sender is not caught here. The caller decides about retries.
  async notifyIfExpiring(email: string, expiresAt: Date): Promise<boolean> {
    if (!email.trim()) {
      throw new Error("Recipient email cannot be empty");
    }

    const currentTime = this.clock.getCurrentTime().getTime();
    if (Number.isNaN(currentTime)) {
      throw new Error("Clock returned an invalid Date");
    }

    const expiryTime = expiresAt.getTime();
    if (Number.isNaN(expiryTime) || expiryTime < currentTime) return false;

    // Check expiry before rounding. A plan that expired a minute ago rounds to zero days.
    const msPerDay = 24 * 60 * 60 * 1000;
    const daysLeft = Math.ceil((expiryTime - currentTime) / msPerDay);
    if (daysLeft > 3) return false;

    await this.sender.send(email, `Your plan expires in ${daysLeft} day(s)`);
    return true;
  }
}

// Low-level infrastructure adapters.

class EmailSender implements NotificationSender {
  async send(to: string, body: string): Promise<void> {
    console.log(`SMTP -> ${to}: ${body}`);
  }
}

class SystemClock implements Clock {
  getCurrentTime(): Date {
    return new Date();
  }
}

// Deterministic test doubles.

class FakeClock implements Clock {
  private readonly fixedDate: Date;

  constructor(isoTime = "2026-12-15T00:00:00Z") {
    this.fixedDate = new Date(isoTime);
  }

  getCurrentTime(): Date {
    return new Date(this.fixedDate.getTime());
  }
}

class FakeSender implements NotificationSender {
  private readonly messages: string[] = [];

  async send(to: string, body: string): Promise<void> {
    this.messages.push(`${to}: ${body}`);
  }

  getMessages(): string[] {
    return [...this.messages];
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function assertRejects(
  fn: () => Promise<unknown>,
  messageIncludes: string,
  label: string
): Promise<void> {
  try {
    await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    assert(msg.includes(messageIncludes), `${label}: expected "${messageIncludes}", got "${msg}"`);
    return;
  }
  throw new Error(`Assertion failed: expected "${label}" to reject`);
}

async function runTests(): Promise<void> {
  const sender = new FakeSender();
  const clock = new FakeClock("2026-12-15T00:00:00Z");
  const notifier = new SubscriptionExpiryNotifier(sender, clock);

  // 2 days remaining -> notifies
  assert(
    (await notifier.notifyIfExpiring("test@mail.com", new Date("2026-12-17T00:00:00Z"))) === true,
    "2-day expiry should notify"
  );
  assert(
    sender.getMessages()[0] === "test@mail.com: Your plan expires in 2 day(s)",
    "Email content is incorrect"
  );

  // Boundary: 0 days and 3 days notify; 4 days and 10 days do not
  assert(
    (await notifier.notifyIfExpiring("zero@mail.com", new Date("2026-12-15T00:00:00Z"))) === true,
    "0-day boundary should notify"
  );
  assert(
    (await notifier.notifyIfExpiring("three@mail.com", new Date("2026-12-18T00:00:00Z"))) === true,
    "3-day boundary should notify"
  );
  assert(
    (await notifier.notifyIfExpiring("four@mail.com", new Date("2026-12-19T00:00:00Z"))) === false,
    "4-day expiry should not notify"
  );
  assert(
    (await notifier.notifyIfExpiring("test@mail.com", new Date("2026-12-25T00:00:00Z"))) === false,
    "10-day expiry should not notify"
  );

  // Expired and invalid dates do not notify
  assert(
    (await notifier.notifyIfExpiring("test@mail.com", new Date("2026-12-14T12:00:00Z"))) === false,
    "Expired subscription should not notify"
  );
  assert(
    (await notifier.notifyIfExpiring("test@mail.com", new Date("invalid"))) === false,
    "Invalid date should not notify"
  );
  assert(sender.getMessages().length === 3, "Only 3 notifications should have been sent");

  // Guard checks: blank email and invalid clock Date
  await assertRejects(
    () => notifier.notifyIfExpiring("   ", new Date("2026-12-16T00:00:00Z")),
    "cannot be empty",
    "Blank email"
  );
  const brokenClockNotifier = new SubscriptionExpiryNotifier(sender, {
    getCurrentTime: () => new Date("invalid")
  });
  await assertRejects(
    () => brokenClockNotifier.notifyIfExpiring("test@mail.com", new Date("2026-12-16T00:00:00Z")),
    "invalid Date",
    "Broken clock"
  );

  // Delivery failure propagation when NotificationSender rejects
  const failingSenderNotifier = new SubscriptionExpiryNotifier(
    {
      async send() {
        throw new Error("SMTP connection refused");
      }
    },
    clock
  );
  await assertRejects(
    () => failingSenderNotifier.notifyIfExpiring("test@mail.com", new Date("2026-12-16T00:00:00Z")),
    "SMTP connection refused",
    "Sender failure propagation"
  );

  // A typed delivery failure reaches the caller unchanged, so the caller can decide whether to retry
  const timingOutNotifier = new SubscriptionExpiryNotifier(
    {
      async send() {
        throw new NotificationError("timeout", "SMTP did not answer in 5000 ms");
      }
    },
    clock
  );
  let caught: unknown;
  try {
    await timingOutNotifier.notifyIfExpiring("test@mail.com", new Date("2026-12-16T00:00:00Z"));
  } catch (err) {
    caught = err;
  }
  assert(
    caught instanceof NotificationError && caught.kind === "timeout",
    "A typed NotificationError should propagate unchanged"
  );

  console.log("All tests passed");
  console.log(sender.getMessages());
}

async function main(): Promise<void> {
  await runTests();

  // Composition root example wiring production adapters
  const systemClock = new SystemClock();
  assert(!Number.isNaN(systemClock.getCurrentTime().getTime()), "SystemClock should return a valid Date");

  const prodNotifier = new SubscriptionExpiryNotifier(new EmailSender(), systemClock);
  const expiresTomorrow = new Date(systemClock.getCurrentTime().getTime() + 86_400_000);
  const sent = await prodNotifier.notifyIfExpiring("mayur@example.com", expiresTomorrow);
  assert(sent === true, "Production composition root should send notification");

  console.log("PASS");
}

await main();

export {};

/*
Expected output:
All tests passed
[
  'test@mail.com: Your plan expires in 2 day(s)',
  'zero@mail.com: Your plan expires in 0 day(s)',
  'three@mail.com: Your plan expires in 3 day(s)'
]
SMTP -> mayur@example.com: Your plan expires in 1 day(s)
PASS
*/
