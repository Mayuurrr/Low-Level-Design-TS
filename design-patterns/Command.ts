/**
 * DESIGN PATTERN 5: COMMAND
 *
 * TASK: Text Editor with Undo/Redo
 * Build a text editor supporting reversible commands, redo semantics, and a
 * rollback-safe macro command.
 *
 * Receiver (`TextDocument`):
 *   - get text(): string
 *   - insert(pos: number, str: string): void
 *   - remove(pos: number, len: number): string (returns the removed text)
 *   Validation (throw Error):
 *     - pos must be an integer in [0, text.length]
 *     - str must be non-empty
 *     - for remove, len must be an integer >= 1 and pos + len <= text.length
 *
 * Command interface:
 *   interface Command { execute(): void; undo(): void; }
 *
 * Commands:
 *   - InsertCommand(doc, pos, text)
 *   - DeleteCommand(doc, pos, len): remembers the removed text so undo() restores it
 *   - MacroCommand(commands: Command[]): execute() runs children in order; if child i
 *     throws, undo the children already executed (in reverse order), then rethrow the
 *     original error. If any rollback step throws, throw MacroRollbackError carrying
 *     the original error and rollbackErrors. undo() undoes children in reverse order.
 *     Empty macro is a no-op.
 *
 * Invoker (`Editor`):
 *   - constructor takes a TextDocument
 *   - execute(cmd: Command): void — if it throws, history is unchanged and the error
 *     propagates; on success, push to the undo stack and clear the redo stack.
 *   - undo(): boolean and redo(): boolean — return false (no throw) when empty.
 *   - Redo re-calls execute() on the same command object, so commands must work
 *     correctly when executed again after an undo.
 *
 * CONSTRAINTS
 * 1. Editor depends only on Command, not on any concrete command. Commands must not
 *    know about Editor.
 * 2. No if/switch on a command type anywhere.
 * 3. No libraries. Must compile under strict TypeScript.
 *
 * DEMO
 * - Start with "". Insert "Hello" at 0, insert " World" at 5 -> "Hello World".
 * - Delete 6 chars at 0 -> "World".
 * - undo() twice -> "Hello".
 * - redo() once -> "Hello World".
 * - Execute a new insert, then print redo() -> false.
 * - MacroCommand whose 2nd child is invalid: print error message, document text
 *   (unchanged), and undo() return value (proving the failed macro wasn't recorded).
 * - Normal failing macro preserves the original error reference; a failing rollback
 *   throws MacroRollbackError with the original error and rollbackErrors count.
 * - Catch and print an invalid position error directly.
 */

// --- Implementation ---

interface Command {
  execute(): void;
  undo(): void;
}

class TextDocument {
  private content: string = "";

  get text(): string {
    return this.content;
  }

  private validatePosition(pos: number): void {
    if (!Number.isInteger(pos) || pos < 0 || pos > this.content.length) {
      throw new Error("Invalid position");
    }
  }

  insert(pos: number, value: string): void {
    this.validatePosition(pos);

    if (value.length === 0) {
      throw new Error("Text cannot be empty");
    }

    this.content =
      this.content.slice(0, pos) +
      value +
      this.content.slice(pos);
  }

  remove(pos: number, len: number): string {
    this.validatePosition(pos);

    if (!Number.isInteger(len) || len < 1) {
      throw new Error("Invalid length");
    }

    if (pos + len > this.content.length) {
      throw new Error("Cannot remove beyond document length");
    }

    const removedText = this.content.slice(pos, pos + len);

    this.content =
      this.content.slice(0, pos) +
      this.content.slice(pos + len);

    return removedText;
  }
}

class InsertCommand implements Command {
  private document: TextDocument;
  private pos: number;
  private value: string;

  constructor(document: TextDocument, pos: number, value: string) {
    this.document = document;
    this.pos = pos;
    this.value = value;
  }

  execute(): void {
    this.document.insert(this.pos, this.value);
  }

  undo(): void {
    this.document.remove(this.pos, this.value.length);
  }
}

class DeleteCommand implements Command {
  private document: TextDocument;
  private pos: number;
  private len: number;
  // The same command can run twice and remove different text each time.
  private readonly deletions: string[] = [];

  constructor(document: TextDocument, pos: number, len: number) {
    this.document = document;
    this.pos = pos;
    this.len = len;
  }

  execute(): void {
    this.deletions.push(this.document.remove(this.pos, this.len));
  }

  undo(): void {
    const removedText = this.deletions.at(-1);
    if (removedText === undefined) throw new Error("No deletion to undo");

    this.document.insert(this.pos, removedText);
    this.deletions.pop();
  }
}

class MacroRollbackError extends Error {
  original: unknown;
  rollbackErrors: unknown[];

  constructor(original: unknown, rollbackErrors: unknown[]) {
    super("Macro execution failed and rollback was incomplete");
    this.name = "MacroRollbackError";
    this.original = original;
    this.rollbackErrors = rollbackErrors;
  }
}

class MacroCommand implements Command {
  private readonly commands: readonly Command[];

  constructor(commands: Command[]) {
    this.commands = [...commands];
  }

  execute(): void {
    const executedCommands: Command[] = [];

    try {
      for (const command of this.commands) {
        command.execute();
        executedCommands.push(command);
      }
    } catch (error) {
      const rollbackErrors: unknown[] = [];

      for (const command of executedCommands.reverse()) {
        try {
          command.undo();
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError);
        }
      }

      if (rollbackErrors.length > 0) {
        throw new MacroRollbackError(error, rollbackErrors);
      }

      throw error;
    }
  }

  undo(): void {
    for (const command of [...this.commands].reverse()) {
      command.undo();
    }
  }
}

class Editor {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];

  constructor(_document: TextDocument) {}

  execute(command: Command): void {
    command.execute();
    this.undoStack.push(command);
    this.redoStack = [];
  }

  undo(): boolean {
    // Move the command only after undo succeeds.
    const command = this.undoStack.at(-1);

    if (!command) return false;

    command.undo();

    this.undoStack.pop();
    this.redoStack.push(command);

    return true;
  }

  redo(): boolean {
    const command = this.redoStack.at(-1);

    if (!command) return false;

    command.execute();

    this.redoStack.pop();
    this.undoStack.push(command);

    return true;
  }
}

// --- Tests ---

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  assert(actual === expected, `${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
}

function main(): void {
  // Basic undo/redo demo
  const doc = new TextDocument();
  const editor = new Editor(doc);

  editor.execute(new InsertCommand(doc, 0, "Hello"));
  editor.execute(new InsertCommand(doc, 5, " World"));
  console.log(doc.text);
  assertEqual(doc.text, "Hello World", "Insert should build 'Hello World'");

  editor.execute(new DeleteCommand(doc, 0, 6));
  console.log(doc.text);
  assertEqual(doc.text, "World", "Delete should leave 'World'");

  assertEqual(editor.undo(), true, "First undo should succeed");
  assertEqual(editor.undo(), true, "Second undo should succeed");
  console.log(doc.text);
  assertEqual(doc.text, "Hello", "Two undos should leave 'Hello'");

  assertEqual(editor.redo(), true, "Redo should succeed");
  console.log(doc.text);
  assertEqual(doc.text, "Hello World", "Redo should restore 'Hello World'");

  // Redo stack clearing
  editor.execute(new InsertCommand(doc, doc.text.length, "!"));
  console.log(doc.text);
  const redoAfterNewInsert = editor.redo();
  console.log(redoAfterNewInsert);
  assertEqual(doc.text, "Hello World!", "New insert should append '!'");
  assertEqual(redoAfterNewInsert, false, "New command should clear redo stack");

  // Normal macro rollback
  const macroDoc = new TextDocument();
  const macroEditor = new Editor(macroDoc);
  const macro = new MacroCommand([
    new InsertCommand(macroDoc, 0, "Hello"),
    new DeleteCommand(macroDoc, 100, 5)
  ]);

  let macroThrew = false;
  try {
    macroEditor.execute(macro);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.log(msg);
    assert(msg === "Invalid position", "Invalid delete in macro should throw Invalid position");
    macroThrew = true;
  }
  assert(macroThrew, "Invalid macro should throw");
  console.log(JSON.stringify(macroDoc.text));
  const macroUndo = macroEditor.undo();
  console.log(macroUndo);
  assert(macroDoc.text === "", "Failed macro must roll back document text");
  assert(macroUndo === false, "Failed macro must not be pushed onto undo stack");

  // Normal failing macro: original error reference is preserved
  const normalDoc = new TextDocument();
  const normalEditor = new Editor(normalDoc);
  const originalError = new Error("Original macro error");
  const normalFailingCommand: Command = {
    execute() {
      throw originalError;
    },
    undo() {}
  };
  const normalMacro = new MacroCommand([
    new InsertCommand(normalDoc, 0, "Hello"),
    normalFailingCommand
  ]);

  let sameError = false;
  try {
    normalEditor.execute(normalMacro);
  } catch (error) {
    sameError = error === originalError;
    console.log(sameError);
    console.log(error instanceof Error ? error.message : String(error));
  }
  assert(sameError, "Clean rollback must rethrow the original error unchanged");
  assert(normalDoc.text === "", "Clean rollback must restore empty document");

  // MacroRollbackError demo: incomplete rollback is surfaced
  const rollbackDoc = new TextDocument();
  const rollbackEditor = new Editor(rollbackDoc);
  const rollbackOriginal = new Error("Original execution error");
  const undoFailingCommand: Command = {
    execute() {},
    undo() {
      throw new Error("Rollback undo failed");
    }
  };
  const executionFailingCommand: Command = {
    execute() {
      throw rollbackOriginal;
    },
    undo() {}
  };
  const rollbackMacro = new MacroCommand([
    new InsertCommand(rollbackDoc, 0, "Hello"),
    undoFailingCommand,
    executionFailingCommand
  ]);

  let gotRollbackError = false;
  try {
    rollbackEditor.execute(rollbackMacro);
  } catch (error) {
    console.log(error instanceof MacroRollbackError);
    if (error instanceof MacroRollbackError) {
      const origMsg = error.original instanceof Error ? error.original.message : String(error.original);
      console.log(origMsg);
      console.log(error.rollbackErrors.length);
      assert(error.original === rollbackOriginal, "MacroRollbackError must preserve original error");
      assert(error.rollbackErrors.length === 1, "Expected 1 rollback error");
      gotRollbackError = true;
    }
  }
  assert(gotRollbackError, "Incomplete rollback must throw MacroRollbackError");
  console.log(JSON.stringify(rollbackDoc.text));
  assert(rollbackDoc.text === "", "Best-effort rollback must still undo earlier steps");

  // Invalid position demo
  let invalidPosThrew = false;
  try {
    rollbackDoc.insert(-1, "Hello");
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.log(msg);
    assert(msg === "Invalid position", "Negative position should throw Invalid position");
    invalidPosThrew = true;
  }
  assert(invalidPosThrew, "insert(-1) should throw");

  // Extra edge checks: empty macro, nested macro, repeated undo/redo of DeleteCommand
  const edgeDoc = new TextDocument();
  const edgeEditor = new Editor(edgeDoc);
  edgeEditor.execute(new MacroCommand([]));
  assertEqual(edgeDoc.text, "", "Empty macro should be a no-op");
  const nested = new MacroCommand([
    new InsertCommand(edgeDoc, 0, "abcdef"),
    new MacroCommand([new DeleteCommand(edgeDoc, 1, 3)])
  ]);
  edgeEditor.execute(nested);
  assertEqual(edgeDoc.text, "aef", "Nested macro should yield 'aef'");
  assertEqual(edgeEditor.undo(), true, "Undo nested macro should succeed");
  assertEqual(edgeDoc.text, "", "Undo nested macro should restore ''");
  assertEqual(edgeEditor.redo(), true, "Redo nested macro should succeed");
  assertEqual(edgeDoc.text, "aef", "Redo nested macro should recapture and yield 'aef'");

  console.log("PASS");
}

main();

export {};

/*
Expected output:
Hello World
World
Hello
Hello World
Hello World!
false
Invalid position
""
false
true
Original macro error
true
Original execution error
1
""
Invalid position
PASS
*/
