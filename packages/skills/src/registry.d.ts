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
/** Parse a `SKILL.md` document (frontmatter + Markdown body). */
export declare function parseSkillMarkdown(content: string, file?: string, id?: string, source?: SkillSource): Skill;
export declare function normalizeVars(raw: unknown): Record<string, SkillVar>;
/** Parse a Brain playbook (`skill.yaml` content). */
export declare function parsePlaybook(content: string, file?: string, fallbackId?: string, source?: SkillSource): Skill;
/** Load a skill directory (SKILL.md, skill.yaml, or both). Throws on malformed skills. */
export declare function loadSkillDir(dir: string, source?: SkillSource, idOverride?: string): Skill;
/** Resolve the directories that will be scanned, in precedence order. */
export declare function discoverSkillDirs(opts?: SkillRegistryOptions): SkillSourceDir[];
export declare class SkillRegistry {
    readonly cwd: string;
    readonly dirs: SkillSourceDir[];
    readonly errors: SkillLoadError[];
    private skills;
    constructor(opts?: SkillRegistryOptions);
    /** Rescan every source directory. Later sources override earlier ones by id. */
    reload(): void;
    all(): Skill[];
    get(id: string): Skill | null;
    has(id: string): boolean;
    list(filter?: SkillListFilter): Skill[];
    search(query: string, limit?: number): SkillSearchHit[];
    /** Default directory where new/learned skills are written for this project. */
    userSkillsDir(): string;
}
export declare function summarizeSkill(skill: Skill): SkillSummary;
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
export declare function validateSkillId(id: string): string;
/** Build a playbook spec from a successful tool-call trace. */
export declare function playbookSpecFromTrace(trace: TraceCall[], meta: Pick<PlaybookSpecInput, 'id' | 'name' | 'description' | 'triggers' | 'tags' | 'vars' | 'requiredRoots' | 'safetyMode' | 'example'>): PlaybookSpecInput;
/** Validate + serialise a playbook spec to YAML. */
export declare function serializePlaybook(spec: PlaybookSpecInput): {
    id: string;
    yaml: string;
};
/** Write a new playbook skill to <opts.dir>/<id>/skill.yaml. */
export declare function savePlaybook(spec: PlaybookSpecInput, opts: SaveSkillOptions): SavedSkill;
/** Build + write a playbook from steps or a successful trace. */
export declare function learnPlaybook(spec: PlaybookSpecInput, opts: SaveSkillOptions): SavedSkill;
export interface InstallSkillOptions {
    /** Skills root: copied to <dir>/<id>/ (or <dir>/<id>.md for flat markdown). */
    dir: string;
    id?: string;
    overwrite?: boolean;
}
/** Install an existing skill directory or SKILL.md/skill.yaml file into a skills root. */
export declare function installSkill(sourcePath: string, opts: InstallSkillOptions): SavedSkill;
