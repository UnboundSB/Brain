import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { isReadOnlyTool, shellHardDenied, type ToolName } from './shared/index.js';
import { type NodeConfig, type SafetyMode } from './config.js';

export interface SafetyVerdict {
  allowed: boolean;
  reason?: string;
  approvalRequired: boolean;
}

const AUDIT_DIR_NAME = 'logs';
const AUDIT_FILE = 'audit.jsonl';

export function auditPath(configDir: string): string {
  return path.join(configDir, AUDIT_DIR_NAME, AUDIT_FILE);
}

export function appendAudit(configDir: string, entry: Record<string, unknown>): void {
  const file = auditPath(configDir);
  try {
    const dir = path.dirname(file);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const line = JSON.stringify({ ts: Date.now(), ...entry }) + '\n';
    fs.appendFileSync(file, line, 'utf8');
  } catch {
    // best-effort audit
  }
}

export function safetyVerdict(
  config: NodeConfig,
  tool: ToolName,
  args: unknown,
  configDir: string
): SafetyVerdict {
  const mode: SafetyMode = config.mode;

  if (mode === 'disabled') {
    return { allowed: false, reason: 'node is disabled', approvalRequired: false };
  }

  if (mode === 'plan' && !isReadOnlyTool(tool)) {
    return {
      allowed: false,
      reason: `tool "${tool}" is not read-only; node is in plan mode`,
      approvalRequired: false,
    };
  }

  // Hard deny-list on shell commands (every mode).
  if (tool === 'shell.exec') {
    const cmd = typeof args === 'object' && args !== null && (args as Record<string, unknown>).command;
    if (typeof cmd === 'string') {
      if (shellHardDenied(cmd)) {
        return { allowed: false, reason: 'command matches hard deny-list', approvalRequired: false };
      }
      const patterns = (config.denyList ?? []).map((p: string) => new RegExp(p));
      if (patterns.some((re: RegExp) => re.test(cmd))) {
        return { allowed: false, reason: 'command matches node deny-list', approvalRequired: false };
      }
      const allowListed = (config.allowList ?? []).some((a: string) => cmd.startsWith(a.trim()));
      if (!allowListed) {
        return { allowed: true, reason: 'shell command not allow-listed', approvalRequired: true };
      }
    }
    return { allowed: true, approvalRequired: false };
  }

  // File writes are confined to roots; backups are made in edit mode.
  if (tool === 'file.write') {
    const p = filePathArg(args);
    if (p && !isWithinRoots(p, config.roots)) {
      return { allowed: false, reason: 'path outside declared roots', approvalRequired: false };
    }
    return { allowed: true, approvalRequired: mode === 'plan' };
  }

  if (tool === 'file.read' || tool === 'file.list') {
    const p = filePathArg(args);
    if (p && !isWithinRoots(p, config.roots)) {
      return { allowed: false, reason: 'path outside declared roots', approvalRequired: false };
    }
    return { allowed: true, approvalRequired: false };
  }

  // Computer input actions require approval on remote targets by default.
  if (
    tool === 'computer.click' ||
    tool === 'computer.move' ||
    tool === 'computer.drag' ||
    tool === 'computer.scroll' ||
    tool === 'computer.type' ||
    tool === 'computer.key'
  ) {
    return { allowed: true, approvalRequired: config.approveInput };
  }

  return { allowed: true, approvalRequired: false };
}

function filePathArg(args: unknown): string | undefined {
  if (typeof args !== 'object' || args === null) return undefined;
  const o = args as Record<string, unknown>;
  if (typeof o.path === 'string') return o.path;
  return undefined;
}

function isWithinRoots(target: string, roots: string[]): boolean {
  if (!roots || roots.length === 0) return true;
  const normalized = path.normalize(target);
  return roots.some((root: string) => {
    const n = path.normalize(root);
    return normalized === n || normalized.startsWith(n + path.sep) || normalized.startsWith(n + '/');
  });
}

export function hashString(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
}


