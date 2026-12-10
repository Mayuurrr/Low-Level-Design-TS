/**
 * SOLID 2: OPEN/CLOSED PRINCIPLE (OCP)
 *
 * TASK
 * Refactor first (Phase 1), then extend when new requirements arrive (Phase 2).
 *
 * Starting code (violates OCP):
 *
 *   type Row = Record<string, string | number>;
 *
 *   class ReportExporter {
 *     export(rows: Row[], format: "csv" | "json"): string {
 *       if (format === "csv") {
 *         const headers = Object.keys(rows[0] ?? {});
 *         return [headers.join(","), ...rows.map(r => headers.map(h => String(r[h])).join(","))].join("\n");
 *       }
 *       if (format === "json") {
 *         return JSON.stringify(rows);
 *       }
 *       throw new Error("Unsupported format");
 *     }
 *   }
 *
 * PHASE 1: REFACTOR
 * 1. Define a contract for an exporter (the format-specific work only).
 * 2. Implement CsvExporter and JsonExporter by moving the existing logic. The CSV
 *    exporter must now quote values correctly (values containing a comma, a double
 *    quote or a newline), and that fix must live only in the CSV class.
 * 3. Write a ReportService.export(rows, format: string) that finds the right exporter
 *    by name. It contains no if/switch on the format. An unknown format throws a typed
 *    error (a small error class), not a plain Error.
 * 4. Choose how exporters are wired in: a registry with register(name, exporter), or a
 *    single composition root that lists them. Justify the choice and name the one place
 *    that changes when a format is added.
 * 5. Handle empty rows sensibly and say what you chose.
 *
 * PHASE 2: NEW REQUIREMENTS ARRIVE
 * Write this part after Phase 1 code, in its own block. You may not edit any Phase 1
 * code, except the single place you named in constraint 4.
 * 1. Markdown table format: a header row, a separator row (| --- | --- |), then the
 *    data rows. A | character inside a value must be escaped.
 * 2. Audit: every export, in any format, must be recorded as { format, rowCount } into
 *    an injected record(entry) callback. Achieve this without editing any exporter and
 *    without adding audit code to ReportService's format lookup.
 *
 * DEMO
 * - Export the same three rows (one containing both a comma and a double quote in a
 *   value) as CSV, JSON and Markdown.
 * - Show the audit entries recorded.
 * - Show an unknown format failing with your typed error.
 * - Openness test: register a hand-written fake exporter (an object literal) as a new
 *   format, and verify that ReportService returns its output. Print PASS/FAIL.
 *
 * SUBMIT: code (Phase 1, then Phase 2 below it), demo output, 1-2 lines on design
 * choices (the single place that changes when a format is added and why; plus one axis
 * of change you deliberately did not make extensible and why).
 */

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertThrows(fn: () => unknown, check: (err: unknown) => boolean, label: string): void {
  try {
    fn();
  } catch (err) {
    assert(check(err), `${label}: unexpected error ${String(err)}`);
    return;
  }
  throw new Error(`Assertion failed: expected "${label}" to throw`);
}

// ============================================================================
// PHASE 1: REFACTOR (Core Contract, JsonExporter, CsvExporter, ReportService)
// ============================================================================

type Row = Record<string, string | number>;

interface Exporter {
  export(rows: Row[]): string;
}

class UnsupportedFormatError extends Error {
  readonly format: string;

  constructor(format: string) {
    super(`Unsupported format: ${format}`);
    this.name = "UnsupportedFormatError";
    this.format = format;
  }
}

class JsonExporter implements Exporter {
  export(rows: Row[]): string {
    return JSON.stringify(rows);
  }
}

class CsvExporter implements Exporter {
  export(rows: Row[]): string {
    const firstRow = rows[0];
    if (!firstRow) return "";

    const headers = Object.keys(firstRow);
    if (headers.length === 0) return "";

    return [
      headers.map(h => this.escape(h)).join(","),
      ...rows.map(r => headers.map(h => this.escape(r[h] ?? "")).join(","))
    ].join("\n");
  }

  private escape(value: string | number): string {
    const str = String(value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }
}

class ReportService {
  private readonly formatMap = new Map<string, Exporter>();

  addExportFormat(format: string, exporter: Exporter): void {
    const key = format.trim().toLowerCase();
    if (!key) {
      throw new Error("Format name cannot be empty");
    }
    if (this.formatMap.has(key)) {
      throw new Error(`Format already exists: ${key}`);
    }
    this.formatMap.set(key, exporter);
  }

  export(rows: Row[], format: string): string {
    const key = format.trim().toLowerCase();
    const exporter = this.formatMap.get(key);
    if (!exporter) {
      throw new UnsupportedFormatError(format);
    }
    return exporter.export(rows);
  }
}

function runPhase1(): void {
  // Composition root (Phase 1): single place where initial exporters are registered.
  const service = new ReportService();
  service.addExportFormat("json", new JsonExporter());
  service.addExportFormat("csv", new CsvExporter());

  const jsonOutput = service.export([{ name: "Mayur", age: 25 }], "json");
  assert(jsonOutput === '[{"name":"Mayur","age":25}]', "Phase 1 JSON export should match");

  const csvOutput = service.export([{ name: "Mayur", note: 'Hi, "world"' }], "csv");
  assert(csvOutput === 'name,note\nMayur,"Hi, ""world"""', "Phase 1 CSV quoting should escape commas and quotes");

  assert(service.export([], "json") === "[]", "Empty rows JSON should be []");
  assert(service.export([], "csv") === "", "Empty rows CSV should be empty string");

  assertThrows(
    () => service.addExportFormat("csv", new CsvExporter()),
    err => err instanceof Error && err.message.includes("already exists"),
    "Phase 1 duplicate format"
  );
  assertThrows(
    () => service.export([], "xml"),
    err => err instanceof UnsupportedFormatError && err.format === "xml",
    "Phase 1 unknown format"
  );

  console.log("Phase 1 PASS");
}

// ============================================================================
// PHASE 2: EXTENSION WITHOUT EDITING PHASE 1 (MarkdownExporter + Audit Decorator)
// ============================================================================

// Structurally satisfied by Phase 1's ReportService without modifying ReportService.
interface Report {
  export(rows: Row[], format: string): string;
}

type AuditEntry = {
  readonly format: string;
  readonly rowCount: number;
};

class MarkdownExporter implements Exporter {
  export(rows: Row[]): string {
    const firstRow = rows[0];
    if (!firstRow) return "";

    const headers = Object.keys(firstRow);
    if (headers.length === 0) return "";

    const escape = (value: string | number): string =>
      String(value).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
    const separator = headers.map(() => "---").join(" | ");

    return [
      `| ${headers.map(escape).join(" | ")} |`,
      `| ${separator} |`,
      ...rows.map(r => `| ${headers.map(h => escape(r[h] ?? "")).join(" | ")} |`)
    ].join("\n");
  }
}

// Decorator: adds auditing around any Report without touching ReportService or exporters.
class AuditedReportService implements Report {
  private readonly service: Report;
  private readonly record: (entry: AuditEntry) => void;

  constructor(service: Report, record: (entry: AuditEntry) => void) {
    this.service = service;
    this.record = record;
  }

  export(rows: Row[], format: string): string {
    const result = this.service.export(rows, format);
    this.record({ format, rowCount: rows.length });
    return result;
  }
}

function runPhase2(): void {
  const auditEntries: AuditEntry[] = [];
  const record = (entry: AuditEntry): void => {
    auditEntries.push(entry);
  };

  // Composition root (Phase 2): the single place modified to wire in Markdown + auditing.
  const service = new ReportService();
  service.addExportFormat("json", new JsonExporter());
  service.addExportFormat("csv", new CsvExporter());
  service.addExportFormat("markdown", new MarkdownExporter());

  const auditedService = new AuditedReportService(service, record);

  const rows: Row[] = [
    { name: "Mayur", city: "Bangalore, India", message: 'Hello "World" | v1' },
    { name: "Pooja", city: "Mumbai", message: "Hello" },
    { name: "Manasa", city: "Chennai", message: "Welcome" }
  ];

  const csvOut = auditedService.export(rows, "csv");
  const jsonOut = auditedService.export(rows, "json");
  const mdOut = auditedService.export(rows, "markdown");

  console.log(csvOut);
  console.log(jsonOut);
  console.log(mdOut);
  console.log("Audit entries:", auditEntries);

  assert(
    csvOut.includes('"Bangalore, India"') && csvOut.includes('"Hello ""World"" | v1"'),
    "CSV should quote commas and double quotes"
  );
  assert(JSON.parse(jsonOut).length === 3, "JSON should serialize all 3 rows");
  assert(mdOut.includes("| --- | --- | --- |"), "Markdown should include separator row");
  assert(mdOut.includes('Hello "World" \\| v1'), "Markdown should escape pipe characters");
  assert(auditedService.export([], "markdown") === "", "Empty rows Markdown should be empty string");

  // Unknown format throws UnsupportedFormatError and must NOT emit an audit entry
  const auditCountBeforeFailure = auditEntries.length;
  assertThrows(
    () => auditedService.export(rows, "xml"),
    err => err instanceof UnsupportedFormatError && err.format === "xml",
    "Phase 2 unknown format"
  );
  assert(auditEntries.length === auditCountBeforeFailure, "Failed export must not be audited");

  // Openness test: register a hand-written fake exporter (object literal)
  const testService = new ReportService();
  const fakeExporter: Exporter = {
    export(inputRows: Row[]): string {
      return `Fake export: ${inputRows.length}`;
    }
  };
  testService.addExportFormat("fake", fakeExporter);

  const auditedTestService = new AuditedReportService(testService, record);
  const fakeResult = auditedTestService.export(rows, "fake");
  assert(fakeResult === "Fake export: 3", "Openness test: ReportService should return fake exporter output");
  assert(
    auditEntries.length === 5 && auditEntries[4]?.format === "fake" && auditEntries[4]?.rowCount === 3,
    "Fake export should be audited too"
  );

  console.log("Phase 2 PASS");
}

function main(): void {
  runPhase1();
  runPhase2();
}

main();

export {};

/*
Expected output:
Phase 1 PASS
name,city,message
Mayur,"Bangalore, India","Hello ""World"" | v1"
Pooja,Mumbai,Hello
Manasa,Chennai,Welcome
[{"name":"Mayur","city":"Bangalore, India","message":"Hello \"World\" | v1"},{"name":"Pooja","city":"Mumbai","message":"Hello"},{"name":"Manasa","city":"Chennai","message":"Welcome"}]
| name | city | message |
| --- | --- | --- |
| Mayur | Bangalore, India | Hello "World" \| v1 |
| Pooja | Mumbai | Hello |
| Manasa | Chennai | Welcome |
Audit entries: [
  { format: 'csv', rowCount: 3 },
  { format: 'json', rowCount: 3 },
  { format: 'markdown', rowCount: 3 }
]
Phase 2 PASS
*/
