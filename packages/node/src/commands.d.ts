/**
 * Command handlers executed on the node.
 *
 * Handlers are intentionally side-effect pure-ish: they receive a context with
 * the config, an audit logger, and an `agentId`. Every mutating action is
 * audited before it runs.
 */
import { type NodeConfig } from './config.js';
import { type ToolName } from './shared/index.js';
export interface CommandContext {
    config: NodeConfig;
    configDir: string;
    agentId: string;
}
export interface CommandResult {
    ok: boolean;
    output?: unknown;
    error?: string;
}
export declare function handleTool(tool: ToolName, args: unknown, ctx: CommandContext): Promise<CommandResult>;
export declare const SHELL_DEFAULT_TIMEOUT_MS = 300000;
/**
 * Parse a timeoutMs argument for shell.exec.
 *   - "inf" (any case) or Infinity  -> null: never interrupt; the command runs to completion
 *   - positive finite number        -> that many ms; the command is killed when it elapses
 *   - anything else / missing       -> the 300s default
 */
export declare function parseShellTimeout(value: unknown): number | null;
