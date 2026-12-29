/**
 * SOLID 3: LISKOV SUBSTITUTION PRINCIPLE (LSP)
 *
 * TASK
 * Diagnose LSP violations in a naive FileStore inheritance hierarchy (Phase 1), then
 * redesign the contracts and verify substitutability with shared contract tests (Phase 2).
 *
 * PHASE 1: DIAGNOSING VIOLATIONS
 * Inspect a naive FileStore hierarchy where three subclasses break base promises:
 *   1. ReadOnlyFileStore throws on write() and delete() (new failure modes).
 *   2. QuotaFileStore rejects writes after 3 files (strengthened precondition /
 *      undocumented error).
 *   3. TrimmingFileStore trims whitespace before storing (weakened postcondition).
 *
 * PHASE 2: CONTRACT SPLIT & CONTRACT TESTS
 *   1. Split capabilities into focused interfaces: Readable, Writable, Deletable,
 *      Listable, and FileStore (all four).
 *   2. Document the exact FileStore contract (including allowed StorageWriteError
 *      failures, name validation, exact-content preservation, and insertion order).
 *   3. Implement MemoryFileStore, LoggingFileStore (decorator), QuotaFileStore (decorator),
 *      ReadOnlyFileStore (Readable & Listable only), and WriteOnlyFileStore (Writable only).
 *   4. Write a shared contractTests suite (plus quotaTests) proving all valid FileStore
 *      implementations pass while intentionally broken implementations are caught.
 */

// --- Phase 1: Diagnosing Violations in a Naive Inheritance Hierarchy ---

function runPhase1(): void {
  /**
   * Manages file operations and storage.
   *
   * Preconditions:
   * - File name must not be empty.
   *
   * Postconditions:
   * - read() returns the exact content of an existing file.
   * - write() creates a new file if it doesn't exist.
   * - write() overwrites content if the file already exists.
   * - delete() removes the file if it exists.
   * - list() returns all existing file names.
   *
   * Errors:
   * - read() throws an error if the file doesn't exist.
   * - write() does not throw for valid inputs.
   * - delete() does not throw if the file doesn't exist.
   */
  class FileStore {
    protected files = new Map<string, string>();

    read(name: string): string {
      const content = this.files.get(name);
      if (content === undefined) throw new Error("Not found");
      return content;
    }

    write(name: string, content: string): void {
      this.files.set(name, content);
    }

    delete(name: string): void {
      this.files.delete(name);
    }

    list(): string[] {
      return [...this.files.keys()];
    }
  }

  /**
   * Provides read-only access to stored files (violates FileStore's write/delete promises).
   *
   * Preconditions:
   * - File must exist to read.
   *
   * Postconditions:
   * - read() returns the stored file content.
   * - list() returns all existing file names.
   * - write() does not modify any files.
   * - delete() does not remove any files.
   *
   * Errors:
   * - read() throws an error if the file doesn't exist.
   * - write() throws an error because the store is read-only.
   * - delete() throws an error because the store is read-only.
   */
  class ReadOnlyFileStore extends FileStore {
    override write(): void {
      throw new Error("Read-only");
    }

    override delete(): void {
      throw new Error("Read-only");
    }
  }

  /**
   * Stores a maximum of three unique files (violates FileStore's unbounded write promise).
   *
   * Preconditions:
   * - File name must not be empty.
   *
   * Postconditions:
   * - read() returns the exact stored content.
   * - write() creates a new file if fewer than three files exist.
   * - write() overwrites existing files even when the quota is full.
   * - delete() removes the file if it exists.
   * - list() returns all existing file names.
   *
   * Errors:
   * - read() throws an error if the file doesn't exist.
   * - write() throws an error when adding a fourth unique file.
   */
  class QuotaFileStore extends FileStore {
    override write(name: string, content: string): void {
      if (!this.files.has(name) && this.files.size >= 3) {
        throw new Error("Quota exceeded");
      }
      super.write(name, content);
    }
  }

  /**
   * Trims leading and trailing whitespace before storing content (violates FileStore's
   * exact-content postcondition).
   *
   * Preconditions:
   * - File name must not be empty.
   *
   * Postconditions:
   * - write() stores content.trim() instead of the exact input string.
   * - read() returns the trimmed content.
   *
   * Errors:
   * - read() throws an error if the file doesn't exist.
   */
  class TrimmingFileStore extends FileStore {
    override write(name: string, content: string): void {
      super.write(name, content.trim());
    }
  }

  function backup(source: FileStore, destination: FileStore): void {
    for (const name of source.list()) {
      destination.write(name, source.read(name));
    }
  }

  function contractTests(make: () => FileStore): string[] {
    const failures: string[] = [];
    const store = make();

    try {
      store.write("a", "  Hello  ");
      if (store.read("a") !== "  Hello  ") failures.push("Read after write");
    } catch {
      failures.push("Read after write");
    }

    try {
      store.write("b", "Hello");
      store.write("b", "World");
      if (store.read("b") !== "World") failures.push("Overwrite");
    } catch {
      failures.push("Overwrite");
    }

    try {
      store.write("c", "Test");
      store.delete("c");
      if (store.list().includes("c")) failures.push("Delete");
    } catch {
      failures.push("Delete");
    }

    try {
      store.delete("missing");
    } catch {
      failures.push("Delete missing file");
    }

    try {
      store.write("d", "1");
      store.write("e", "2");
      store.write("f", "3");
      store.write("g", "4");
      if (store.read("g") !== "4") failures.push("More than three files");
    } catch {
      failures.push("More than three files");
    }

    return failures;
  }

  const stores = [
    ["FileStore", () => new FileStore(), true],
    ["ReadOnlyFileStore", () => new ReadOnlyFileStore(), false],
    ["QuotaFileStore", () => new QuotaFileStore(), false],
    ["TrimmingFileStore", () => new TrimmingFileStore(), false]
  ] as const;

  for (const [name, make, shouldPass] of stores) {
    const failures = contractTests(make);
    console.log(name, "Failed checks:", failures);
    if (shouldPass) {
      assert(failures.length === 0, `${name} should pass all base contract checks`);
    } else {
      assert(failures.length > 0, `${name} is expected to fail the broken FileStore contract`);
    }
  }

  const src = new FileStore();
  src.write("note.txt", "hello");
  let backupThrew = false;
  try {
    backup(src, new ReadOnlyFileStore());
  } catch {
    backupThrew = true;
  }
  assert(backupThrew, "backup() into ReadOnlyFileStore blows up at runtime");

  console.log("Phase 1 PASS");
}

// --- Phase 2: Contract Split, Honest Errors & Shared Contract Tests ---

class FileNotFoundError extends Error {
  constructor(name: string) {
    super(`File not found: ${name}`);
    this.name = "FileNotFoundError";
  }
}

class InvalidFileNameError extends Error {
  constructor() {
    super("File name cannot be empty or whitespace");
    this.name = "InvalidFileNameError";
  }
}

class StorageWriteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageWriteError";
  }
}

class StorageFullError extends StorageWriteError {
  constructor() {
    super("Storage is full");
    this.name = "StorageFullError";
  }
}

class StorageUnavailableError extends StorageWriteError {
  constructor() {
    super("Storage is unavailable");
    this.name = "StorageUnavailableError";
  }
}

function validateName(name: string): void {
  if (!name.trim()) throw new InvalidFileNameError();
}

interface Readable {
  read(name: string): string;
}

interface Writable {
  write(name: string, content: string): void;
}

interface Deletable {
  delete(name: string): void;
}

interface Listable {
  list(): string[];
}

/**
 * FileStore contract:
 * - Names must contain at least one non-whitespace character.
 * - Names are stored exactly as provided.
 * - At least two different files must be supported.
 * - read() throws FileNotFoundError for missing files.
 * - write() creates or overwrites files with exact content.
 * - Additional writes may fail with StorageWriteError.
 * - An additional write either succeeds or throws StorageWriteError. Either way, every
 *   earlier file is still there with its exact content.
 * - A failed write must not change existing data.
 * - Deleting a missing file does nothing.
 * - list() returns names in insertion order.
 * - Overwriting a file does not change its position in the list.
 */
interface FileStore extends Readable, Writable, Deletable, Listable {}

class MemoryFileStore implements FileStore {
  #files = new Map<string, string>();

  read(name: string): string {
    validateName(name);

    const content = this.#files.get(name);
    if (content === undefined) throw new FileNotFoundError(name);

    return content;
  }

  write(name: string, content: string): void {
    validateName(name);
    this.#files.set(name, content);
  }

  delete(name: string): void {
    validateName(name);
    this.#files.delete(name);
  }

  list(): string[] {
    return [...this.#files.keys()];
  }
}

class LoggingFileStore implements FileStore {
  #store: FileStore;
  #logs: string[] = [];

  constructor(store: FileStore) {
    this.#store = store;
  }

  #addLog(message: string): void {
    this.#logs.push(message);
    if (this.#logs.length > 100) this.#logs.shift();
  }

  read(name: string): string {
    const content = this.#store.read(name);
    this.#addLog(`Read: ${JSON.stringify(name)}`);
    return content;
  }

  write(name: string, content: string): void {
    this.#store.write(name, content);
    this.#addLog(`Write: ${JSON.stringify(name)}`);
  }

  delete(name: string): void {
    this.#store.delete(name);
    this.#addLog(`Delete: ${JSON.stringify(name)}`);
  }

  list(): string[] {
    const names = this.#store.list();
    this.#addLog("List");
    return names;
  }

  getLogs(): readonly string[] {
    return [...this.#logs];
  }
}

class QuotaFileStore implements FileStore {
  #store: FileStore;
  #maxFiles: number;

  constructor(store: FileStore, maxFiles = 3) {
    if (!Number.isInteger(maxFiles) || maxFiles < 2) {
      throw new Error("Capacity must be at least two files");
    }

    this.#store = store;
    this.#maxFiles = maxFiles;
  }

  read(name: string): string {
    return this.#store.read(name);
  }

  write(name: string, content: string): void {
    validateName(name);

    const names = this.#store.list();

    // Replacing a file uses its existing slot, even at full capacity.
    if (names.length >= this.#maxFiles && !names.includes(name)) {
      throw new StorageFullError();
    }

    this.#store.write(name, content);
  }

  delete(name: string): void {
    this.#store.delete(name);
  }

  list(): string[] {
    return this.#store.list();
  }
}

class ReadOnlyFileStore implements Readable, Listable {
  #store: Readable & Listable;

  constructor(store: Readable & Listable) {
    this.#store = store;
  }

  read(name: string): string {
    return this.#store.read(name);
  }

  list(): string[] {
    return this.#store.list();
  }
}

class WriteOnlyFileStore implements Writable {
  #store: Writable;

  constructor(store: Writable) {
    this.#store = store;
  }

  write(name: string, content: string): void {
    this.#store.write(name, content);
  }
}

// Backup stops on the first failed write. Already copied files are not rolled back.
function backup(source: Readable & Listable, destination: Writable): void {
  for (const name of source.list()) {
    destination.write(name, source.read(name));
  }
}

function writeCleanedFile(store: Writable, name: string, content: string): void {
  store.write(name, content.trim());
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function expectError(
  action: () => void,
  isExpected: (error: unknown) => boolean,
  message: string
): void {
  let didThrow = false;
  let thrown: unknown;

  try {
    action();
  } catch (error) {
    didThrow = true;
    thrown = error;
  }

  if (!didThrow) throw new Error(`${message}: expected an error`);

  if (!isExpected(thrown)) {
    throw new Error(`${message}: ${errorMessage(thrown)}`);
  }
}

function contractTests(
  make: () => FileStore,
  minimumCapacity = 2
): string[] {
  const failures: string[] = [];

  const check = (name: string, test: (store: FileStore) => void): void => {
    try {
      test(make());
    } catch (error) {
      failures.push(`${name}: ${errorMessage(error)}`);
    }
  };

  check("Exact content", store => {
    const cases: [string, string][] = [
      ["content.txt", "  Hello World  "],
      ["content.txt", ""],
      ["content.txt", "12345678901234567890"],
      ["content.txt", "こんにちは café"]
    ];

    for (const [name, content] of cases) {
      store.write(name, content);
      assert(store.read(name) === content, "Content was changed");
    }
  });

  check("Overwrite", store => {
    store.write("first.txt", "Hello");
    store.write("second.txt", "World");
    store.write("first.txt", "Updated");

    assert(store.read("first.txt") === "Updated", "Overwrite failed");

    assert(
      JSON.stringify(store.list()) === JSON.stringify(["first.txt", "second.txt"]),
      "Overwrite changed insertion order"
    );
  });

  check("Preserves file names and order", store => {
    store.write("z.Report.TXT", "one");
    store.write("a.Another.txt", "two");

    assert(
      JSON.stringify(store.list()) ===
      JSON.stringify(["z.Report.TXT", "a.Another.txt"]),
      "File names or order changed"
    );
  });

  check("Delete removes file", store => {
    store.write("delete.txt", "Hello");
    store.delete("delete.txt");

    assert(!store.list().includes("delete.txt"), "File still exists");

    expectError(
      () => store.read("delete.txt"),
      error => error instanceof FileNotFoundError,
      "Deleted file"
    );
  });

  check("Delete missing file", store => {
    store.delete("missing.txt");
  });

  check("Read missing file", store => {
    expectError(
      () => store.read("missing.txt"),
      error => error instanceof FileNotFoundError,
      "Missing file"
    );
  });

  check("Empty names are rejected", store => {
    expectError(
      () => store.write("", "Hello"),
      error => error instanceof InvalidFileNameError,
      "Empty name"
    );

    expectError(
      () => store.write("   ", "Hello"),
      error => error instanceof InvalidFileNameError,
      "Whitespace name"
    );
  });

  check("Guaranteed capacity", store => {
    for (let i = 0; i < minimumCapacity; i++) {
      const name = `file-${i}.txt`;
      const content = `value-${i}`;

      store.write(name, content);

      assert(
        store.read(name) === content,
        `File ${name} was not stored correctly`
      );
    }
  });

  check("Large content", store => {
    const big = "x".repeat(100_000);
    store.write("big.txt", big);
    assert(store.read("big.txt") === big, "Large content was changed");
  });

  check("Extra write is all-or-nothing", store => {
    const expected = new Map<string, string>();
    for (let i = 0; i < minimumCapacity; i++) expected.set(`file-${i}.txt`, `value-${i}`);
    for (const [name, content] of expected) store.write(name, content);

    let failed = false;
    try {
      store.write("extra.txt", "extra");
    } catch (error) {
      assert(error instanceof StorageWriteError, "An extra write may only fail with StorageWriteError");
      failed = true;
    }

    for (const [name, content] of expected) {
      assert(store.read(name) === content, `${name} was lost or changed by the extra write`);
    }
    if (failed) {
      assert(JSON.stringify(store.list()) === JSON.stringify([...expected.keys()]), "Failed write changed file list");
      expectError(() => store.read("extra.txt"), error => error instanceof FileNotFoundError, "Failed write persisted");
    } else {
      assert(store.read("extra.txt") === "extra", "The extra write succeeded but was not stored");
    }
  });

  return failures;
}

function quotaTests(
  make: () => FileStore,
  capacity: number
): string[] {
  const failures: string[] = [];

  try {
    const store = make();

    for (let i = 0; i < capacity; i++) {
      const name = `quota-${i}.txt`;
      const content = `value-${i}`;

      store.write(name, content);
      assert(store.read(name) === content, `Failed to store ${name}`);
    }

    const existingFiles = store.list();

    expectError(
      () => store.write("extra.txt", "Extra"),
      error => error instanceof StorageFullError,
      "Full storage"
    );

    assert(
      JSON.stringify(store.list()) === JSON.stringify(existingFiles),
      "Failed write changed stored files"
    );

    store.write("quota-0.txt", "Updated");

    assert(
      store.read("quota-0.txt") === "Updated",
      "Overwrite failed at capacity"
    );

    store.delete("quota-0.txt");
    store.write("extra.txt", "Extra");

    assert(
      store.read("extra.txt") === "Extra",
      "Deleting a file did not free capacity"
    );
  } catch (error) {
    failures.push(`Quota behaviour: ${errorMessage(error)}`);
  }

  return failures;
}

// Broken implementations to verify that contractTests catches violations.

class TrimmingBrokenStore extends MemoryFileStore {
  override write(name: string, content: string): void {
    super.write(name, content.trim());
  }
}

class TruncatingBrokenStore extends MemoryFileStore {
  override write(name: string, content: string): void {
    super.write(name, content.slice(0, 5));
  }
}

class LowercaseBrokenStore extends MemoryFileStore {
  override write(name: string, content: string): void {
    super.write(name.toLowerCase(), content);
  }
}

class SortedListBrokenStore extends MemoryFileStore {
  override list(): string[] {
    return super.list().sort();
  }
}

class NeverOverwriteStore extends MemoryFileStore {
  override write(name: string, content: string): void {
    if (this.list().includes(name)) return;
    super.write(name, content);
  }
}

class LargeContentTruncatingStore extends MemoryFileStore {
  // Looks fine for short test strings, silently cuts anything over 1000 characters.
  override write(name: string, content: string): void {
    super.write(name, content.length > 1000 ? content.slice(0, 1000) : content);
  }
}

class SilentEvictionStore implements FileStore {
  // Holds two files. A third write "succeeds" but quietly deletes the oldest file.
  readonly #inner = new MemoryFileStore();

  read(name: string): string {
    return this.#inner.read(name);
  }

  write(name: string, content: string): void {
    this.#inner.write(name, content);
    const names = this.#inner.list();
    const oldest = names[0];
    if (names.length > 2 && oldest !== undefined) this.#inner.delete(oldest);
  }

  delete(name: string): void {
    this.#inner.delete(name);
  }

  list(): string[] {
    return this.#inner.list();
  }
}

class BlankNameAcceptedStore implements FileStore {
  #files = new Map<string, string>();

  read(name: string): string {
    const content = this.#files.get(name);
    if (content === undefined) throw new FileNotFoundError(name);
    return content;
  }

  write(name: string, content: string): void {
    this.#files.set(name, content);
  }

  delete(name: string): void {
    this.#files.delete(name);
  }

  list(): string[] {
    return [...this.#files.keys()];
  }
}

class SilentDropQuota implements FileStore {
  #store: FileStore;
  #maxFiles: number;

  constructor(store: FileStore, maxFiles: number) {
    this.#store = store;
    this.#maxFiles = maxFiles;
  }

  read(name: string): string {
    return this.#store.read(name);
  }

  write(name: string, content: string): void {
    const names = this.#store.list();

    if (!names.includes(name) && names.length >= this.#maxFiles) {
      return;
    }

    this.#store.write(name, content);
  }

  delete(name: string): void {
    this.#store.delete(name);
  }

  list(): string[] {
    return this.#store.list();
  }
}

function runPhase2(): void {
  const stores: Array<[string, () => FileStore, number]> = [
    ["MemoryFileStore", () => new MemoryFileStore(), 2],
    ["LoggingFileStore", () => new LoggingFileStore(new MemoryFileStore()), 2],
    ["QuotaFileStore", () => new QuotaFileStore(new MemoryFileStore(), 3), 3]
  ];

  for (const [name, make, capacity] of stores) {
    const failures = contractTests(make, capacity);
    console.log(name, "Contract failures:", failures);
    assert(failures.length === 0, `${name} had unexpected contract failures: ${failures.join("; ")}`);

    if (name === "QuotaFileStore") {
      const qFailures = quotaTests(make, capacity);
      console.log(name, "Quota failures:", qFailures);
      assert(qFailures.length === 0, `${name} had unexpected quota failures: ${qFailures.join("; ")}`);
    }
  }

  const loggedStore = new LoggingFileStore(new MemoryFileStore());
  loggedStore.write("log.txt", "ok");
  assert(loggedStore.read("log.txt") === "ok", "LoggingFileStore should return exact content");
  assert(loggedStore.getLogs().length === 2, "LoggingFileStore should record write and read");

  assert(new StorageUnavailableError() instanceof StorageWriteError, "StorageUnavailableError must extend StorageWriteError");

  const brokenStores: Array<[string, () => FileStore, string]> = [
    ["TrimmingBrokenStore", () => new TrimmingBrokenStore(), "Exact content"],
    ["TruncatingBrokenStore", () => new TruncatingBrokenStore(), "Exact content"],
    ["LowercaseBrokenStore", () => new LowercaseBrokenStore(), "Preserves file names and order"],
    ["SortedListBrokenStore", () => new SortedListBrokenStore(), "Preserves file names and order"],
    ["NeverOverwriteStore", () => new NeverOverwriteStore(), "Overwrite"],
    ["BlankNameAcceptedStore", () => new BlankNameAcceptedStore(), "Empty names are rejected"],
    ["LargeContentTruncatingStore", () => new LargeContentTruncatingStore(), "Large content"],
    ["SilentEvictionStore", () => new SilentEvictionStore(), "Extra write is all-or-nothing"]
  ];

  for (const [name, make, expectedFailure] of brokenStores) {
    const failures = contractTests(make);
    console.log(name, "Failed checks:", failures);
    assert(
      failures.some(failure => failure.startsWith(expectedFailure)),
      `${name} was not caught by the contract tests`
    );
  }

  const silentQuotaFailures = quotaTests(
    () => new SilentDropQuota(new MemoryFileStore(), 3),
    3
  );
  console.log("SilentDropQuota failures:", silentQuotaFailures);
  assert(silentQuotaFailures.length > 0, "SilentDropQuota was not caught");

  const sourceData = new MemoryFileStore();
  sourceData.write("a.txt", "Hello");
  sourceData.write("b.txt", "World");
  sourceData.write("c.txt", "Third file");

  const source = new ReadOnlyFileStore(sourceData);
  const limitedDestination = new QuotaFileStore(new MemoryFileStore(), 2);

  let backupError: unknown;
  try {
    backup(source, limitedDestination);
  } catch (error) {
    backupError = error;
    console.log("Backup stopped:", errorMessage(error));
  }
  assert(backupError instanceof StorageFullError, "Backup should stop with StorageFullError");
  assert(
    JSON.stringify(limitedDestination.list()) === JSON.stringify(["a.txt", "b.txt"]),
    "Backup should have copied the first two files before stopping"
  );
  console.log("Files copied:", limitedDestination.list());

  if (false) {
    // @ts-expect-error ReadOnlyFileStore does not implement Writable
    backup(source, source);
  }

  const writeTarget = new MemoryFileStore();
  const writeOnly = new WriteOnlyFileStore(writeTarget);
  writeCleanedFile(writeOnly, "clean.txt", "  Clean me  ");
  console.log("Cleaned content:", writeTarget.read("clean.txt"));
  assert(writeTarget.read("clean.txt") === "Clean me", "writeCleanedFile should trim before writing");

  console.log("Phase 2 PASS");
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function main(): void {
  runPhase1();
  runPhase2();
  console.log("PASS");
}

main();

export {};

/*
Expected output:
FileStore Failed checks: []
ReadOnlyFileStore Failed checks: [
  'Read after write',
  'Overwrite',
  'Delete',
  'Delete missing file',
  'More than three files'
]
QuotaFileStore Failed checks: [ 'More than three files' ]
TrimmingFileStore Failed checks: [ 'Read after write' ]
Phase 1 PASS
MemoryFileStore Contract failures: []
LoggingFileStore Contract failures: []
QuotaFileStore Contract failures: []
QuotaFileStore Quota failures: []
TrimmingBrokenStore Failed checks: [ 'Exact content: Content was changed' ]
TruncatingBrokenStore Failed checks: [
  'Exact content: Content was changed',
  'Overwrite: Overwrite failed',
  'Guaranteed capacity: File file-0.txt was not stored correctly',
  'Large content: Large content was changed',
  'Extra write is all-or-nothing: file-0.txt was lost or changed by the extra write'
]
LowercaseBrokenStore Failed checks: [ 'Preserves file names and order: File names or order changed' ]
SortedListBrokenStore Failed checks: [ 'Preserves file names and order: File names or order changed' ]
NeverOverwriteStore Failed checks: [ 'Exact content: Content was changed', 'Overwrite: Overwrite failed' ]
BlankNameAcceptedStore Failed checks: [ 'Empty names are rejected: Empty name: expected an error' ]
LargeContentTruncatingStore Failed checks: [ 'Large content: Large content was changed' ]
SilentEvictionStore Failed checks: [ 'Extra write is all-or-nothing: File not found: file-0.txt' ]
SilentDropQuota failures: [ 'Quota behaviour: Full storage: expected an error' ]
Backup stopped: Storage is full
Files copied: [ 'a.txt', 'b.txt' ]
Cleaned content: Clean me
Phase 2 PASS
PASS
*/
