/**
 * CLI for the Brain skills registry.
 *
 *   brain skill list [--tag T] [--kind instructions|playbook] [--json]
 *   brain skill search <query...>
 *   brain skill show <id>
 *   brain skill run <id> [--var k=v]... [--execute] [--json]
 *   brain skill add <path> [--id ID] [--dir DIR] [--overwrite]
 *   brain skill learn <name> --description TEXT --trace <file.json> [--dir DIR]
 *   brain skill validate [id]
 *   brain skill dirs
 *
 * Global option: --skills-dir <dir> (extra scan dir, repeatable).
 */
export interface SkillsCliIO {
    out: (text: string) => void;
    err: (text: string) => void;
    cwd?: string;
    env?: NodeJS.ProcessEnv;
    /** Scan built-in playbooks. Default true. */
    includeBuiltin?: boolean;
    /** Scan global (~/.config/brain/skills, ~/.config/opencode/skills). Default true. */
    includeGlobal?: boolean;
    /** Override the home directory (tests). */
    homeDir?: string;
}
export declare function runSkillsCli(argv: string[], io?: SkillsCliIO): Promise<number>;
