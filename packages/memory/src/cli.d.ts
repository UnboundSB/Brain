/**
 * CLI for the Brain memory graph.
 *
 *   brain memory context
 *   brain memory add task "Wire up memory tools" --body "..." --focus
 *   brain memory update <id> --status blocked
 *   brain memory focus <id>
 *   brain memory complete <id> --note "done because..."
 *   brain memory link <from> <to> --rel depends_on
 *   brain memory search "whisper"
 *   brain memory tree
 *
 * Global option: --memory <file> (or env BRAIN_MEMORY_FILE).
 */
export interface MemoryCliIO {
    out: (text: string) => void;
    err: (text: string) => void;
    cwd?: string;
}
export declare function runMemoryCli(argv: string[], io?: MemoryCliIO): Promise<number>;
