/**
 * DESIGN PATTERN 8: SINGLETON
 *
 * TASK: Lazy Async Database Singleton (15 minutes)
 * Connect only when the first caller asks for the database. All successful
 * callers share the same Database instance until reset().
 *
 * Database:
 *   - configure(connector) sets or replaces the connector before connecting.
 *     Throw if a connection is in progress or an instance already exists.
 *   - getInstance() returns a Promise<Database>. Reject if not configured.
 *   - query(sql) returns "conn <id>: <sql>".
 *   - reset() clears the instance, connection and connector for tests.
 *     Assume nobody calls it during a connection attempt.
 *
 * CONSTRAINTS
 * 1. Use a private constructor and keep all shared state in static members.
 * 2. Concurrent callers share one attempt. Call the connector only once.
 * 3. If the connector throws or rejects, reject all waiters with the same
 *    error. Keep the connector so the next call can try again.
 * 4. getInstance() must never throw synchronously.
 * 5. No libraries. Must compile under strict TypeScript.
 *
 * DEMO
 * - Use a delayed fake connector and count calls. Compare three concurrent
 *   results, run a query and try changing the connector.
 * - Reset and try connecting without configuration.
 * - Let two callers share a failure, then retry and print the call count.
 */

// --- Implementation ---

interface Connection {
  id: number;
}

type Connector = () => Promise<Connection>;

class Database {
  private static instance?: Database;
  private static connector?: Connector;
  private static pending?: Promise<Database>;
  private static connection?: Connection;

  private constructor() { }

  static configure(connector: Connector): void {
    if (this.instance) throw new Error("Database already initialized");
    if (this.pending) throw new Error("Connection in progress");
    this.connector = connector;
  }

  static async getInstance(): Promise<Database> {
    if (this.instance) return this.instance;
    if (this.pending) return this.pending;
    if (!this.connector) throw new Error("Database not configured");

    // Save the attempt before the connector runs so other callers can join it.
    this.pending = Promise.resolve()
      .then(this.connector)
      .then((connection) => {
        this.connection = connection;
        this.instance = new Database();
        return this.instance;
      })
      .finally(() => {
        this.pending = undefined;
      });

    return this.pending;
  }

  query(sql: string): string {
    if (!Database.connection) throw new Error("Database not connected");
    return `conn ${Database.connection.id}: ${sql}`;
  }

  static reset(): void {
    this.instance = undefined;
    this.connector = undefined;
    this.pending = undefined;
    this.connection = undefined;
  }
}

// --- Demo ---

async function demo(): Promise<void> {
  let count = 0;

  const connector: Connector = async () => {
    count++;
    await new Promise(resolve => setTimeout(resolve, 500));
    return { id: 101 };
  };

  Database.configure(connector);

  const [db1, db2, db3] = await Promise.all([
    Database.getInstance(),
    Database.getInstance(),
    Database.getInstance()
  ]);

  console.log("Same instance:", db1 === db2 && db2 === db3, "Calls:", count);
  console.log(db1.query("SELECT * FROM users"));

  try {
    Database.configure(connector);
  } catch (error) {
    if (error instanceof Error) console.log(error.message);
  }

  Database.reset();

  try {
    await Database.getInstance();
  } catch (error) {
    if (error instanceof Error) console.log(error.message);
  }

  let attempts = 0;

  const failingConnector: Connector = async () => {
    attempts++;
    await new Promise(resolve => setTimeout(resolve, 500));
    if (attempts === 1) throw new Error("Connection failed");
    return { id: 102 };
  };

  Database.configure(failingConnector);

  const results = await Promise.allSettled([
    Database.getInstance(),
    Database.getInstance()
  ]);

  for (const result of results) {
    if (result.status === "rejected" && result.reason instanceof Error) {
      console.log(result.reason.message, "Calls:", attempts);
    }
  }

  const db = await Database.getInstance();
  console.log(db.query("SELECT 1"), "Calls:", attempts);
}

demo().catch(console.error);

/*
Expected output:
Same instance: true Calls: 1
conn 101: SELECT * FROM users
Database already initialized
Database not configured
Connection failed Calls: 1
Connection failed Calls: 1
conn 102: SELECT 1 Calls: 2
*/
