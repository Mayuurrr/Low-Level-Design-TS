/**
 * OOPS 1: ABSTRACTION
 *
 * TASK
 * An e-commerce app needs to notify users that their order has shipped. Users can be
 * notified through Email, SMS, or Push. The app code that triggers the notification
 * must not know or care which one it is using.
 *
 * Starting data:
 *   interface User { name: string; email: string; phone: string; deviceToken: string; }
 *
 * CONSTRAINTS
 * 1. Design an abstraction for a notification channel. Choose interface or abstract
 *    class, and justify it.
 * 2. Implement three concrete channels: Email, SMS, Push. Sending is faked with console.log.
 * 3. Each channel's quirks stay INSIDE the channel:
 *      - Email builds a subject line and an HTML body.
 *      - SMS truncates the message to 160 characters.
 *      - Push needs the user's device token.
 * 4. The method signature the caller uses must be identical for all three channels.
 * 5. Write notifyOrderShipped(channel, user, orderId). It must NOT import or mention any
 *    concrete channel class, and must NOT use instanceof, typeof, or any if/switch on
 *    channel type.
 * 6. Demo: run notifyOrderShipped over all three channels in a loop. The loop must keep
 *    working, with notifyOrderShipped unchanged, if a fourth channel is added later.
 *
 * SUBMIT: code, a small runnable demo, 1-2 lines on design choices (interface vs
 * abstract class, and what you chose to hide inside the channels).
 *
 * FOLLOW-UP IMPLEMENTED BELOW
 * Send a batch and report each channel's outcome. Look up contacts by channel name.
 * Reject oversized SMS messages so callers can handle them without losing text.
 */

// --- Implementation ---

interface User {
  readonly name: string;
  readonly contacts: Readonly<Record<string, string>>;
}

interface NotificationPayload {
  readonly subject?: string;
  readonly message: string;
}

interface NotificationChannel {
  readonly name: string;
  send(user: User, notification: NotificationPayload): Promise<void>;
}

class NotificationError extends Error {
  readonly channel: string;

  constructor(channel: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.channel = channel;
  }
}

class MissingContactError extends NotificationError {
  constructor(channel: string, userName: string) {
    super(channel, `User "${userName}" has no contact configured for channel "${channel}"`);
  }
}

class DeliveryFailedError extends NotificationError {
  constructor(channel: string, reason: string) {
    super(channel, `${channel} delivery failed: ${reason}`);
  }
}

function requireContact(user: User, channel: string): string {
  const contact = user.contacts[channel]?.trim();
  if (!contact) {
    throw new MissingContactError(channel, user.name);
  }
  return contact;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

class EmailChannel implements NotificationChannel {
  readonly name = "email";

  async send(user: User, notification: NotificationPayload): Promise<void> {
    const email = requireContact(user, this.name);
    const subject = notification.subject ?? "Notification";
    const htmlBody = `<h1>${escapeHtml(subject)}</h1><p>${escapeHtml(notification.message)}</p>`;

    console.log(subject, email, htmlBody);
  }
}

class SmsChannel implements NotificationChannel {
  readonly name = "sms";
  private static readonly MAX_LENGTH = 160;

  async send(user: User, notification: NotificationPayload): Promise<void> {
    const phone = requireContact(user, this.name);
    if (notification.message.length > SmsChannel.MAX_LENGTH) {
      throw new DeliveryFailedError(
        this.name,
        `Message length ${notification.message.length} exceeds ${SmsChannel.MAX_LENGTH} characters`
      );
    }

    console.log(notification.message, phone);
  }
}

class PushChannel implements NotificationChannel {
  readonly name = "push";

  async send(user: User, notification: NotificationPayload): Promise<void> {
    const deviceToken = requireContact(user, this.name);
    console.log(notification.message, deviceToken);
  }
}

interface BatchNotifyResult {
  readonly succeeded: readonly string[];
  readonly failed: ReadonlyArray<{ readonly channel: string; readonly error: Error }>;
}

async function notifyOrderShipped(
  channels: readonly NotificationChannel[],
  user: User,
  orderId: string,
  subject?: string
): Promise<BatchNotifyResult> {
  const notification: NotificationPayload = {
    subject: subject ?? `Order ${orderId} Shipped`,
    message: `Hi ${user.name}, your order ${orderId} has been shipped!`
  };

  // allSettled keeps input order, even when a later channel finishes first.
  const batch = [...channels];
  const results = await Promise.allSettled(
    batch.map(async channel => channel.send(user, notification))
  );
  const succeeded: string[] = [];
  const failed: Array<{ channel: string; error: Error }> = [];

  results.forEach((result, index) => {
    const channel = batch[index];
    if (!channel) return;

    if (result.status === "fulfilled") {
      succeeded.push(channel.name);
    } else {
      const error = result.reason instanceof Error ? result.reason : new Error(String(result.reason));
      failed.push({ channel: channel.name, error });
    }
  });

  return { succeeded, failed };
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function assertRejects(fn: () => Promise<unknown>, check: (err: unknown) => boolean, message: string): Promise<void> {
  try {
    await fn();
  } catch (err) {
    assert(check(err), `${message} (unexpected error: ${String(err)})`);
    return;
  }
  throw new Error(`Assertion failed: expected rejection for "${message}"`);
}

async function main(): Promise<void> {
  const user: User = {
    name: "Pooja",
    contacts: {
      email: "pooja@gmail.com",
      sms: "9876543210",
      push: "abc123"
    }
  };

  const channels: NotificationChannel[] = [
    new EmailChannel(),
    new SmsChannel(),
    new PushChannel()
  ];

  const batchResult = await notifyOrderShipped(channels, user, "ORD101");
  assert(batchResult.succeeded.join(",") === "email,sms,push", "All 3 channels should succeed");
  assert(batchResult.failed.length === 0, "No failures expected on happy path");

  // HTML escaping & default subject when omitted
  const captured: string[] = [];
  const originalLog = console.log;
  console.log = (...args: unknown[]) => captured.push(args.join(" "));
  try {
    await new EmailChannel().send(
      { name: "<img src=x onerror=alert(1)>", contacts: { email: "sec@example.com" } },
      { message: "Hello <img src=x onerror=alert(1)>" }
    );
  } finally {
    console.log = originalLog;
  }
  assert(captured.length === 1, "Email should log once");
  assert(captured[0]!.startsWith("Notification sec@example.com "), "Omitted subject should fall back cleanly");
  assert(!captured[0]!.includes("<img"), "Raw HTML tags must be escaped");
  assert(captured[0]!.includes("&lt;img src=x onerror=alert(1)&gt;"), "Escaped HTML should appear in body");

  // SMS rejects oversized messages instead of silently truncating
  await assertRejects(
    () => new SmsChannel().send(user, { message: "a".repeat(161) }),
    err => err instanceof DeliveryFailedError && err.channel === "sms",
    "SMS over 160 chars should fail loudly with DeliveryFailedError"
  );

  // Partial failure distinguishes MissingContactError from DeliveryFailedError
  const failingProvider: NotificationChannel = {
    name: "webhook",
    async send() {
      throw new DeliveryFailedError("webhook", "Provider 503");
    }
  };
  const partialUser: User = { name: "Asha", contacts: { email: "asha@example.com" } };
  const partial = await notifyOrderShipped([new EmailChannel(), new SmsChannel(), failingProvider], partialUser, "ORD102");
  assert(partial.succeeded.join(",") === "email", "Email should succeed when other channels fail");
  assert(partial.failed.length === 2, "Missing contact and provider failure should both be reported");
  assert(partial.failed[0]!.error instanceof MissingContactError, "Missing SMS contact should throw MissingContactError");
  assert(partial.failed[1]!.error instanceof DeliveryFailedError, "Provider failure should throw DeliveryFailedError");

  console.log("PASS");
}

await main();

export {};

/*
Expected output:
Order ORD101 Shipped pooja@gmail.com <h1>Order ORD101 Shipped</h1><p>Hi Pooja, your order ORD101 has been shipped!</p>
Hi Pooja, your order ORD101 has been shipped! 9876543210
Hi Pooja, your order ORD101 has been shipped! abc123
Order ORD102 Shipped asha@example.com <h1>Order ORD102 Shipped</h1><p>Hi Asha, your order ORD102 has been shipped!</p>
PASS
*/
