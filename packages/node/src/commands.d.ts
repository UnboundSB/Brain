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
