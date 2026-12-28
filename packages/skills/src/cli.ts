/**
 * CLI for the Brain skills registry.
 *
 *   brain skill list [--tag T] [--kind instructions|playbook] [--json]
 *   brain skill search <query...>
 *   brain skill show <id>
 *   brain skill run <id> [--var k=v]... [--execute] [--json]
 *   brain skill add <path> [--id ID] [--dir DIR] [--overwrite]
 *   brain skill learn <name> --description TEXT --trace <file.json> [--dir DIR]
 *   brain skill validate [id]
 *   brain skill dirs
 *
 * Global option: --skills-dir <dir> (extra scan dir, repeatable).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SkillRegistry,
  installSkill,
  learnPlaybook,
  savePlaybook,
  summarizeSkill,
  playbookSpecFromTrace,
  type Skill,
  type SkillSource,
  type SkillSummary,
  type TraceCall,
} from './registry.js';
import { executePlaybook, planPlaybook, type PlaybookRunResult } from './playbook.js';
import { createLocalRunner } from './local-runner.js';

export interface SkillsCliIO {
  out: (text: string) => void;
  err: (text: string) => void;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  /** Scan built-in playbooks. Default true. */
  includeBuiltin?: boolean;
  /** Scan global (~/.config/brain/skills, ~/.config/opencode/skills). Default true. */
  includeGlobal?: boolean;
  /** Override the home directory (tests). */
  homeDir?: string;
}

function printSkillsHelp(out: (s: string) => void): void {
  out(`brain skill — reusable agent skills and playbooks

Usage:
  brain skill <command> [options]

Commands:
  list [--tag T] [--kind instructions|playbook] [--source S] [--query TEXT] [--json]
            List discovered skills (built-in playbooks + SKILL.md skills + learned playbooks)
  search <query...> [--limit N] [--json]
            Rank skills by id, name, triggers, tags, description and body
  show <id> [--json]
            Print a skill: instructions (SKILL.md body) or a playbook's steps/vars
  run <id> [--var name=value]... [--execute] [--cwd DIR] [--json]
            Resolve a playbook's variables into concrete tool steps.
            Without --execute it only prints the plan; --execute runs local steps
            (shell.exec, file.*, git.*). Node tools (computer.*) need MCP skill.run.
            For an instructions skill, prints its body so the agent can follow it.
  add <path> [--id ID] [--dir DIR] [--overwrite] [--json]
            Install a skill directory, SKILL.md or skill.yaml into a skills root
            (default: <cwd>/.brain/skills; use --dir .opencode/skills for OpenCode)
  learn <name> --description TEXT (--trace FILE | --steps FILE)
        [--triggers a,b] [--tags a,b] [--example TEXT] [--dir DIR] [--overwrite] [--json]
            Save a reusable playbook from a successful tool-call trace (or explicit steps)
  validate [id] [--json]
            Check every discovered skill for parse errors and missing descriptions
  dirs [--json]
            Show the directories scanned, in precedence order
  help

Global options:
  --skills-dir <dir>   Extra skill directory to scan (repeatable; highest precedence)
  --json               Machine-readable output (per command)
  -h, --help           Show this help

Skill sources (low → high precedence): builtin packages/skills/builtin,
~/.config/brain/skills, ~/.config/opencode/skills, project .brain/skills,
.opencode/skills, .agents/skills, .claude/skills, $BRAIN_SKILLS_DIR, --skills-dir.
`);
}

interface Parsed {
  rest: string[];
  flags: Record<string, string | boolean | string[]>;
}

function parseArgs(argv: string[], valueFlags: string[], boolFlags: string[], multiFlags: string[] = []): Parsed {
  const rest: string[] = [];
  const flags: Record<string, string | boolean | string[]> = {};
  let stop = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (stop) {
      rest.push(a);
      continue;
    }
    if (a === '--') {
      stop = true;
      continue;
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const name = eq === -1 ? a.slice(2) : a.slice(2, eq);
      if (boolFlags.includes(name)) {
        if (eq !== -1) {
          const v = a.slice(eq + 1).toLowerCase();
          flags[name] = !(v === 'false' || v === '0' || v === 'no');
        } else {
          flags[name] = true;
        }
        continue;
      }
      if (valueFlags.includes(name) || multiFlags.includes(name)) {
        let val: string;
        if (eq !== -1) {
          val = a.slice(eq + 1);
        } else {
          const next = argv[++i];
          if (next === undefined) throw new Error(`option --${name} needs a value`);
          val = next;
        }
        if (multiFlags.includes(name)) {
          const list = Array.isArray(flags[name]) ? (flags[name] as string[]) : [];
          list.push(val);
          flags[name] = list;
        } else {
          flags[name] = val;
        }
        continue;
      }
      throw new Error(`unknown option --${name}`);
    }
    rest.push(a);
  }
  return { rest, flags };
}

const sval = (flags: Parsed['flags'], name: string): string | undefined => {
  const v = flags[name];
  return typeof v === 'string' ? v : undefined;
};
const bval = (flags: Parsed['flags'], name: string): boolean => flags[name] === true;
const lval = (flags: Parsed['flags'], name: string): string[] => {
  const v = flags[name];
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') return [v];
  return [];
};

function splitList(value: string | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function coerceVarValue(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return raw;
    }
  }
  return raw;
}

function parseVarPairs(pairs: string[]): Record<string, unknown> {
  const vars: Record<string, unknown> = {};
  for (const pair of pairs) {
    const eq = pair.indexOf('=');
    if (eq <= 0) throw new Error(`--var expects name=value, got "${pair}"`);
    vars[pair.slice(0, eq).trim()] = coerceVarValue(pair.slice(eq + 1));
  }
  return vars;
}

function readJsonFile(file: string, cwd: string): unknown {
  const abs = path.resolve(cwd, file);
  let text: string;
  try {
    text = fs.readFileSync(abs, 'utf8');
  } catch (err: any) {
    throw new Error(`cannot read ${abs}: ${err?.message ?? err}`);
  }
  try {
    return JSON.parse(text);
  } catch (err: any) {
    throw new Error(`${abs} is not valid JSON: ${err?.message ?? err}`);
  }
}

function printSkillShow(skill: Skill, out: (s: string) => void): void {
  const lines: string[] = [];
  lines.push(`id:          ${skill.id}`);
  lines.push(`name:        ${skill.name}`);
  lines.push(`kind:        ${skill.kind}`);
  lines.push(`source:      ${skill.source}`);
  lines.push(`path:        ${skill.path}`);
  if (skill.description) lines.push(`description: ${skill.description}`);
  if (skill.triggers.length) lines.push(`triggers:    ${skill.triggers.join(', ')}`);
  if (skill.tags.length) lines.push(`tags:        ${skill.tags.join(', ')}`);
  if (skill.requiredRoots.length) lines.push(`roots:       ${skill.requiredRoots.join(', ')}`);
  if (skill.safetyMode) lines.push(`safetyMode:  ${skill.safetyMode}`);
  if (skill.vars && Object.keys(skill.vars).length) {
    const varParts = Object.entries(skill.vars).map(([name, def]) => {
      let text = def.required ? `${name}*` : name;
      if (def.default !== undefined) {
        const json = JSON.stringify(def.default);
        text += `=${json && json.length > 40 ? json.slice(0, 37) + '...' : json}`;
      }
      if (def.description) text += ` (${def.description})`;
      return text;
    });
    lines.push(`vars:        ${varParts.join('; ')}`);
  }
  if (skill.files.length) lines.push(`files:       ${skill.files.join(', ')}`);
  if (skill.steps?.length) {
    lines.push('steps:');
    skill.steps.forEach((step, i) => {
      const cond = step.when
        ? ` [when ${step.when.var}${step.when.equals !== undefined ? ` = ${String(step.when.equals)}` : step.when.notEquals !== undefined ? ` != ${String(step.when.notEquals)}` : ''}]`
        : '';
      lines.push(`  ${i + 1}. ${step.name ?? step.tool} -> ${step.tool} ${JSON.stringify(step.args)}${cond}`);
    });
  }
  if (skill.example) lines.push(`example:     ${skill.example}`);
  out(lines.join('\n') + '\n');
  if (skill.body) {
    out('---\n' + skill.body + '\n');
  }
}

function printRunResult(result: PlaybookRunResult, out: (s: string) => void): void {
  const lines: string[] = [];
  lines.push(`${result.name} (${result.id}) — ${result.executed ? (result.ok ? 'completed' : 'failed') : 'plan'}`);
  const varKeys = Object.keys(result.vars);
  if (varKeys.length) {
    lines.push(`vars: ${varKeys.map((k) => `${k}=${JSON.stringify(result.vars[k])}`).join(', ')}`);
  }
  for (const step of result.steps) {
    lines.push(`  ${step.status.padEnd(7)} ${String(step.index + 1).padStart(2)}. ${step.name} -> ${step.tool} ${JSON.stringify(step.args)}`);
    if (step.status === 'error' && step.error) lines.push(`          error: ${step.error}`);
    if (step.status === 'agent' && step.output !== undefined) {
      const outObj = step.output as any;
      const msg = outObj && typeof outObj === 'object' && typeof outObj.message === 'string' ? outObj.message : JSON.stringify(step.output);
      lines.push(`          agent: ${msg}`);
    }
    if (step.status === 'ok' && step.output !== undefined) {
      const text = typeof step.output === 'string' ? step.output : JSON.stringify(step.output);
      lines.push(`          ${text.length > 300 ? text.slice(0, 297) + '...' : text}`);
    }
    if (step.status === 'skipped' && step.error) lines.push(`          (${step.error})`);
  }
  if (!result.executed) {
    lines.push('Dry run — pass --execute to run local steps (shell.exec, file.*, git.*).');
    lines.push('Node tools (computer.*, system.info) and web.search run through MCP skill.run with a nodeId.');
  } else if (result.needsAgent) {
    lines.push('Some steps are agent-level (see "agent:" lines): complete them with your own tools or via a Nexus node.');
  }
  out(lines.join('\n') + '\n');
}

function printList(skills: SkillSummary[], out: (s: string) => void): void {
  if (skills.length === 0) {
    out('No skills found.\n');
    return;
  }
  const idW = Math.max(4, ...skills.map((s) => s.id.length));
  const kindW = Math.max(4, ...skills.map((s) => s.kind.length));
  const srcW = Math.max(6, ...skills.map((s) => s.source.length));
  out(`${'ID'.padEnd(idW)}  ${'KIND'.padEnd(kindW)}  ${'SOURCE'.padEnd(srcW)}  DESCRIPTION\n`);
  for (const s of skills) {
    const desc = s.description.length > 78 ? s.description.slice(0, 75) + '...' : s.description;
    out(`${s.id.padEnd(idW)}  ${s.kind.padEnd(kindW)}  ${s.source.padEnd(srcW)}  ${desc}\n`);
  }
}

const KNOWN_TOOLS = new Set([
  'system.info',
  'shell.exec',
  'file.read',
  'file.write',
  'file.list',
  'git.status',
  'git.pull',
  'git.commit',
  'computer.screenshot',
  'computer.click',
  'computer.move',
  'computer.drag',
  'computer.scroll',
  'computer.type',
  'computer.key',
  'computer.speak',
  'computer.listen',
  'computer.mouse_move_to',
  'computer.mouse_move_by',
  'computer.mouse_get_position',
  'computer.mouse_drag_path',
  'web.search',
]);

export async function runSkillsCli(
  argv: string[],
  io: SkillsCliIO = { out: (s) => process.stdout.write(s), err: (s) => process.stderr.write(s) }
): Promise<number> {
  const out = (s: string) => io.out(s);
  const err = (s: string) => io.err(s);
  const cwd = path.resolve(io.cwd ?? process.cwd());

  // Pull out repeatable global --skills-dir option anywhere on the line.
  const globalArgs: string[] = [];
  const extraDirs: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--skills-dir') {
      const next = argv[++i];
      if (!next) {
        err('skill: --skills-dir needs a directory\n');
        return 2;
      }
      extraDirs.push(next);
    } else if (a.startsWith('--skills-dir=')) {
      extraDirs.push(a.slice('--skills-dir='.length));
    } else {
      globalArgs.push(a);
    }
  }

  const [cmd, ...args] = globalArgs;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printSkillsHelp(out);
    return 0;
  }

  const registry = (): SkillRegistry =>
    new SkillRegistry({
      cwd,
      dirs: extraDirs,
      env: io.env,
      includeBuiltin: io.includeBuiltin !== false,
      includeGlobal: io.includeGlobal !== false,
      homeDir: io.homeDir,
    });

  try {
    switch (cmd) {
      case 'list': {
        const { flags } = parseArgs(args, ['tag', 'kind', 'source', 'query'], ['json', 'help']);
        if (bval(flags, 'help')) {
          printSkillsHelp(out);
          return 0;
        }
        const reg = registry();
        const kind = sval(flags, 'kind');
        if (kind && kind !== 'instructions' && kind !== 'playbook') {
          err('skill: --kind must be instructions or playbook\n');
          return 2;
        }
        const skills = reg
          .list({
            tag: sval(flags, 'tag'),
            kind: kind as 'instructions' | 'playbook' | undefined,
            source: sval(flags, 'source') as SkillSource | undefined,
            query: sval(flags, 'query'),
          })
          .map(summarizeSkill);
        if (bval(flags, 'json')) {
          out(JSON.stringify({ count: skills.length, skills, errors: reg.errors }, null, 2) + '\n');
        } else {
          printList(skills, out);
          if (reg.errors.length) err(`skill: ${reg.errors.length} source(s) failed to load — run "brain skill validate"\n`);
        }
        return 0;
      }

      case 'search': {
        const { rest, flags } = parseArgs(args, ['limit'], ['json', 'help']);
        const query = rest.join(' ').trim();
        if (!query) {
          err('usage: brain skill search <query...>\n');
          return 2;
        }
        const limitRaw = sval(flags, 'limit');
        const limit = limitRaw !== undefined ? Number(limitRaw) : 10;
        if (!Number.isFinite(limit) || limit <= 0) {
          err('skill: --limit must be a positive number\n');
          return 2;
        }
        const reg = registry();
        const hits = reg.search(query, Math.floor(limit));
        if (bval(flags, 'json')) {
          out(
            JSON.stringify(
              {
                query,
                count: hits.length,
                hits: hits.map((h) => ({ score: h.score, ...summarizeSkill(h.skill) })),
              },
              null,
              2
            ) + '\n'
          );
        } else if (hits.length === 0) {
          out(`No skills match "${query}".\n`);
        } else {
          for (const h of hits) {
            const desc = h.skill.description.length > 100 ? h.skill.description.slice(0, 97) + '...' : h.skill.description;
            out(`${String(h.score).padStart(3)}  ${h.skill.id}  [${h.skill.kind}]  ${desc}\n`);
          }
        }
        return 0;
      }

      case 'show': {
        const { rest, flags } = parseArgs(args, [], ['json', 'help']);
        const id = rest[0];
        if (!id) {
          err('usage: brain skill show <id>\n');
          return 2;
        }
        const skill = registry().get(id);
        if (!skill) {
          err(`skill: no skill "${id}" (try "brain skill list")\n`);
          return 1;
        }
        if (bval(flags, 'json')) out(JSON.stringify(skill, null, 2) + '\n');
        else printSkillShow(skill, out);
        return 0;
      }

      case 'run': {
        const { rest, flags } = parseArgs(args, ['cwd'], ['execute', 'json', 'help'], ['var']);
        const id = rest[0];
        if (!id) {
          err('usage: brain skill run <id> [--var name=value]... [--execute] [--json]\n');
          return 2;
        }
        const reg = registry();
        const skill = reg.get(id);
        if (!skill) {
          err(`skill: no skill "${id}" (try "brain skill list")\n`);
          return 1;
        }
        const runCwd = path.resolve(cwd, sval(flags, 'cwd') ?? '.');
        try {
          if (skill.kind === 'instructions') {
            if (bval(flags, 'json')) {
              out(
                JSON.stringify(
                  {
                    id: skill.id,
                    name: skill.name,
                    kind: 'instructions',
                    description: skill.description,
                    path: skill.path,
                    baseDir: skill.baseDir,
                    files: skill.files,
                    body: skill.body ?? '',
                  },
                  null,
                  2
                ) + '\n'
              );
            } else {
              out(`# Skill: ${skill.name} (${skill.id})\n${skill.description ? `\n${skill.description}\n` : ''}\n${skill.body ?? ''}\n`);
              if (skill.files.length) out(`\nSupporting files: ${skill.files.join(', ')}\n`);
            }
            return 0;
          }
          const vars = parseVarPairs(lval(flags, 'var'));
          const result = bval(flags, 'execute')
            ? await executePlaybook(skill, vars, createLocalRunner({ cwd: runCwd }), { cwd: runCwd })
            : planPlaybook(skill, vars, { cwd: runCwd });
          if (bval(flags, 'json')) out(JSON.stringify(result, null, 2) + '\n');
          else printRunResult(result, out);
          return result.ok ? 0 : 1;
        } catch (e: any) {
          err(`skill: ${e?.message ?? String(e)}\n`);
          return 1;
        }
      }

      case 'add': {
        const { rest, flags } = parseArgs(args, ['id', 'dir'], ['overwrite', 'json', 'help']);
        const source = rest[0];
        if (!source) {
          err('usage: brain skill add <path> [--id ID] [--dir DIR] [--overwrite]\n');
          return 2;
        }
        const dir = path.resolve(cwd, sval(flags, 'dir') ?? path.join('.brain', 'skills'));
        try {
          const saved = installSkill(path.resolve(cwd, source), {
            dir,
            id: sval(flags, 'id'),
            overwrite: bval(flags, 'overwrite'),
          });
          if (bval(flags, 'json')) {
            out(JSON.stringify({ id: saved.id, path: saved.path, skill: summarizeSkill(saved.skill) }, null, 2) + '\n');
          } else {
            out(`Installed skill "${saved.id}" → ${saved.path}\n`);
          }
          return 0;
        } catch (e: any) {
          err(`skill: ${e?.message ?? String(e)}\n`);
          return 1;
        }
      }

      case 'learn': {
        const { rest, flags } = parseArgs(
          args,
          ['description', 'trace', 'steps', 'triggers', 'tags', 'example', 'dir', 'id'],
          ['overwrite', 'json', 'help']
        );
        const name = rest[0] ?? sval(flags, 'id');
        const description = sval(flags, 'description');
        const traceFile = sval(flags, 'trace');
        const stepsFile = sval(flags, 'steps');
        if (!name || !description || (!traceFile && !stepsFile)) {
          err(
            'usage: brain skill learn <name> --description TEXT (--trace FILE | --steps FILE) [--triggers a,b] [--tags a,b] [--example TEXT] [--dir DIR] [--overwrite]\n'
          );
          return 2;
        }
        const dir = path.resolve(cwd, sval(flags, 'dir') ?? path.join('.brain', 'skills'));
        const meta = {
          id: name,
          name,
          description,
          triggers: splitList(sval(flags, 'triggers')),
          tags: splitList(sval(flags, 'tags')),
          example: sval(flags, 'example'),
        };
        try {
          let saved;
          if (traceFile) {
            const raw = readJsonFile(traceFile, cwd);
            const trace: TraceCall[] = Array.isArray(raw)
              ? (raw as TraceCall[])
              : Array.isArray((raw as any)?.trace)
                ? (raw as any).trace
                : Array.isArray((raw as any)?.steps)
                  ? (raw as any).steps
                  : (() => {
                      throw new Error('trace file must be a JSON array of { tool, args, ok? } calls');
                    })();
            const spec = playbookSpecFromTrace(trace, meta);
            saved = savePlaybook(spec, { dir, overwrite: bval(flags, 'overwrite') });
          } else {
            const raw = readJsonFile(stepsFile!, cwd);
            const steps = Array.isArray(raw) ? raw : (raw as any)?.steps;
            if (!Array.isArray(steps)) throw new Error('steps file must be a JSON array or { steps: [...] }');
            saved = savePlaybook({ ...meta, steps }, { dir, overwrite: bval(flags, 'overwrite') });
          }
          if (bval(flags, 'json')) {
            out(JSON.stringify({ id: saved.id, path: saved.path, skill: summarizeSkill(saved.skill) }, null, 2) + '\n');
          } else {
            out(`Learned skill "${saved.id}" → ${saved.path}\n`);
          }
          return 0;
        } catch (e: any) {
          err(`skill: ${e?.message ?? String(e)}\n`);
          return 1;
        }
      }

      case 'validate': {
        const { rest, flags } = parseArgs(args, [], ['json', 'help']);
        const reg = registry();
        const errors: Array<{ path: string; message: string }> = [...reg.errors];
        const warnings: Array<{ id: string; message: string }> = [];
        let targets = reg.all();
        if (rest[0]) {
          const one = reg.get(rest[0]);
          if (!one) {
            err(`skill: no skill "${rest[0]}"\n`);
            return 1;
          }
          targets = [one];
        }
        for (const skill of targets) {
          if (!skill.description.trim()) warnings.push({ id: skill.id, message: 'missing description (the agent cannot discover it)' });
          if (skill.kind === 'playbook') {
            for (const [i, step] of (skill.steps ?? []).entries()) {
              if (!KNOWN_TOOLS.has(step.tool)) {
                warnings.push({ id: skill.id, message: `step ${i + 1} uses "${step.tool}" which is not a known body/agent tool` });
              }
            }
          }
        }
        const ok = errors.length === 0;
        if (bval(flags, 'json')) {
          out(JSON.stringify({ ok, skills: targets.length, errors, warnings }, null, 2) + '\n');
        } else {
          out(`Checked ${targets.length} skill(s): ${errors.length} error(s), ${warnings.length} warning(s)\n`);
          for (const e of errors) out(`  ERROR   ${e.path}: ${e.message}\n`);
          for (const w of warnings) out(`  WARN    ${w.id}: ${w.message}\n`);
          if (ok) out('All skills loaded cleanly.\n');
        }
        return ok ? 0 : 1;
      }

      case 'dirs': {
        const { flags } = parseArgs(args, [], ['json', 'help']);
        const reg = registry();
        if (bval(flags, 'json')) {
          out(JSON.stringify({ dirs: reg.dirs, errors: reg.errors }, null, 2) + '\n');
        } else {
          for (const d of reg.dirs) {
            const exists = fs.existsSync(d.dir) ? '' : ' (missing)';
            out(`${d.source.padEnd(8)} ${d.dir}${exists}\n`);
          }
        }
        return 0;
      }

      default:
        err(`skill: unknown command "${cmd}" (try: brain skill help)\n`);
        return 2;
    }
  } catch (e: any) {
    err(`skill: ${e?.message ?? String(e)}\n`);
    return 1;
  }
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  const here = fileURLToPath(import.meta.url);
  try {
    return fs.realpathSync(entry) === fs.realpathSync(here);
  } catch {
    return path.resolve(entry) === path.resolve(here);
  }
}

if (isMainModule()) {
  runSkillsCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
