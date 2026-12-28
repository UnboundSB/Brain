/**
 * Brain skills registry — reusable agent skills and executable playbooks.
 *
 * Two interchangeable skill formats are discovered from disk:
 *
 *   1. Agent Skills (`SKILL.md`) — YAML frontmatter + Markdown instructions,
 *      optional `references/` and `scripts/` beside it. This is the same format
 *      OpenCode / Claude Code / Codex load, so a skill written once works for
 *      both the Brain registry and the host agent (`.opencode/skills/<id>/SKILL.md`).
 *
 *   2. Brain playbooks (`skill.yaml` | `skill.yml` | `skill.json`) — a named,
 *      parameterised procedure whose `steps` are body tool calls (`shell.exec`,
 *      `file.write`, `computer.speak`, ...). Playbooks can be resolved with
 *      variables and executed by the Brain (`skill.run`, `brain skill run`).
 *
 * A directory may contain both (`SKILL.md` + `skill.yaml`): the playbook drives
 * execution and the Markdown supplies guidance.
 *
 * Discovery order (low → high precedence; later sources override same id):
 *   builtin packages/skills/builtin → ~/.config/brain/skills →
 *   ~/.config/opencode/skills → project .brain/skills, .opencode/skills,
 *   .agents/skills, .claude/skills (walking up from cwd) → $BRAIN_SKILLS_DIR →
 *   explicit `dirs`/`--skills-dir`.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

export type SkillKind = 'instructions' | 'playbook';
export type SkillSource = 'builtin' | 'global' | 'project' | 'env' | 'custom';
export type SkillStepStatus = 'planned' | 'ok' | 'error' | 'skipped' | 'agent';

export interface SkillVar {
  default?: unknown;
  description?: string;
  required?: boolean;
}

/** Conditional execution for a playbook step (evaluated against resolved vars). */
export interface SkillStepCondition {
  var: string;
  equals?: unknown;
  notEquals?: unknown;
}

export interface SkillStep {
  name?: string;
  description?: string;
  tool: string;
  args: Record<string, unknown>;
  when?: SkillStepCondition;
  continueOnError?: boolean;
}

/** Step as supplied to `skill.add` / `learnPlaybook` (all fields optional except tool). */
export interface SkillStepInput {
  name?: string;
  description?: string;
  tool: string;
  args?: Record<string, unknown>;
  when?: SkillStepCondition;
  continueOnError?: boolean;
}

export interface Skill {
  /** Path-derived id (`<dir>` for directory skills, `<name>` for flat `.md` files). */
  id: string;
  name: string;
  description: string;
  kind: SkillKind;
  source: SkillSource;
  /** Entry file (SKILL.md or skill.yaml). */
  path: string;
  /** Skill directory (base for relative references). */
  baseDir: string;
  triggers: string[];
  tags: string[];
  requiredRoots: string[];
  safetyMode?: string;
  example?: string;
  /** Markdown instructions (SKILL.md body). */
  body?: string;
  /** Playbook steps (kind === 'playbook'). */
  steps?: SkillStep[];
  /** Playbook variables (with defaults). */
  vars?: Record<string, SkillVar>;
  /** Supporting files in the skill directory, relative POSIX paths. */
  files: string[];
  version?: string;
  license?: string;
  metadata?: Record<string, unknown>;
}

export interface SkillSummary {
  id: string;
  name: string;
  kind: SkillKind;
  description: string;
  triggers: string[];
  tags: string[];
  source: SkillSource;
  path: string;
  stepCount?: number;
}

export interface SkillSearchHit {
  skill: Skill;
  score: number;
}

export interface SkillListFilter {
  query?: string;
  tag?: string;
  kind?: SkillKind;
  source?: SkillSource;
}

export interface SkillRegistryOptions {
  /** Project directory used to find `.brain/skills`, `.opencode/skills`, etc. Default cwd. */
  cwd?: string;
  /** Extra directories to scan, highest precedence. */
  dirs?: string[];
  /** Scan built-in playbooks (packages/skills/builtin). Default true. */
  includeBuiltin?: boolean;
  /** Override the built-in directory (tests). */
  builtinDir?: string;
  /** Scan global (~/.config/brain/skills, ~/.config/opencode/skills). Default true. */
  includeGlobal?: boolean;
  /** Override the home directory (tests). */
  homeDir?: string;
  /** Environment (for BRAIN_SKILLS_DIR). Default process.env. */
  env?: NodeJS.ProcessEnv;
}

export interface SkillSourceDir {
  dir: string;
  source: SkillSource;
}

export interface SkillLoadError {
  path: string;
  message: string;
}

const PLAYBOOK_NAMES = ['skill.yaml', 'skill.yml', 'skill.json'];
const SKILL_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const asStringArray = (value: unknown): string[] => {
  if (value === undefined || value === null) return [];
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [value];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const s = String(item ?? '').trim();
    if (s && !seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  return out;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function splitFrontmatter(text: string): { data: Record<string, unknown>; body: string } {
  const normalized = text.replace(/^\uFEFF/, '');
  const m = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(normalized);
  if (!m) return { data: {}, body: normalized.trim() };
  let parsed: unknown;
  try {
    parsed = parseYaml(m[1] ?? '');
  } catch (err: any) {
    throw new Error(`invalid YAML frontmatter: ${err?.message ?? err}`);
  }
  if (parsed === null || parsed === undefined) parsed = {};
  if (!isPlainObject(parsed)) throw new Error('YAML frontmatter must be a mapping');
  return { data: parsed, body: (m[2] ?? '').trim() };
}

/** Parse a `SKILL.md` document (frontmatter + Markdown body). */
export function parseSkillMarkdown(
  content: string,
  file = '<memory>/SKILL.md',
  id = 'skill',
  source: SkillSource = 'project'
): Skill {
  const { data, body } = splitFrontmatter(content);
  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : id;
  const description = typeof data.description === 'string' ? data.description.trim() : '';
  const license = typeof data.license === 'string' ? data.license : undefined;
  const version = typeof data.version === 'string' ? data.version : undefined;
  const metadata = isPlainObject(data.metadata) ? data.metadata : undefined;
  return {
    id,
    name,
    description,
    kind: 'instructions',
    source,
    path: file,
    baseDir: path.dirname(file),
    triggers: asStringArray(data.triggers ?? data.trigger),
    tags: asStringArray(data.tags ?? data.tag),
    requiredRoots: asStringArray(data.requiredRoots ?? data.required_roots),
    safetyMode:
      typeof data.safetyMode === 'string'
        ? data.safetyMode
        : typeof data.safety_mode === 'string'
          ? data.safety_mode
          : undefined,
    example: typeof data.example === 'string' ? data.example.trim() : undefined,
    body,
    files: [],
    version,
    license,
    metadata,
  };
}

export function normalizeVars(raw: unknown): Record<string, SkillVar> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, SkillVar> = {};
  for (const [key, value] of Object.entries(raw)) {
    const name = String(key).trim();
    if (!name) continue;
    if (isPlainObject(value) && ('default' in value || 'description' in value || 'required' in value)) {
      const v: SkillVar = {};
      if ('default' in value) v.default = value.default;
      if (typeof value.description === 'string') v.description = value.description;
      if (value.required === true) v.required = true;
      out[name] = v;
    } else {
      out[name] = { default: value };
    }
  }
  return out;
}

function normalizeCondition(raw: unknown, where: string): SkillStepCondition | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isPlainObject(raw) || typeof raw.var !== 'string' || !raw.var.trim()) {
    throw new Error(`${where}: "when" must be { var, equals? | notEquals? }`);
  }
  const cond: SkillStepCondition = { var: raw.var.trim() };
  if (raw.equals !== undefined) cond.equals = raw.equals;
  if (raw.notEquals !== undefined) cond.notEquals = raw.notEquals;
  return cond;
}

function normalizeStep(raw: unknown, index: number): SkillStep {
  const where = `steps[${index}]`;
  if (!isPlainObject(raw)) throw new Error(`${where} must be an object`);
  const tool = String(raw.tool ?? '').trim();
  if (!tool) throw new Error(`${where} is missing "tool" (e.g. shell.exec, file.write, computer.speak)`);
  let args: Record<string, unknown>;
  if (raw.args !== undefined) {
    if (!isPlainObject(raw.args)) throw new Error(`${where}.args must be an object`);
    args = { ...raw.args };
  } else {
    // Shorthand: extra keys beside the step metadata are the tool args.
    const meta = new Set(['name', 'description', 'tool', 'args', 'input', 'when', 'continueOnError', 'continue_on_error']);
    args = {};
    for (const [k, v] of Object.entries(raw)) if (!meta.has(k)) args[k] = v;
  }
  const step: SkillStep = { tool, args };
  if (typeof raw.name === 'string' && raw.name.trim()) step.name = raw.name.trim();
  if (typeof raw.description === 'string' && raw.description.trim()) step.description = raw.description.trim();
  const when = normalizeCondition(raw.when, where);
  if (when) step.when = when;
  if (raw.continueOnError === true || raw.continue_on_error === true) step.continueOnError = true;
  return step;
}

function normalizeSteps(raw: unknown, where = 'skill'): SkillStep[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error(`${where}: "steps" must be a list`);
  return raw.map((s, i) => normalizeStep(s, i));
}

/** Parse a Brain playbook (`skill.yaml` content). */
export function parsePlaybook(
  content: string,
  file = '<memory>/skill.yaml',
  fallbackId?: string,
  source: SkillSource = 'project'
): Skill {
  let spec: unknown;
  try {
    spec = parseYaml(content);
  } catch (err: any) {
    throw new Error(`invalid YAML: ${err?.message ?? err}`);
  }
  if (!isPlainObject(spec)) throw new Error('playbook must be a YAML mapping');
  const name = String(spec.name ?? spec.id ?? fallbackId ?? '').trim();
  const id = String(fallbackId ?? spec.id ?? spec.name ?? '').trim();
  if (!name) throw new Error('playbook is missing "name"');
  if (!id) throw new Error('playbook is missing "id"/"name"');
  const steps = normalizeSteps(spec.steps, 'playbook');
  if (steps.length === 0) throw new Error('playbook has no steps');
  return {
    id,
    name,
    description: typeof spec.description === 'string' ? spec.description.trim() : '',
    kind: 'playbook',
    source,
    path: file,
    baseDir: path.dirname(file),
    triggers: asStringArray(spec.triggers ?? spec.trigger),
    tags: asStringArray(spec.tags ?? spec.tag),
    requiredRoots: asStringArray(spec.requiredRoots ?? spec.required_roots),
    safetyMode:
      typeof spec.safetyMode === 'string'
        ? spec.safetyMode
        : typeof spec.safety_mode === 'string'
          ? spec.safety_mode
          : undefined,
    example: typeof spec.example === 'string' ? spec.example.trim() : undefined,
    steps,
    vars: normalizeVars(spec.vars),
    files: [],
    version: typeof spec.version === 'string' ? spec.version : undefined,
    license: typeof spec.license === 'string' ? spec.license : undefined,
  };
}

function listSupportingFiles(dir: string, exclude: Set<string>): string[] {
  const out: string[] = [];
  const walk = (current: string, rel: string, depth: number): void => {
    if (depth > 5 || out.length >= 200) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const childRel = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(current, e.name), childRel, depth + 1);
      else if (e.isFile() && !exclude.has(childRel)) out.push(childRel);
    }
  };
  walk(dir, '', 0);
  return out;
}

const ENTRY_FILES = new Set(['SKILL.md', ...PLAYBOOK_NAMES]);

function findPlaybookFile(dir: string): string | null {
  for (const name of PLAYBOOK_NAMES) {
    const file = path.join(dir, name);
    try {
      if (fs.statSync(file).isFile()) return file;
    } catch {
      // keep looking
    }
  }
  return null;
}

/** Load a skill directory (SKILL.md, skill.yaml, or both). Throws on malformed skills. */
export function loadSkillDir(dir: string, source: SkillSource = 'project', idOverride?: string): Skill {
  const absDir = path.resolve(dir);
  const id = idOverride ?? path.basename(absDir);
  const playbookFile = findPlaybookFile(absDir);
  const mdFile = path.join(absDir, 'SKILL.md');
  const hasMd = fs.existsSync(mdFile) && fs.statSync(mdFile).isFile();
  if (!playbookFile && !hasMd) throw new Error(`No SKILL.md or skill.yaml found in ${absDir}`);

  const md = hasMd ? parseSkillMarkdown(fs.readFileSync(mdFile, 'utf8'), mdFile, id, source) : null;
  const pb = playbookFile
    ? parsePlaybook(fs.readFileSync(playbookFile, 'utf8'), playbookFile, id, source)
    : null;
  const files = listSupportingFiles(absDir, ENTRY_FILES);

  if (pb && md) {
    return {
      ...pb,
      id,
      name: pb.name || md.name,
      description: pb.description || md.description,
      triggers: asStringArray([...pb.triggers, ...md.triggers]),
      tags: asStringArray([...pb.tags, ...md.tags]),
      body: md.body,
      files,
      metadata: md.metadata,
      license: pb.license ?? md.license,
    };
  }
  const skill = (pb ?? md)!;
  skill.id = id;
  skill.files = files;
  skill.baseDir = absDir;
  return skill;
}

function scanSourceDir(
  dir: string,
  source: SkillSource,
  found: Map<string, Skill>,
  errors: SkillLoadError[]
): void {
  const absRoot = path.resolve(dir);
  let stat: fs.Stats;
  try {
    stat = fs.statSync(absRoot);
  } catch {
    return;
  }
  if (!stat.isDirectory()) return;

  const load = (fn: () => Skill): void => {
    try {
      const skill = fn();
      found.set(skill.id, skill);
    } catch (err: any) {
      errors.push({ path: absRoot, message: err?.message ?? String(err) });
    }
  };

  const walk = (current: string, depth: number): void => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch (err: any) {
      errors.push({ path: current, message: `cannot read directory: ${err?.message ?? err}` });
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const full = path.join(current, e.name);
      if (e.isFile()) {
        // Flat markdown skills live at a source root: skills/review.md
        if (depth === 0 && e.name.toLowerCase().endsWith('.md') && e.name.toLowerCase() !== 'readme.md') {
          const id = path.basename(e.name, path.extname(e.name));
          load(() => {
            const skill = parseSkillMarkdown(fs.readFileSync(full, 'utf8'), full, id, source);
            skill.files = [];
            return skill;
          });
        }
        continue;
      }
      if (!e.isDirectory()) continue;
      const playbookFile = findPlaybookFile(full);
      const mdFile = path.join(full, 'SKILL.md');
      const hasMd = fs.existsSync(mdFile) && fs.statSync(mdFile).isFile();
      if (playbookFile || hasMd) {
        load(() => loadSkillDir(full, source, e.name));
        continue; // a skill directory is not searched for nested skills
      }
      if (depth < 3) walk(full, depth + 1);
    }
  };
  walk(absRoot, 0);
}

/** Resolve the directories that will be scanned, in precedence order. */
export function discoverSkillDirs(opts: SkillRegistryOptions = {}): SkillSourceDir[] {
  const cwd = path.resolve(opts.cwd ?? process.cwd());
  const env = opts.env ?? process.env;
  const home = opts.homeDir ?? os.homedir();
  const dirs: SkillSourceDir[] = [];
  const seen = new Set<string>();
  const add = (dir: string, source: SkillSource): void => {
    const abs = path.resolve(dir);
    const key = abs.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    dirs.push({ dir: abs, source });
  };

  if (opts.includeBuiltin !== false) {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const builtinDir = opts.builtinDir ?? path.resolve(here, '..', 'builtin');
    add(builtinDir, 'builtin');
  }
  if (opts.includeGlobal !== false) {
    add(path.join(home, '.config', 'brain', 'skills'), 'global');
    add(path.join(home, '.config', 'opencode', 'skills'), 'global');
  }

  // Project sources: farthest ancestor first so the nearest cwd wins.
  const ancestors: string[] = [];
  let dir = cwd;
  for (;;) {
    ancestors.push(dir);
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  for (const ancestor of ancestors.reverse()) {
    add(path.join(ancestor, '.brain', 'skills'), 'project');
    add(path.join(ancestor, '.opencode', 'skills'), 'project');
    add(path.join(ancestor, '.agents', 'skills'), 'project');
    add(path.join(ancestor, '.claude', 'skills'), 'project');
  }

  const envDirs = String(env.BRAIN_SKILLS_DIR ?? '')
    .split(path.delimiter)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const d of envDirs) add(path.resolve(cwd, d), 'env');
  for (const d of opts.dirs ?? []) add(path.resolve(cwd, d), 'custom');
  return dirs;
}

export class SkillRegistry {
  readonly cwd: string;
  readonly dirs: SkillSourceDir[];
  readonly errors: SkillLoadError[] = [];
  private skills = new Map<string, Skill>();

  constructor(opts: SkillRegistryOptions = {}) {
    this.cwd = path.resolve(opts.cwd ?? process.cwd());
    this.dirs = discoverSkillDirs(opts);
    this.reload();
  }

  /** Rescan every source directory. Later sources override earlier ones by id. */
  reload(): void {
    this.skills.clear();
    this.errors.length = 0;
    for (const { dir, source } of this.dirs) {
      scanSourceDir(dir, source, this.skills, this.errors);
    }
  }

  all(): Skill[] {
    return [...this.skills.values()].sort((a, b) => a.id.localeCompare(b.id));
  }

  get(id: string): Skill | null {
    const key = String(id ?? '').trim();
    if (!key) return null;
    const exact = this.skills.get(key);
    if (exact) return exact;
    const hits = [...this.skills.values()].filter((s) => s.id.toLowerCase() === key.toLowerCase());
    return hits.length === 1 ? hits[0] : null;
  }

  has(id: string): boolean {
    return this.get(id) !== null;
  }

  list(filter: SkillListFilter = {}): Skill[] {
    let out = this.all();
    if (filter.kind) out = out.filter((s) => s.kind === filter.kind);
    if (filter.source) out = out.filter((s) => s.source === filter.source);
    if (filter.tag) {
      const tag = filter.tag.toLowerCase();
      out = out.filter((s) => s.tags.some((t) => t.toLowerCase() === tag));
    }
    const q = filter.query?.trim().toLowerCase();
    if (q) {
      out = out.filter((s) => {
        const hay = `${s.id} ${s.name} ${s.description} ${s.triggers.join(' ')} ${s.tags.join(' ')}`.toLowerCase();
        return q.split(/\s+/).every((token) => hay.includes(token));
      });
    }
    return out;
  }

  search(query: string, limit = 10): SkillSearchHit[] {
    const tokens = String(query ?? '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) return [];
    const hits: SkillSearchHit[] = [];
    for (const skill of this.skills.values()) {
      const id = skill.id.toLowerCase();
      const name = skill.name.toLowerCase();
      const triggers = skill.triggers.map((t) => t.toLowerCase());
      const tags = skill.tags.map((t) => t.toLowerCase());
      const description = skill.description.toLowerCase();
      const body = (skill.body ?? '').toLowerCase();
      const stepText = (skill.steps ?? [])
        .map((s) => `${s.name ?? ''} ${s.tool} ${JSON.stringify(s.args)}`)
        .join(' ')
        .toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (id === token) score += 40;
        else if (id.startsWith(token)) score += 22;
        else if (id.includes(token)) score += 14;
        if (name.includes(token)) score += 10;
        if (triggers.some((t) => t === token)) score += 9;
        else if (triggers.some((t) => t.includes(token) || token.includes(t))) score += 7;
        if (tags.some((t) => t === token)) score += 6;
        else if (tags.some((t) => t.includes(token))) score += 4;
        if (description.includes(token)) score += 4;
        if (stepText.includes(token)) score += 2;
        if (body.includes(token)) score += 1;
      }
      if (score > 0) hits.push({ skill, score });
    }
    hits.sort((a, b) => b.score - a.score || a.skill.id.localeCompare(b.skill.id));
    return hits.slice(0, Math.max(1, limit));
  }

  /** Default directory where new/learned skills are written for this project. */
  userSkillsDir(): string {
    return path.join(this.cwd, '.brain', 'skills');
  }
}

export function summarizeSkill(skill: Skill): SkillSummary {
  return {
    id: skill.id,
    name: skill.name,
    kind: skill.kind,
    description: skill.description,
    triggers: skill.triggers,
    tags: skill.tags,
    source: skill.source,
    path: skill.path,
    ...(skill.kind === 'playbook' ? { stepCount: skill.steps?.length ?? 0 } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Saving new skills: playbooks, installed skills, learned traces      */
/* ------------------------------------------------------------------ */

export interface TraceCall {
  tool: string;
  args?: Record<string, unknown>;
  /** Set `ok: false` / `status: "error"` on failed calls; failed steps are dropped. */
  ok?: boolean;
  status?: string;
  name?: string;
}

export interface PlaybookSpecInput {
  id?: string;
  name?: string;
  description: string;
  triggers?: string[];
  tags?: string[];
  steps?: SkillStepInput[];
  /** A successful tool-call trace (alternative to `steps`). */
  trace?: TraceCall[];
  vars?: Record<string, unknown>;
  requiredRoots?: string[];
  safetyMode?: string;
  example?: string;
  version?: string;
}

export interface SaveSkillOptions {
  /** Target "skills root": the skill is written to <dir>/<id>/skill.yaml. */
  dir: string;
  overwrite?: boolean;
}

export interface SavedSkill {
  id: string;
  path: string;
  skill: Skill;
}

export function validateSkillId(id: string): string {
  const clean = String(id ?? '').trim();
  if (!clean) throw new Error('skill id/name is required');
  if (!SKILL_ID_RE.test(clean)) {
    throw new Error(
      `invalid skill id "${clean}" — use letters, digits, dots, dashes or underscores (e.g. deploy_static_site, scroll-motion)`
    );
  }
  return clean;
}

/** Build a playbook spec from a successful tool-call trace. */
export function playbookSpecFromTrace(
  trace: TraceCall[],
  meta: Pick<PlaybookSpecInput, 'id' | 'name' | 'description' | 'triggers' | 'tags' | 'vars' | 'requiredRoots' | 'safetyMode' | 'example'>
): PlaybookSpecInput {
  if (!Array.isArray(trace)) throw new Error('trace must be an array of tool calls');
  const skipTools = new Set(['memory.context', 'memory.add', 'memory.update', 'memory.complete', 'memory.focus', 'memory.plan', 'memory.reorder', 'memory.link', 'memory.search', 'memory.tree']);
  const steps: SkillStepInput[] = [];
  for (const call of trace) {
    if (!isPlainObject(call)) continue;
    if (call.ok === false || call.status === 'error' || call.status === 'failed') continue;
    if (call.status === 'skipped') continue;
    const tool = String(call.tool ?? '').trim();
    if (!tool || tool.startsWith('skill.') || skipTools.has(tool)) continue;
    const rawArgs = isPlainObject(call.args) ? call.args : {};
    const args: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawArgs)) {
      if (k === 'nodeId') args[k] = '{{nodeId}}';
      else args[k] = v;
    }
    const step: SkillStepInput = { tool, args };
    if (typeof call.name === 'string' && call.name.trim()) step.name = call.name.trim();
    steps.push(step);
  }
  if (steps.length === 0) throw new Error('trace has no successful tool calls to learn from');
  return { ...meta, steps };
}

/** Validate + serialise a playbook spec to YAML. */
export function serializePlaybook(spec: PlaybookSpecInput): { id: string; yaml: string } {
  const rawName = spec.name ?? spec.id;
  const rawId = spec.id ?? spec.name;
  const id = validateSkillId(String(rawId ?? ''));
  const name = String(rawName ?? id).trim() || id;
  const steps = normalizeSteps(spec.steps ?? [], 'playbook');
  if (steps.length === 0) throw new Error('playbook needs at least one step');
  const doc: Record<string, unknown> = {
    name,
    description: String(spec.description ?? '').trim(),
  };
  if (id !== name) doc.id = id;
  if (spec.version) doc.version = spec.version;
  if (spec.triggers?.length) doc.triggers = asStringArray(spec.triggers);
  if (spec.tags?.length) doc.tags = asStringArray(spec.tags);
  if (spec.requiredRoots?.length) doc.requiredRoots = asStringArray(spec.requiredRoots);
  if (spec.safetyMode) doc.safetyMode = spec.safetyMode;
  if (spec.vars && Object.keys(spec.vars).length > 0) doc.vars = spec.vars;
  doc.steps = steps;
  if (spec.example) doc.example = spec.example.trim();
  const yaml = stringifyYaml(doc, { lineWidth: 0 });
  // Round-trip validate before writing anything.
  parsePlaybook(yaml, '<generated>/skill.yaml', id);
  return { id, yaml };
}

/** Write a new playbook skill to <opts.dir>/<id>/skill.yaml. */
export function savePlaybook(spec: PlaybookSpecInput, opts: SaveSkillOptions): SavedSkill {
  const dir = path.resolve(opts.dir);
  const { id, yaml } = serializePlaybook(spec);
  const targetDir = path.join(dir, id);
  const file = path.join(targetDir, 'skill.yaml');
  if (fs.existsSync(file) && opts.overwrite !== true) {
    throw new Error(`Skill "${id}" already exists at ${file} (pass overwrite: true to replace it)`);
  }
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(file, yaml, 'utf8');
  const skill = loadSkillDir(targetDir, 'project', id);
  return { id, path: file, skill };
}

/** Build + write a playbook from steps or a successful trace. */
export function learnPlaybook(spec: PlaybookSpecInput, opts: SaveSkillOptions): SavedSkill {
  const built = spec.trace && !spec.steps?.length
    ? playbookSpecFromTrace(spec.trace, {
        id: spec.id,
        name: spec.name,
        description: spec.description,
        triggers: spec.triggers,
        tags: spec.tags,
        vars: spec.vars,
        requiredRoots: spec.requiredRoots,
        safetyMode: spec.safetyMode,
        example: spec.example,
      })
    : spec;
  return savePlaybook(built, opts);
}

export interface InstallSkillOptions {
  /** Skills root: copied to <dir>/<id>/ (or <dir>/<id>.md for flat markdown). */
  dir: string;
  id?: string;
  overwrite?: boolean;
}

/** Install an existing skill directory or SKILL.md/skill.yaml file into a skills root. */
export function installSkill(sourcePath: string, opts: InstallSkillOptions): SavedSkill {
  const src = path.resolve(sourcePath);
  let stat: fs.Stats;
  try {
    stat = fs.statSync(src);
  } catch {
    throw new Error(`Skill source not found: ${src}`);
  }
  const rootDir = path.resolve(opts.dir);
  let id: string;
  let targetDir: string;
  let entry: string;

  if (stat.isDirectory()) {
    id = validateSkillId(opts.id ?? path.basename(src));
    // Validate before copying.
    loadSkillDir(src, 'project', id);
    targetDir = path.join(rootDir, id);
    entry = path.join(targetDir, 'SKILL.md');
    if (fs.existsSync(targetDir)) {
      if (opts.overwrite !== true) throw new Error(`Skill "${id}" already exists at ${targetDir} (pass --overwrite to replace)`);
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
    fs.mkdirSync(rootDir, { recursive: true });
    fs.cpSync(src, targetDir, { recursive: true });
    const pb = findPlaybookFile(targetDir);
    if (pb) entry = pb;
  } else {
    const base = path.basename(src);
    const lower = base.toLowerCase();
    if (lower.endsWith('.md')) {
      const idFromFile = base === 'SKILL.md' ? path.basename(path.dirname(src)) : path.basename(src, path.extname(src));
      id = validateSkillId(opts.id ?? idFromFile);
      parseSkillMarkdown(fs.readFileSync(src, 'utf8'), src, id, 'project');
      targetDir = path.join(rootDir, id);
      entry = path.join(targetDir, 'SKILL.md');
      if (fs.existsSync(targetDir)) {
        if (opts.overwrite !== true) throw new Error(`Skill "${id}" already exists at ${targetDir} (pass --overwrite to replace)`);
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
      fs.mkdirSync(targetDir, { recursive: true });
      fs.copyFileSync(src, entry);
    } else if (PLAYBOOK_NAMES.includes(lower)) {
      id = validateSkillId(opts.id ?? path.basename(path.dirname(src)));
      parsePlaybook(fs.readFileSync(src, 'utf8'), src, id, 'project');
      targetDir = path.join(rootDir, id);
      entry = path.join(targetDir, 'skill.yaml');
      if (fs.existsSync(targetDir)) {
        if (opts.overwrite !== true) throw new Error(`Skill "${id}" already exists at ${targetDir} (pass --overwrite to replace)`);
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(entry, fs.readFileSync(src));
    } else {
      throw new Error(`Unsupported skill source "${base}" — pass a skill directory, SKILL.md, or skill.yaml`);
    }
  }

  const skill = loadSkillDir(targetDir, 'project', id);
  return { id, path: entry, skill };
}
