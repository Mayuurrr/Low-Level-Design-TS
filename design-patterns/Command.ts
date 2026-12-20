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
 *     original error. undo() undoes children in reverse order. Empty macro is a no-op.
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
 * - Catch and print an invalid position error directly.
 */

// --- Implementation ---

// TODO: Implement TextDocument, Command, InsertCommand, DeleteCommand, MacroCommand, Editor.

// --- Tests ---

// TODO: Add demo and assertions.

export {};
