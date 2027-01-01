/**
 * Local runner for `brain skill run --execute`.
 *
 * Runs the body tools that make sense on the machine where the CLI is running
 * (shell, files, git). Node-bound tools (`computer.*`, `system.info`) and
 * agent-level tools (`web.search`) are reported as `agent` steps so the calling
 * agent knows to perform them itself (or run the playbook through MCP
 * `skill.run` with a `nodeId`).
 */
import type { SkillStepRunner } from './playbook.js';
export interface LocalRunnerOptions {
    /** Base directory for relative paths and commands. Default process.cwd(). */
    cwd?: string;
    /** Default command timeout in ms. Default 300000. Pass 'inf' to disable. */
    timeoutMs?: number | 'inf';
}
export declare function parseLocalTimeout(value: unknown, fallback?: number | null): number | null;
export declare function createLocalRunner(opts?: LocalRunnerOptions): SkillStepRunner;
