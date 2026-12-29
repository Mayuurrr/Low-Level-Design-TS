/**
 * DESIGN PATTERN 7: BUILDER
 *
 * TASK: SQL SELECT Query Builder
 * Build a SELECT query step by step. Return the SQL string and its parameters
 * as an immutable Query. Each method except build() returns this for chaining.
 *
 * QueryBuilder:
 *   - select(...columns) appends columns. Use * when none are selected.
 *   - from(table) sets the required table. The last call wins.
 *   - where(column, operator, value) adds a condition. Join conditions with AND.
 *     Allow "=", ">" and "<" with string or number values.
 *   - orderBy(column, direction) sets ASC or DESC. The last call wins.
 *   - limit(n) sets the maximum row count. The last call wins.
 *   - build() returns { sql, params } and omits clauses that were never set.
 *
 * CONSTRAINTS
 * 1. Use ? for each WHERE value. Keep values in params in placeholder order.
 * 2. Validate table and column names against ^[A-Za-z_][A-Za-z0-9_]*$ as they
 *    arrive. Validate every column in select() before adding any of them.
 * 3. Reject non-integer limits and limits below 1. Reject build() without from().
 * 4. Throw a clear Error on failure and leave the builder unchanged.
 * 5. Allow reuse after build(). Earlier queries must stay unchanged. Protect
 *    both the query and its params at compile time and runtime.
 * 6. No libraries. Must compile under strict TypeScript.
 *
 * DEMO
 * - Print a full query and its parameters, then a minimal SELECT * query.
 * - Add a condition, build again and print the original query to show it is unchanged.
 * - Print the errors for a missing table, an invalid column and limit(0).
 */

// --- Implementation ---

interface Query {
  readonly sql: string;
  readonly params: ReadonlyArray<string | number>;
}

class QueryBuilder {
  private readonly columns: string[] = [];
  private table?: string;
  private readonly conditions: { clause: string; value: string | number }[] = [];
  private ordering?: string;
  private limitValue?: number;

  private validateIdentifier(name: string, type: "table" | "column"): void {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
      throw new Error(`Invalid ${type} name: ${name}`);
    }
  }

  select(...columns: string[]): this {
    for (const column of columns) this.validateIdentifier(column, "column");
    this.columns.push(...columns);
    return this;
  }

  from(table: string): this {
    this.validateIdentifier(table, "table");
    this.table = table;
    return this;
  }

  where(column: string, operator: "=" | ">" | "<", value: string | number): this {
    this.validateIdentifier(column, "column");
    if (operator !== "=" && operator !== ">" && operator !== "<") {
      throw new Error(`Invalid operator: ${operator}`);
    }
    this.conditions.push({ clause: `${column} ${operator} ?`, value });
    return this;
  }

  orderBy(column: string, direction: "ASC" | "DESC"): this {
    this.validateIdentifier(column, "column");
    if (direction !== "ASC" && direction !== "DESC") {
      throw new Error(`Invalid direction: ${direction}`);
    }
    this.ordering = `${column} ${direction}`;
    return this;
  }

  limit(n: number): this {
    if (!Number.isInteger(n) || n < 1) throw new Error(`Invalid limit: ${n}`);
    this.limitValue = n;
    return this;
  }

  build(): Query {
    if (!this.table) throw new Error("Table name is required");
    const columns = this.columns.length ? this.columns.join(", ") : "*";
    let sql = `SELECT ${columns} FROM ${this.table}`;
    if (this.conditions.length) sql += ` WHERE ${this.conditions.map(c => c.clause).join(" AND ")}`;
    if (this.ordering) sql += ` ORDER BY ${this.ordering}`;
    if (this.limitValue !== undefined) sql += ` LIMIT ${this.limitValue}`;
    const params = this.conditions.map(c => c.value);
    return Object.freeze({ sql, params: Object.freeze(params) });
  }
}

// --- Demo ---

const builder = new QueryBuilder().select("id", "name").from("users")
  .where("age", ">", 18).where("city", "=", "Bangalore")
  .orderBy("name", "ASC").limit(10);

const first = builder.build();
console.log(first.sql);
console.log("Params:", JSON.stringify(first.params));

console.log(new QueryBuilder().from("users").build().sql);

builder.where("age", "<", 60).build();
console.log("First after reuse:", first.sql, JSON.stringify(first.params));

function showError(action: () => void): void {
  try {
    action();
  } catch (error) {
    console.log(error instanceof Error ? error.message : String(error));
  }
}

showError(() => new QueryBuilder().build());
showError(() => builder.select("name; DROP TABLE users"));
showError(() => builder.limit(0));

/*
Expected output:
SELECT id, name FROM users WHERE age > ? AND city = ? ORDER BY name ASC LIMIT 10
Params: [18,"Bangalore"]
SELECT * FROM users
First after reuse: SELECT id, name FROM users WHERE age > ? AND city = ? ORDER BY name ASC LIMIT 10 [18,"Bangalore"]
Table name is required
Invalid column name: name; DROP TABLE users
Invalid limit: 0
*/
