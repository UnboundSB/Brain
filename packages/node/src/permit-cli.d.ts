/**
 * `brain permit` CLI — the human side of the permit system.
 *
 * This is the ONLY channel that grants permits. An agent can list pending
 * requests (via MCP `permission.list`) but can never run these commands to
 * approve itself — granting stays with the human at the terminal.
 *
 *   brain permit list
 *   brain permit grant <tool> [--node <id>] [--scope <s>] [--expires <dur>] [--note <n>]
 *   brain permit approve <pendingId> [--expires <dur>]
 *   brain permit deny <pendingId>
 *   brain permit revoke <grantId>
 *
 * Global: --file <path> (permit store), --json, -h/--help
 */
import { DEFAULT_APPROVAL_EXPIRY_MS } from './permits.js';
export interface PermitCliIO {
    out: (text: string) => void;
    err: (text: string) => void;
    cwd?: string;
    env?: NodeJS.ProcessEnv;
}
export declare function runPermitCli(argv: string[], io?: PermitCliIO): Promise<number>;
export { DEFAULT_APPROVAL_EXPIRY_MS };
