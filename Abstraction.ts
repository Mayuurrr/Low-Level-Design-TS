
// Abstraction
// What abstraction actually is

// Abstraction is the act of deciding which details a caller needs to know and which it must not. It is not "hiding stuff" in general. You define a contract of what something does, and you keep how it does it behind that contract.

// Every level of software works this way. fetch(url) hides TCP, TLS and retries. A repository's findById(id) hides SQL versus Mongo. You use both without caring what's underneath.

// The payoff comes in three parts:

// Callers depend on a stable contract, not on a volatile detail. You can swap or add implementations without touching callers.
// Cognitive load drops. You reason about one level at a time.
// Testing gets easy. You can pass a fake that fulfils the contract.

// A rough test for a good abstraction is this: can I add a new implementation without editing any caller? If yes, it's holding. If you have to edit callers, the abstraction is leaking.

// Abstraction vs Encapsulation

// Interviewers love to blur these, so keep them separate:

// Abstraction works at the design level and asks "what should the outside world see?" It is about the shape of the contract.
// Encapsulation works at the implementation level and asks "how do I protect the internal state?" It is about private, invariants and controlled mutation.

// They cooperate, but they are different questions. We'll do encapsulation next, not now.

// A leaky vs a clean abstraction

// Take a logger as the example (not your task domain, on purpose).

// Leaky:

// ts
// class FileLogger {
//   constructor(private filePath: string) {}
//   writeToFile(line: string) { /* fs.appendFileSync... */ }
//   rotateFile() { /* ... */ }
// }

// // Caller
// logger.writeToFile("started");
// logger.rotateFile();

// The caller now knows the logger writes to a file and that files rotate. If you switch to a cloud log service, every call site breaks, because the contract is the implementation.

// Clean:

// ts
// interface Logger {
//   info(message: string): void;
//   error(message: string, err?: Error): void;
// }

// The caller states intent ("log this") and knows nothing about files, rotation or HTTP. ConsoleLogger, FileLogger and CloudLogger all fit behind it. Rotation becomes FileLogger's private business.

// TypeScript tools for abstraction

// 1. interface (or type)

// Pure contract with no implementation.
// TypeScript is structurally typed: any object with the right shape satisfies it, even without implements. implements just makes the compiler check your class early.
// It's erased at runtime. There is no instanceof for interfaces, and you can't use one as a runtime token.

// 2. abstract class

// A contract plus optional shared code and state.
// It can have constructor-initialised fields, concrete helper methods, and protected members for subclasses.
// It exists at runtime, so instanceof works and you can use it as a DI token.
// You cannot instantiate it directly, and a class can extend only one.

// When to pick which:

// Situation	Pick
// Pure contract, implementations share nothing	interface
// Implementations share real code or state	abstract class
// Need a runtime token (e.g. NestJS DI)	abstract class (or an interface plus an injection Symbol)
// Mixed capabilities across unrelated classes	interface (multiple implements allowed)

// Since you work in NestJS: constructor(private logger: Logger) with Logger as an interface does not work for DI, because the type vanishes at runtime. That is why Nest codebases often use abstract classes as injection tokens.

// Don't reach for abstract class just because "OOP". If the implementations share nothing, you've bought a single-inheritance restriction for no benefit.

// How to design a good abstraction
// Name methods by intent, not mechanism. Use send, not sendViaSmtp.
// Keep the surface minimal. Every method you add is a promise every implementation must keep forever.
// Don't leak implementation parameters. If one implementation needs a file path or API key, that belongs in its constructor, not in the shared method signature.
// Callers never type-check. The moment a caller writes if (x instanceof Foo) or if (x.type === "foo"), the abstraction has failed.
// Common mistakes interviewers poke at
// Leaky abstraction (above).
// Premature abstraction. An interface with one implementation and no foreseeable second one is just indirection.
// Fat contracts. Methods that only some implementations can honestly support (this leads into ISP and LSP later, so just notice it for now).
// Abstracting the wrong axis. You split on what looks similar today, not on what varies over time.
// Throwing "not supported" in an implementation. That means your contract lied.

// Abstraction - Interview Questions & Answers
// 1. What is a leaky abstraction?

// When implementation details are exposed to the caller instead of being hidden behind a clean contract.

// Example: Exposing writeToFile() instead of a generic log() method. The caller shouldn't care whether logs are stored in a file or cloud.

// 2. What is premature abstraction?

// Creating an interface or abstract class when there is only one implementation and no foreseeable need for another.

// It adds unnecessary complexity without providing real benefits.

// 3. What is a fat contract?

// An interface containing too many methods, some of which certain implementations don't need or support.

// Solution: Split it into smaller interfaces based on capabilities. This follows ISP (Interface Segregation Principle).

// 4. What does abstracting the wrong axis mean?

// Creating abstractions based on what looks similar today rather than what is likely to change.

// A good abstraction separates things based on how their behaviour or requirements vary over time.

// 5. What if an implementation throws "Not Supported"?

// It usually means the abstraction is poorly designed because the implementation cannot fulfil the contract.

// Instead, redesign the contract or separate that functionality into another interface.

//Remember: A good abstraction should have a clear, minimal contract that every implementation can genuinely fulfil.

interface User {
  readonly name: string;
  readonly email?: string;
  readonly phone?: string;
  readonly deviceToken?: string;
}

interface NotificationPayload {
  subject?: string;
  message: string;
}

interface NotificationChannel {
  send(user: User, notification: NotificationPayload): Promise<void>;
}

class EmailChannel implements NotificationChannel {
  async send(user: User, notification: NotificationPayload): Promise<void> {
    if (!user.email) {
      throw new Error("User does not have an email address");
    }

    const subject = notification.subject;
    const htmlBody = `<h1>Hello ${user.name}</h1><p>${notification.message}</p>`;

    console.log(subject, user.email, htmlBody);
  }
}

class SmsChannel implements NotificationChannel {
  async send(user: User, notification: NotificationPayload): Promise<void> {
    if (!user.phone) {
      throw new Error("User does not have a phone number");
    }

    console.log(notification.message.slice(0, 160), user.phone);
  }
}

class PushChannel implements NotificationChannel {
  async send(user: User, notification: NotificationPayload): Promise<void> {
    if (!user.deviceToken) {
      throw new Error("User does not have a device token");
    }

    console.log(notification.message, user.deviceToken);
  }
}

const user: User = {
  name: "Pooja",
  email: "pooja@gmail.com",
  phone: "9876543210",
  deviceToken: "abc123"
};

const channels: NotificationChannel[] = [
  new EmailChannel(),
  new SmsChannel(),
  new PushChannel()
];

async function notifyOrderShipped(channel: NotificationChannel, user: User,orderId: string): Promise<void> {
  const notification: NotificationPayload = {
    subject: `Order ${orderId} Shipped`,
    message: `Hi ${user.name}, your order ${orderId} has been shipped!`
  };

  await channel.send(user, notification);
}

async function main(): Promise<void> {
  for (const channel of channels) {
    try {
      await notifyOrderShipped(channel, user, "ORD101");
    } catch (error) {
      console.error("NotificationPayload failed:", error);
    }
  }
}

main();
