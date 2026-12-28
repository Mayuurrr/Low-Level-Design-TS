/**
 * SOLID 1: SINGLE RESPONSIBILITY PRINCIPLE (SRP)
 *
 * TASK
 * Refactor this class, which violates SRP:
 *
 *   class UserRegistration {
 *     private users: { email: string; passwordHash: string }[] = [];
 *
 *     register(email: string, password: string): void {
 *       if (!email.includes("@")) throw new Error("Invalid email");
 *       if (password.length < 8) throw new Error("Password too short");
 *       if (this.users.some(u => u.email === email)) throw new Error("Already registered");
 *
 *       // stand-in for real password hashing
 *       const passwordHash = "hash:" + password.split("").reverse().join("");
 *       this.users.push({ email, passwordHash });
 *
 *       console.log(`Sending welcome email to ${email}: Welcome aboard!`);
 *       console.log(`[AUDIT] ${new Date().toISOString()} user registered: ${email}`);
 *     }
 *   }
 *
 * CONSTRAINTS
 * 1. Split it so each unit has exactly ONE reason to change. Above each one, write a
 *    one-line comment `// Changes when: ...` naming who or what would force a change.
 * 2. RegistrationService.register(email, password) keeps the same signature and external
 *    behaviour. It only ORCHESTRATES: it calls its collaborators in order and contains no
 *    validation rules, hashing, storage, email text or log formatting of its own.
 * 3. The service holds its collaborators as contracts, passed in through the constructor.
 * 4. Don't over-split: roughly 4-6 units. Justify any class that exists for a single
 *    trivial line.
 * 5. Decide where the duplicate-email check lives, and justify it.
 *
 * DEMO
 * - The happy path plus all three failure cases, each caught and printed.
 * - A test with hand-written FAKES proving the service calls collaborators in the right
 *   order (e.g. the email sender is NOT called when validation fails).
 * - Change-request proof: run the service with a second password hasher passed in, WITHOUT
 *   editing RegistrationService. In your notes, state which single class you would edit for
 *   "switch the hashing algorithm" and for "change the welcome email wording".
 *
 * SUBMIT: code, demo output, 1-2 lines on design choices (the reason to change for each
 * class, and where the duplicate-email check lives and why).
 *
 * FOLLOW-UP IMPLEMENTED BELOW
 * Registration now returns Promise<void> for async storage and delivery. The exercise
 * adds independent email templates and audit formatting. Report failures after saving
 * without skipping the other delivery step.
 */

// --- Implementation ---

type User = { readonly email: string; readonly passwordHash: string };
type EmailMessage = { readonly subject: string; readonly body: string };

interface CredentialValidator { validate(email: string, password: string): void; }
interface PasswordHasher { hash(password: string): Promise<string>; }
interface UserRepository { save(user: User): Promise<void>; }
interface EmailTemplate { create(email: string): EmailMessage; }
interface EmailSender { send(email: string, message: EmailMessage): Promise<void>; }
interface AuditRecorder { audit(email: string): Promise<void>; }
interface AuditFormatter { format(email: string): string; }
interface AuditDestination { write(message: string): Promise<void>; }
interface ErrorReporter { report(context: string, error: unknown): void; }

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

class DuplicateEmailError extends Error {
  constructor() {
    super("Already registered");
    this.name = "DuplicateEmailError";
  }
}

// Changes when credential validation rules change.
class ValidateCredentials implements CredentialValidator {
  private static readonly EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  validate(email: string, password: string): void {
    const normalized = normalizeEmail(email);
    if (!ValidateCredentials.EMAIL_REGEX.test(normalized)) {
      throw new Error("Invalid email");
    }
    if (password.trim().length < 8) {
      throw new Error("Password too short");
    }
  }
}

// Changes when the password hashing algorithm changes.
// Demo stand-in only. Reversing a string is not password hashing.
class HashPassword implements PasswordHasher {
  async hash(password: string): Promise<string> {
    return "hash:" + password.split("").reverse().join("");
  }
}

// Changes when user storage or uniqueness rules change.
class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();

  async save(user: User): Promise<void> {
    const email = normalizeEmail(user.email);
    if (this.users.has(email)) throw new DuplicateEmailError();
    this.users.set(email, { ...user, email });
  }

  has(email: string): boolean {
    return this.users.has(normalizeEmail(email));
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
  async write(message: string): Promise<void> {
    console.log(message);
  }
}

// Coordinates audit formatting and delivery.
class ComposedAuditRecorder implements AuditRecorder {
  private readonly formatter: AuditFormatter;
  private readonly destination: AuditDestination;

  constructor(formatter: AuditFormatter, destination: AuditDestination) {
    this.formatter = formatter;
    this.destination = destination;
  }

  async audit(email: string): Promise<void> {
    await this.destination.write(this.formatter.format(email));
  }
}

// Changes when the registration workflow or failure policy changes.
class RegistrationService {
  private readonly validator: CredentialValidator;
  private readonly hasher: PasswordHasher;
  private readonly repository: UserRepository;
  private readonly template: EmailTemplate;
  private readonly emailSender: EmailSender;
  private readonly auditRecorder: AuditRecorder;
  private readonly errorReporter: ErrorReporter;

  constructor(
    validator: CredentialValidator,
    hasher: PasswordHasher,
    repository: UserRepository,
    template: EmailTemplate,
    emailSender: EmailSender,
    auditRecorder: AuditRecorder,
    errorReporter: ErrorReporter
  ) {
    this.validator = validator;
    this.hasher = hasher;
    this.repository = repository;
    this.template = template;
    this.emailSender = emailSender;
    this.auditRecorder = auditRecorder;
    this.errorReporter = errorReporter;
  }

  async register(email: string, password: string): Promise<void> {
    const canonicalEmail = normalizeEmail(email);
    this.validator.validate(canonicalEmail, password);
    const passwordHash = await this.hasher.hash(password);
    // Build the welcome message before persisting so a template failure never leaves a partial registration.
    const message = this.template.create(canonicalEmail);
    await this.repository.save({ email: canonicalEmail, passwordHash });

    // Start each effect in its own async call so a synchronous throw cannot skip the other.
    const sideEffects = [
      { name: "email", run: () => this.emailSender.send(canonicalEmail, message) },
      { name: "audit", run: () => this.auditRecorder.audit(canonicalEmail) }
    ];

    const results = await Promise.allSettled(sideEffects.map(async effect => effect.run()));
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        const name = sideEffects[index]?.name ?? "unknown";
        this.errorReporter.report(`Side effect "${name}" failed for ${canonicalEmail}`, result.reason);
      }
    });
  }
}

class AlternateHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    return `alternate-demo-hash:${password.length}:${password.charCodeAt(0)}`;
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertLength(items: readonly unknown[], expected: number, message: string): void {
  assert(items.length === expected, `${message} (expected ${expected}, got ${items.length})`);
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

async function main(): Promise<void> {
  const validator = new ValidateCredentials();
  const template = new WelcomeEmailTemplate();
  const email = new ConsoleEmailSender();
  const audit = new ComposedAuditRecorder(new SimpleAuditFormatter(), new ConsoleAuditDestination());
  const repository = new InMemoryUserRepository();
  const reportedErrors: Array<{ context: string; error: unknown }> = [];
  const errorReporter: ErrorReporter = {
    report(context, error) {
      reportedErrors.push({ context, error });
    }
  };

  const service = new RegistrationService(
    validator,
    new HashPassword(),
    repository,
    template,
    email,
    audit,
    errorReporter
  );

  // 1. Happy path + canonical email identity across repository, email, and audit
  await service.register("  User@Example.COM ", "password123");
  assert(repository.has("user@example.com"), "Repository must store canonical email");
  assert(reportedErrors.length === 0, "No side-effect errors expected on happy path");

  // 2. Duplicate email (case/whitespace variant) rejected atomically by repository
  await assertRejects(() => service.register("USER@example.com", "password123"), "Already registered", "Duplicate email");

  // 3. Tightened email and password validation
  for (const badEmail of ["@", "a@", " @ ", "a b@c", "invalid-email"]) {
    await assertRejects(() => service.register(badEmail, "password123"), "Invalid email", `Weak email: ${badEmail}`);
  }
  for (const badPass of ["short", "        "]) {
    await assertRejects(() => service.register("valid@example.com", badPass), "Password too short", "Weak password");
  }

  // 4. Canonical email passed to every collaborator (no identity drift)
  const seenEmails: string[] = [];
  const canonicalService = new RegistrationService(
    validator,
    new AlternateHasher(),
    { save: async u => { seenEmails.push(`save:${u.email}`); } },
    { create: e => { seenEmails.push(`template:${e}`); return { subject: "S", body: "B" }; } },
    { send: async e => { seenEmails.push(`email:${e}`); } },
    { audit: async e => { seenEmails.push(`audit:${e}`); } },
    errorReporter
  );
  await canonicalService.register("  MixedCase@Example.COM ", "password123");
  assert(
    seenEmails.join(",") ===
      "template:mixedcase@example.com,save:mixedcase@example.com,email:mixedcase@example.com,audit:mixedcase@example.com",
    `Identity drifted across collaborators: ${seenEmails.join(",")}`
  );

  // 5. Template failure does NOT persist the user
  const partialRepo = new InMemoryUserRepository();
  const brokenTemplateService = new RegistrationService(
    validator,
    new HashPassword(),
    partialRepo,
    { create: () => { throw new Error("Template render failed"); } },
    email,
    audit,
    errorReporter
  );
  await assertRejects(
    () => brokenTemplateService.register("no-orphan@example.com", "password123"),
    "Template render failed",
    "Template failure"
  );
  assert(!partialRepo.has("no-orphan@example.com"), "User must not be persisted when template fails");

  // 6. Email & audit failures are surfaced via ErrorReporter (never swallowed with console.error)
  const failingSideEffectsService = new RegistrationService(
    validator,
    new HashPassword(),
    new InMemoryUserRepository(),
    template,
    { send: async () => { throw new Error("SMTP timeout"); } },
    { audit: async () => { throw new Error("Audit sink down"); } },
    errorReporter
  );
  await failingSideEffectsService.register("resilient@example.com", "password123");
  assertLength(reportedErrors, 2, "Both email and audit failures should be reported");
  assert(reportedErrors[0]!.context.includes("email"), "First error should identify email");
  assert(reportedErrors[1]!.context.includes("audit"), "Second error should identify audit");

  console.log("PASS");
}

await main();

export {};

/*
Expected output:
Email to user@example.com: Welcome! - Welcome aboard, user@example.com!
[AUDIT] <ISO-timestamp> user registered: user@example.com
PASS
*/
