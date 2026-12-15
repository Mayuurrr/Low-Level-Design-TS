/**
 * SOLID 4: INTERFACE SEGREGATION PRINCIPLE (ISP)
 *
 * TASK
 * Split user repository operations into small, client-focused role interfaces so
 * read-only caches and narrow consumers never depend on write/delete methods they
 * do not use:
 *   - Roles: UserLookup, UserListing, UserWriter, UserDeleter.
 *   - CachedUserReader implements only UserLookup and UserListing.
 *   - InMemoryUserRepository implements UserLookup, UserListing, UserWriter, UserDeleter.
 *   - Client functions declare only the exact role (or intersection like
 *     UserLookup & UserWriter) they actually need.
 *
 * DEMO
 * - Exercise showProfile (UserLookup), countUsers (UserListing), registerUser (UserWriter),
 *   registerIfNew (UserLookup & UserWriter), and removeUser (UserDeleter).
 * - Pass a 1-method object-literal fake matching UserLookup without touching unrelated roles.
 * - Prove at compile time (@ts-expect-error) that CachedUserReader cannot be passed to registerUser.
 */

type User = {
  readonly id: string;
  readonly name: string;
};

interface UserLookup {
  findById(id: string): User | undefined;
}

interface UserListing {
  findAll(): User[];
}

interface UserWriter {
  save(user: User): void;
}

interface UserDeleter {
  delete(id: string): void;
}

function cloneUser(user: User): User {
  return { ...user };
}

class CachedUserReader implements UserLookup, UserListing {
  private readonly data: User[];

  constructor(data: readonly User[]) {
    this.data = data.map(cloneUser);
  }

  findById(id: string): User | undefined {
    const user = this.data.find(u => u.id === id);
    return user ? cloneUser(user) : undefined;
  }

  findAll(): User[] {
    return this.data.map(cloneUser);
  }
}

class InMemoryUserRepository implements UserLookup, UserListing, UserWriter, UserDeleter {
  private readonly data: User[];

  constructor(data: readonly User[]) {
    this.data = data.map(cloneUser);
  }

  findById(id: string): User | undefined {
    const user = this.data.find(u => u.id === id);
    return user ? cloneUser(user) : undefined;
  }

  findAll(): User[] {
    return this.data.map(cloneUser);
  }

  save(user: User): void {
    if (!user.id.trim()) throw new Error("User id cannot be empty");
    if (!user.name.trim()) throw new Error("User name cannot be empty");
    if (this.data.find(u => u.id === user.id)) {
      throw new Error("User already exists");
    }
    this.data.push(cloneUser(user));
  }

  delete(id: string): void {
    const index = this.data.findIndex(u => u.id === id);
    if (index !== -1) this.data.splice(index, 1);
  }
}

function showProfile(repo: UserLookup, id: string): string {
  return repo.findById(id)?.name ?? "Unknown";
}

function countUsers(repo: UserListing): number {
  return repo.findAll().length;
}

function registerUser(repo: UserWriter, user: User): void {
  repo.save(user);
}

function registerIfNew(repo: UserLookup & UserWriter, user: User): void {
  if (repo.findById(user.id)) return;
  repo.save(user);
}

function removeUser(repo: UserDeleter, id: string): void {
  repo.delete(id);
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertThrows(fn: () => unknown, messageIncludes: string, label: string): void {
  try {
    fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    assert(msg.includes(messageIncludes), `${label}: expected "${messageIncludes}", got "${msg}"`);
    return;
  }
  throw new Error(`Assertion failed: expected "${label}" to throw`);
}

function main(): void {
  const userInMemory = new InMemoryUserRepository([]);
  const userInCache = new CachedUserReader([
    { id: "18", name: "Mayur" },
    { id: "93", name: "Koroju" }
  ]);

  registerUser(userInMemory, { id: "18", name: "Mayur" });
  registerUser(userInMemory, { id: "25", name: "Pooja" });

  // Existing id is skipped by registerIfNew; new id is saved
  registerIfNew(userInMemory, { id: "18", name: "Mayur" });
  registerIfNew(userInMemory, { id: "30", name: "Rahul" });

  console.log(showProfile(userInMemory, "18"));
  console.log(countUsers(userInMemory));
  console.log(showProfile(userInCache, "18"));
  console.log(countUsers(userInCache));
  console.log(showProfile(userInMemory, "30"));
  console.log(countUsers(userInMemory));

  assert(showProfile(userInMemory, "18") === "Mayur", "showProfile should find Mayur");
  assert(showProfile(userInMemory, "999") === "Unknown", "Unknown id should return Unknown");
  assert(countUsers(userInMemory) === 3, "In-memory repo should have 3 users");
  assert(showProfile(userInCache, "18") === "Mayur", "Cache should find Mayur");
  assert(countUsers(userInCache) === 2, "Cache should have 2 users");
  assert(showProfile(userInMemory, "30") === "Rahul", "registerIfNew should save Rahul");

  // Duplicate and blank validations
  assertThrows(() => registerUser(userInMemory, { id: "18", name: "Dup" }), "already exists", "Duplicate user");
  assertThrows(() => registerUser(userInMemory, { id: " ", name: "NoId" }), "id cannot be empty", "Empty id");
  assertThrows(() => registerUser(userInMemory, { id: "40", name: "  " }), "name cannot be empty", "Empty name");

  // UserDeleter role
  removeUser(userInMemory, "25");
  assert(countUsers(userInMemory) === 2, "Count should drop to 2 after delete");
  assert(showProfile(userInMemory, "25") === "Unknown", "Deleted user should not be found");

  // 1-method structural fake satisfying UserLookup without implementing listing/writing/deleting
  const fakeUserRepo: UserLookup = {
    findById(id: string): User {
      return { id, name: "Test User" };
    }
  };
  const fakeProfile = showProfile(fakeUserRepo, "18");
  console.log(fakeProfile);
  assert(fakeProfile === "Test User", "1-method UserLookup fake should satisfy showProfile");

  // Returned user copies cannot mutate internal repository state
  const copy = userInCache.findById("18") as { id: string; name: string };
  copy.name = "Tampered";
  assert(showProfile(userInCache, "18") === "Mayur", "External mutation must not affect CachedUserReader");

  if (false) {
    // @ts-expect-error CachedUserReader does not implement UserWriter
    registerUser(userInCache, { id: "93", name: "Koroju" });
  }

  console.log("PASS");
}

main();

export {};

/*
Expected output:
Mayur
3
Mayur
2
Rahul
3
Test User
PASS
*/
