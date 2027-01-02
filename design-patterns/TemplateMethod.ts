/**
 * DESIGN PATTERN 11: TEMPLATE METHOD
 *
 * TASK: User Import Pipeline (15 minutes)
 * Write the workflow once in UserImporter. Let the CSV and JSON importers
 * supply only the steps that differ.
 *
 * Types:
 *   type User = { name: string; email: string };
 *   type ImportReport = { saved: number; skipped: number; failed: number };
 *   interface UserStore { save(user: User): void; }
 *
 * Base class:
 *   - Pass a UserStore to the abstract UserImporter constructor.
 *   - importUsers(raw: string): ImportReport runs the steps in this order:
 *       1. Call the abstract parse(raw: string): unknown[] once.
 *       2. For each record, validate and trim it, call transform(user),
 *          check for a duplicate email, then try to save the user.
 *       3. Call afterImport(report) once and return the report.
 *   - A valid record is an object with string name and email fields.
 *     After trimming both, name must be non-empty and email must contain @.
 *   - By default, transform(user: User): User returns the user unchanged
 *     and afterImport(report: ImportReport): void does nothing.
 *
 * Subclasses:
 *   - CsvUserImporter requires the exact header name,email. Handle CRLF
 *     and ignore blank data lines. No quoted fields. A data row with
 *     anything other than two fields is an invalid record.
 *     Its afterImport prints "CSV import: <saved> saved".
 *   - JsonUserImporter requires a JSON array. Its transform lowercases
 *     the email address.
 *
 * CONSTRAINTS
 * 1. Count invalid records and duplicates as skipped. An email is a duplicate
 *    only if it was saved successfully in this call, after transformation.
 * 2. If save throws, count one failure and continue. A later row can retry
 *    that email. Start each call with fresh counts and a fresh set of emails.
 * 3. On a parse error, save nothing, skip afterImport and throw an Error with
 *    "Invalid CSV header", "Invalid JSON" or "JSON must be an array".
 * 4. Subclasses must not override importUsers. No if/switch on format.
 * 5. No libraries. Must compile under strict TypeScript.
 *
 * DEMO (use the same order and print the reports)
 * - CSV "name,email\nAsha,asha@x.com\n,bad@x.com\nRavi,ravi@x.com\nAsha2,asha@x.com"
 *   prints the hook message first, then 2 saved, 2 skipped, 0 failed.
 * - JSON [{"name":"Meena","email":"MEENA@X.COM"},
 *         {"name":"M2","email":"meena@x.com"},{"name":5}]
 *   gives 1 saved, 2 skipped, 0 failed. Print the saved email in lowercase.
 * - Print the errors for a bad CSV header and for JSON that is not an array.
 * - Import the same JSON user twice in one call. If only the first save
 *   throws, expect 1 saved, 0 skipped, 1 failed.
 * - Explain your design choices in one or two lines.
 */
