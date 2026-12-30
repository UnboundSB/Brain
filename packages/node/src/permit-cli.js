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
import * as path from 'path';
import { loadStore, addGrant, approvePending, denyPending, revokeGrant, parseDuration, DEFAULT_APPROVAL_EXPIRY_MS, } from './permits.js';
function help(out) {
    out(`brain permit — grant or deny permits for gated agent actions

Usage:
  brain permit list [--json]
            Show standing grants and pending approval requests.
  brain permit grant <tool> [--node <id>] [--scope <s>] [--expires <dur>] [--note <n>] [--json]
            Add a standing permit. <tool> e.g. shell.exec, file.write, computer.click.
            --scope limits it (command prefix for shell.exec, path prefix for file.*).
            --expires e.g. 30m, 2h, 1d (omit = never expires).
  brain permit approve <pendingId> [--expires <dur>] [--json]
            Approve a pending request -> creates a scoped grant (default expiry 1h).
            The agent should retry the call after you approve.
  brain permit deny <pendingId> [--json]
            Reject a pending request.
  brain permit revoke <grantId> [--json]
            Remove a standing grant.

Global:
  --file <path>   Permit store (default .brain/permits.json under cwd, or $BRAIN_PERMITS_FILE)
  --json          Machine-readable output
  -h, --help      Show this help

Permit store: ${'.brain/permits.json'} (override with --file or BRAIN_PERMITS_FILE).
Safety: agents can LIST pending permits but CANNOT grant themselves one — only you, here, can.`);
}
function parseArgs(argv, valueFlags, boolFlags) {
    const rest = [];
    const flags = {};
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--') {
            rest.push(...argv.slice(i + 1));
            break;
        }
        if (a.startsWith('--')) {
            const eq = a.indexOf('=');
            const name = eq === -1 ? a.slice(2) : a.slice(2, eq);
            if (boolFlags.includes(name)) {
                flags[name] = eq === -1 ? true : !(a.slice(eq + 1).toLowerCase() === 'false');
                continue;
            }
            if (valueFlags.includes(name)) {
                if (eq !== -1)
                    flags[name] = a.slice(eq + 1);
                else {
                    const next = argv[++i];
                    if (next === undefined)
                        throw new Error(`option --${name} needs a value`);
                    flags[name] = next;
                }
                continue;
            }
            throw new Error(`unknown option --${name}`);
        }
        rest.push(a);
    }
    return { rest, flags };
}
const sval = (f, n) => typeof f[n] === 'string' ? f[n] : undefined;
const bval = (f, n) => f[n] === true;
function fmtExpiry(expiresAt) {
    if (expiresAt === undefined)
        return 'never';
    const d = new Date(expiresAt);
    return d.toISOString().replace('.000Z', 'Z');
}
function printList(store, out) {
    out(`Grants (${store.grants.length}):`);
    if (store.grants.length === 0)
        out('  (none)');
    for (const g of store.grants) {
        const bits = [g.tool];
        if (g.nodeId)
            bits.push(`node=${g.nodeId}`);
        if (g.scope)
            bits.push(`scope="${g.scope}"`);
        bits.push(`expires=${fmtExpiry(g.expiresAt)}`);
        out(`  ${g.id}  ${bits.join('  ')}${g.note ? `  # ${g.note}` : ''}`);
    }
    out('');
    out(`Pending approvals (${store.pending.length}):`);
    if (store.pending.length === 0)
        out('  (none)');
    for (const p of store.pending) {
        const args = JSON.stringify(p.args ?? {});
        const short = args.length > 60 ? args.slice(0, 57) + '...' : args;
        out(`  ${p.id}  ${p.tool}  node=${p.nodeId}${p.agentId ? `  agent=${p.agentId}` : ''}`);
        out(`      args=${short}`);
        out(`      -> approve: brain permit approve ${p.id}   deny: brain permit deny ${p.id}`);
    }
}
export async function runPermitCli(argv, io = { out: (s) => process.stdout.write(s), err: (s) => process.stderr.write(s) }) {
    const out = io.out;
    const err = io.err;
    const env = io.env ?? process.env;
    let parsed;
    try {
        parsed = parseArgs(argv, ['file', 'node', 'scope', 'expires', 'note'], ['json', 'help']);
    }
    catch (e) {
        err(`permit: ${e?.message ?? String(e)}\n`);
        return 2;
    }
    const [cmd, ...args] = parsed.rest;
    if (!cmd || cmd === 'help' || bval(parsed.flags, 'help')) {
        help(out);
        return cmd ? 0 : 0;
    }
    const file = sval(parsed.flags, 'file') ??
        env.BRAIN_PERMITS_FILE ??
        path.join(io.cwd ?? process.cwd(), '.brain', 'permits.json');
    const asJson = bval(parsed.flags, 'json');
    try {
        switch (cmd) {
            case 'list':
            case 'ls': {
                const store = loadStore(file);
                if (asJson)
                    out(JSON.stringify(store, null, 2) + '\n');
                else
                    printList(store, out);
                return 0;
            }
            case 'grant': {
                const tool = args[0];
                if (!tool) {
                    err('usage: brain permit grant <tool> [--node <id>] [--scope <s>] [--expires <dur>] [--note <n>]\n');
                    return 2;
                }
                const expiresRaw = sval(parsed.flags, 'expires');
                let expiresAt;
                if (expiresRaw !== undefined) {
                    const dur = parseDuration(expiresRaw);
                    if (dur === undefined) {
                        err(`permit: cannot parse --expires "${expiresRaw}" (try 30m, 2h, 1d, or raw ms)\n`);
                        return 2;
                    }
                    expiresAt = Date.now() + dur;
                }
                const grant = addGrant(file, {
                    tool,
                    nodeId: sval(parsed.flags, 'node'),
                    scope: sval(parsed.flags, 'scope'),
                    expiresAt,
                    note: sval(parsed.flags, 'note'),
                    grantedBy: 'user',
                });
                if (asJson)
                    out(JSON.stringify(grant, null, 2) + '\n');
                else
                    out(`Granted ${grant.id}: ${grant.tool}${grant.nodeId ? ` on ${grant.nodeId}` : ''}${grant.scope ? ` scope="${grant.scope}"` : ''} (expires ${fmtExpiry(grant.expiresAt)})\n`);
                return 0;
            }
            case 'approve': {
                const pendingId = args[0];
                if (!pendingId) {
                    err('usage: brain permit approve <pendingId> [--expires <dur>]\n');
                    return 2;
                }
                const expiresRaw = sval(parsed.flags, 'expires');
                let expiresAt;
                if (expiresRaw !== undefined) {
                    const dur = parseDuration(expiresRaw);
                    if (dur === undefined) {
                        err(`permit: cannot parse --expires "${expiresRaw}"\n`);
                        return 2;
                    }
                    expiresAt = Date.now() + dur;
                }
                const res = approvePending(file, pendingId, { expiresAt, grantedBy: 'user' });
                if (!res) {
                    err(`permit: no pending request "${pendingId}" (try: brain permit list)\n`);
                    return 1;
                }
                if (asJson)
                    out(JSON.stringify(res, null, 2) + '\n');
                else
                    out(`Approved ${pendingId} -> grant ${res.grant.id} (${res.grant.tool}${res.grant.scope ? ` scope="${res.grant.scope}"` : ''}, expires ${fmtExpiry(res.grant.expiresAt)}). ` +
                        `Tell the agent to retry.\n`);
                return 0;
            }
            case 'deny':
            case 'reject': {
                const pendingId = args[0];
                if (!pendingId) {
                    err('usage: brain permit deny <pendingId>\n');
                    return 2;
                }
                const denied = denyPending(file, pendingId);
                if (!denied) {
                    err(`permit: no pending request "${pendingId}"\n`);
                    return 1;
                }
                if (asJson)
                    out(JSON.stringify(denied, null, 2) + '\n');
                else
                    out(`Denied ${pendingId} (${denied.tool}).\n`);
                return 0;
            }
            case 'revoke':
            case 'rm': {
                const grantId = args[0];
                if (!grantId) {
                    err('usage: brain permit revoke <grantId>\n');
                    return 2;
                }
                const revoked = revokeGrant(file, grantId);
                if (!revoked) {
                    err(`permit: no grant "${grantId}"\n`);
                    return 1;
                }
                if (asJson)
                    out(JSON.stringify(revoked, null, 2) + '\n');
                else
                    out(`Revoked grant ${grantId} (${revoked.tool}).\n`);
                return 0;
            }
            default:
                err(`permit: unknown command "${cmd}" (try: brain permit help)\n`);
                return 2;
        }
    }
    catch (e) {
        err(`permit: ${e?.message ?? String(e)}\n`);
        return 1;
    }
}
export { DEFAULT_APPROVAL_EXPIRY_MS };
