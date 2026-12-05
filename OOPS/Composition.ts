const LEVELS = ["DEBUG", "INFO", "WARN", "ERROR"] as const;
type Level = typeof LEVELS[number];

interface Formatter {
  format(level: Level, message: string): string;
}

class PlainTextFormatter implements Formatter {
  format(level: Level, message: string): string {
    return `[${level}] ${message.trim().replace(/[\r\n]/g, "\\n")}`;
  }
}

class JsonFormatter implements Formatter {
  format(level: Level, message: string): string {
    return JSON.stringify({ level, message: message.trim() });
  }
}

interface Destination {
  write(log: string): Promise<void>;
}

class ConsoleDestination implements Destination {
  async write(log: string): Promise<void> {
    console.log(log);
  }
}

class MemoryDestination implements Destination {
  private memoryArray: string[] = [];

  async write(log: string): Promise<void> {
    this.memoryArray.push(log);
  }

  getLines(): readonly string[] {
    return [...this.memoryArray];
  }
}

class Logger {
  private readonly formatter: Formatter;
  private readonly destination: Destination;
  private readonly minLevel: Level;

  constructor(formatter: Formatter, destination: Destination, minLevel: Level) {
    if (!LEVELS.includes(minLevel))
      throw new Error("Invalid minimum log level");

    this.formatter = formatter;
    this.destination = destination;
    this.minLevel = minLevel;
  }

  async log(level: Level, message: string): Promise<void> {
    if (!LEVELS.includes(level))
      throw new Error("Invalid log level");

    if (LEVELS.indexOf(level) < LEVELS.indexOf(this.minLevel)) return;

    const formattedLog = this.formatter.format(level, message);

    try {
      await this.destination.write(formattedLog);
    } catch {}
  }
}

async function main() {
  const plainConsole = new Logger(new PlainTextFormatter(), new ConsoleDestination(), "DEBUG");
  await plainConsole.log("INFO", "Application started");
  await plainConsole.log("ERROR", "Disk full");

  const plainMemory = new MemoryDestination();
  const plainMemoryLogger = new Logger(new PlainTextFormatter(), plainMemory, "DEBUG");
  await plainMemoryLogger.log("INFO", "Application started");
  await plainMemoryLogger.log("ERROR", "Disk full");
  console.log("Plain Memory:", plainMemory.getLines());

  const jsonConsole = new Logger(new JsonFormatter(), new ConsoleDestination(), "DEBUG");
  await jsonConsole.log("INFO", "Application started");
  await jsonConsole.log("ERROR", "Disk full");

  const jsonMemory = new MemoryDestination();
  const jsonMemoryLogger = new Logger(new JsonFormatter(), jsonMemory, "DEBUG");
  await jsonMemoryLogger.log("INFO", "Application started");
  await jsonMemoryLogger.log("ERROR", "Disk full");
  console.log("JSON Memory:", jsonMemory.getLines());

  const errorMemory = new MemoryDestination();
  const errorLogger = new Logger(new PlainTextFormatter(), errorMemory, "ERROR");
  await errorLogger.log("DEBUG", "Debug message");
  await errorLogger.log("INFO", "Info message");
  console.log("ERROR minimum:", errorMemory.getLines());

  const logs: string[] = [];

  const fakeDestination: Destination = {
    write: async (log) => { logs.push(log); }
  };

  const testLogger = new Logger(new PlainTextFormatter(), fakeDestination, "INFO");
  await testLogger.log("DEBUG", "Debug message");
  await testLogger.log("INFO", "Application started");
  await testLogger.log("ERROR", "Disk full");

  console.log(
    JSON.stringify(logs) === JSON.stringify([
      "[INFO] Application started",
      "[ERROR] Disk full"
    ]) ? "PASS" : "FAIL"
  );
}

main();