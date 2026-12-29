/**
 * DESIGN PATTERN 3: FACTORY
 *
 * TASK: Report Exporter Factory
 * Build an exporter system where a registry-based factory creates the right exporter
 * from a format string.
 *
 * Interface:
 *   type Row = Record<string, string | number>;
 *   interface Exporter { export(rows: Row[]): string; }
 *
 * Exporters (column order comes from the keys of the first row):
 *   - JsonExporter:     compact JSON.stringify(rows). Empty rows gives "[]".
 *   - CsvExporter:      header line of keys + comma-separated rows; quote values
 *                       containing ",", '"', or newline (inner '"' becomes '""').
 *                       Empty rows gives "".
 *   - MarkdownExporter: | a | b | header, | --- | --- | separator, | x | y | rows.
 *                       Empty rows gives "".
 *   For CSV and Markdown, missing keys in later rows become empty cells. Join rows
 *   with "\n" and no trailing newline.
 *
 * Factory (ExporterFactory):
 *   - register(format: string, creator: () => Exporter): void
 *   - create(format: string): Exporter
 *
 * CONSTRAINTS
 * 1. No if/switch on the format string inside create(). Use a lookup.
 * 2. ExporterFactory must not import or mention any concrete exporter; register
 *    defaults outside via registerDefaults(factory).
 * 3. Exporters must not know about the factory.
 * 4. Format names are matched case-insensitively and trimmed (" CSV " -> "csv").
 *    Register defaults as "json", "csv", "md".
 * 5. Plain TypeScript, no libraries. Must compile under strict TypeScript.
 *
 * FAILURE BEHAVIOUR
 * - Unknown format (including empty/blank): throw UnknownFormatError (extends Error)
 *   with message: Unknown format "<input>". Supported: <sorted comma-separated list>
 * - Registering a format that already exists (after normalising): throw Error and
 *   leave the existing registration untouched.
 *
 * DESIGN NOTE
 * - A registry-based factory maps each format to its creator function, so the factory
 *   depends only on Exporter. Object.create(null) avoids prototype-key collisions like
 *   "__proto__" and "constructor", while registerDefaults() keeps registration outside.
 */

// --- Implementation ---

type Row = Record<string, string | number>;

// Follow the first row's column order and leave missing cells empty.
function rowValues(row: Row, columns: string[]): (string | number)[] {
  return columns.map(column => {
    if (!Object.hasOwn(row, column)) return "";
    return row[column] ?? "";
  });
}

interface Exporter {
  export(rows: Row[]): string;
}

class JsonExporter implements Exporter {
  export(rows: Row[]): string {
    return JSON.stringify(rows);
  }
}

class CsvExporter implements Exporter {
  export(rows: Row[]): string {
    const keys = Object.keys(rows[0] ?? {});
    if (keys.length === 0) return "";

    const escape = (cell: string | number): string => {
      const value = String(cell);
      return /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
    };

    return [
      keys.map(escape).join(","),
      ...rows.map(row => rowValues(row, keys).map(escape).join(","))
    ].join("\n");
  }
}

class MarkdownExporter implements Exporter {
  export(rows: Row[]): string {
    const keys = Object.keys(rows[0] ?? {});
    if (keys.length === 0) return "";

    const escape = (cell: string | number): string =>
      String(cell).replace(/\|/g, "\\|").replace(/\r\n?|\n/g, "<br>");

    return [
      `| ${keys.map(escape).join(" | ")} |`,
      `| ${keys.map(() => "---").join(" | ")} |`,
      ...rows.map(row => `| ${rowValues(row, keys).map(escape).join(" | ")} |`)
    ].join("\n");
  }
}

class UnknownFormatError extends Error {
  constructor(format: string, supported: string[]) {
    super(`Unknown format "${format}". Supported: ${[...supported].sort().join(", ")}`);
    this.name = "UnknownFormatError";
  }
}

type Creator = () => Exporter;

class ExporterFactory {
  private readonly registry = Object.create(null) as Record<string, Creator>;

  register(format: string, creator: Creator): void {
    const key = format.trim().toLowerCase();

    if (!key) throw new Error("Format cannot be blank");
    if (this.registry[key]) throw new Error(`Format "${format}" already registered`);

    this.registry[key] = creator;
  }

  create(format: string): Exporter {
    const key = format.trim().toLowerCase();
    const creator = this.registry[key];

    if (!creator) {
      throw new UnknownFormatError(format, Object.keys(this.registry));
    }

    return creator();
  }
}

function registerDefaults(factory: ExporterFactory): void {
  factory.register("json", () => new JsonExporter());
  factory.register("csv", () => new CsvExporter());
  factory.register("md", () => new MarkdownExporter());
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function main(): void {
  const factory = new ExporterFactory();
  registerDefaults(factory);

  const rows: Row[] = [
    { name: "Mayur", city: "Blr, KA", age: 99 },
    { name: "Pooja", city: "Blr", age: 98 }
  ];

  const jsonOut = factory.create("json").export(rows);
  const csvOut = factory.create(" CSV ").export(rows);
  const mdOut = factory.create("md").export(rows);

  console.log(jsonOut);
  console.log(csvOut);
  console.log(mdOut);

  assert(
    jsonOut === '[{"name":"Mayur","city":"Blr, KA","age":99},{"name":"Pooja","city":"Blr","age":98}]',
    "JSON output should match"
  );
  assert(
    csvOut === 'name,city,age\nMayur,"Blr, KA",99\nPooja,Blr,98',
    "CSV output should quote commas"
  );
  assert(
    mdOut === "| name | city | age |\n| --- | --- | --- |\n| Mayur | Blr, KA | 99 |\n| Pooja | Blr | 98 |",
    "Markdown output should match"
  );

  // Unknown format error (narrowed, verified instanceof UnknownFormatError)
  let xmlCaught = false;
  try {
    factory.create("xml");
  } catch (error: unknown) {
    if (error instanceof Error) {
      console.log(error.message);
      console.log("Is UnknownFormatError:", error instanceof UnknownFormatError);
      assert(
        error instanceof UnknownFormatError &&
          error.message === 'Unknown format "xml". Supported: csv, json, md',
        "Unknown format should throw UnknownFormatError with sorted list"
      );
      xmlCaught = true;
    } else {
      throw error;
    }
  }
  assert(xmlCaught, "xml format should throw");

  // Duplicate registration error (NOT UnknownFormatError; keeps existing registration)
  let dupCaught = false;
  try {
    factory.register(" CSV ", () => new JsonExporter());
  } catch (error: unknown) {
    if (error instanceof Error) {
      console.log(error.message);
      console.log("Is UnknownFormatError:", error instanceof UnknownFormatError);
      assert(
        !(error instanceof UnknownFormatError) &&
          error.message === 'Format " CSV " already registered',
        "Duplicate format should throw plain Error"
      );
      dupCaught = true;
    } else {
      throw error;
    }
  }
  assert(dupCaught, "Duplicate CSV registration should throw");
  assert(
    factory.create("csv") instanceof CsvExporter,
    "Existing csv registration must stay untouched after duplicate error"
  );

  // Edge cases: empty rows, 0 value preserved, missing keys become empty cells
  assert(factory.create("json").export([]) === "[]", "Empty JSON rows should be []");
  assert(factory.create("csv").export([]) === "", "Empty CSV rows should be empty string");
  assert(factory.create("md").export([]) === "", "Empty Markdown rows should be empty string");
  const edgeRows: Row[] = [{ a: 'hi "x"\ny', b: 0 }, { a: "ok" }];
  assert(
    factory.create("csv").export(edgeRows) === 'a,b\n"hi ""x""\ny",0\nok,',
    "CSV should escape quotes/newlines, keep 0, and leave missing cells empty"
  );
  assert(
    factory.create("md").export(edgeRows) === '| a | b |\n| --- | --- |\n| hi "x"<br>y | 0 |\n| ok |  |',
    "Markdown should keep 0 and leave missing cells empty"
  );

  // Blank and prototype-property keys all throw UnknownFormatError
  for (const badFormat of ["", "   ", "__proto__", "constructor"]) {
    let threw = false;
    try {
      factory.create(badFormat);
    } catch (error: unknown) {
      assert(error instanceof UnknownFormatError, `Expected UnknownFormatError for "${badFormat}"`);
      threw = true;
    }
    assert(threw, `Format "${badFormat}" should throw`);
  }

  console.log("PASS");
}

main();

export {};

/*
Expected output:
[{"name":"Mayur","city":"Blr, KA","age":99},{"name":"Pooja","city":"Blr","age":98}]
name,city,age
Mayur,"Blr, KA",99
Pooja,Blr,98
| name | city | age |
| --- | --- | --- |
| Mayur | Blr, KA | 99 |
| Pooja | Blr | 98 |
Unknown format "xml". Supported: csv, json, md
Is UnknownFormatError: true
Format " CSV " already registered
Is UnknownFormatError: false
PASS
*/
