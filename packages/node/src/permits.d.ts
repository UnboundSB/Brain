/**
 * Permit store — human-granted permissions for gated agent actions.
 *
 * The node's safety layer flags some calls as `approvalRequired`. Instead of
 * dead-ending, the node checks this store for a matching standing grant; if
 * there is none, it records a *pending approval* the human can grant or deny
 * from the CLI (`brain permit ...`). Agents can LIST what is pending, but can
 * never grant a permit to themselves — that authority stays with the human.
 *
 * Storage: one JSON file (`.brain/permits.json`, override with BRAIN_PERMITS_FILE
 * or an explicit path). Shared by the node (enforcement), the CLI (granting),
 * and the MCP server (read-only visibility).
 */
export interface PermitGrant {
    id: string;
    tool: string;
    /** Restrict to one node; undefined = any node. */
    nodeId?: string;
    /** Optional scope: command prefix for shell.exec, path prefix for file.*. */
    scope?: string;
    /** Epoch ms after which the grant expires; undefined = never. */
    expiresAt?: number;
    note?: string;
    grantedAt: number;
    grantedBy: string;
}
export interface PendingApproval {
    id: string;
    nodeId: string;
    tool: string;
    args: unknown;
    argsHash: string;
    agentId?: string;
    requestedAt: number;
}
export interface PermitStore {
    version: number;
    grants: PermitGrant[];
    pending: PendingApproval[];
}
/** Approvals granted from a pending request expire after this unless told otherwise. */
export declare const DEFAULT_APPROVAL_EXPIRY_MS: number;
export declare function permitsFile(explicit?: string): string;
declare function emptyStore(): PermitStore;
export declare function loadStore(file: string): PermitStore;
export declare function saveStore(file: string, store: PermitStore): void;
/** The scope-bearing argument of a call: command for shell.exec, path for file.*. */
export declare function scopeKeyOf(tool: string, args: unknown): string | undefined;
/** Find a standing grant that covers this call, if any. */
export declare function findGrant(store: PermitStore, tool: string, nodeId: string | undefined, args: unknown, now?: number): PermitGrant | undefined;
export declare function hashArgs(args: unknown): string;
/** Create (or reuse an identical) pending approval for a gated call. */
export declare function requestApproval(file: string, req: {
    nodeId: string;
    tool: string;
    args: unknown;
    agentId?: string;
}): PendingApproval;
export declare function addGrant(file: string, g: {
    tool: string;
    nodeId?: string;
    scope?: string;
    expiresAt?: number;
    note?: string;
    grantedBy?: string;
}): PermitGrant;
/** Approve a pending request: turns it into a scoped, expiring grant. */
export declare function approvePending(file: string, pendingId: string, opts?: {
    expiresAt?: number;
    grantedBy?: string;
}): {
    grant: PermitGrant;
    pending: PendingApproval;
} | undefined;
export declare function denyPending(file: string, pendingId: string): PendingApproval | undefined;
export declare function revokeGrant(file: string, grantId: string): PermitGrant | undefined;
/** Parse a duration like "30m", "1h", "2h30m", "1d", "45s", or raw ms into ms. */
export declare function parseDuration(input: string | undefined): number | undefined;
export { emptyStore };
