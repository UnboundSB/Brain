import { type ToolName } from './shared/index.js';
import { type NodeConfig } from './config.js';
export interface SafetyVerdict {
    allowed: boolean;
    reason?: string;
    approvalRequired: boolean;
}
export declare function auditPath(configDir: string): string;
export declare function appendAudit(configDir: string, entry: Record<string, unknown>): void;
export declare function safetyVerdict(config: NodeConfig, tool: ToolName, args: unknown, configDir: string): SafetyVerdict;
export declare function hashString(value: string): string;
