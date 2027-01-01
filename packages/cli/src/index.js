#!/usr/bin/env node
/**
 * brain CLI — standalone command-line utility for The Brain.
 *
 * Runs general shell commands, executes small code snippets or script files,
 * and provides an interactive terminal (REPL) with directory tracking.
 * Zero external dependencies: everything here uses Node built-ins only.
 *
 * Usage:
 *   brain run "<shell command>"        run a PowerShell/cmd/bash/sh command
 *   brain code -l python "print(1)"    execute a code snippet or --file script
 *   brain shell                        interactive terminal
 */
import * as child_process from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as readline from 'readline';
import { fileURLToPath } from 'url';
import { runMemoryCli } from '../../memory/src/cli.js';
import { runSkillsCli } from '../../skills/src/cli.js';
import { runPermitCli } from '../../node/src/permit-cli.js';
export const VERSION = '0.1.0';
const SHELL_ALIASES = {
    powershell: 'powershell',
    ps: 'powershell',
    ps1: 'powershell',
    pwsh: 'pwsh',
    cmd: 'cmd',
    bat: 'cmd',
    batch: 'cmd',
    bash: 'bash',
    sh: 'sh',
};
export function defaultShell() {
    return process.platform === 'win32' ? 'powershell' : 'bash';
}
export function normalizeShell(input) {
    if (!input)
        return defaultShell();
    const kind = SHELL_ALIASES[input.toLowerCase()];
    if (!kind) {
        throw new Error(`Unsupported shell "${input}". Use one of: powershell, pwsh, cmd, bash, sh`);
    }
    return kind;
}
export function shellSpec(kind) {
    switch (kind) {
        case 'powershell':
            return {
                command: process.platform === 'win32' ? 'powershell.exe' : 'powershell',
                argsFor: (cmd) => [
                    '-NoLogo',
                    '-NoProfile',
                    '-NonInteractive',
                    '-ExecutionPolicy',
                    'Bypass',
                    '-Command',
                    cmd,
                ],
            };
        case 'pwsh':
            return {
                command: 'pwsh',
                argsFor: (cmd) => ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', cmd],
            };
        case 'cmd':
            return {
                command: process.env.ComSpec || 'cmd.exe',
                argsFor: (cmd) => ['/d', '/s', '/c', cmd],
            };
        case 'bash':
            return { command: 'bash', argsFor: (cmd) => ['-lc', cmd] };
        case 'sh':
            return { command: 'sh', argsFor: (cmd) => ['-c', cmd] };
    }
}
function killTree(child) {
    if (!child.pid)
        return;
    if (process.platform === 'win32') {
        try {
            child_process.execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
                stdio: 'ignore',
                windowsHide: true,
            });
        }
        catch {
            try {
                child.kill();
            }
            catch {
                // already gone
            }
        }
    }
    else {
        try {
            child.kill('SIGTERM');
        }
        catch {
            // already gone
        }
    }
}
function runProcess(file, args, opts = {}) {
    return new Promise((resolve) => {
        const started = Date.now();
        const cwd = opts.cwd ? path.resolve(opts.cwd) : process.cwd();
        const inherit = Boolean(opts.inherit);
        const stream = !inherit && !opts.quiet;
        const label = opts.commandLabel ?? file;
        let stdout = '';
        let stderr = '';
        let timedOut = false;
        let child;
        try {
            child = child_process.spawn(file, args, {
                cwd,
                stdio: inherit ? 'inherit' : ['inherit', 'pipe', 'pipe'],
                windowsHide: true,
                env: { ...process.env },
            });
        }
        catch (err) {
            resolve({
                exitCode: 127,
                signal: null,
                stdout: '',
                stderr: err?.message ?? String(err),
                durationMs: Date.now() - started,
                timedOut: false,
                command: label,
            });
            return;
        }
        if (!inherit) {
            child.stdout?.on('data', (chunk) => {
                stdout += chunk.toString('utf8');
                if (stream)
                    process.stdout.write(chunk);
            });
            child.stderr?.on('data', (chunk) => {
                const text = chunk.toString('utf8');
                stderr += text;
                if (stream)
                    process.stderr.write(chunk);
            });
        }
        let timer;
        if (opts.timeoutMs && opts.timeoutMs > 0) {
            timer = setTimeout(() => {
                timedOut = true;
                killTree(child);
            }, opts.timeoutMs);
        }
        let settled = false;
        const finish = (result) => {
            if (settled)
                return;
            settled = true;
            if (timer)
                clearTimeout(timer);
            resolve(result);
        };
        child.on('error', (err) => {
            finish({
                exitCode: 127,
                signal: null,
                stdout,
                stderr: stderr || err.message,
                durationMs: Date.now() - started,
                timedOut,
                command: label,
            });
        });
        child.on('close', (code, signal) => {
            finish({
                exitCode: code,
                signal,
                stdout,
                stderr,
                durationMs: Date.now() - started,
                timedOut,
                command: label,
            });
        });
    });
}
export function runShellCommand(command, opts = {}) {
    const kind = normalizeShell(typeof opts.shell === 'string' ? opts.shell : undefined);
    const spec = shellSpec(kind);
    return runProcess(spec.command, spec.argsFor(command), { ...opts, commandLabel: command });
}
const LANG_ALIASES = {
    py: 'python',
    python: 'python',
    python3: 'python',
    js: 'node',
    node: 'node',
    javascript: 'node',
    mjs: 'node',
    cjs: 'node',
    ps1: 'powershell',
    ps: 'powershell',
    powershell: 'powershell',
    pwsh: 'pwsh',
    sh: 'sh',
    bash: 'bash',
    shell: 'sh',
    bat: 'cmd',
    cmd: 'cmd',
    batch: 'cmd',
};
export function normalizeLang(input) {
    const lang = LANG_ALIASES[input.toLowerCase()];
    if (!lang) {
        throw new Error(`Unsupported language "${input}". Use one of: python, node, powershell, pwsh, bash, sh, cmd`);
    }
    return lang;
}
function guessLangFromFile(file) {
    const ext = path.extname(file).toLowerCase();
    if (ext === '.py' || ext === '.pyw')
        return 'python';
    if (ext === '.js' || ext === '.mjs' || ext === '.cjs' || ext === '.ts')
        return 'node';
    if (ext === '.ps1' || ext === '.psm1')
        return 'powershell';
    if (ext === '.sh' || ext === '.bash')
        return 'bash';
    if (ext === '.bat' || ext === '.cmd')
        return 'cmd';
    return undefined;
}
export function guessLang(code) {
    if (/^\s*#!.*\bpython/i.test(code))
        return 'python';
    if (/^\s*#!.*\bnode\b/i.test(code))
        return 'node';
    if (/^\s*#!.*\b(bash|sh)\b/i.test(code))
        return 'bash';
    if (/\bWrite-(Host|Output|Error)\b|\$env:|\bGet-[A-Z]\w+/.test(code))
        return 'powershell';
    if (/\b(import|export)\s.+from\s+['"]|^\s*import\s+['"]|\bconsole\.(log|error|warn)\b|\b(const|let|var|function)\s+\w+|\w+\s*=>/m.test(code)) {
        return 'node';
    }
    if (/(^|\n)\s*(def|class)\s+\w+|\bprint\s*\(|\bimport\s+\w+/m.test(code))
        return 'python';
    return 'node';
}
function tempFileFor(lang, code) {
    let ext;
    if (lang === 'python')
        ext = '.py';
    else if (lang === 'node') {
        const esm = /^\s*(import|export)\s/m.test(code) || /\bimport\s*\(/.test(code);
        ext = esm ? '.mjs' : '.cjs';
    }
    else if (lang === 'powershell' || lang === 'pwsh')
        ext = '.ps1';
    else if (lang === 'bash' || lang === 'sh')
        ext = '.sh';
    else
        ext = '.cmd';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-run-'));
    const file = path.join(dir, `snippet${ext}`);
    fs.writeFileSync(file, code, 'utf8');
    return file;
}
function interpreterFor(lang, scriptPath) {
    switch (lang) {
        case 'python':
            return {
                file: process.env.BRAIN_PYTHON || process.env.PYTHON || 'python',
                args: ['-u', scriptPath],
            };
        case 'node':
            return { file: process.execPath, args: [scriptPath] };
        case 'powershell':
            return {
                file: process.platform === 'win32' ? 'powershell.exe' : 'powershell',
                args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
            };
        case 'pwsh':
            return { file: 'pwsh', args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', scriptPath] };
        case 'bash':
            return { file: 'bash', args: [scriptPath] };
        case 'sh':
            return { file: 'sh', args: [scriptPath] };
        case 'cmd':
            return {
                file: process.env.ComSpec || 'cmd.exe',
                args: ['/d', '/s', '/c', `"${scriptPath}"`],
            };
    }
}
export async function runCode(source, opts = {}) {
    let code;
    let sourceFile;
    let langInput = opts.lang;
    if (opts.file) {
        sourceFile = path.resolve(opts.file);
        code = fs.readFileSync(sourceFile, 'utf8');
        if (!langInput)
            langInput = guessLangFromFile(sourceFile);
    }
    else {
        code = source.code ?? '';
    }
    if (!code.trim()) {
        throw new Error('no code provided');
    }
    const lang = normalizeLang(langInput ?? guessLang(code));
    let scriptPath;
    let tempDir;
    const sourceExt = sourceFile ? path.extname(sourceFile).toLowerCase() : '';
    const sourceMatches = sourceFile !== undefined &&
        ((lang === 'python' && (sourceExt === '.py' || sourceExt === '.pyw')) ||
            (lang === 'node' && ['.js', '.mjs', '.cjs'].includes(sourceExt)) ||
            (lang === 'powershell' && sourceExt === '.ps1') ||
            (lang === 'pwsh' && sourceExt === '.ps1') ||
            (lang === 'bash' && (sourceExt === '.sh' || sourceExt === '.bash')) ||
            (lang === 'sh' && (sourceExt === '.sh' || sourceExt === '.bash')) ||
            (lang === 'cmd' && (sourceExt === '.cmd' || sourceExt === '.bat')));
    if (sourceFile && sourceMatches) {
        scriptPath = sourceFile;
    }
    else {
        scriptPath = tempFileFor(lang, code);
        tempDir = path.dirname(scriptPath);
    }
    try {
        const spec = interpreterFor(lang, scriptPath);
        const result = await runProcess(spec.file, spec.args, {
            ...opts,
            commandLabel: `${lang} ${sourceFile ?? '<snippet>'}`,
        });
        return { ...result, lang };
    }
    finally {
        if (tempDir) {
            try {
                fs.rmSync(tempDir, { recursive: true, force: true });
            }
            catch {
                // best-effort cleanup
            }
        }
    }
}
/* ------------------------------------------------------------------ */
/* Interactive shell                                                   */
/* ------------------------------------------------------------------ */
function makePrompt(cwd, shell) {
    return `brain ${cwd} [${shell}]> `;
}
function changeDirectory(input, cwd, previousCwd) {
    let arg = input.replace(/^:?cd\b/i, '').trim();
    if (process.platform === 'win32' && /^\/d\b/i.test(arg)) {
        arg = arg.replace(/^\/d\b/i, '').trim();
    }
    if (!arg) {
        arg = os.homedir();
    }
    else if (arg === '-') {
        arg = previousCwd;
    }
    else {
        arg = arg.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
        if (!path.isAbsolute(arg))
            arg = path.resolve(cwd, arg);
    }
    const resolved = path.resolve(arg);
    try {
        if (!fs.statSync(resolved).isDirectory()) {
            return { cwd, previousCwd, error: `Not a directory: ${resolved}` };
        }
    }
    catch {
        return { cwd, previousCwd, error: `No such directory: ${resolved}` };
    }
    return { cwd: resolved, previousCwd: cwd };
}
export async function runInteractiveShell(opts = {}) {
    let shell = normalizeShell(typeof opts.shell === 'string' ? opts.shell : undefined);
    let cwd = opts.cwd ? path.resolve(opts.cwd) : process.cwd();
    let previousCwd = cwd;
    const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        terminal: interactive,
        prompt: makePrompt(cwd, shell),
    });
    const queue = [];
    let waiting = null;
    let closed = false;
    rl.on('line', (line) => {
        if (waiting) {
            const w = waiting;
            waiting = null;
            w(line);
        }
        else {
            queue.push(line);
        }
    });
    rl.on('close', () => {
        closed = true;
        if (waiting) {
            const w = waiting;
            waiting = null;
            w(null);
        }
    });
    rl.on('SIGINT', () => {
        if (interactive) {
            process.stdout.write('\n');
            rl.setPrompt(makePrompt(cwd, shell));
            rl.prompt();
        }
    });
    const nextLine = () => {
        if (queue.length > 0)
            return Promise.resolve(queue.shift());
        if (closed)
            return Promise.resolve(null);
        return new Promise((resolve) => {
            waiting = resolve;
        });
    };
    const out = (s = '') => process.stdout.write(s + '\n');
    if (interactive) {
        out(`Brain shell (${shell}) — :help for commands, exit to quit.`);
    }
    const printShellHelp = () => {
        out('Commands:');
        out('  <command>          run in the current shell (PowerShell by default on Windows)');
        out('  cd [dir]           change the working directory (cd - goes back)');
        out('  :shell <kind>      switch shell: powershell, pwsh, cmd, bash, sh');
        out('  :code <lang> <code> run a code snippet (python, node, powershell, bash, cmd)');
        out('  :cwd               print the current directory');
        out('  :clear             clear the terminal');
        out('  :help              show this help');
        out('  exit | quit        leave the shell');
    };
    try {
        while (true) {
            if (interactive) {
                rl.setPrompt(makePrompt(cwd, shell));
                rl.prompt();
            }
            const line = await nextLine();
            if (line === null)
                break;
            const input = line.trim();
            if (!input)
                continue;
            if (['exit', 'quit', ':q', ':quit'].includes(input.toLowerCase()))
                break;
            if (input === ':help' || input === 'help?') {
                printShellHelp();
                continue;
            }
            if (input === ':cwd' || input === ':pwd') {
                out(cwd);
                continue;
            }
            if (input === ':clear' || input === ':cls') {
                process.stdout.write('\x1b[2J\x1b[H');
                continue;
            }
            if (input === ':shells') {
                out('powershell, pwsh, cmd, bash, sh');
                continue;
            }
            if (input === ':shell' || input.startsWith(':shell ')) {
                const arg = input.slice(6).trim();
                if (!arg) {
                    out(`shell: ${shell}`);
                }
                else {
                    try {
                        shell = normalizeShell(arg);
                        out(`shell: ${shell}`);
                    }
                    catch (e) {
                        out(e?.message ?? String(e));
                    }
                }
                continue;
            }
            if (input.startsWith(':code ')) {
                const rest = input.slice(6).trim();
                const space = rest.indexOf(' ');
                const lang = space === -1 ? rest : rest.slice(0, space);
                const snippet = space === -1 ? '' : rest.slice(space + 1).trim();
                if (!snippet) {
                    out('usage: :code <lang> <code>');
                    continue;
                }
                rl.pause();
                try {
                    const res = await runCode({ code: snippet }, { lang, cwd });
                    if (res.exitCode !== 0 && res.exitCode !== null)
                        out(`[exit ${res.exitCode}]`);
                }
                catch (e) {
                    out(`code: ${e?.message ?? String(e)}`);
                }
                finally {
                    rl.resume();
                }
                continue;
            }
            if (input === 'cd' || /^:?cd\s/i.test(input)) {
                const next = changeDirectory(input, cwd, previousCwd);
                if (next.error) {
                    out(next.error);
                }
                else {
                    cwd = next.cwd;
                    previousCwd = next.previousCwd;
                }
                continue;
            }
            rl.pause();
            try {
                const res = await runShellCommand(input, { cwd, shell, inherit: true });
                if (res.exitCode !== 0 && res.exitCode !== null)
                    out(`[exit ${res.exitCode}]`);
            }
            catch (e) {
                out(`shell: ${e?.message ?? String(e)}`);
            }
            finally {
                rl.resume();
            }
        }
    }
    finally {
        rl.close();
    }
    return 0;
}
/* ------------------------------------------------------------------ */
/* CLI argument parsing                                                */
/* ------------------------------------------------------------------ */
export function parseDuration(input) {
    const t = input.trim();
    if (/^inf(inity)?$/i.test(t))
        return 0; // 0 = no timeout, the command runs to completion
    const m = /^(\d+(?:\.\d+)?)(ms|s|m)?$/i.exec(t);
    if (!m)
        throw new Error(`Invalid timeout "${input}" (use e.g. 500ms, 5s, 2m, inf)`);
    const n = Number(m[1]);
    const unit = (m[2] ?? 'ms').toLowerCase();
    if (unit === 'ms')
        return n;
    if (unit === 's')
        return n * 1000;
    return n * 60000;
}
function readStdin() {
    return new Promise((resolve, reject) => {
        let data = '';
        process.stdin.setEncoding('utf8');
        process.stdin.on('data', (chunk) => (data += chunk));
        process.stdin.on('end', () => resolve(data));
        process.stdin.on('error', reject);
    });
}
function printMainHelp() {
    process.stdout.write(`Brain CLI v${VERSION} — run commands, code, and terminals from one utility.

Usage:
  brain <command> [options]

Commands:
  run, exec      Run a shell command and stream its output
  code, eval     Execute a code snippet or script file (python, node, powershell, bash, cmd)
  shell, repl    Interactive terminal with directory tracking
  memory, mem    Fast refreshable agent memory: task tree, focus task, facts, links
  skill, skills  Reusable skills: list, search, show, run playbooks, add, learn from traces
  permit, permits  Grant/deny permits for gated agent actions (human-only: list/grant/approve/deny/revoke)
  help           Show this help
  version        Print version

Examples:
  brain run "dir"                          run in the default shell (PowerShell on Windows)
  brain run -s cmd "ipconfig /all"         run in cmd.exe
  brain run -C ./packages -t 30s "npm test"
  brain code -l python "print(6 * 7)"      run a Python snippet
  brain code "console.log(6 * 7)"          auto-detects Node / Python / PowerShell
  brain code --file scripts/demo.py        run a script file
  brain shell                              interactive terminal
  brain memory context                     read the live working memory
  brain memory add task "Ship memory" --focus
  brain memory complete <id> --note "tests pass"
  brain skill list                         list built-in playbooks and SKILL.md skills
  brain skill run deploy_static_site --var siteDir=./site --json
  brain skill learn deploy_static_site --description "..." --trace trace.json
  brain permit list                          show standing grants + pending agent requests
  brain permit approve <pendingId>           allow a gated action the agent asked for

Run "brain run --help", "brain code --help", "brain memory help", "brain skill help" or "brain permit help" for details.
`);
}
function printRunHelp() {
    process.stdout.write(`Usage: brain run [options] <command...>

Runs a shell command, streams stdout/stderr live, and exits with the command's exit code.

Options:
  -C, --cwd <dir>        Working directory (default: current directory)
  -s, --shell <kind>     powershell (default on Windows), pwsh, cmd, bash, sh
  -t, --timeout <dur>    Kill the command after a duration (e.g. 500ms, 30s, 2m, inf)
  -q, --quiet            Suppress streaming output (still captured in --json)
      --json             Print structured JSON instead of streaming output
  -h, --help             Show this help

Exit codes:
  the command's own exit code, 124 on timeout, 127 if the shell could not start, 2 on usage error.
`);
}
function printCodeHelp() {
    process.stdout.write(`Usage: brain code [options] [lang] <code...>
       brain code [options] --file <path>

Executes a code snippet or script file with the matching interpreter.

Options:
  -l, --lang <lang>      python, node, powershell, pwsh, bash, sh, cmd
                         (also accepts: py, js, javascript, ps1, bat, ...)
  -f, --file <path>      Run an existing script file
  -C, --cwd <dir>        Working directory
  -t, --timeout <dur>    Kill after a duration (e.g. 500ms, 30s, 2m, inf)
  -q, --quiet            Suppress streaming output
      --json             Print structured JSON (includes lang, exitCode, stdout, stderr)
  -h, --help             Show this help

If --lang is omitted it is inferred from --file or detected from the code.
If no code is given and stdin is piped, the snippet is read from stdin.
`);
}
function printShellHelp() {
    process.stdout.write(`Usage: brain shell [options]

Starts an interactive command shell with directory tracking.

Options:
  -C, --cwd <dir>        Starting working directory
  -s, --shell <kind>     powershell (default on Windows), pwsh, cmd, bash, sh
  -h, --help             Show this help

Inside the shell:
  cd <dir>               change directory (cd - goes back)
  :shell <kind>          switch shell
  :code <lang> <code>    run a code snippet
  :cwd                   print current directory
  :clear                 clear the terminal
  :help                  show shell help
  exit | quit            leave the shell
`);
}
async function cliRun(argv) {
    let cwd = process.cwd();
    let shell;
    let timeoutMs;
    let quiet = false;
    let json = false;
    let stop = false;
    const parts = [];
    try {
        for (let i = 0; i < argv.length; i++) {
            const a = argv[i];
            if (stop) {
                parts.push(a);
                continue;
            }
            if (a === '--') {
                stop = true;
                continue;
            }
            if (a === '-h' || a === '--help') {
                printRunHelp();
                return 0;
            }
            if (a === '-q' || a === '--quiet') {
                quiet = true;
                continue;
            }
            if (a === '--json') {
                json = true;
                continue;
            }
            if (a === '-C' || a === '--cwd') {
                cwd = path.resolve(argv[++i] ?? '');
                continue;
            }
            if (a.startsWith('--cwd=')) {
                cwd = path.resolve(a.slice(6));
                continue;
            }
            if (a === '-s' || a === '--shell') {
                shell = argv[++i];
                continue;
            }
            if (a.startsWith('--shell=')) {
                shell = a.slice(8);
                continue;
            }
            if (a === '-t' || a === '--timeout') {
                timeoutMs = parseDuration(argv[++i] ?? '');
                continue;
            }
            if (a.startsWith('--timeout=')) {
                timeoutMs = parseDuration(a.slice(10));
                continue;
            }
            if (a.startsWith('-') && a !== '-') {
                process.stderr.write(`run: unknown option ${a}\n`);
                return 2;
            }
            parts.push(a);
        }
    }
    catch (e) {
        process.stderr.write(`run: ${e?.message ?? String(e)}\n`);
        return 2;
    }
    const command = parts.join(' ').trim();
    if (!command) {
        process.stderr.write('run: no command provided. Try: brain run "dir"\n');
        return 2;
    }
    if (json)
        quiet = true;
    try {
        const res = await runShellCommand(command, { cwd, shell, timeoutMs, quiet });
        if (json) {
            process.stdout.write(JSON.stringify({ ok: !res.timedOut && res.exitCode === 0, ...res }, null, 2) + '\n');
        }
        else if (res.timedOut) {
            process.stderr.write(`\n[brain] timed out after ${res.durationMs} ms\n`);
        }
        if (res.timedOut)
            return 124;
        return res.exitCode ?? 1;
    }
    catch (e) {
        process.stderr.write(`run: ${e?.message ?? String(e)}\n`);
        return 2;
    }
}
async function cliCode(argv) {
    let cwd = process.cwd();
    let lang;
    let file;
    let timeoutMs;
    let quiet = false;
    let json = false;
    let stop = false;
    const parts = [];
    try {
        for (let i = 0; i < argv.length; i++) {
            const a = argv[i];
            if (stop) {
                parts.push(a);
                continue;
            }
            if (a === '--') {
                stop = true;
                continue;
            }
            if (a === '-h' || a === '--help') {
                printCodeHelp();
                return 0;
            }
            if (a === '-q' || a === '--quiet') {
                quiet = true;
                continue;
            }
            if (a === '--json') {
                json = true;
                continue;
            }
            if (a === '-l' || a === '--lang') {
                lang = argv[++i];
                continue;
            }
            if (a.startsWith('--lang=')) {
                lang = a.slice(7);
                continue;
            }
            if (a === '-f' || a === '--file') {
                file = argv[++i];
                continue;
            }
            if (a.startsWith('--file=')) {
                file = a.slice(7);
                continue;
            }
            if (a === '-C' || a === '--cwd') {
                cwd = path.resolve(argv[++i] ?? '');
                continue;
            }
            if (a.startsWith('--cwd=')) {
                cwd = path.resolve(a.slice(6));
                continue;
            }
            if (a === '-t' || a === '--timeout') {
                timeoutMs = parseDuration(argv[++i] ?? '');
                continue;
            }
            if (a.startsWith('--timeout=')) {
                timeoutMs = parseDuration(a.slice(10));
                continue;
            }
            if (a.startsWith('-') && a !== '-' && !(a.length > 1 && /^-\d/.test(a))) {
                process.stderr.write(`code: unknown option ${a}\n`);
                return 2;
            }
            parts.push(a);
        }
    }
    catch (e) {
        process.stderr.write(`code: ${e?.message ?? String(e)}\n`);
        return 2;
    }
    // Allow shorthand: `brain code python "print(1)"`.
    if (!file && !lang && parts.length > 0 && LANG_ALIASES[parts[0].toLowerCase()]) {
        lang = parts.shift();
    }
    let code;
    if (!file) {
        if (parts.length === 1 && parts[0] === '-') {
            code = await readStdin();
        }
        else if (parts.length > 0) {
            code = parts.join(' ');
        }
        else if (!process.stdin.isTTY) {
            code = await readStdin();
        }
        else {
            process.stderr.write('code: no code provided. Pass code, --file <path>, or pipe via stdin.\n');
            return 2;
        }
    }
    if (json)
        quiet = true;
    try {
        const res = await runCode({ code, file }, { lang, cwd, timeoutMs, quiet });
        if (json) {
            process.stdout.write(JSON.stringify({
                ok: !res.timedOut && res.exitCode === 0,
                lang: res.lang,
                exitCode: res.exitCode,
                signal: res.signal,
                stdout: res.stdout,
                stderr: res.stderr,
                durationMs: res.durationMs,
                timedOut: res.timedOut,
                command: res.command,
            }, null, 2) + '\n');
        }
        else if (res.timedOut) {
            process.stderr.write(`\n[brain] timed out after ${res.durationMs} ms\n`);
        }
        if (res.timedOut)
            return 124;
        return res.exitCode ?? 1;
    }
    catch (e) {
        process.stderr.write(`code: ${e?.message ?? String(e)}\n`);
        return 2;
    }
}
async function cliShell(argv) {
    let cwd = process.cwd();
    let shell;
    try {
        for (let i = 0; i < argv.length; i++) {
            const a = argv[i];
            if (a === '-h' || a === '--help') {
                printShellHelp();
                return 0;
            }
            if (a === '-C' || a === '--cwd') {
                cwd = path.resolve(argv[++i] ?? '');
                continue;
            }
            if (a.startsWith('--cwd=')) {
                cwd = path.resolve(a.slice(6));
                continue;
            }
            if (a === '-s' || a === '--shell') {
                shell = argv[++i];
                continue;
            }
            if (a.startsWith('--shell=')) {
                shell = a.slice(8);
                continue;
            }
            process.stderr.write(`shell: unknown option ${a}\n`);
            return 2;
        }
    }
    catch (e) {
        process.stderr.write(`shell: ${e?.message ?? String(e)}\n`);
        return 2;
    }
    try {
        return await runInteractiveShell({ cwd, shell });
    }
    catch (e) {
        process.stderr.write(`shell: ${e?.message ?? String(e)}\n`);
        return 2;
    }
}
export async function main(argv = process.argv.slice(2)) {
    const [cmd, ...rest] = argv;
    if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
        printMainHelp();
        return 0;
    }
    if (cmd === 'version' || cmd === '--version' || cmd === '-v') {
        process.stdout.write(`brain cli ${VERSION}\n`);
        return 0;
    }
    if (cmd === 'run' || cmd === 'exec' || cmd === 'sh') {
        return cliRun(rest);
    }
    if (cmd === 'code' || cmd === 'eval') {
        return cliCode(rest);
    }
    if (cmd === 'shell' || cmd === 'repl' || cmd === 'terminal') {
        return cliShell(rest);
    }
    if (cmd === 'memory' || cmd === 'mem') {
        return runMemoryCli(rest);
    }
    if (cmd === 'skill' || cmd === 'skills') {
        return runSkillsCli(rest);
    }
    if (cmd === 'permit' || cmd === 'permits') {
        return runPermitCli(rest);
    }
    process.stderr.write(`Unknown command: ${cmd}\nRun "brain help" for usage.\n`);
    return 2;
}
function isMainModule() {
    const entry = process.argv[1];
    if (!entry)
        return false;
    const here = fileURLToPath(import.meta.url);
    try {
        return fs.realpathSync(entry) === fs.realpathSync(here);
    }
    catch {
        return path.resolve(entry) === path.resolve(here);
    }
}
if (isMainModule()) {
    main()
        .then((code) => {
        process.exitCode = code;
    })
        .catch((err) => {
        process.stderr.write(`brain: ${err?.message ?? String(err)}\n`);
        process.exitCode = 1;
    });
}
