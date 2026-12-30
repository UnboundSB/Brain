import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  permitsFile,
  loadStore,
  saveStore,
  addGrant,
  findGrant,
  requestApproval,
  approvePending,
  denyPending,
  revokeGrant,
  parseDuration,
  scopeKeyOf,
  hashArgs,
} from '../src/permits.js';
import { runPermitCli } from '../src/permit-cli.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-permits-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

let seq = 0;
const file = () => path.join(tmp, `permits-${++seq}.json`);

function cliIo(cwd, extra = {}) {
  let out = '';
  let err = '';
  return {
    io: { out: (s) => (out += s), err: (s) => (err += s), cwd, ...extra },
    get out() {
      return out;
    },
    get err() {
      return err;
    },
  };
}

/* ---------------- parseDuration ---------------- */

test('parseDuration handles units, raw ms, and rejects junk', () => {
  assert.equal(parseDuration('500'), 500);
  assert.equal(parseDuration('45s'), 45000);
  assert.equal(parseDuration('30m'), 30 * 60000);
  assert.equal(parseDuration('2h'), 2 * 3600000);
  assert.equal(parseDuration('1d'), 86400000);
  assert.equal(parseDuration('2h30m'), (2 * 3600 + 30 * 60) * 1000);
  assert.equal(parseDuration(undefined), undefined);
  assert.equal(parseDuration(''), undefined);
  assert.equal(parseDuration('abc'), undefined);
});

/* ---------------- scope helpers ---------------- */

test('scopeKeyOf extracts command/path; hashArgs is stable', () => {
  assert.equal(scopeKeyOf('shell.exec', { command: 'npm test' }), 'npm test');
  assert.equal(scopeKeyOf('shell.exec', {}), undefined);
  const p = scopeKeyOf('file.write', { path: 'a/b.txt' });
  assert.ok(p.endsWith(path.join('a', 'b.txt')) || p.endsWith('a/b.txt'));
  assert.equal(scopeKeyOf('computer.click', { x: 1 }), undefined);
  assert.equal(hashArgs({ a: 1 }), hashArgs({ a: 1 }));
  assert.notEqual(hashArgs({ a: 1 }), hashArgs({ a: 2 }));
});

/* ---------------- grants + matching ---------------- */

test('addGrant persists and findGrant matches tool/node/scope/expiry', () => {
  const f = file();
  const g = addGrant(f, { tool: 'shell.exec', scope: 'npm', nodeId: 'workstation-1', note: 'can npm' });
  assert.ok(g.id.startsWith('perm-'));
  const store = loadStore(f);
  assert.equal(store.grants.length, 1);

  // matching command
  assert.ok(findGrant(store, 'shell.exec', 'workstation-1', { command: 'npm test' }));
  // wrong command (scope is a prefix)
  assert.equal(findGrant(store, 'shell.exec', 'workstation-1', { command: 'git status' }), undefined);
  // wrong node
  assert.equal(findGrant(store, 'shell.exec', 'other-node', { command: 'npm test' }), undefined);
  // wrong tool
  assert.equal(findGrant(store, 'file.write', 'workstation-1', { path: 'npm' }), undefined);
});

test('blanket grant (no scope/node) matches any call for that tool', () => {
  const f = file();
  addGrant(f, { tool: 'computer.click' });
  const store = loadStore(f);
  assert.ok(findGrant(store, 'computer.click', 'any-node', { x: 1, y: 2 }));
  assert.equal(findGrant(store, 'computer.type', 'any-node', { text: 'hi' }), undefined);
});

test('expired grants do not match', () => {
  const f = file();
  addGrant(f, { tool: 'shell.exec', scope: 'npm', expiresAt: Date.now() - 1000 });
  const store = loadStore(f);
  assert.equal(findGrant(store, 'shell.exec', 'n', { command: 'npm test' }), undefined);
  // but a future expiry does
  addGrant(f, { tool: 'shell.exec', scope: 'npm', expiresAt: Date.now() + 60000 });
  assert.ok(findGrant(loadStore(f), 'shell.exec', 'n', { command: 'npm run build' }));
});

test('file.* scope matches by path prefix', () => {
  const f = file();
  addGrant(f, { tool: 'file.write', scope: path.join(tmp, 'safe') });
  const store = loadStore(f);
  assert.ok(findGrant(store, 'file.write', 'n', { path: path.join(tmp, 'safe', 'x.txt'), content: 'y' }));
  assert.equal(findGrant(store, 'file.write', 'n', { path: path.join(tmp, 'elsewhere', 'x.txt'), content: 'y' }), undefined);
});

/* ---------------- pending approvals ---------------- */

test('requestApproval creates then dedupes identical pending', () => {
  const f = file();
  const p1 = requestApproval(f, { nodeId: 'n1', tool: 'shell.exec', args: { command: 'rm x' }, agentId: 'agent-a' });
  assert.ok(p1.id.startsWith('pend-'));
  const p2 = requestApproval(f, { nodeId: 'n1', tool: 'shell.exec', args: { command: 'rm x' }, agentId: 'agent-b' });
  assert.equal(p1.id, p2.id, 'identical call reuses the same pending');
  const p3 = requestApproval(f, { nodeId: 'n1', tool: 'shell.exec', args: { command: 'rm y' } });
  assert.notEqual(p1.id, p3.id, 'different args = different pending');
  assert.equal(loadStore(f).pending.length, 2);
});

test('approvePending turns a pending into a scoped grant and removes it', () => {
  const f = file();
  const p = requestApproval(f, { nodeId: 'n1', tool: 'shell.exec', args: { command: 'npm test' } });
  const res = approvePending(f, p.id);
  assert.ok(res);
  assert.equal(res.grant.tool, 'shell.exec');
  assert.equal(res.grant.scope, 'npm test');
  assert.equal(res.grant.nodeId, 'n1');
  assert.ok(res.grant.expiresAt > Date.now());
  assert.equal(loadStore(f).pending.length, 0);
  // the grant now covers the original call
  assert.ok(findGrant(loadStore(f), 'shell.exec', 'n1', { command: 'npm test' }));
  assert.equal(approvePending(f, 'pend-nope'), undefined);
});

test('approvePending honours a custom expiry', () => {
  const f = file();
  const p = requestApproval(f, { nodeId: 'n', tool: 'computer.click', args: { x: 1 } });
  const exp = Date.now() + 5000;
  const res = approvePending(f, p.id, { expiresAt: exp });
  assert.equal(res.grant.expiresAt, exp, 'uses the supplied expiry verbatim');
  assert.equal(res.grant.scope, undefined, 'computer.click has no scope key');
});

test('denyPending and revokeGrant remove entries', () => {
  const f = file();
  const p = requestApproval(f, { nodeId: 'n', tool: 'shell.exec', args: { command: 'x' } });
  assert.ok(denyPending(f, p.id));
  assert.equal(loadStore(f).pending.length, 0);
  assert.equal(denyPending(f, p.id), undefined);

  const g = addGrant(f, { tool: 'shell.exec' });
  assert.ok(revokeGrant(f, g.id));
  assert.equal(loadStore(f).grants.length, 0);
  assert.equal(revokeGrant(f, g.id), undefined);
});

test('loadStore tolerates a missing/corrupt file', () => {
  const s = loadStore(path.join(tmp, 'does-not-exist.json'));
  assert.deepEqual(s, { version: 1, grants: [], pending: [] });
  const bad = path.join(tmp, 'bad.json');
  fs.writeFileSync(bad, '{not json', 'utf8');
  assert.deepEqual(loadStore(bad), { version: 1, grants: [], pending: [] });
});

/* ---------------- CLI ---------------- */

test('CLI: grant -> list -> approve flow', async () => {
  const cwd = path.join(tmp, `cli-${++seq}`);
  fs.mkdirSync(cwd, { recursive: true });

  // grant a standing permit
  const g = cliIo(cwd);
  assert.equal(await runPermitCli(['grant', 'shell.exec', '--scope', 'npm', '--json'], g.io), 0);
  const grant = JSON.parse(g.out);
  assert.ok(grant.id.startsWith('perm-'));

  // list shows it
  const l = cliIo(cwd);
  assert.equal(await runPermitCli(['list'], l.io), 0);
  assert.match(l.out, /shell\.exec/);
  assert.match(l.out, /Grants \(1\)/);

  // approve a pending (create one via the store API, approve via CLI)
  const f = permitsFile(path.join(cwd, '.brain', 'permits.json'));
  const p = requestApproval(f, { nodeId: 'workstation-1', tool: 'computer.click', args: { x: 5, y: 6 } });
  const a = cliIo(cwd);
  assert.equal(await runPermitCli(['approve', p.id, '--json'], a.io), 0);
  const approved = JSON.parse(a.out);
  assert.equal(approved.grant.tool, 'computer.click');
  // pending is gone, list reflects it
  const l2 = cliIo(cwd);
  await runPermitCli(['list'], l2.io);
  assert.match(l2.out, /Pending approvals \(0\)/);
});

test('CLI: deny + revoke + help + unknown command', async () => {
  const cwd = path.join(tmp, `cli2-${++seq}`);
  fs.mkdirSync(cwd, { recursive: true });
  const f = permitsFile(path.join(cwd, '.brain', 'permits.json'));

  const p = requestApproval(f, { nodeId: 'n', tool: 'shell.exec', args: { command: 'x' } });
  const d = cliIo(cwd);
  assert.equal(await runPermitCli(['deny', p.id], d.io), 0);
  assert.match(d.out, /Denied/);
  // denying again fails
  const d2 = cliIo(cwd);
  assert.equal(await runPermitCli(['deny', p.id], d2.io), 1);

  const gr = cliIo(cwd);
  await runPermitCli(['grant', 'file.write', '--json'], gr.io);
  const gid = JSON.parse(gr.out).id;
  const rv = cliIo(cwd);
  assert.equal(await runPermitCli(['revoke', gid], rv.io), 0);
  assert.match(rv.out, /Revoked/);

  const h = cliIo(cwd);
  assert.equal(await runPermitCli(['help'], h.io), 0);
  assert.match(h.out, /brain permit/);

  const u = cliIo(cwd);
  assert.equal(await runPermitCli(['bogus'], u.io), 2);
  assert.match(u.err, /unknown command/);

  // missing arg -> usage error
  const m = cliIo(cwd);
  assert.equal(await runPermitCli(['grant'], m.io), 2);
});

test('CLI: --file override points at an explicit store', async () => {
  const cwd = path.join(tmp, `cli3-${++seq}`);
  fs.mkdirSync(cwd, { recursive: true });
  const explicit = path.join(cwd, 'custom-permits.json');
  const g = cliIo(cwd);
  assert.equal(await runPermitCli(['grant', 'shell.exec', '--scope', 'git', '--file', explicit, '--json'], g.io), 0);
  assert.ok(fs.existsSync(explicit));
  assert.equal(loadStore(explicit).grants.length, 1);
  // default location untouched
  assert.equal(loadStore(path.join(cwd, '.brain', 'permits.json')).grants.length, 0);
});

test('CLI: --expires converts a duration into an absolute timestamp', async () => {
  const cwd = path.join(tmp, `cli-exp-${++seq}`);
  fs.mkdirSync(cwd, { recursive: true });
  const before = Date.now();
  const g = cliIo(cwd);
  assert.equal(await runPermitCli(['grant', 'shell.exec', '--scope', 'npm', '--expires', '2h', '--json'], g.io), 0);
  const grant = JSON.parse(g.out);
  const twoH = 2 * 3600000;
  // must be ~now + 2h, and definitely a modern timestamp (the old bug yielded epoch ~7200000)
  assert.ok(grant.expiresAt > 1_000_000_000_000, `expiresAt looks like epoch: ${grant.expiresAt}`);
  assert.ok(grant.expiresAt >= before + twoH - 5000);
  assert.ok(grant.expiresAt <= Date.now() + twoH + 5000);
});
