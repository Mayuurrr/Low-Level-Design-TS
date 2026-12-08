// Single Responsibility Principle (SRP)

// You've finished the OOP block, and SOLID builds directly on it. SRP is where "classes with clear boundaries" becomes a design rule you can check.

// What SRP actually says

// The usual wording is: "A class should have only one reason to change."

// The popular shortcut, "a class should do only one thing", is a misreading, and interviewers like to test it. A Wallet does many things (top up, pay, report history), and that's fine, because they all change for the same reason: the rules of what a wallet is. Robert Martin later restated the principle in a form that's easier to apply:

// Gather together the things that change for the same reason. Separate the things that change for different reasons.

// The "reason to change" usually means a stakeholder or business concern (he calls it an actor): who would come to you and ask for a change? If two different people or teams could ask for changes to the same class, for unrelated reasons, that class has more than one responsibility.

// The classic example
// ts
// class Employee {
//   calculatePay(): number { /* rules owned by Finance */ }
//   reportHours(): string  { /* format owned by Operations */ }
//   save(): void           { /* schema owned by the DB/Platform team */ }
// }

// Three actors, one class. Why is that dangerous? Suppose calculatePay and reportHours both use a shared helper, regularHours(). Finance asks to change how overtime is counted, so you edit the helper, and Operations' report silently changes too. Nobody asked for that. When different reasons to change live in one class, a change for one actor can break another actor's behaviour. That hidden coupling is the real cost, and it is what the principle prevents.

// How to spot a violation
// The "and" test. Describe the class in one sentence. If you need "and" or "or" ("validates input and saves to the database and sends an email"), it probably has more than one responsibility.
// Who would ask for a change? List the people or teams. More than one means more than one responsibility.
// Unrelated imports. A single file importing an HTTP library, a database driver and an email client is mixing layers.
// Merge conflicts. Two teams constantly editing the same file for unrelated reasons.
// Heavy tests. A unit test needs six mocks, or you can't test a rule without a database.
// A change in one concern forces retesting of another.
// Real-world cases you already know
// NestJS: controller (HTTP concerns), service (business rules), repository (persistence). A controller that validates, queries the database and sends email is the textbook violation.
// React: a component that fetches data, transforms it, manages form state and renders is four reasons to change. Hooks and presentational components exist largely to separate them.
// Your Logger last topic: formatting, destination, level filtering and failure policy each have a different reason to change. Composition is what let you separate them, so SRP and composition work together.
// The mistake in the other direction

// SRP does not mean "one method per class". Over-splitting causes:

// Shotgun surgery: one small change means editing nine tiny files.
// A pile of anemic classes that exist only to forward calls.
// Code that is harder to read because the logic is scattered.

// The balance: split along real axes of change, not hypothetical ones. If two things have never changed independently and you can't name who would change one without the other, keeping them together is fine. A practical habit: don't split speculatively on day one. Split when a second reason to change actually appears, or when the "and" test is already obvious. Cohesion (things that belong together stay together) matters as much as separation.

// TypeScript notes
// A responsibility doesn't have to be a class. A plain function or a module is often the right unit, so don't wrap everything in a class to look "OOP".
// A file/module is a unit of SRP too. A 1,500-line utils.ts has no single reason to change.
// The orchestrating class (a service, a use case) legitimately depends on several collaborators. Its single responsibility is coordination, and it should contain no domain rules of its own.
// What interviewers poke at
// "State SRP. Is 'a class should do only one thing' correct?"
// "Here's a class that validates, hashes, saves and emails. Refactor it. Where does the duplicate-email check go?"
// "Can SRP be taken too far? How do you decide where to stop?"
// "How do SRP, cohesion and coupling relate?"
// "Give a NestJS or React example of an SRP violation you've seen."
// "How do you know what the 'reasons to change' are before the requirements change?"

// 1. State SRP. Is "a class should do only one thing" correct?
// SRP says a class should have only one reason to change. "A class should do only one thing" is an oversimplification. A class can have multiple methods as long as they belong to the same responsibility and change for the same reason.
// 2. A class validates, hashes, saves and emails. Refactor it. Where does the duplicate-email check go?
// I would separate these responsibilities into a validation service, password hasher, user repository and email service. The user service would coordinate them. The duplicate-email check belongs in the user service because it is a business rule for user registration. The repository can perform the database lookup.
// 3. Can SRP be taken too far? How do you decide where to stop?
// Yes. Splitting every method into a separate class creates unnecessary complexity and makes code harder to follow. I would separate responsibilities when they have genuinely different reasons to change, not just to create more classes.
// 4. How do SRP, cohesion and coupling relate?
// SRP improves cohesion by keeping related responsibilities together. It also helps reduce coupling because unrelated concerns are separated. High cohesion means a class has closely related responsibilities, while low coupling means classes depend less on each other's internal details.
// 5. Give a NestJS or React example of an SRP violation you've seen.
// In NestJS, a controller that handles HTTP requests, applies business rules, queries the database and sends emails has too many responsibilities. I would keep HTTP handling in the controller, business logic in the service, database operations in the repository and email delivery in a separate service.
// 6. How do you know what the reasons to change are before the requirements change?
// I look at the business concerns and stakeholders involved. For example, Finance may change payment rules, while the database team may change the storage structure. If those changes affect the same class independently, that is a sign that the class may have multiple responsibilities.
// The "and" test. Describe the class in one sentence. If you need "and" or "or" ("validates input and saves to the database and sends an email"), it probably has more than one responsibility

type User = { readonly email: string; readonly passwordHash: string };
type EmailMessage = { subject: string; body: string };

interface CredentialValidator { validate(email: string, password: string): void; }
interface PasswordHasher { hash(password: string): Promise<string>; }
interface UserRepository { save(user: User): Promise<void>; }
interface EmailTemplate { create(email: string): EmailMessage; }
interface EmailSender { send(email: string, message: EmailMessage): Promise<void>; }
interface AuditRecorder { audit(email: string): Promise<void>; }
interface AuditFormatter { format(email: string): string; }
interface AuditDestination { write(message: string): Promise<void>; }

class DuplicateEmailError extends Error {
  constructor() { super("Already registered"); }
}

// Changes when credential validation rules change.
class ValidateCredentials implements CredentialValidator {
  validate(email: string, password: string): void {
    if (!email.includes("@")) throw new Error("Invalid email");
    if (password.length < 8) throw new Error("Password too short");
  }
}

// Changes when the password hashing algorithm changes.
class HashPassword implements PasswordHasher {
  async hash(password: string): Promise<string> {
    return "hash:" + password.split("").reverse().join("");
  }
}

// Changes when user storage or uniqueness rules change.
class InMemoryUserRepository implements UserRepository {
  private users = new Map<string, User>();

  async save(user: User): Promise<void> {
    const email = user.email.trim().toLowerCase();
    if (this.users.has(email)) throw new DuplicateEmailError();
    this.users.set(email, { ...user, email });
  }
}

// Changes when welcome email wording changes.
class WelcomeEmailTemplate implements EmailTemplate {
  create(email: string): EmailMessage {
    return { subject: "Welcome!", body: `Welcome aboard, ${email}!` };
  }
}

// Changes when email delivery changes.
class ConsoleEmailSender implements EmailSender {
  async send(email: string, message: EmailMessage): Promise<void> {
    console.log(`Email to ${email}: ${message.subject} - ${message.body}`);
  }
}

// Changes when audit message formatting changes.
class SimpleAuditFormatter implements AuditFormatter {
  format(email: string): string {
    return `[AUDIT] ${new Date().toISOString()} user registered: ${email}`;
  }
}

// Changes when audit log delivery changes.
class ConsoleAuditDestination implements AuditDestination {
  async write(message: string): Promise<void> { console.log(message); }
}

// Coordinates audit formatting and delivery.
class AuditLogger implements AuditRecorder {
  constructor(private formatter: AuditFormatter, private destination: AuditDestination) {}
  async audit(email: string): Promise<void> {
    await this.destination.write(this.formatter.format(email));
  }
}

// Changes when the registration workflow or failure policy changes.
class RegistrationService {
  constructor(
    private validator: CredentialValidator,
    private hasher: PasswordHasher,
    private repository: UserRepository,
    private template: EmailTemplate,
    private emailSender: EmailSender,
    private auditRecorder: AuditRecorder
  ) {}

  async register(email: string, password: string): Promise<void> {
    this.validator.validate(email, password);
    const passwordHash = await this.hasher.hash(password);
    await this.repository.save({ email, passwordHash });
    const message = this.template.create(email);

    const results = await Promise.allSettled([
      this.emailSender.send(email, message),
      this.auditRecorder.audit(email)
    ]);

    results.filter(r => r.status === "rejected").forEach(r => console.error("Side effect failed:", r));
  }
}

// Changes when the password hashing algorithm changes.
class AlternateHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    return `alternate-demo-hash:${password.length}:${password.charCodeAt(0)}`;
  }
}

async function run(service: RegistrationService, email: string, password: string): Promise<void> {
  try {
    await service.register(email, password);
    console.log("Registration successful");
  } catch (error) {
    console.log((error as Error).message);
  }
}

async function main(): Promise<void> {
  const validator = new ValidateCredentials();
  const template = new WelcomeEmailTemplate();
  const email = new ConsoleEmailSender();
  const audit = new AuditLogger(new SimpleAuditFormatter(), new ConsoleAuditDestination());
  const repository = new InMemoryUserRepository();

  const service = new RegistrationService(validator, new HashPassword(), repository, template, email, audit);

  console.log("Happy path:");
  await run(service, "user@example.com", "password123");

  console.log("\nInvalid email:");
  await run(service, "invalid-email", "password123");

  console.log("\nShort password:");
  await run(service, "another@example.com", "short");

  console.log("\nDuplicate email:");
  await run(service, "USER@example.com", "password123");

  console.log("\nAlternate hasher:");
  await run(new RegistrationService(validator, new AlternateHasher(), new InMemoryUserRepository(), template, email, audit), "second@example.com", "password123");

  console.log("\nFake collaborator test:");
  const calls: string[] = [];
  const fakeService = new RegistrationService(
    { validate: () => { calls.push("validate"); } },
    { hash: async () => { calls.push("hash"); return "fake-hash"; } },
    { save: async u => { calls.push(`save:${u.passwordHash}`); } },
    { create: () => { calls.push("template"); return { subject: "Test", body: "Test" }; } },
    { send: async () => { calls.push("email"); } },
    { audit: async () => { calls.push("audit"); } }
  );

  await fakeService.register("fake@example.com", "password123");
  console.log(calls.join(",") === "validate,hash,save:fake-hash,template,email,audit" ? "PASS" : "FAIL");

  console.log("\nValidation failure test:");
  const failedCalls: string[] = [];
  const failingService = new RegistrationService(
    { validate: () => { failedCalls.push("validate"); throw new Error("Invalid email"); } },
    { hash: async () => { failedCalls.push("hash"); return "hash"; } },
    { save: async () => { failedCalls.push("save"); } },
    { create: () => { failedCalls.push("template"); return { subject: "", body: "" }; } },
    { send: async () => { failedCalls.push("email"); } },
    { audit: async () => { failedCalls.push("audit"); } }
  );

  await run(failingService, "bad-email", "password123");
  console.log(failedCalls.join(",") === "validate" ? "PASS" : "FAIL");
}

main().catch(console.error);