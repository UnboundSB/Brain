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

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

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
export const DEFAULT_APPROVAL_EXPIRY_MS = 60 * 60 * 1000; // 1 hour

export function permitsFile(explicit?: string): string {
  return (
    explicit ??
    process.env.BRAIN_PERMITS_FILE ??
    path.join(process.cwd(), '.brain', 'permits.json')
  );
}

function emptyStore(): PermitStore {
  return { version: 1, grants: [], pending: [] };
}

export function loadStore(file: string): PermitStore {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<PermitStore>;
    return {
      version: parsed.version ?? 1,
      grants: Array.isArray(parsed.grants) ? parsed.grants : [],
      pending: Array.isArray(parsed.pending) ? parsed.pending : [],
    };
  } catch {
    return emptyStore();
  }
}

export function saveStore(file: string, store: PermitStore): void {
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(store, null, 2), 'utf8');
}

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

function isActive(grant: PermitGrant, now = Date.now()): boolean {
  return grant.expiresAt === undefined || grant.expiresAt > now;
}

/** The scope-bearing argument of a call: command for shell.exec, path for file.*. */
export function scopeKeyOf(tool: string, args: unknown): string | undefined {
  if (typeof args !== 'object' || args === null) return undefined;
  const o = args as Record<string, unknown>;
  if (tool === 'shell.exec' && typeof o.command === 'string') return o.command;
  if (
    (tool === 'file.write' || tool === 'file.read' || tool === 'file.list') &&
    typeof o.path === 'string'
  ) {
    return path.normalize(o.path);
  }
  return undefined;
}

function scopeMatches(grant: PermitGrant, tool: string, args: unknown): boolean {
  if (!grant.scope) return true; // blanket grant for this tool
  const key = scopeKeyOf(tool, args);
  if (key === undefined) return true; // tool has no scope key; grant still applies
  if (tool === 'shell.exec') return key.startsWith(grant.scope);
  return path.normalize(key).startsWith(path.normalize(grant.scope));
}

/** Find a standing grant that covers this call, if any. */
export function findGrant(
  store: PermitStore,
  tool: string,
  nodeId: string | undefined,
  args: unknown,
  now = Date.now()
): PermitGrant | undefined {
  return store.grants.find(
    (g) =>
      g.tool === tool &&
      isActive(g, now) &&
      (g.nodeId === undefined || g.nodeId === nodeId) &&
      scopeMatches(g, tool, args)
  );
}

export function hashArgs(args: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(args ?? null)).digest('hex').slice(0, 16);
}

/** Create (or reuse an identical) pending approval for a gated call. */
export function requestApproval(
  file: string,
  req: { nodeId: string; tool: string; args: unknown; agentId?: string }
): PendingApproval {
  const store = loadStore(file);
  const argsHash = hashArgs(req.args);
  const existing = store.pending.find(
    (p) => p.tool === req.tool && p.nodeId === req.nodeId && p.argsHash === argsHash
  );
  if (existing) return existing;
  const pending: PendingApproval = {
    id: newId('pend'),
    nodeId: req.nodeId,
    tool: req.tool,
    args: req.args,
    argsHash,
    agentId: req.agentId,
    requestedAt: Date.now(),
  };
  store.pending.push(pending);
  saveStore(file, store);
  return pending;
}

export function addGrant(
  file: string,
  g: {
    tool: string;
    nodeId?: string;
    scope?: string;
    expiresAt?: number;
    note?: string;
    grantedBy?: string;
  }
): PermitGrant {
  const store = loadStore(file);
  const grant: PermitGrant = {
    id: newId('perm'),
    tool: g.tool,
    nodeId: g.nodeId,
    scope: g.scope,
    expiresAt: g.expiresAt,
    note: g.note,
    grantedAt: Date.now(),
    grantedBy: g.grantedBy ?? 'user',
  };
  store.grants.push(grant);
  saveStore(file, store);
  return grant;
}

/** Approve a pending request: turns it into a scoped, expiring grant. */
export function approvePending(
  file: string,
  pendingId: string,
  opts: { expiresAt?: number; grantedBy?: string } = {}
): { grant: PermitGrant; pending: PendingApproval } | undefined {
  const store = loadStore(file);
  const idx = store.pending.findIndex((p) => p.id === pendingId);
  if (idx === -1) return undefined;
  const [pending] = store.pending.splice(idx, 1);
  const grant: PermitGrant = {
    id: newId('perm'),
    tool: pending.tool,
    nodeId: pending.nodeId,
    scope: scopeKeyOf(pending.tool, pending.args),
    expiresAt: opts.expiresAt ?? Date.now() + DEFAULT_APPROVAL_EXPIRY_MS,
    note: `approved pending ${pending.id}`,
    grantedAt: Date.now(),
    grantedBy: opts.grantedBy ?? 'user',
  };
  store.grants.push(grant);
  saveStore(file, store);
  return { grant, pending };
}

export function denyPending(file: string, pendingId: string): PendingApproval | undefined {
  const store = loadStore(file);
  const idx = store.pending.findIndex((p) => p.id === pendingId);
  if (idx === -1) return undefined;
  const [pending] = store.pending.splice(idx, 1);
  saveStore(file, store);
  return pending;
}

export function revokeGrant(file: string, grantId: string): PermitGrant | undefined {
  const store = loadStore(file);
  const idx = store.grants.findIndex((g) => g.id === grantId);
  if (idx === -1) return undefined;
  const [grant] = store.grants.splice(idx, 1);
  saveStore(file, store);
  return grant;
}

/** Parse a duration like "30m", "1h", "2h30m", "1d", "45s", or raw ms into ms. */
export function parseDuration(input: string | undefined): number | undefined {
  if (input === undefined) return undefined;
  const s = String(input).trim().toLowerCase();
  if (!s) return undefined;
  if (/^\d+$/.test(s)) return Number(s); // raw ms
  let total = 0;
  const re = /(\d+)(ms|s|m|h|d)/g;
  let matched = false;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    matched = true;
    const n = Number(m[1]);
    const unit = m[2];
    total +=
      unit === 'ms' ? n : unit === 's' ? n * 1000 : unit === 'm' ? n * 60000 : unit === 'h' ? n * 3600000 : n * 86400000;
  }
  return matched ? total : undefined;
}

export { emptyStore };
