/**
 * Playbook resolution + execution.
 *
 * A playbook step is a body tool call (`shell.exec`, `file.write`,
 * `computer.speak`, ...). `resolvePlaybook` interpolates `{{vars}}` (including
 * defaults that reference other vars), evaluates `when` conditions and returns
 * the concrete steps. `executePlaybook` runs them through a pluggable runner —
 * the CLI runs local tools itself, the MCP server forwards node tools to the
 * Brain relay — and stops on the first failed step unless it sets
 * `continueOnError`.
 */
import type { Skill, SkillStep, SkillStepStatus } from './registry.js';
export interface ResolvedStep extends SkillStep {
    /** 0-based position in the playbook. */
    index: number;
    /** Human label (step name or tool). */
    label: string;
    /** True when the `when` condition matched (false → step is skipped). */
    active: boolean;
}
export interface ResolvedPlaybook {
    id: string;
    name: string;
    description: string;
    vars: Record<string, unknown>;
    steps: ResolvedStep[];
    requiredRoots: string[];
    safetyMode?: string;
    example?: string;
    body?: string;
}
export interface ResolveOptions {
    /** Value made available as {{cwd}} when the playbook does not define it. */
    cwd?: string;
}
/**
 * Resolve variable defaults + provided values, expand {{placeholders}} in every
 * step arg and evaluate `when` conditions. Throws on missing required vars,
 * unknown placeholders, or circular references.
 */
export declare function resolvePlaybook(skill: Skill, provided?: Record<string, unknown>, opts?: ResolveOptions): ResolvedPlaybook;
export type StepOutcomeStatus = 'ok' | 'error' | 'agent';
export interface StepOutcome {
    status: StepOutcomeStatus;
    output?: unknown;
    error?: string;
}
export type SkillStepRunner = (step: ResolvedStep, ctx: {
    skill: Skill;
    vars: Record<string, unknown>;
}) => Promise<StepOutcome> | StepOutcome;
export interface SkillStepResult {
    index: number;
    name: string;
    tool: string;
    args: Record<string, unknown>;
    status: SkillStepStatus;
    output?: unknown;
    error?: string;
    durationMs?: number;
}
export interface PlaybookRunResult {
    id: string;
    name: string;
    description: string;
    kind: 'playbook';
    ok: boolean;
    executed: boolean;
    vars: Record<string, unknown>;
    steps: SkillStepResult[];
    safetyMode?: string;
    requiredRoots: string[];
    example?: string;
    /** True when every executed step finished and the agent still has agent-level steps to do. */
    needsAgent?: boolean;
    /** Guidance from SKILL.md when a hybrid skill has instructions too. */
    instructions?: string;
}
/** Build the execution plan without running anything. */
export declare function planPlaybook(skill: Skill, vars?: Record<string, unknown>, opts?: ResolveOptions): PlaybookRunResult;
/**
 * Resolve and run a playbook. Stops at the first error unless the step sets
 * `continueOnError`. Steps whose `when` condition is false, or that follow a
 * failed step, are reported as `skipped`. `agent` outcomes don't fail the run
 * but mark `needsAgent: true` so the caller knows it has follow-up work.
 */
export declare function executePlaybook(skill: Skill, vars: Record<string, unknown>, runner: SkillStepRunner, opts?: ResolveOptions): Promise<PlaybookRunResult>;
