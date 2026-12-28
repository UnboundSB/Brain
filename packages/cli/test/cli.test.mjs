import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.resolve(here, '..', 'src', 'index.js');
const isWin = process.platform === 'win32';

function runCli(args, opts = {}) {
  return spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    timeout: 20000,
    ...opts,
  });
}

test('help shows usage', () => {
  const r = runCli(['help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage:/);
  assert.match(r.stdout, /brain run/);
  assert.match(r.stdout, /brain code/);
  assert.match(r.stdout, /brain shell/);
});

test('version prints version', () => {
  const r = runCli(['version']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /brain cli \d+\.\d+\.\d+/);
});

test('run executes a command and returns JSON', () => {
  const cmd = isWin ? 'Write-Output hello-from-cli' : 'echo hello-from-cli';
  const r = runCli(['run', '--json', cmd]);
  assert.equal(r.status, 0);
  const data = JSON.parse(r.stdout);
  assert.equal(data.ok, true);
  assert.equal(data.exitCode, 0);
  assert.match(data.stdout, /hello-from-cli/);
  assert.equal(data.timedOut, false);
});

test('run propagates non-zero exit codes', () => {
  const cmd = isWin ? 'exit 7' : 'exit 7';
  const r = runCli(['run', '--json', cmd]);
  assert.equal(r.status, 7);
  const data = JSON.parse(r.stdout);
  assert.equal(data.exitCode, 7);
  assert.equal(data.ok, false);
});

test('run timeout kills the command and returns 124', () => {
  const cmd = isWin ? 'Start-Sleep -Seconds 10' : 'sleep 10';
  const r = runCli(['run', '--json', '--timeout', '400ms', cmd]);
  assert.equal(r.status, 124);
  const data = JSON.parse(r.stdout);
  assert.equal(data.timedOut, true);
  assert.equal(data.ok, false);
});

test('run supports --shell cmd on Windows', { skip: !isWin }, () => {
  const r = runCli(['run', '--json', '--shell', 'cmd', 'echo cmd-ok']);
  assert.equal(r.status, 0);
  const data = JSON.parse(r.stdout);
  assert.match(data.stdout, /cmd-ok/);
});

test('code runs a Node snippet', () => {
  const r = runCli(['code', '--json', '-l', 'node', 'console.log(6 * 7)']);
  assert.equal(r.status, 0);
  const data = JSON.parse(r.stdout);
  assert.equal(data.ok, true);
  assert.equal(data.lang, 'node');
  assert.match(data.stdout, /42/);
});

test('code auto-detects a Python snippet', () => {
  const probe = spawnSync('python', ['--version'], { encoding: 'utf8' });
  if (probe.status !== 0) return; // python not installed on this machine
  const r = runCli(['code', '--json', 'print(6 * 7)']);
  assert.equal(r.status, 0);
  const data = JSON.parse(r.stdout);
  assert.equal(data.lang, 'python');
  assert.match(data.stdout, /42/);
});

test('code accepts shorthand language and stdin snippets', () => {
  const r = runCli(['code', '--json', 'node', 'console.log(1 + 2)']);
  assert.equal(r.status, 0);
  const data = JSON.parse(r.stdout);
  assert.equal(data.lang, 'node');
  assert.match(data.stdout, /3/);

  const piped = runCli(['code', '--json', '-l', 'node'], { input: 'console.log("from-stdin")' });
  assert.equal(piped.status, 0);
  const pipedData = JSON.parse(piped.stdout);
  assert.match(pipedData.stdout, /from-stdin/);
});

test('code propagates exit codes and stderr', () => {
  const r = runCli(['code', '--json', '-l', 'node', 'console.error("boom"); process.exit(3);']);
  assert.equal(r.status, 3);
  const data = JSON.parse(r.stdout);
  assert.equal(data.exitCode, 3);
  assert.match(data.stderr, /boom/);
});

test('shell runs piped commands and exits cleanly', () => {
  const echo = isWin ? 'Write-Output shell-ok' : 'echo shell-ok';
  const r = runCli(['shell'], { input: `${echo}\nexit\n` });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /shell-ok/);
});

test('shell tracks cd and built-ins', () => {
  const cwd = process.cwd();
  const r = runCli(['shell', '--cwd', cwd], { input: ':cwd\ncd ..\n:cwd\nexit\n' });
  assert.equal(r.status, 0);
  const lines = r.stdout.split(/\r?\n/).filter(Boolean);
  assert.equal(lines[0], cwd);
  assert.equal(lines[1], path.dirname(cwd));
});
