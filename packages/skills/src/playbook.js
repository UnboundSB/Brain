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
const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g;
const WHOLE_PLACEHOLDER = /^\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}$/;
function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
function isTruthy(value) {
    if (typeof value === 'boolean')
        return value;
    if (typeof value === 'number')
        return value !== 0 && !Number.isNaN(value);
    if (value === null || value === undefined)
        return false;
    const s = String(value).trim().toLowerCase();
    return !['', 'false', '0', 'no', 'off', 'null', 'undefined'].includes(s);
}
function evaluateCondition(cond, values, expand) {
    if (!(cond.var in values)) {
        throw new Error(`Condition references unknown variable "${cond.var}"`);
    }
    const actual = expand(cond.var);
    if (cond.equals !== undefined)
        return String(actual) === String(cond.equals);
    if (cond.notEquals !== undefined)
        return String(actual) !== String(cond.notEquals);
    return isTruthy(actual);
}
/**
 * Resolve variable defaults + provided values, expand {{placeholders}} in every
 * step arg and evaluate `when` conditions. Throws on missing required vars,
 * unknown placeholders, or circular references.
 */
export function resolvePlaybook(skill, provided = {}, opts = {}) {
    if (skill.kind !== 'playbook' || !skill.steps) {
        throw new Error(`Skill "${skill.id}" is instructions, not a playbook (no steps to resolve)`);
    }
    const declared = skill.vars ?? {};
    const values = {};
    for (const [key, def] of Object.entries(declared)) {
        if (def.default !== undefined)
            values[key] = def.default;
    }
    for (const [key, value] of Object.entries(provided)) {
        if (value !== undefined)
            values[key] = value;
    }
    if (opts.cwd !== undefined && values.cwd === undefined && declared.cwd?.required !== true) {
        values.cwd = opts.cwd;
    }
    for (const [key, def] of Object.entries(declared)) {
        if (def.required && (values[key] === undefined || values[key] === null || values[key] === '')) {
            throw new Error(`Skill "${skill.id}" requires variable "${key}"${def.description ? ` — ${def.description}` : ''}`);
        }
    }
    const expandVar = (name, stack) => {
        if (!(name in values)) {
            throw new Error(`Unknown variable "{{${name}}}" in skill "${skill.id}"${declared[name] ? '' : ' (declare it under vars or pass it with skill.run vars)'}`);
        }
        if (stack.includes(name)) {
            throw new Error(`Circular variable reference in skill "${skill.id}": ${[...stack, name].join(' -> ')}`);
        }
        return expandValue(values[name], [...stack, name], 0);
    };
    const expandString = (text, stack, depth) => {
        if (depth > 8)
            throw new Error(`Variable expansion too deep in skill "${skill.id}"`);
        const whole = WHOLE_PLACEHOLDER.exec(text);
        if (whole)
            return expandVar(whole[1], stack);
        if (!text.includes('{{'))
            return text;
        let changed = false;
        const replaced = text.replace(PLACEHOLDER, (_match, name) => {
            changed = true;
            const value = expandVar(name, stack);
            if (value === undefined || value === null)
                return '';
            return typeof value === 'string' ? value : String(value);
        });
        PLACEHOLDER.lastIndex = 0;
        if (changed && replaced.includes('{{'))
            return expandString(replaced, stack, depth + 1);
        return replaced;
    };
    const expandValue = (value, stack, depth) => {
        if (typeof value === 'string')
            return expandString(value, stack, depth);
        if (Array.isArray(value))
            return value.map((v) => expandValue(v, stack, depth + 1));
        if (isPlainObject(value)) {
            const out = {};
            for (const [k, v] of Object.entries(value))
                out[k] = expandValue(v, stack, depth + 1);
            return out;
        }
        return value;
    };
    const resolvedVars = {};
    for (const key of Object.keys(values)) {
        resolvedVars[key] = expandVar(key, []);
    }
    const steps = skill.steps.map((step, index) => {
        const active = step.when ? evaluateCondition(step.when, values, (name) => expandVar(name, [])) : true;
        const args = active ? expandValue(step.args ?? {}, [], 0) : { ...(step.args ?? {}) };
        const resolved = {
            ...step,
            index,
            label: step.name ?? step.tool,
            active,
            args,
        };
        return resolved;
    });
    return {
        id: skill.id,
        name: skill.name,
        description: skill.description,
        vars: resolvedVars,
        steps,
        requiredRoots: skill.requiredRoots,
        safetyMode: skill.safetyMode,
        example: skill.example,
        body: skill.body,
    };
}
function stepResultFromResolved(step, status, extra = {}) {
    return {
        index: step.index,
        name: step.label,
        tool: step.tool,
        args: step.args,
        status,
        ...extra,
    };
}
/** Build the execution plan without running anything. */
export function planPlaybook(skill, vars = {}, opts = {}) {
    const resolved = resolvePlaybook(skill, vars, opts);
    const steps = resolved.steps.map((step) => stepResultFromResolved(step, step.active ? 'planned' : 'skipped', step.active ? {} : { error: 'condition not met' }));
    return {
        id: resolved.id,
        name: resolved.name,
        description: resolved.description,
        kind: 'playbook',
        ok: true,
        executed: false,
        vars: resolved.vars,
        steps,
        safetyMode: resolved.safetyMode,
        requiredRoots: resolved.requiredRoots,
        example: resolved.example,
        ...(resolved.body ? { instructions: resolved.body } : {}),
    };
}
/**
 * Resolve and run a playbook. Stops at the first error unless the step sets
 * `continueOnError`. Steps whose `when` condition is false, or that follow a
 * failed step, are reported as `skipped`. `agent` outcomes don't fail the run
 * but mark `needsAgent: true` so the caller knows it has follow-up work.
 */
export async function executePlaybook(skill, vars, runner, opts = {}) {
    const resolved = resolvePlaybook(skill, vars, opts);
    const results = [];
    let failed = false;
    let needsAgent = false;
    for (const step of resolved.steps) {
        if (!step.active) {
            results.push(stepResultFromResolved(step, 'skipped', { error: 'condition not met' }));
            continue;
        }
        if (failed && !step.continueOnError) {
            results.push(stepResultFromResolved(step, 'skipped', { error: 'previous step failed' }));
            continue;
        }
        const started = Date.now();
        let outcome;
        try {
            outcome = await runner(step, { skill, vars: resolved.vars });
        }
        catch (err) {
            outcome = { status: 'error', error: err?.message ?? String(err) };
        }
        const durationMs = Date.now() - started;
        if (outcome.status === 'error') {
            results.push(stepResultFromResolved(step, 'error', { error: outcome.error ?? 'step failed', output: outcome.output, durationMs }));
            if (!step.continueOnError)
                failed = true;
        }
        else if (outcome.status === 'agent') {
            needsAgent = true;
            results.push(stepResultFromResolved(step, 'agent', { output: outcome.output, error: outcome.error, durationMs }));
        }
        else {
            results.push(stepResultFromResolved(step, 'ok', { output: outcome.output, durationMs }));
        }
    }
    return {
        id: resolved.id,
        name: resolved.name,
        description: resolved.description,
        kind: 'playbook',
        ok: !failed,
        executed: true,
        vars: resolved.vars,
        steps: results,
        safetyMode: resolved.safetyMode,
        requiredRoots: resolved.requiredRoots,
        example: resolved.example,
        ...(needsAgent ? { needsAgent: true } : {}),
        ...(resolved.body ? { instructions: resolved.body } : {}),
    };
}
