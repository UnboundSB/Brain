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
export declare const VERSION = "0.1.0";
export type ShellKind = 'powershell' | 'pwsh' | 'cmd' | 'bash' | 'sh';
export declare function defaultShell(): ShellKind;
export declare function normalizeShell(input?: string): ShellKind;
export interface ShellSpec {
    command: string;
    argsFor(command: string): string[];
}
export declare function shellSpec(kind: ShellKind): ShellSpec;
export interface RunOptions {
    cwd?: string;
    shell?: string | ShellKind;
    timeoutMs?: number;
    /** Do not forward child output to the parent's stdout/stderr. */
    quiet?: boolean;
    /** Let the child use the parent's stdio directly (for interactive shells). */
    inherit?: boolean;
}
export interface RunResult {
    exitCode: number | null;
    signal: NodeJS.Signals | null;
    stdout: string;
    stderr: string;
    durationMs: number;
    timedOut: boolean;
    command: string;
}
export declare function runShellCommand(command: string, opts?: RunOptions): Promise<RunResult>;
export type CodeLang = 'python' | 'node' | 'powershell' | 'pwsh' | 'bash' | 'sh' | 'cmd';
export declare function normalizeLang(input: string): CodeLang;
export declare function guessLang(code: string): CodeLang;
export interface CodeOptions extends RunOptions {
    lang?: string;
    file?: string;
    code?: string;
}
export interface CodeResult extends RunResult {
    lang: CodeLang;
}
export declare function runCode(source: {
    code?: string;
    file?: string;
}, opts?: CodeOptions): Promise<CodeResult>;
export declare function runInteractiveShell(opts?: {
    shell?: string | ShellKind;
    cwd?: string;
}): Promise<number>;
export declare function parseDuration(input: string): number;
export declare function main(argv?: string[]): Promise<number>;
