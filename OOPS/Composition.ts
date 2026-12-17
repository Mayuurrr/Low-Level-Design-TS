/**
 * OOPS 5: COMPOSITION VS INHERITANCE
 *
 * TASK
 * Build a small logging system. A log call has a level and a message. Three things vary
 * INDEPENDENTLY of each other:
 * - Format: PlainTextFormatter produces `[ERROR] disk full`.
 *           JsonFormatter produces `{"level":"ERROR","message":"disk full"}`.
 * - Destination: ConsoleDestination prints the line.
 *                MemoryDestination stores lines in an array (stand-in for a file).
 * - Minimum level: the logger drops anything below a configured level.
 *                  Levels in order: DEBUG < INFO < ERROR.
 *
 * CONSTRAINTS
 * 1. Logger is ONE concrete class, built from a formatter, a destination and a minimum
 *    level, all passed through the constructor. No subclass of Logger exists, and there
 *    must be no class named like JsonConsoleLogger.
 * 2. Formatter and Destination are contracts with at least two implementations each.
 *    Logger mentions no concrete one and uses no instanceof.
 * 3. The collaborators inside Logger are private readonly and NOT exposed.
 * 4. Every combination (2 formats x 2 destinations) must work using only those four classes.
 * 5. Test by composition: give Logger a hand-written FAKE destination (an object literal,
 *    not MemoryDestination) and verify exactly which lines it sent, without capturing console.
 * 6. Validate level input so a bad level can't get through.
 *
 * DEMO
 * - All four format x destination combinations, each logging one INFO and one ERROR.
 * - A logger with minimum level ERROR receiving a DEBUG and an INFO, showing both dropped.
 * - The fake-destination check from constraint 5, printing PASS/FAIL.
 *
 * SUBMIT: code, demo output, 1-2 lines on design choices (how many classes an
 * inheritance-based design would need and why; AND one case where you would still
 * choose inheritance).
 *
 * (The WARN level was added later, in the refactor round.)
 */

// --- Implementation ---

const LEVELS = ["DEBUG", "INFO", "WARN", "ERROR"] as const;
type Level = typeof LEVELS[number];

const LEVEL_SEVERITY: Readonly<Record<Level, number>> = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3
};

function assertValidLevel(level: Level): void {
  if (!(level in LEVEL_SEVERITY)) {
    throw new Error(`Invalid log level: ${String(level)}`);
  }
}

function escapeControlChars(text: string): string {
  return text.replace(/[\x00-\x1f\x7f]/g, char => {
    switch (char) {
      case "\n": return "\\n";
      case "\r": return "\\r";
      case "\t": return "\\t";
      default: return `\\x${char.charCodeAt(0).toString(16).padStart(2, "0")}`;
    }
  });
}

interface Formatter {
  format(level: Level, message: string): string;
}

class PlainTextFormatter implements Formatter {
  format(level: Level, message: string): string {
    return `[${level}] ${escapeControlChars(message.trim())}`;
  }
}

class JsonFormatter implements Formatter {
  format(level: Level, message: string): string {
    return JSON.stringify({ level, message });
  }
}

interface Destination {
  write(log: string): Promise<void>;
  flush(): Promise<void>;
  close(): Promise<void>;
}

interface ErrorReporter {
  report(context: string, error: unknown): void;
}

class RethrowingErrorReporter implements ErrorReporter {
  report(context: string, error: unknown): void {
    const err = error instanceof Error ? error : new Error(String(error));
    throw new Error(`${context}: ${err.message}`);
  }
}

class ConsoleDestination implements Destination {
  private closed = false;

  async write(log: string): Promise<void> {
    if (this.closed) throw new Error("Destination is closed");
    console.log(log);
  }

  async flush(): Promise<void> {}

  async close(): Promise<void> {
    this.closed = true;
  }
}

class MemoryDestination implements Destination {
  private readonly memoryArray: string[] = [];
  private closed = false;

  async write(log: string): Promise<void> {
    if (this.closed) throw new Error("Destination is closed");
    this.memoryArray.push(log);
  }

  async flush(): Promise<void> {}

  async close(): Promise<void> {
    this.closed = true;
  }

  getLines(): readonly string[] {
    return [...this.memoryArray];
  }
}

class Logger {
  private readonly formatter: Formatter;
  private readonly destination: Destination;
  private readonly minLevel: Level;
  private readonly errorReporter: ErrorReporter;

  constructor(
    formatter: Formatter,
    destination: Destination,
    minLevel: Level,
    errorReporter: ErrorReporter = new RethrowingErrorReporter()
  ) {
    assertValidLevel(minLevel);
    this.formatter = formatter;
    this.destination = destination;
    this.minLevel = minLevel;
    this.errorReporter = errorReporter;
  }

  async log(level: Level, message: string): Promise<void> {
    assertValidLevel(level);
    if (LEVEL_SEVERITY[level] < LEVEL_SEVERITY[this.minLevel]) return;

    const formattedLog = this.formatter.format(level, message);
    try {
      await this.destination.write(formattedLog);
    } catch (error) {
      this.errorReporter.report(`Failed to write log "${formattedLog}"`, error);
    }
  }

  async flush(): Promise<void> {
    await this.destination.flush();
  }

  async close(): Promise<void> {
    await this.destination.flush();
    await this.destination.close();
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertLength(items: readonly unknown[], expected: number, message: string): void {
  assert(items.length === expected, `${message} (expected ${expected}, got ${items.length})`);
}

async function main(): Promise<void> {
  // Severity ordering invariant
  assert(
    LEVEL_SEVERITY.DEBUG < LEVEL_SEVERITY.INFO &&
      LEVEL_SEVERITY.INFO < LEVEL_SEVERITY.WARN &&
      LEVEL_SEVERITY.WARN < LEVEL_SEVERITY.ERROR,
    "Level severities must be strictly ordered"
  );

  // Plain text memory logging
  const plainMemory = new MemoryDestination();
  const plainLogger = new Logger(new PlainTextFormatter(), plainMemory, "DEBUG");
  await plainLogger.log("INFO", "Application started");
  await plainLogger.log("ERROR", "Disk full");
  console.log("Plain Memory:", plainMemory.getLines());
  assert(
    JSON.stringify(plainMemory.getLines()) ===
      JSON.stringify(["[INFO] Application started", "[ERROR] Disk full"]),
    "Plain memory logs should match"
  );

  // Control characters escaped in PlainTextFormatter
  const escapedMemory = new MemoryDestination();
  const escapedLogger = new Logger(new PlainTextFormatter(), escapedMemory, "DEBUG");
  await escapedLogger.log("WARN", "line1\nline2\tbell\x07\x1b[31mred");
  const escapedLine = escapedMemory.getLines()[0]!;
  assert(!/[\x00-\x1f\x7f]/.test(escapedLine), "Formatted plain log must not contain raw control characters");
  assert(escapedLine === "[WARN] line1\\nline2\\tbell\\x07\\x1b[31mred", `Unexpected escaped output: ${escapedLine}`);

  // JsonFormatter preserves caller whitespace verbatim
  const jsonMemory = new MemoryDestination();
  const jsonLogger = new Logger(new JsonFormatter(), jsonMemory, "DEBUG");
  await jsonLogger.log("INFO", "  spaced message  ");
  console.log("JSON Memory:", jsonMemory.getLines());
  assert(
    jsonMemory.getLines()[0] === '{"level":"INFO","message":"  spaced message  "}',
    "JsonFormatter must not trim caller message"
  );

  // Minimum level filtering
  const filteredMemory = new MemoryDestination();
  const errorLogger = new Logger(new PlainTextFormatter(), filteredMemory, "ERROR");
  await errorLogger.log("DEBUG", "Debug message");
  await errorLogger.log("INFO", "Info message");
  await errorLogger.log("ERROR", "Critical error");
  assert(
    JSON.stringify(filteredMemory.getLines()) === JSON.stringify(["[ERROR] Critical error"]),
    "Only ERROR logs should pass when minLevel is ERROR"
  );

  // Failure path is reported via ErrorReporter instead of silently dropped
  const reportedErrors: Array<{ context: string; error: unknown }> = [];
  const failingDestination: Destination = {
    async write() { throw new Error("Disk disconnected"); },
    async flush() {},
    async close() {}
  };
  const reporter: ErrorReporter = {
    report(context, error) { reportedErrors.push({ context, error }); }
  };
  const resilientLogger = new Logger(new PlainTextFormatter(), failingDestination, "INFO", reporter);
  await resilientLogger.log("ERROR", "Write will fail");
  assertLength(reportedErrors, 1, "Failed destination write must be reported");
  assert(
    reportedErrors[0]!.error instanceof Error && reportedErrors[0]!.error.message === "Disk disconnected",
    "ErrorReporter should receive the original write error"
  );

  // Lifecycle: writing after close() fails visibly
  const closableMemory = new MemoryDestination();
  const lifecycleLogger = new Logger(new PlainTextFormatter(), closableMemory, "INFO", reporter);
  await lifecycleLogger.close();
  await lifecycleLogger.log("INFO", "After close");
  assertLength(reportedErrors, 2, "Writing after close() must report an error");

  console.log("PASS");
}

await main();

export {};

/*
Expected output:
Plain Memory: [ '[INFO] Application started', '[ERROR] Disk full' ]
JSON Memory: [ '{"level":"INFO","message":"  spaced message  "}' ]
PASS
*/
