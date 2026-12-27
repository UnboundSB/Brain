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

import {
  appendAudit,
  auditPath,
  hashString,
  safetyVerdict,
  type SafetyVerdict,
} from './safety.js';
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

  if (verdict.approvalRequired) {
    await record(ctx, tool, args, 'pending_approval', 'awaiting human approval');
    return {
      ok: false,
      error: `approval_required: ${tool} needs human approval before execution`,
    };
  }

  try {
    const result = await dispatch(tool, args, ctx);
    await record(ctx, tool, args, 'ok');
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
      nexusVersion: ctx.config.version,
      mode: ctx.config.mode,
      tags: ctx.config.tags,
      hostname: os.hostname(),
      uptime: process.uptime(),
    },
  };
}

/* ---------------- shell.exec ---------------- */

function shellExec(args: Record<string, unknown>, ctx: CommandContext): CommandResult {
  const command = typeof args.command === 'string' ? args.command : '';
  const cwd =
    typeof args.cwd === 'string' &&
    isWithinRoots(cwdSanitize(args.cwd, ctx.config.roots), ctx.config.roots)
      ? args.cwd
      : process.cwd();
  const timeoutMs = typeof args.timeoutMs === 'number' ? args.timeoutMs : 30000;
  const detached = args.detached === true;

  if (!command) return { ok: false, error: 'command is required' };

  try {
    if (detached) {
      const child = child_process.spawn(command, [], {
        cwd,
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
      return { ok: true, output: { pid: child.pid, detached: true } };
    }

    const result = child_process.execSync(command, {
      cwd,
      timeout: timeoutMs,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true,
    });
    return { ok: true, output: { command, stdout: result, exitCode: 0 } };
  } catch (err: any) {
    const stdout = err.stdout != null ? err.stdout : '';
    const stderr = err.stderr != null ? err.stderr : err.message;
    return {
      ok: false,
      output: { command, stdout, stderr, exitCode: err.status ?? -1 },
      error: stderr || err.message,
    };
  }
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
    const backup = `${file}.nexus-bak-${Date.now()}`;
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
    return require('robotjs');
  } catch {
    return null;
  }
}

function computerClick(args: Record<string, unknown>): CommandResult {
  const rj = robotjs();
  if (!rj) {
    return { ok: false, error: 'robotjs not installed (npm install robotjs)' };
  }
  const x = typeof args.x === 'number' ? args.x : 0;
  const y = typeof args.y === 'number' ? args.y : 0;
  const button = typeof args.button === 'string' ? args.button : 'left';
  const count = typeof args.count === 'number' ? args.count : 1;
  rj.mouseClick(button, count === 2, x, y);
  return { ok: true, output: { x, y, button, count } };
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

function spawnAudio(cmdObj: Record<string, unknown>): Promise<string> {
  return new Promise((resolve, reject) => {
    let python: string;
    try {
      python = findPython();
    } catch (e) {
      reject(e);
      return;
    }
    const script = audioScriptPath();
    if (!fs.existsSync(script)) {
      reject(new Error('audio service not found at ' + script));
      return;
    }

    const child = child_process.spawn(python, [script], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));

    const timeout = setTimeout(() => {
      try { child.stdin.end(); } catch {}
      child.kill();
      reject(new Error('audio service timeout'));
    }, 30000);

    child.on('close', () => {
      clearTimeout(timeout);
      if (stderr && !stdout.trim()) {
        reject(new Error(stderr || 'audio service failed'));
        return;
      }
      resolve(stdout);
    });

    child.on('error', (e) => {
      clearTimeout(timeout);
      reject(e);
    });

    const line = JSON.stringify(cmdObj) + '\n';
    child.stdin.write(line);
    child.stdin.end();
  });
}

async function computerSpeak(args: Record<string, unknown>): Promise<CommandResult> {
  const text = typeof args.text === 'string' ? args.text : '';
  const lang = typeof args.lang === 'string' ? args.lang : 'en';
  const voice = typeof args.voice === 'string' ? args.voice : undefined;

  if (!text) return { ok: false, error: 'text is required' };

  try {
    const stdout = await spawnAudio({ cmd: 'speak', text, lang, voice });
    const lines = stdout.trim().split('\n').filter(Boolean);
    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (obj.type === 'result' && obj.cmd === 'speak') {
          return { ok: obj.ok, output: obj, error: obj.error };
        }
      } catch {
        // ignore non-JSON lines
      }
    }
    return { ok: false, error: 'no speak result from audio service' };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}

async function computerListen(args: Record<string, unknown>): Promise<CommandResult> {
  const lang = typeof args.lang === 'string' ? args.lang : 'auto';
  const durationMs = typeof args.durationMs === 'number' ? args.durationMs : 10000;

  try {
    const stdout = await spawnAudio({ cmd: 'listen', lang, stream: true });
    const captions: string[] = [];
    const lines = stdout.trim().split('\n').filter(Boolean);
    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (obj.type === 'caption' && typeof obj.text === 'string') {
          captions.push(obj.text);
        }
      } catch {
        // ignore non-JSON lines
      }
    }
    return {
      ok: true,
      output: { captions, text: captions.join(' '), lang },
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
  const message = typeof args.message === 'string' ? args.message : 'nexus commit';
  return gitCommand(args, ['commit', '-am', message]);
}


