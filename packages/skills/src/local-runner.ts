/**
 * Local runner for `brain skill run --execute`.
 *
 * Runs the body tools that make sense on the machine where the CLI is running
 * (shell, files, git). Node-bound tools (`computer.*`, `system.info`) and
 * agent-level tools (`web.search`) are reported as `agent` steps so the calling
 * agent knows to perform them itself (or run the playbook through MCP
 * `skill.run` with a `nodeId`).
 */

import * as child_process from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { SkillStepRunner, StepOutcome } from './playbook.js';

export interface LocalRunnerOptions {
  /** Base directory for relative paths and commands. Default process.cwd(). */
  cwd?: string;
  /** Default command timeout in ms. Default 120000. */
  timeoutMs?: number;
}

interface ProcResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  durationMs: number;
  error?: string;
}

function killTree(child: child_process.ChildProcess): void {
  if (!child.pid) return;
  if (process.platform === 'win32') {
    try {
      child_process.execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
    } catch {
      try {
        child.kill();
      } catch {
        // already gone
      }
    }
  } else {
    try {
      child.kill('SIGTERM');
    } catch {
      // already gone
    }
  }
}

function runProcess(file: string, args: string[], cwd: string, timeoutMs: number): Promise<ProcResult> {
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let child: child_process.ChildProcess;
    try {
      child = child_process.spawn(file, args, {
        cwd,
        env: { ...process.env },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (err: any) {
      resolve({
        exitCode: 127,
        stdout: '',
        stderr: '',
        timedOut: false,
        durationMs: Date.now() - started,
        error: err?.message ?? String(err),
      });
      return;
    }
    child.stdout?.on('data', (chunk: Buffer) => (stdout += chunk.toString('utf8')));
    child.stderr?.on('data', (chunk: Buffer) => (stderr += chunk.toString('utf8')));
    let timer: NodeJS.Timeout | undefined;
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        killTree(child);
      }, timeoutMs);
    }
    let settled = false;
    const finish = (res: ProcResult): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(res);
    };
    child.on('error', (err) => {
      finish({
        exitCode: 127,
        stdout,
        stderr,
        timedOut,
        durationMs: Date.now() - started,
        error: err.message,
      });
    });
    child.on('close', (code) => {
      finish({ exitCode: code, stdout, stderr, timedOut, durationMs: Date.now() - started });
    });
  });
}

function shellInvocation(command: string): { file: string; args: string[] } {
  if (process.platform === 'win32') {
    return {
      file: process.env.BRAIN_SHELL || 'powershell.exe',
      args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command],
    };
  }
  return { file: process.env.SHELL || 'bash', args: ['-lc', command] };
}

function errMsg(err: any): string {
  return err?.message ?? String(err);
}

export function createLocalRunner(opts: LocalRunnerOptions = {}): SkillStepRunner {
  const baseCwd = path.resolve(opts.cwd ?? process.cwd());
  const defaultTimeout = opts.timeoutMs ?? 120000;

  const resolveCwd = (value: unknown): string =>
    typeof value === 'string' && value.trim() ? path.resolve(baseCwd, value) : baseCwd;
  const resolveFile = (value: unknown): string => {
    if (typeof value !== 'string' || !value.trim()) throw new Error('path is required');
    return path.resolve(baseCwd, value);
  };

  return async (step): Promise<StepOutcome> => {
    const tool = step.tool;
    const args = step.args ?? {};

    try {
      switch (tool) {
        case 'shell.exec': {
          const command = typeof args.command === 'string' ? args.command : '';
          if (!command.trim()) return { status: 'error', error: 'shell.exec requires args.command' };
          const cwd = resolveCwd(args.cwd);
          const timeoutMs = typeof args.timeoutMs === 'number' && args.timeoutMs > 0 ? args.timeoutMs : defaultTimeout;
          const inv = shellInvocation(command);
          const res = await runProcess(inv.file, inv.args, cwd, timeoutMs);
          const output = {
            command,
            cwd,
            exitCode: res.exitCode,
            stdout: res.stdout,
            stderr: res.stderr,
            timedOut: res.timedOut,
            durationMs: res.durationMs,
          };
          if (res.error) return { status: 'error', error: res.error, output };
          if (res.timedOut) return { status: 'error', error: `command timed out after ${timeoutMs} ms`, output };
          if (res.exitCode !== 0) {
            return {
              status: 'error',
              error: `command exited with code ${res.exitCode}${res.stderr.trim() ? `: ${res.stderr.trim().slice(0, 400)}` : ''}`,
              output,
            };
          }
          return { status: 'ok', output };
        }

        case 'file.read': {
          const file = resolveFile(args.path);
          const content = fs.readFileSync(file, 'utf8');
          return { status: 'ok', output: { path: file, size: Buffer.byteLength(content, 'utf8'), content } };
        }

        case 'file.write': {
          const file = resolveFile(args.path);
          if (typeof args.content !== 'string') return { status: 'error', error: 'file.write requires string args.content' };
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, args.content, 'utf8');
          return { status: 'ok', output: { path: file, bytes: Buffer.byteLength(args.content, 'utf8') } };
        }

        case 'file.list': {
          const dir = typeof args.path === 'string' && args.path.trim() ? resolveFile(args.path) : baseCwd;
          const entries = fs.readdirSync(dir, { withFileTypes: true }).map((e) => ({
            name: e.name,
            isDirectory: e.isDirectory(),
          }));
          return { status: 'ok', output: { path: dir, entries } };
        }

        case 'git.status':
        case 'git.pull':
        case 'git.commit': {
          const repo = resolveCwd(args.path);
          const gitArgs =
            tool === 'git.status'
              ? ['status', '--porcelain']
              : tool === 'git.pull'
                ? ['pull']
                : ['commit', '-am', typeof args.message === 'string' && args.message ? args.message : 'brain commit'];
          const res = await runProcess('git', gitArgs, repo, defaultTimeout);
          const out = res.stdout.trim();
          if (res.error) return { status: 'error', error: res.error };
          if (res.exitCode !== 0) {
            return { status: 'error', error: res.stderr.trim() || `git exited with code ${res.exitCode}`, output: out };
          }
          return { status: 'ok', output: out };
        }

        case 'web.search':
          return {
            status: 'agent',
            output: {
              tool,
              args,
              message: 'Agent step: perform this web search with your own web search tool, then continue.',
            },
          };

        default:
          if (tool.startsWith('computer.') || tool === 'system.info') {
            return {
              status: 'agent',
              output: {
                tool,
                args,
                message: `${tool} requires a Nexus node — run this playbook through MCP skill.run with execute:true and a nodeId, or call ${tool} directly.`,
              },
            };
          }
          return {
            status: 'error',
            error: `Unknown tool "${tool}". Local runner supports shell.exec, file.read/write/list, git.status/pull/commit.`,
          };
      }
    } catch (err: any) {
      return { status: 'error', error: errMsg(err) };
    }
  };
}
