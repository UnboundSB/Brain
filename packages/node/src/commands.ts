/**
 * Command handlers executed on the node.
 *
 * Handlers are intentionally side-effect pure-ish: they receive a context with
 * the config, an audit logger, and an `agentId`. Every mutating action is
 * audited before it runs.
 */

import * as child_process from 'child_process';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

// This package is ESM ("type": "module") — bare require() does not exist here.
// robotjs (and other native CommonJS modules) must be loaded via createRequire.
const nodeRequire = createRequire(import.meta.url);

import {
  appendAudit,
  auditPath,
  hashString,
  safetyVerdict,
  type SafetyVerdict,
} from './safety.js';
import { permitsFile, loadStore, findGrant, requestApproval } from './permits.js';
import { parseScreen } from './vision.js';
import { registerResource, touch, defaultIdleMs, status as offloadStatus } from './offload.js';
import { type NodeConfig } from './config.js';
import { type ToolName } from './shared/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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

export async function handleTool(
  tool: ToolName,
  args: unknown,
  ctx: CommandContext
): Promise<CommandResult> {
  const verdict: SafetyVerdict = safetyVerdict(ctx.config, tool, args, ctx.configDir);
  if (!verdict.allowed) {
    await record(ctx, tool, args, 'rejected', verdict.reason);
    return { ok: false, error: verdict.reason ?? 'rejected by safety policy' };
  }

  let permitReason: string | undefined;
  if (verdict.approvalRequired) {
    const permitsPath = permitsFile(path.join(ctx.configDir, '.brain', 'permits.json'));
    const grant = findGrant(loadStore(permitsPath), tool, ctx.config.nodeId, args);
    if (!grant) {
      const pending = requestApproval(permitsPath, {
        nodeId: ctx.config.nodeId,
        tool,
        args,
        agentId: ctx.agentId,
      });
      await record(ctx, tool, args, 'pending_approval', `awaiting permit ${pending.id}`);
      return {
        ok: false,
        error:
          `approval_required: ${tool} needs a permit from the user. Created pending request ` +
          `${pending.id}. The user can approve it with \`brain permit approve ${pending.id}\` or deny ` +
          `it with \`brain permit deny ${pending.id}\`. Tell the user the id, then retry after they approve.`,
      };
    }
    permitReason = `permitted by ${grant.id}`;
  }

  try {
    const result = await dispatch(tool, args, ctx);
    await record(ctx, tool, args, 'ok', permitReason);
    return result;
  } catch (err) {
    await record(ctx, tool, args, 'error', err instanceof Error ? err.message : String(err));
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function dispatch(tool: ToolName, args: unknown, ctx: CommandContext): Promise<CommandResult> {
  switch (tool) {
    case 'system.info':
      return systemInfo(ctx);
    case 'shell.exec':
      return shellExec(args as Record<string, unknown>, ctx);
    case 'file.read':
      return fileRead(args as Record<string, unknown>, ctx);
    case 'file.write':
      return fileWrite(args as Record<string, unknown>, ctx);
    case 'file.list':
      return fileList(args as Record<string, unknown>, ctx);
    case 'computer.screenshot':
      return computerScreenshot();
    case 'computer.parse_screen':
      return parseScreen(args as Record<string, unknown>);
    case 'computer.click':
      return computerClick(args as Record<string, unknown>);
    case 'computer.move':
      return computerMove(args as Record<string, unknown>);
    case 'computer.drag':
      return computerDrag(args as Record<string, unknown>);
    case 'computer.scroll':
      return computerScroll(args as Record<string, unknown>);
    case 'computer.type':
      return computerType(args as Record<string, unknown>);
    case 'computer.key':
      return computerKey(args as Record<string, unknown>);
    case 'computer.mouse_move_to':
      return computerMouseMoveTo(args as Record<string, unknown>);
    case 'computer.mouse_move_by':
      return computerMouseMoveBy(args as Record<string, unknown>);
    case 'computer.mouse_get_position':
      return computerMouseGetPosition(args as Record<string, unknown>);
    case 'computer.mouse_drag_path':
      return computerMouseDragPath(args as Record<string, unknown>);
    case 'computer.speak':
      return computerSpeak(args as Record<string, unknown>);
    case 'computer.listen':
      return computerListen(args as Record<string, unknown>);
    case 'git.status':
      return gitStatus(args as Record<string, unknown>, ctx);
    case 'git.pull':
      return gitPull(args as Record<string, unknown>, ctx);
    case 'git.commit':
      return gitCommit(args as Record<string, unknown>, ctx);
    default:
      return { ok: false, error: `unknown tool: ${tool}` };
  }
}

/* ---------------- recording ---------------- */

async function record(
  ctx: CommandContext,
  tool: ToolName,
  args: unknown,
  status: string,
  reason?: string
): Promise<void> {
  const entry: Record<string, unknown> = {
    nodeId: ctx.config.nodeId,
    agentId: ctx.agentId,
    tool,
    status,
  };
  if (typeof args === 'object' && args !== null) {
    entry.argsHash = hashString(JSON.stringify(args));
  }
  if (reason) entry.reason = reason;
  appendAudit(ctx.configDir, entry);
}

/* ---------------- system.info ---------------- */

function systemInfo(ctx: CommandContext): CommandResult {
  return {
    ok: true,
    output: {
      nodeId: ctx.config.nodeId,
      name: ctx.config.name,
      os: process.platform as 'win32' | 'darwin' | 'linux' | 'android' | 'unknown',
      arch: process.arch,
      nodeVersion: process.version,
      brainVersion: ctx.config.version,
      mode: ctx.config.mode,
      tags: ctx.config.tags,
      hostname: os.hostname(),
      uptime: process.uptime(),
      offload: offloadStatus(),
    },
  };
}

/* ---------------- shell.exec ---------------- */

export const SHELL_DEFAULT_TIMEOUT_MS = 300_000;
const SHELL_MAX_BUFFER = 10 * 1024 * 1024;

/**
 * Parse a timeoutMs argument for shell.exec.
 *   - "inf" (any case) or Infinity  -> null: never interrupt; the command runs to completion
 *   - positive finite number        -> that many ms; the command is killed when it elapses
 *   - anything else / missing       -> the 300s default
 */
export function parseShellTimeout(value: unknown): number | null {
  if (value === Infinity) return null;
  if (typeof value === 'string' && value.trim().toLowerCase() === 'inf') return null;
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.floor(value);
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const n = Number(value.trim());
    if (n > 0) return Math.floor(n);
  }
  return SHELL_DEFAULT_TIMEOUT_MS;
}

function killProcessTree(child: child_process.ChildProcess): void {
  if (!child.pid) return;
  if (process.platform === 'win32') {
    try {
      child_process.execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      return;
    } catch {
      // fall through to plain kill
    }
  }
  try {
    child.kill();
  } catch {
    // already gone
  }
}

interface ShellRunResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  durationMs: number;
  truncated: boolean;
  spawnError?: string;
}

function runShellCaptured(command: string, cwd: string, timeoutMs: number | null): Promise<ShellRunResult> {
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = '';
    let stderr = '';
    let truncated = false;
    let timedOut = false;
    let child: child_process.ChildProcess;
    try {
      child = child_process.spawn(command, {
        cwd,
        shell: true,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env },
      });
    } catch (err: any) {
      resolve({
        exitCode: 127,
        stdout: '',
        stderr: '',
        timedOut: false,
        durationMs: Date.now() - started,
        truncated: false,
        spawnError: err?.message ?? String(err),
      });
      return;
    }
    const cap = (current: string, chunk: Buffer): string => {
      if (current.length >= SHELL_MAX_BUFFER) {
        truncated = true;
        return current;
      }
      const next = current + chunk.toString('utf8');
      if (next.length > SHELL_MAX_BUFFER) {
        truncated = true;
        return next.slice(0, SHELL_MAX_BUFFER);
      }
      return next;
    };
    child.stdout?.on('data', (chunk: Buffer) => (stdout = cap(stdout, chunk)));
    child.stderr?.on('data', (chunk: Buffer) => (stderr = cap(stderr, chunk)));
    let timer: NodeJS.Timeout | undefined;
    if (timeoutMs !== null) {
      timer = setTimeout(() => {
        timedOut = true;
        killProcessTree(child);
      }, timeoutMs);
    }
    let settled = false;
    const finish = (exitCode: number | null, spawnError?: string): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve({
        exitCode,
        stdout,
        stderr,
        timedOut,
        durationMs: Date.now() - started,
        truncated,
        spawnError,
      });
    };
    child.on('error', (err) => finish(127, err.message));
    child.on('close', (code) => finish(code));
  });
}

async function shellExec(args: Record<string, unknown>, ctx: CommandContext): Promise<CommandResult> {
  const command = typeof args.command === 'string' ? args.command : '';
  const cwd =
    typeof args.cwd === 'string' &&
    isWithinRoots(cwdSanitize(args.cwd, ctx.config.roots), ctx.config.roots)
      ? args.cwd
      : process.cwd();
  const timeoutMs = parseShellTimeout(args.timeoutMs);
  const detached = args.detached === true;

  if (!command) return { ok: false, error: 'command is required' };

  if (detached) {
    try {
      const child = child_process.spawn(command, [], {
        cwd,
        detached: true,
        shell: true,
        stdio: 'ignore',
        windowsHide: true,
      });
      child.unref();
      return {
        ok: true,
        output: { command, cwd, pid: child.pid, detached: true, timeoutMs: timeoutMs ?? 'inf' },
      };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? String(err) };
    }
  }

  const res = await runShellCaptured(command, cwd, timeoutMs);
  const effective = timeoutMs ?? 'inf';
  const output = {
    command,
    cwd,
    exitCode: res.exitCode,
    stdout: res.stdout,
    stderr: res.stderr,
    timedOut: res.timedOut,
    durationMs: res.durationMs,
    truncated: res.truncated,
    timeoutMs: effective,
  };
  if (res.spawnError) {
    return { ok: false, output, error: res.spawnError };
  }
  if (res.timedOut) {
    return {
      ok: false,
      output,
      error: 'command timed out after ' + timeoutMs + ' ms and was terminated',
    };
  }
  if (res.exitCode !== 0) {
    const tail = res.stderr.trim() ? ': ' + res.stderr.trim().slice(0, 400) : '';
    return { ok: false, output, error: 'command exited with code ' + res.exitCode + tail };
  }
  return { ok: true, output };
}

function cwdSanitize(cwd: string, roots: string[]): string {
  const normalized = path.normalize(cwd);
  const ok = roots.some((root) => {
    const n = path.normalize(root);
    return normalized === n || normalized.startsWith(n + path.sep);
  });
  return ok ? cwd : process.cwd();
}

/* ---------------- file.* ---------------- */

function fileRead(args: Record<string, unknown>, ctx: CommandContext): CommandResult {
  const file = typeof args.path === 'string' ? args.path : '';
  if (!file) return { ok: false, error: 'path is required' };
  if (!isWithinRoots(file, ctx.config.roots)) {
    return { ok: false, error: 'path outside declared roots' };
  }
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) {
      return { ok: false, error: 'path is not a file' };
    }
    const data = fs.readFileSync(file);
    // Return text when it looks like text, otherwise base64.
    const isText = data.length < 2_000_000 && !data.includes(0);
    return {
      ok: true,
      output: { path: file, size: data.length, isText,
        content: isText ? data.toString('utf8') : undefined,
        contentBase64: isText ? undefined : data.toString('base64') },
    };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

function fileWrite(args: Record<string, unknown>, ctx: CommandContext): CommandResult {
  const file = typeof args.path === 'string' ? args.path : '';
  const content = args.content;
  if (!file) return { ok: false, error: 'path is required' };
  if (!isWithinRoots(file, ctx.config.roots)) {
    return { ok: false, error: 'path outside declared roots' };
  }
  if (typeof content !== 'string') {
    return { ok: false, error: 'content must be a string' };
  }

  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  if (ctx.config.mode === 'edit' && fs.existsSync(file)) {
    const backup = `${file}.brain-bak-${Date.now()}`;
    try {
      fs.copyFileSync(file, backup);
    } catch {
      // non-fatal
    }
  }

  try {
    fs.writeFileSync(file, content, 'utf8');
    return { ok: true, output: { path: file, bytes: Buffer.byteLength(content, 'utf8') } };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

function fileList(args: Record<string, unknown>, ctx: CommandContext): CommandResult {
  const dir = typeof args.path === 'string' ? args.path : '.';
  if (!isWithinRoots(dir, ctx.config.roots)) {
    return { ok: false, error: 'path outside declared roots' };
  }
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    return {
      ok: true,
      output: {
        path: dir,
        entries: entries.map((e) => ({ name: e.name, isDirectory: e.isDirectory() })),
      },
    };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

function isWithinRoots(target: string, roots: string[]): boolean {
  if (!roots || roots.length === 0) return true;
  const normalized = path.normalize(target);
  return roots.some((root) => {
    const n = path.normalize(root);
    return (
      normalized === n ||
      normalized.startsWith(n + path.sep) ||
      normalized.startsWith(n + '/')
    );
  });
}

/* ---------------- computer.* ---------------- */

async function computerScreenshot(): Promise<CommandResult> {
  let png: Buffer;
  try {
    // dynamic import so the package is optional in this workspace
    const mod = await import('screenshot-desktop');
    const capture = (mod as any).default ?? (mod as any).screenshot;
    const buffer = await capture();
    png = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  } catch (err: any) {
    return {
      ok: false,
      error: `screenshot unavailable: ${err.message}. Install screenshot-desktop (npm install screenshot-desktop).`,
    };
  }

  const maxBytes = 2_000_000;
  let data = png;
  if (data.length > maxBytes) {
    // crude downscale hint; clients can request a region in v2
    data = data.subarray(0, maxBytes);
  }

  return {
    ok: true,
    output: {
      format: 'png',
      size: [0, 0], // filled by screenshot-desktop when supported
      dataBase64: data.toString('base64'),
      bytes: data.length,
      truncated: data.length !== png.length,
    },
  };
}

function robotjs(): any | null {
  try {
    return nodeRequire('robotjs');
  } catch {
    return null;
  }
}

function computerClick(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const x = typeof args.x === 'number' ? args.x : undefined;
  const y = typeof args.y === 'number' ? args.y : undefined;
  const button = typeof args.button === 'string' ? args.button : 'left';
  const count = typeof args.count === 'number' ? args.count : 1;
  // robotjs.mouseClick(button, double) clicks at the CURRENT cursor position and
  // ignores coordinates — so when x/y are given, move there first. (Without this,
  // click(x, y) fires wherever the mouse already is, missing the target.)
  if (x !== undefined && y !== undefined) rj.moveMouse(x, y);
  rj.mouseClick(button, count === 2);
  return { ok: true, output: { x: x ?? null, y: y ?? null, button, count } };
}

function robotjsPosition(): { x: number; y: number } | null {
  const rj = robotjs();
  if (!rj) return null;
  return rj.getMousePos();
}

function computerMove(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const x = typeof args.x === 'number' ? args.x : 0;
  const y = typeof args.y === 'number' ? args.y : 0;
  const steps = typeof args.steps === 'number' && args.steps > 1 ? args.steps : 1;
  const durationMs = typeof args.durationMs === 'number' ? args.durationMs : 0;

  if (steps <= 1 || durationMs <= 0) {
    rj.moveMouse(x, y);
    return { ok: true, output: { x, y, steps: 1, smooth: false } };
  }

  const start = rj.getMousePos();
  const dx = (x - start.x) / steps;
  const dy = (y - start.y) / steps;
  const delay = durationMs / steps;

  for (let i = 1; i <= steps; i++) {
    rj.moveMouse(start.x + dx * i, start.y + dy * i);
    if (delay > 0 && i < steps) {
      const startTime = Date.now();
      while (Date.now() - startTime < delay) {
        // busy wait for smooth movement
      }
    }
  }

  return { ok: true, output: { x, y, steps, smooth: true, durationMs } };
}

/* ---------------- mouse utility ---------------- */

function computerMouseMoveTo(args: Record<string, unknown>): CommandResult {
  return computerMove(args);
}

function computerMouseMoveBy(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const dx = typeof args.dx === 'number' ? args.dx : 0;
  const dy = typeof args.dy === 'number' ? args.dy : 0;
  const steps = typeof args.steps === 'number' && args.steps > 1 ? args.steps : 1;
  const durationMs = typeof args.durationMs === 'number' ? args.durationMs : 0;

  const start = rj.getMousePos();
  const targetX = start.x + dx;
  const targetY = start.y + dy;

  if (steps <= 1 || durationMs <= 0) {
    rj.moveMouse(targetX, targetY);
    return { ok: true, output: { from: start, to: { x: targetX, y: targetY }, dx, dy, steps: 1, smooth: false } };
  }

  const stepX = dx / steps;
  const stepY = dy / steps;
  const delay = durationMs / steps;

  for (let i = 1; i <= steps; i++) {
    rj.moveMouse(start.x + stepX * i, start.y + stepY * i);
    if (delay > 0 && i < steps) {
      const startTime = Date.now();
      while (Date.now() - startTime < delay) {
        // busy wait
      }
    }
  }

  return { ok: true, output: { from: start, to: { x: targetX, y: targetY }, dx, dy, steps, smooth: true, durationMs } };
}

function computerMouseGetPosition(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const pos = rj.getMousePos();
  return { ok: true, output: { x: pos.x, y: pos.y } };
}

function computerMouseDragPath(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const points = Array.isArray(args.points) ? args.points : [];
  const button = typeof args.button === 'string' ? args.button : 'left';
  const durationMs = typeof args.durationMs === 'number' ? args.durationMs : 0;

  if (!points.length) {
    return { ok: false, error: 'points is required' };
  }

  const start = rj.getMousePos();
  rj.moveMouse(start.x, start.y);
  rj.mouseToggle('down', button);

  let prev = start;
  for (const pt of points) {
    const x = typeof pt.x === 'number' ? pt.x : prev.x;
    const y = typeof pt.y === 'number' ? pt.y : prev.y;
    rj.moveMouse(x, y);
    prev = { x, y };
    if (durationMs > 0) {
      const startTime = Date.now();
      while (Date.now() - startTime < durationMs / points.length) {
        // busy wait
      }
    }
  }

  rj.mouseToggle('up', button);
  return { ok: true, output: { start, points: points.length, button, end: prev } };
}

/* ---------------- audio.* (Python sidecar) ---------------- */

function computerDrag(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const x = typeof args.x === 'number' ? args.x : 0;
  const y = typeof args.y === 'number' ? args.y : 0;
  const button = typeof args.button === 'string' ? args.button : 'left';
  rj.mouseDrag(x, y, button);
  return { ok: true, output: { x, y, button } };
}

function computerScroll(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const x = typeof args.x === 'number' ? args.x : 0;
  const y = typeof args.y === 'number' ? args.y : 0;
  const amount = typeof args.amount === 'number' ? args.amount : 0;
  const direction = typeof args.direction === 'string' ? args.direction : 'scroll';
  rj.scrollScroll(direction === 'scroll' ? amount : 0, amount, x, y);
  return { ok: true, output: { x, y, amount, direction } };
}

function computerType(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const text = typeof args.text === 'string' ? args.text : '';
  rj.typeString(text);
  return { ok: true, output: { chars: text.length } };
}

function computerKey(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const keys = Array.isArray(args.keys) ? args.keys : [];
  if (keys.length === 0) return { ok: false, error: 'keys is required' };
  const keyString = keys.map(String).join('+');
  rj.keyTap(keyString);
  return { ok: true, output: { keys: keyString } };
}

/* ---------------- audio.* (Python sidecar) ---------------- */

function findPython(): string {
  const candidates = ['python', 'python3', 'py'];
  for (const c of candidates) {
    try {
      child_process.execSync(`${c} --version`, { stdio: 'pipe', timeout: 3000 });
      return c;
    } catch {
      // try next
    }
  }
  throw new Error('python executable not found; install Python and add it to PATH');
}

function audioScriptPath(): string {
  // commands.js is at packages/node/src/; audio_service.py is at packages/audio/
  return path.join(__dirname, '..', '..', 'audio', 'audio_service.py');
}

interface AudioJob {
  cmd: Record<string, unknown>;
  timeoutMs: number;
  lines: any[];
  onLine?: (obj: any) => void;
  resolve: (lines: any[]) => void;
  reject: (err: Error) => void;
  timer?: NodeJS.Timeout;
  cmdId?: string;
}

// A single long-lived audio sidecar per node. Keeping it alive means the
// Whisper model stays warm between `computer.listen` calls and the mic can
// open immediately instead of waiting for Python/model startup each time.
let audioProc: child_process.ChildProcessWithoutNullStreams | null = null;
let audioStdoutBuf = '';
let audioStderrBuf = '';
let audioActiveJob: AudioJob | null = null;
const audioQueue: AudioJob[] = [];
let audioSeq = 0;

// Dynamic offloader: free the audio sidecar (and its warm Whisper model) once it
// has been idle. It restarts lazily on the next computer.speak/listen call.
registerResource({
  id: 'audio',
  getIdleMs: defaultIdleMs,
  isLoaded: () => audioProc !== null,
  offload: () => {
    if (audioProc) {
      try {
        audioProc.kill();
      } catch {
        // already gone
      }
      audioProc = null;
    }
  },
});

function ensureAudioProc(): child_process.ChildProcessWithoutNullStreams {
  if (audioProc && audioProc.exitCode === null && !audioProc.killed) return audioProc;

  const python = findPython();
  const script = audioScriptPath();
  if (!fs.existsSync(script)) throw new Error('audio service not found at ' + script);

  audioStdoutBuf = '';
  audioStderrBuf = '';
  const child = child_process.spawn(python, ['-u', script], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  audioProc = child;

  child.stdout.on('data', (d: Buffer) => {
    audioStdoutBuf += d.toString('utf8');
    let nl: number;
    while ((nl = audioStdoutBuf.indexOf('\n')) >= 0) {
      const line = audioStdoutBuf.slice(0, nl).trim();
      audioStdoutBuf = audioStdoutBuf.slice(nl + 1);
      if (!line) continue;
      let obj: any;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }
      const job = audioActiveJob;
      if (!job) continue;
      job.lines.push(obj);
      try {
        job.onLine?.(obj);
      } catch {
        // listener errors must not break the stdout parser
      }
      if (obj.type === 'result' && (!obj.ack || obj.ack === job.cmdId)) {
        finishAudioJob(job);
      } else if (obj.type === 'error' && obj.ack === job.cmdId) {
        finishAudioJob(job, new Error(String(obj.error ?? 'audio service error')));
      }
    }
  });

  child.stderr.on('data', (d: Buffer) => {
    audioStderrBuf = (audioStderrBuf + d.toString('utf8')).slice(-4000);
  });

  child.on('error', (err) => {
    if (audioProc === child) audioProc = null;
    if (audioActiveJob) finishAudioJob(audioActiveJob, err);
  });

  child.on('close', (code, signal) => {
    if (audioProc === child) audioProc = null;
    if (audioActiveJob) {
      const detail = audioStderrBuf.trim();
      const msg = detail
        ? `audio service exited (${code ?? signal}): ${detail}`
        : `audio service exited (${code ?? signal})`;
      finishAudioJob(audioActiveJob, new Error(msg));
    }
  });

  return child;
}

function finishAudioJob(job: AudioJob, err?: Error): void {
  if (audioActiveJob !== job) return;
  if (job.timer) clearTimeout(job.timer);
  audioActiveJob = null;
  if (err) job.reject(err);
  else job.resolve(job.lines);
  setImmediate(pumpAudioQueue);
}

function pumpAudioQueue(): void {
  if (audioActiveJob || audioQueue.length === 0) return;
  const job = audioQueue.shift()!;

  let child: child_process.ChildProcessWithoutNullStreams;
  try {
    child = ensureAudioProc();
  } catch (e: any) {
    job.reject(e instanceof Error ? e : new Error(String(e)));
    setImmediate(pumpAudioQueue);
    return;
  }

  audioActiveJob = job;
  audioSeq += 1;
  job.cmdId = `audio-${audioSeq}`;
  job.cmd = { ...job.cmd, id: job.cmdId };
  job.timer = setTimeout(() => {
    if (audioActiveJob !== job) return;
    finishAudioJob(job, new Error('audio service timeout'));
    try {
      child.kill();
    } catch {
      // ignore
    }
    if (audioProc === child) audioProc = null;
  }, job.timeoutMs);

  try {
    child.stdin.write(JSON.stringify(job.cmd) + '\n');
  } catch (e: any) {
    finishAudioJob(job, e instanceof Error ? e : new Error(String(e)));
  }
}

function enqueueAudio(
  cmdObj: Record<string, unknown>,
  timeoutMs: number,
  onLine?: (obj: any) => void
): Promise<any[]> {
  touch('audio');
  return new Promise((resolve, reject) => {
    audioQueue.push({ cmd: cmdObj, timeoutMs, lines: [], onLine, resolve, reject });
    pumpAudioQueue();
  });
}

async function computerSpeak(args: Record<string, unknown>): Promise<CommandResult> {
  const text = typeof args.text === 'string' ? args.text : '';
  const lang = typeof args.lang === 'string' ? args.lang : 'en';
  const voice = typeof args.voice === 'string' ? args.voice : undefined;

  if (!text) return { ok: false, error: 'text is required' };

  try {
    const lines = await enqueueAudio({ cmd: 'speak', text, lang, voice }, 30000);
    for (const obj of lines) {
      if (obj.type === 'result' && obj.cmd === 'speak') {
        return { ok: obj.ok, output: obj, error: obj.error };
      }
    }
    return { ok: false, error: 'no speak result from audio service' };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}

async function computerListen(args: Record<string, unknown>): Promise<CommandResult> {
  const lang = typeof args.lang === 'string' ? args.lang : 'auto';
  const rawDuration =
    typeof args.durationMs === 'number' ? args.durationMs
      : typeof args.duration_ms === 'number' ? args.duration_ms
        : 60000;
  // Hard safety ceiling only; listening normally ends after silenceMs of quiet.
  const durationMs = Math.max(5000, Math.min(60000, rawDuration));
  const rawSilence =
    typeof args.silenceMs === 'number' ? args.silenceMs
      : typeof args.silence_ms === 'number' ? args.silence_ms
        : 3000;
  const silenceMs = Math.max(500, Math.min(10000, rawSilence));
  const rawInitialSilence =
    typeof args.initialSilenceMs === 'number' ? args.initialSilenceMs
      : typeof args.initial_silence_ms === 'number' ? args.initial_silence_ms
        : 30000;
  const initialSilenceMs = Math.max(3000, Math.min(60000, rawInitialSilence));
  const rmsThreshold =
    typeof args.rmsThreshold === 'number' ? args.rmsThreshold
      : typeof args.rms_threshold === 'number' ? args.rms_threshold
        : 0.008;

  try {
    const lines = await enqueueAudio(
      {
        cmd: 'listen',
        lang,
        durationMs,
        silence_ms: silenceMs,
        initial_silence_ms: initialSilenceMs,
        rms_threshold: rmsThreshold,
        stream: true,
      },
      20000 + durationMs
    );

    let micReady = false;
    let partial = '';
    let spokenLang = lang;
    let serviceError: string | undefined;
    const finals: string[] = [];

    for (const obj of lines) {
      if (obj.type === 'status' && obj.message === 'mic_ready') {
        micReady = true;
      } else if (obj.type === 'caption' && typeof obj.text === 'string') {
        if (typeof obj.lang === 'string' && obj.lang) spokenLang = obj.lang;
        if (obj.final === true) {
          finals.push(obj.text);
        } else {
          partial = obj.text;
        }
      } else if (obj.type === 'error' && typeof obj.error === 'string') {
        serviceError = obj.error;
      }
    }

    const text = finals.length > 0 ? finals.join(' ').trim() : partial.trim();
    const captions = finals.length > 0 ? finals : partial ? [partial] : [];

    if (serviceError && !micReady) {
      return { ok: false, error: serviceError };
    }
    return {
      ok: true,
      output: {
        text,
        captions,
        final: finals.length > 0,
        lang: spokenLang,
        mic_ready: micReady,
        durationMs,
        silenceMs,
        initialSilenceMs,
      },
    };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}

/* ---------------- git.* ---------------- */

function gitCommand(args: Record<string, unknown>, sub: string[]): CommandResult {
  const repo = typeof args.path === 'string' ? args.path : process.cwd();
  try {
    const result = child_process.execSync(`git ${sub.join(' ')}`, {
      cwd: repo,
      encoding: 'utf8',
      maxBuffer: 5 * 1024 * 1024,
      windowsHide: true,
    });
    return { ok: true, output: result.trim() };
  } catch (err: any) {
    return { ok: false, error: err.stderr ?? err.message };
  }
}

function gitStatus(args: Record<string, unknown>, ctx: CommandContext): CommandResult {
  const repo = typeof args.path === 'string' ? args.path : process.cwd();
  if (!isWithinRoots(repo, ctx.config.roots)) {
    return { ok: false, error: 'path outside declared roots' };
  }
  return gitCommand(args, ['status', '--porcelain']);
}

function gitPull(args: Record<string, unknown>, ctx: CommandContext): CommandResult {
  const repo = typeof args.path === 'string' ? args.path : process.cwd();
  if (!isWithinRoots(repo, ctx.config.roots)) {
    return { ok: false, error: 'path outside declared roots' };
  }
  return gitCommand(args, ['pull']);
}

function gitCommit(args: Record<string, unknown>, ctx: CommandContext): CommandResult {
  const repo = typeof args.path === 'string' ? args.path : process.cwd();
  if (!isWithinRoots(repo, ctx.config.roots)) {
    return { ok: false, error: 'path outside declared roots' };
  }
  const message = typeof args.message === 'string' ? args.message : 'brain commit';
  return gitCommand(args, ['commit', '-am', message]);
}


