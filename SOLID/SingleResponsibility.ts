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