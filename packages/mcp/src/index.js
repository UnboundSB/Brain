/**
 * Brain MCP server (stdio).
 *
 * Exposes one canonical tool set so any MCP client (Claude Code, opencode,
 * Codex, Cursor, Zed, Continue …) can operate any Brain node. Connects to
 * the relay as an agent and forwards `cmd` frames to target nodes.
 *
 * Usage:
 *   brain-mcp --relay ws://localhost:8080 --room dev --token secret
 *   # then add to your MCP client:
 *   # claude mcp add brain -- brain-mcp --relay … --room … --token …
 */
import { createInterface } from 'node:readline/promises';
import * as path from 'node:path';
import { RelayClient } from './transport.js';
import { MemoryStore, defaultMemoryFile, formatTree, } from '../../memory/src/store.js';
import { SkillRegistry, executePlaybook, planPlaybook, summarizeSkill, learnPlaybook, } from '../../skills/src/index.js';
import { permitsFile, loadStore } from '../../node/src/permits.js';
let uuidv4Module = null;
async function getUuidv4() {
    if (!uuidv4Module) {
        uuidv4Module = (await import('uuid'));
    }
    return uuidv4Module.v4;
}
import { makeFrameId, } from './shared/index.js';
/** Body tools handled by a Brain node (everything else is local/agent-level). */
const NODE_TOOL_NAMES = new Set([
    'system.info',
    'shell.exec',
    'file.read',
    'file.write',
    'file.list',
    'git.status',
    'git.pull',
    'git.commit',
    'computer.screenshot',
    'computer.parse_screen',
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
]);
/**
 * Agent memory tools. These run locally inside the MCP server (no node/relay
 * round-trip) and operate on the shared JSONL memory graph on this machine.
 */
const MEMORY_TOOLS = [
    {
        name: 'memory.context',
        description: 'Refresh and return the agent\u2019s live working memory: current focus task, ordered goal tree (left = highest priority), numbered Next up work order (depth-first: leftmost deepest leaf first), blockers, open questions, key facts/decisions, and links. Call this first every turn (or after updates) to reload state.',
        inputSchema: {
            type: 'object',
            properties: {
                budget: { type: 'number', description: 'Soft character budget for the rendered memory (default 6000).' },
                maxDepth: { type: 'number', description: 'Max depth of the task tree to render (default 5).' },
                includeDone: { type: 'boolean', description: 'Include completed/dropped nodes in the tree (default false).' },
            },
        },
    },
    {
        name: 'memory.add',
        description: 'Add a node to the ordered n-ary memory tree. Kinds: goal, task, subtask, fact, decision, question, note, entity, artifact. Children are priority-ordered left to right: position 0 is leftmost and done first; default appends rightmost. New nodes attach under the current focus by default; set focus:true to make it the core task in hand.',
        inputSchema: {
            type: 'object',
            properties: {
                kind: { type: 'string', description: 'goal, task, subtask, fact, decision, question, note, entity, artifact' },
                title: { type: 'string' },
                body: { type: 'string' },
                parentId: { type: 'string', description: 'Parent node id (defaults to current focus / root)' },
                position: { type: 'number', description: 'Sibling slot, 0 = leftmost / highest priority (default: rightmost)' },
                tags: { type: 'array', items: { type: 'string' } },
                status: { type: 'string', description: 'open, active, done, blocked, dropped' },
                pinned: { type: 'boolean' },
                focus: { type: 'boolean', description: 'Make this node the new core task in hand' },
            },
            required: ['kind', 'title'],
        },
    },
    {
        name: 'memory.reorder',
        description: 'Move a node among its siblings: position 0 is leftmost / highest priority (explored first). Optionally pass parentId to move it under another parent at that position. Siblings are renumbered left to right.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string' },
                position: { type: 'number', description: '0-based slot among siblings (0 = leftmost / first)' },
                parentId: { type: ['string', 'null'], description: 'Optional new parent (omit to keep current parent)' },
            },
            required: ['id', 'position'],
        },
    },
    {
        name: 'memory.plan',
        description: 'Return the live task-graph execution order: open/active leaf work items in depth-first priority order (leftmost branch first, deepest leaf first, then the next branch). Includes nextId, focus, and each item\u2019s position, path, and focus flag.',
        inputSchema: { type: 'object', properties: {} },
    },
    {
        name: 'memory.update',
        description: 'Update a memory node (title, body, status, kind, tags, pinned, parentId). Setting status to done on the focus auto-advances focus to the next open task.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string' },
                title: { type: 'string' },
                body: { type: 'string' },
                status: { type: 'string', description: 'open, active, done, blocked, dropped' },
                kind: { type: 'string' },
                tags: { type: 'array', items: { type: 'string' } },
                pinned: { type: 'boolean' },
                parentId: { type: ['string', 'null'] },
            },
            required: ['id'],
        },
    },
    {
        name: 'memory.focus',
        description: 'Set the core task in hand to an existing node (demotes the previous focus back to open). Omit id to read the current focus.',
        inputSchema: {
            type: 'object',
            properties: { id: { type: 'string' } },
        },
    },
    {
        name: 'memory.complete',
        description: 'Mark a node done and optionally append an outcome note. Ancestor task/subtask branches auto-complete when their last open child finishes. If the focus (or an auto-completed ancestor) finished, focus advances to the next work item in depth-first priority order (leftmost deepest leaf first).',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string' },
                note: { type: 'string', description: 'Short outcome note appended to the node body' },
            },
            required: ['id'],
        },
    },
    {
        name: 'memory.link',
        description: 'Add a typed relation between two nodes (e.g. depends_on, blocks, relates_to, produces, answers, supersedes, derived_from, part_of, or custom snake_case).',
        inputSchema: {
            type: 'object',
            properties: {
                from: { type: 'string' },
                to: { type: 'string' },
                rel: { type: 'string', description: 'Relation name, default relates_to' },
                note: { type: 'string' },
            },
            required: ['from', 'to'],
        },
    },
    {
        name: 'memory.unlink',
        description: 'Remove a relation between two nodes (all relations, or one when rel is given).',
        inputSchema: {
            type: 'object',
            properties: { from: { type: 'string' }, to: { type: 'string' }, rel: { type: 'string' } },
            required: ['from', 'to'],
        },
    },
    {
        name: 'memory.search',
        description: 'Search memory nodes by text (title, body, tags) with ranked results; optional kind/status filters.',
        inputSchema: {
            type: 'object',
            properties: {
                query: { type: 'string' },
                kind: { type: 'string' },
                status: { type: 'string' },
                limit: { type: 'number' },
            },
            required: ['query'],
        },
    },
    {
        name: 'memory.tree',
        description: 'Return the goal/task tree rooted at the root goal (or rootId) plus cross-links. depth limits levels.',
        inputSchema: {
            type: 'object',
            properties: {
                rootId: { type: 'string' },
                depth: { type: 'number' },
                includeDone: { type: 'boolean' },
            },
        },
    },
    {
        name: 'memory.remove',
        description: 'Remove a node from the graph. Its children reattach to its parent and incident links are deleted.',
        inputSchema: {
            type: 'object',
            properties: { id: { type: 'string' } },
            required: ['id'],
        },
    },
    {
        name: 'memory.stats',
        description: 'Show memory graph stats: counts by kind/status, focus, root, journal size and version.',
        inputSchema: { type: 'object', properties: {} },
    },
];
/**
 * Skill registry tools (the Brain's Phase 5 skills layer). They run locally in
 * the MCP server, read skill files from disk, and forward playbook steps to
 * Brain nodes through the relay when `execute: true`.
 */
const SKILL_TOOLS = [
    {
        name: 'skill.list',
        description: 'List reusable Brain skills and playbooks. Includes built-in playbooks (shell.run, file.read_write, web.search, deploy_static_site, git_commit_push, speak_with_captions) and SKILL.md instruction skills (frontend-design, site-themes, scroll-motion, explode-effects, site-interactions, webgl-3d, frontend-effects-catalog) discovered from builtin, ~/.config, project .opencode/skills, .claude/skills, .agents/skills and .brain/skills. Filter by query, tag, kind or source.',
        inputSchema: {
            type: 'object',
            properties: {
                query: { type: 'string', description: 'Match against id, name, description, triggers and tags.' },
                tag: { type: 'string' },
                kind: { type: 'string', enum: ['instructions', 'playbook'] },
                source: { type: 'string', description: 'builtin, global, project, env or custom' },
            },
        },
    },
    {
        name: 'skill.get',
        description: 'Return one skill in full by id: for instruction skills the Markdown body plus baseDir and supporting files; for playbooks the vars, steps, safety mode and example. Use after skill.list or skill.search to load the instructions you should follow.',
        inputSchema: {
            type: 'object',
            properties: { id: { type: 'string', description: 'Skill id, e.g. "scroll-motion", "explode-effects", "deploy_static_site".' } },
            required: ['id'],
        },
    },
    {
        name: 'skill.search',
        description: 'Search skills by intent, e.g. "explode scroll", "gsap", "glassmorphism", "page transition", "deploy site". Returns ranked hits with score.',
        inputSchema: {
            type: 'object',
            properties: {
                query: { type: 'string' },
                limit: { type: 'number', description: 'Max hits (default 10).' },
            },
            required: ['query'],
        },
    },
    {
        name: 'skill.run',
        description: 'Run a skill by id. For an instructions skill, returns its body, baseDir and supporting files to follow. For a playbook, resolves vars into concrete body-tool steps; with execute:true it runs node steps through the target node (nodeId required) and stops on the first failure. Steps using web.search are returned as agent steps for you to perform. Run without execute:true first to inspect the plan.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Skill id, e.g. "deploy_static_site", "shell.run", "git_commit_push".' },
                vars: { type: 'object', additionalProperties: true, description: 'Playbook variables, e.g. { siteDir: "D:/site", message: "fix nav" }.' },
                nodeId: { type: 'string', description: 'Target Brain node for node-tool steps.' },
                execute: { type: 'boolean', description: 'true runs the resolved steps; false/omitted returns the plan only.' },
            },
            required: ['id'],
        },
    },
    {
        name: 'skill.add',
        description: 'Save a reusable playbook skill. Provide explicit steps [{ name?, tool, args }] or a successful trace of tool calls [{ tool, args, ok? }] from a task that just worked — the Brain learns the skill from the trace (failed calls are dropped and nodeId becomes {{nodeId}}). Written to <cwd>/.brain/skills/<name>/skill.yaml so future skill.run calls can reuse it.',
        inputSchema: {
            type: 'object',
            properties: {
                name: { type: 'string', description: 'Skill id / name, e.g. "deploy_static_site" or "publish_blog".' },
                description: { type: 'string' },
                triggers: { type: 'array', items: { type: 'string' } },
                tags: { type: 'array', items: { type: 'string' } },
                steps: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            name: { type: 'string' },
                            tool: { type: 'string' },
                            args: { type: 'object', additionalProperties: true },
                            when: { type: 'object' },
                            continueOnError: { type: 'boolean' },
                        },
                        required: ['tool'],
                    },
                },
                trace: {
                    type: 'array',
                    description: 'Successful tool-call trace to convert into steps.',
                    items: {
                        type: 'object',
                        properties: {
                            tool: { type: 'string' },
                            args: { type: 'object', additionalProperties: true },
                            ok: { type: 'boolean' },
                            status: { type: 'string' },
                            name: { type: 'string' },
                        },
                        required: ['tool'],
                    },
                },
                vars: { type: 'object', additionalProperties: true },
                requiredRoots: { type: 'array', items: { type: 'string' } },
                safetyMode: { type: 'string' },
                example: { type: 'string' },
                dir: { type: 'string', description: 'Optional skills root (default <cwd>/.brain/skills).' },
                overwrite: { type: 'boolean' },
            },
            required: ['name'],
        },
    },
];
const TOOLS = [
    { name: 'system.info', description: 'Return node identity, OS, capabilities, safety mode.' },
    { name: 'shell.exec', description: 'Run a shell command on a node. Returns structured output: { command, cwd, exitCode, stdout, stderr, timedOut, durationMs, truncated, timeoutMs }. Default timeout is 300s; pass timeoutMs (milliseconds) or "inf" to never interrupt — "inf" means the command runs to completion and is never killed by Brain.' },
    { name: 'file.read', description: 'Read a file within the node\u2019s declared roots.' },
    { name: 'file.write', description: 'Write a file within the node\u2019s declared roots (edit mode keeps backups).' },
    { name: 'file.list', description: 'List a directory within the node\u2019s declared roots.' },
    { name: 'computer.screenshot', description: 'Capture the node\u2019s screen as a PNG image.' },
    { name: 'computer.parse_screen', description: 'Parse the screen into structured context (the eyes): the foreground window UIA control tree (buttons, fields, menus with role, name, bbox, center) plus RapidOCR text for canvas or terminal windows that UIA cannot read. Read-only sensing, so no permit is needed. ocr: true (default) runs both tiers; ocr: false runs UIA only. Returns screen, window, tiers, elements, and counts.' },
    { name: 'computer.click', description: 'Click at x/y on the node\u2019s desktop.' },
    { name: 'computer.move', description: 'Move the mouse to x/y on the node\u2019s desktop.' },
    { name: 'computer.scroll', description: 'Scroll at x/y on the node\u2019s desktop.' },
    { name: 'computer.type', description: 'Type text on the node\u2019s desktop.' },
    { name: 'computer.key', description: 'Press a key or chord (e.g. ["ctrl","c"]) on the node\u2019s desktop.' },
    { name: 'computer.mouse_move_to', description: 'Move mouse smoothly to x/y on the node\u2019s desktop.' },
    { name: 'computer.mouse_move_by', description: 'Move mouse relative by dx/dy on the node\u2019s desktop.' },
    { name: 'computer.mouse_get_position', description: 'Get current mouse x/y position on the node\u2019s desktop.' },
    { name: 'computer.mouse_drag_path', description: 'Drag mouse along a path of points on the node\u2019s desktop.' },
    { name: 'computer.speak', description: 'Speak text aloud through the node\u2019s speakers using local TTS. Blocks until speech finishes.' },
    { name: 'computer.listen', description: 'Listen to the microphone for one utterance using local STT. The mic opens immediately and shows a live caption bar. It waits up to initialSilenceMs (default 30000) for the first word, keeps listening as long as speech keeps coming, stops after silenceMs (default 3000) of quiet following speech, and returns the transcript plus mic_ready:true confirming the mic was live. durationMs (default 60000) is only a safety ceiling.' },
    { name: 'git.status', description: 'Show git status inside a repo within the node\u2019s roots.' },
];
function parseArgs(argv) {
    const out = {};
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--relay')
            out.relayUrl = argv[++i];
        else if (a === '--room')
            out.room = argv[++i];
        else if (a === '--token')
            out.token = argv[++i];
        else if (a === '--memory')
            out.memoryFile = argv[++i];
        else if (a === '--skills-dir')
            out.skillsDirs = [...(out.skillsDirs ?? []), argv[++i]];
    }
    return out;
}
function jsonRpcResponse(id, result) {
    return JSON.stringify({ jsonrpc: '2.0', id, result });
}
function jsonRpcError(id, code, message) {
    return JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } });
}
/**
 * Permission tools (read-only for agents). An agent can SEE standing grants and
 * pending approval requests so it can relay to the user exactly what to approve —
 * but it can NEVER grant a permit to itself. Granting is human-only, via
 * `brain permit ...` on the node's machine.
 */
const PERMISSION_TOOLS = [
    {
        name: 'permission.list',
        description: 'List standing permits (grants) and pending approval requests on this node. READ-ONLY for agents: you can see what is pending and tell the user the exact command to run, but you cannot grant or approve a permit yourself. When a tool returns "approval_required: ... pending request <id>", call this to confirm the id, then tell the user to run `brain permit approve <id>` (or `brain permit deny <id>`) on the node machine. The user approves; you retry the original call afterwards.',
        inputSchema: { type: 'object', properties: {} },
    },
];
const SHELL_CALL_DEFAULT_MS = 305_000; // node default 300s + 5s slack for the result frame
const INFINITE_WAIT_MS = Number.POSITIVE_INFINITY;
/** How long the MCP server waits for a node's shell.exec result. */
function shellCallTimeoutMs(args) {
    const t = args?.timeoutMs;
    if (t === 'inf' || t === Infinity)
        return INFINITE_WAIT_MS;
    const n = typeof t === 'number' && Number.isFinite(t) && t > 0
        ? t
        : typeof t === 'string' && /^\d+$/.test(t.trim())
            ? Number(t.trim())
            : undefined;
    return n !== undefined ? n + 5_000 : SHELL_CALL_DEFAULT_MS;
}
class BrainMcp {
    client;
    connected = false;
    pending = new Map();
    memoryStore;
    skillStore;
    config;
    constructor(config) {
        this.config = config;
    }
    memory() {
        if (!this.memoryStore) {
            this.memoryStore = new MemoryStore({
                file: this.config.memoryFile || defaultMemoryFile(),
            });
        }
        return this.memoryStore;
    }
    async handlePermissionCall(name, a) {
        const str = (v) => (typeof v === 'string' ? v : '');
        try {
            const file = permitsFile(str(a.file) || undefined);
            const store = loadStore(file);
            if (name === 'permission.list') {
                const payload = {
                    file,
                    grants: store.grants.map((g) => ({
                        id: g.id,
                        tool: g.tool,
                        nodeId: g.nodeId,
                        scope: g.scope,
                        expiresAt: g.expiresAt,
                        note: g.note,
                    })),
                    pending: store.pending.map((p) => ({
                        id: p.id,
                        tool: p.tool,
                        nodeId: p.nodeId,
                        agentId: p.agentId,
                        args: p.args,
                        requestedAt: p.requestedAt,
                    })),
                    howToGrant: 'Permits are granted by the USER only, via the CLI on the node machine: ' +
                        '`brain permit approve <pendingId>` (one scoped grant, ~1h) or `brain permit grant <tool> [--scope ...] [--expires ...]`. ' +
                        'Agents cannot self-grant. After the user approves, retry the original call.',
                };
                return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], isError: false };
            }
            throw new Error(`Unknown permission tool "${name}"`);
        }
        catch (err) {
            return {
                content: [{ type: 'text', text: `permission error: ${err?.message ?? String(err)}` }],
                isError: true,
            };
        }
    }
    async handleMemoryCall(name, a) {
        const str = (v) => (typeof v === 'string' ? v : '');
        const optStr = (v) => (typeof v === 'string' ? v : undefined);
        const optNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
        const optTags = (v) => {
            if (Array.isArray(v))
                return v.map((x) => String(x));
            if (typeof v === 'string')
                return v.split(',').map((s) => s.trim()).filter(Boolean);
            return undefined;
        };
        try {
            const store = this.memory();
            let payload;
            switch (name) {
                case 'memory.context':
                    payload = store.context({
                        budget: optNum(a.budget),
                        maxDepth: optNum(a.maxDepth) ?? optNum(a.depth),
                        includeDone: a.includeDone === true,
                    });
                    break;
                case 'memory.add':
                    payload = store.add({
                        kind: str(a.kind),
                        title: str(a.title),
                        body: optStr(a.body),
                        parentId: a.parentId === null ? null : optStr(a.parentId),
                        position: optNum(a.position),
                        tags: optTags(a.tags),
                        status: optStr(a.status),
                        pinned: a.pinned === true,
                        focus: a.focus === true,
                    });
                    break;
                case 'memory.update': {
                    const patch = {};
                    for (const key of ['title', 'body', 'status', 'kind', 'tags', 'pinned', 'parentId']) {
                        if (a[key] !== undefined)
                            patch[key] = key === 'tags' ? optTags(a[key]) : a[key];
                    }
                    payload = store.update(str(a.id), patch);
                    break;
                }
                case 'memory.focus':
                    payload = store.focus(optStr(a.id));
                    break;
                case 'memory.complete':
                    payload = store.complete(str(a.id), optStr(a.note));
                    break;
                case 'memory.reorder': {
                    const position = optNum(a.position);
                    if (position === undefined)
                        throw new Error('position is required');
                    const parentId = a.parentId === null ? null : optStr(a.parentId);
                    payload = store.reorder(str(a.id), position, parentId);
                    break;
                }
                case 'memory.plan':
                    payload = store.workOrder();
                    break;
                case 'memory.link':
                    payload = store.link(str(a.from), str(a.to), optStr(a.rel) ?? 'relates_to', optStr(a.note));
                    break;
                case 'memory.unlink':
                    payload = store.unlink(str(a.from), str(a.to), optStr(a.rel));
                    break;
                case 'memory.search': {
                    const query = str(a.query);
                    const hits = store.search(query, { kind: optStr(a.kind), status: optStr(a.status), limit: optNum(a.limit) });
                    payload = { query, count: hits.length, hits };
                    break;
                }
                case 'memory.tree': {
                    const result = store.tree(optStr(a.rootId), optNum(a.depth) ?? 5, a.includeDone !== false);
                    payload = { ...result, text: formatTree(result, store.focus().focusId) };
                    break;
                }
                case 'memory.remove':
                    payload = store.remove(str(a.id));
                    break;
                case 'memory.stats':
                    payload = store.stats();
                    break;
                default:
                    throw new Error(`Unknown memory tool "${name}"`);
            }
            const text = name === 'memory.context' ? payload.text : JSON.stringify(payload, null, 2);
            return { content: [{ type: 'text', text }], isError: false };
        }
        catch (err) {
            return {
                content: [{ type: 'text', text: `memory error: ${err?.message ?? String(err)}` }],
                isError: true,
            };
        }
    }
    skills() {
        if (!this.skillStore) {
            this.skillStore = new SkillRegistry({ dirs: this.config.skillsDirs ?? [] });
        }
        return this.skillStore;
    }
    async handleSkillCall(name, a) {
        const str = (v) => (typeof v === 'string' ? v : '');
        const optStr = (v) => (typeof v === 'string' && v.trim() ? v : undefined);
        try {
            const reg = this.skills();
            let payload;
            switch (name) {
                case 'skill.list': {
                    const kind = optStr(a.kind);
                    if (kind && kind !== 'instructions' && kind !== 'playbook') {
                        throw new Error('kind must be "instructions" or "playbook"');
                    }
                    const list = reg
                        .list({
                        query: optStr(a.query),
                        tag: optStr(a.tag),
                        kind: kind,
                        source: optStr(a.source),
                    })
                        .map(summarizeSkill);
                    payload = { count: list.length, skills: list, ...(reg.errors.length ? { errors: reg.errors } : {}) };
                    break;
                }
                case 'skill.get': {
                    const id = str(a.id ?? a.name ?? a.skill);
                    const skill = reg.get(id);
                    if (!skill)
                        throw new Error(`No skill "${id}". Try skill.list.`);
                    payload = skill;
                    break;
                }
                case 'skill.search': {
                    const query = str(a.query);
                    if (!query.trim())
                        throw new Error('query is required');
                    const limit = typeof a.limit === 'number' && Number.isFinite(a.limit) ? a.limit : 10;
                    const hits = reg.search(query, limit);
                    payload = {
                        query,
                        count: hits.length,
                        hits: hits.map((h) => ({ score: h.score, ...summarizeSkill(h.skill) })),
                    };
                    break;
                }
                case 'skill.run': {
                    const id = str(a.id ?? a.name ?? a.skill);
                    const skill = reg.get(id);
                    if (!skill)
                        throw new Error(`No skill "${id}". Try skill.list.`);
                    if (skill.kind === 'instructions') {
                        payload = {
                            id: skill.id,
                            name: skill.name,
                            kind: 'instructions',
                            description: skill.description,
                            path: skill.path,
                            baseDir: skill.baseDir,
                            files: skill.files,
                            body: skill.body ?? '',
                        };
                        break;
                    }
                    const vars = a.vars && typeof a.vars === 'object' && !Array.isArray(a.vars)
                        ? { ...a.vars }
                        : {};
                    const nodeId = optStr(a.nodeId) ?? (typeof vars.nodeId === 'string' ? vars.nodeId : undefined);
                    if (nodeId !== undefined && vars.nodeId === undefined)
                        vars.nodeId = nodeId;
                    if (a.execute === true) {
                        payload = await executePlaybook(skill, vars, async (step) => {
                            if (NODE_TOOL_NAMES.has(step.tool)) {
                                if (!nodeId) {
                                    return {
                                        status: 'error',
                                        error: `Step "${step.label}" uses ${step.tool}, which needs a nodeId (pass nodeId or vars.nodeId).`,
                                    };
                                }
                                const stepArgs = {
                                    ...step.args,
                                    nodeId: typeof step.args.nodeId === 'string' && step.args.nodeId.trim() ? step.args.nodeId : nodeId,
                                };
                                try {
                                    const timeoutMs = step.tool === 'computer.listen'
                                        ? 90000
                                        : step.tool === 'shell.exec'
                                            ? shellCallTimeoutMs(step.args)
                                            : 300000;
                                    const result = await this.callNode(step.tool, nodeId, stepArgs, timeoutMs);
                                    if (!result.ok) {
                                        return { status: 'error', error: result.error ?? 'node command failed', output: result.output };
                                    }
                                    return { status: 'ok', output: result.output };
                                }
                                catch (err) {
                                    return { status: 'error', error: err?.message ?? String(err) };
                                }
                            }
                            if (step.tool === 'web.search') {
                                return {
                                    status: 'agent',
                                    output: {
                                        tool: 'web.search',
                                        args: step.args,
                                        message: 'Agent step: perform this web search with your own web search tool, then continue.',
                                    },
                                };
                            }
                            return {
                                status: 'agent',
                                output: {
                                    tool: step.tool,
                                    args: step.args,
                                    message: `"${step.tool}" is not a Brain node tool — complete this step with your own tools.`,
                                },
                            };
                        });
                    }
                    else {
                        payload = planPlaybook(skill, vars);
                    }
                    break;
                }
                case 'skill.add': {
                    const rawSteps = Array.isArray(a.steps) ? a.steps : undefined;
                    const rawTrace = Array.isArray(a.trace) ? a.trace : undefined;
                    if (!rawSteps && !rawTrace) {
                        throw new Error('skill.add needs "steps" (array of { tool, args }) or "trace" (successful tool calls)');
                    }
                    const name = str(a.name ?? a.id).trim();
                    if (!name)
                        throw new Error('name is required');
                    const description = str(a.description).trim() || `Learned skill ${name}`;
                    const dir = typeof a.dir === 'string' && a.dir.trim()
                        ? path.resolve(process.cwd(), a.dir)
                        : path.join(process.cwd(), '.brain', 'skills');
                    const saved = learnPlaybook({
                        id: name,
                        name,
                        description,
                        triggers: Array.isArray(a.triggers) ? a.triggers.map(String) : undefined,
                        tags: Array.isArray(a.tags) ? a.tags.map(String) : undefined,
                        example: optStr(a.example),
                        vars: a.vars,
                        requiredRoots: Array.isArray(a.requiredRoots) ? a.requiredRoots.map(String) : undefined,
                        safetyMode: optStr(a.safetyMode),
                        steps: rawSteps,
                        trace: rawTrace,
                    }, { dir, overwrite: a.overwrite === true });
                    reg.reload();
                    payload = { id: saved.id, path: saved.path, skill: summarizeSkill(saved.skill) };
                    break;
                }
                default:
                    throw new Error(`Unknown skill tool "${name}"`);
            }
            return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], isError: false };
        }
        catch (err) {
            return {
                content: [{ type: 'text', text: `skill error: ${err?.message ?? String(err)}` }],
                isError: true,
            };
        }
    }
    async connect() {
        this.client = new RelayClient(this.config.relayUrl, {
            onFrame: (frame) => {
                if (frame.type === 'cmd_result') {
                    const entry = this.pending.get(frame.id);
                    if (entry) {
                        this.pending.delete(frame.id);
                        entry.resolve(frame);
                    }
                }
            },
        });
        await this.client.connect();
        // Announce as an agent in the room so nodes can route results back.
        const v4 = await getUuidv4();
        this.client.send({
            type: 'join',
            nodeId: `agent-${v4()}`,
            room: this.config.room,
            ts: Date.now(),
        });
        this.connected = true;
    }
    async callNode(tool, nodeId, args, timeoutMs = 60000) {
        if (!this.client || !this.client.isOpen()) {
            try {
                await this.connect();
            }
            catch (err) {
                throw new Error(`node tool "${tool}" needs the Brain relay + a registered node, but the relay at ` +
                    `${this.config.relayUrl} is unreachable. Start the relay and a node ` +
                    `(npm run relay -- --port 8080 --token testsecret · npm run node), or use the local ` +
                    `tools (memory.*, skill.*) which need no relay. (${err?.message ?? err})`);
            }
        }
        const frame = { type: 'cmd', id: makeFrameId(), nodeId, tool, args, ts: Date.now() };
        return this.client.request(frame, timeoutMs);
    }
    listTools() {
        const nodeTools = TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: {
                type: 'object',
                properties: {
                    nodeId: { type: 'string', description: 'Target node id (from system.info / node_list)' },
                    ...(t.name === 'shell.exec' ? { command: { type: 'string' }, cwd: { type: 'string' }, timeoutMs: { description: 'Timeout in milliseconds (default 300000 = 300s). Pass "inf" (or Infinity) to never interrupt — the command runs to completion. Otherwise the command is terminated once the timeout elapses.', anyOf: [{ type: 'number' }, { type: 'string', enum: ['inf'] }] }, detached: { type: 'boolean' } } : {}),
                    ...(t.name.startsWith('file.') ? { path: { type: 'string' }, content: { type: 'string' } } : {}),
                    ...(t.name === 'computer.parse_screen' ? { ocr: { type: 'boolean' }, maxUia: { type: 'number' }, maxOcr: { type: 'number' } } : {}),
                    ...(t.name === 'computer.click' ? { x: { type: 'number' }, y: { type: 'number' }, button: { type: 'string' }, count: { type: 'number' } } : {}),
                    ...(t.name === 'computer.move' ? { x: { type: 'number' }, y: { type: 'number' } } : {}),
                    ...(t.name === 'computer.scroll' ? { x: { type: 'number' }, y: { type: 'number' }, amount: { type: 'number' } } : {}),
                    ...(t.name === 'computer.type' ? { text: { type: 'string' } } : {}),
                    ...(t.name === 'computer.key' ? { keys: { type: 'array', items: { type: 'string' } } } : {}),
                    ...(t.name === 'computer.mouse_move_to' ? { x: { type: 'number' }, y: { type: 'number' }, steps: { type: 'number' }, durationMs: { type: 'number' } } : {}),
                    ...(t.name === 'computer.mouse_move_by' ? { dx: { type: 'number' }, dy: { type: 'number' }, steps: { type: 'number' }, durationMs: { type: 'number' } } : {}),
                    ...(t.name === 'computer.mouse_get_position' ? {} : {}),
                    ...(t.name === 'computer.mouse_drag_path' ? { points: { type: 'array', items: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } }, required: ['x', 'y'] } }, button: { type: 'string' }, durationMs: { type: 'number' } } : {}),
                    ...(t.name === 'computer.speak' ? { text: { type: 'string' }, lang: { type: 'string' }, voice: { type: 'string' } } : {}),
                    ...(t.name === 'computer.listen' ? {
                        lang: { type: 'string', description: 'Language code like "en", or "auto" to detect.' },
                        durationMs: { type: 'number', description: 'Safety ceiling in ms (5000-60000, default 60000). Normally stops much earlier, after silenceMs of quiet.' },
                        silenceMs: { type: 'number', description: 'Silence after speech before stopping and returning, in ms (default 3000).' },
                        initialSilenceMs: { type: 'number', description: 'How long to wait for the first word in ms (default 30000).' },
                        rmsThreshold: { type: 'number', description: 'Speech detection RMS threshold (default 0.008).' },
                    } : {}),
                    ...(t.name.startsWith('git.') ? { path: { type: 'string' }, message: { type: 'string' } } : {}),
                },
                required: ['nodeId'],
            },
        }));
        return [...nodeTools, ...MEMORY_TOOLS, ...SKILL_TOOLS, ...PERMISSION_TOOLS];
    }
    async handleCall(name, args) {
        const a = args ?? {};
        if (name.startsWith('memory.')) {
            return this.handleMemoryCall(name, a);
        }
        if (name.startsWith('skill.')) {
            return this.handleSkillCall(name, a);
        }
        if (name.startsWith('permission.')) {
            return this.handlePermissionCall(name, a);
        }
        const tool = name;
        const nodeId = typeof a.nodeId === 'string' ? a.nodeId : '';
        if (!nodeId)
            throw new Error('nodeId is required');
        const callTimeoutMs = tool === 'computer.listen' ? 90000 : tool === 'shell.exec' ? shellCallTimeoutMs(a) : 60000;
        const result = await this.callNode(tool, nodeId, a, callTimeoutMs);
        const content = [];
        if (!result.ok) {
            content.push({ type: 'text', text: `error: ${result.error ?? 'unknown'}` });
        }
        else if (tool === 'computer.screenshot') {
            content.push({ type: 'image', data: result.output?.dataBase64, mimeType: 'image/png' });
            content.push({ type: 'text', text: JSON.stringify({ size: result.output?.bytes, truncated: result.output?.truncated }, null, 2) });
        }
        else {
            content.push({ type: 'text', text: typeof result.output === 'string' ? result.output : JSON.stringify(result.output, null, 2) });
        }
        return { content, isError: !result.ok };
    }
    async runStdio() {
        // Best-effort relay connection at startup. Local tools (memory.*, skill.*)
        // never need the relay; node tools (file.*, shell.*, computer.*) reconnect
        // on demand inside callNode(). A relay that is not up yet must NOT stop the
        // server from booting — that would take the local tools down with it.
        try {
            await this.connect();
        }
        catch (err) {
            process.stderr.write(`brain-mcp: relay unavailable at ${this.config.relayUrl} — starting local-only mode ` +
                `(memory/skill tools work; node tools will reconnect on demand): ${err?.message ?? err}\n`);
        }
        const rl = createInterface({
            input: process.stdin,
            output: process.stdout,
        });
        for await (const line of rl) {
            const trimmed = line.trim();
            if (!trimmed)
                continue;
            let message;
            try {
                message = JSON.parse(trimmed);
            }
            catch {
                process.stderr.write(`brain-mcp: cannot parse: ${trimmed}\n`);
                continue;
            }
            const response = await this.dispatch(message);
            if (response !== null) {
                console.log(response);
            }
        }
    }
    async dispatch(message) {
        const jsonrpc = message.jsonrpc;
        const id = message.id;
        const method = typeof message.method === 'string' ? message.method : '';
        const params = (typeof message.params === 'object' && message.params !== null
            ? message.params
            : {});
        if (jsonrpc !== '2.0') {
            return jsonRpcError(id, -32600, 'Invalid Request');
        }
        try {
            switch (method) {
                case 'initialize':
                    return jsonRpcResponse(id, {
                        protocolVersion: '2025-06-18',
                        capabilities: { tools: {} },
                        serverInfo: { name: 'brain-mcp', version: '0.1.0' },
                    });
                case 'initialized':
                    return null; // notification, no response
                case 'tools/list':
                    return jsonRpcResponse(id, { tools: this.listTools() });
                case 'tools/call': {
                    const name = typeof params.name === 'string' ? params.name : '';
                    const callArgs = typeof params.arguments === 'object' && params.arguments !== null
                        ? params.arguments
                        : {};
                    const result = await this.handleCall(name, callArgs);
                    return jsonRpcResponse(id, result);
                }
                default:
                    return jsonRpcError(id, -32601, `Method not found: ${method}`);
            }
        }
        catch (err) {
            return jsonRpcError(id, -32603, err?.message ?? 'internal error');
        }
    }
}
void (async () => {
    const config = {
        relayUrl: process.env.BRAIN_RELAY ?? process.env.NEXUS_RELAY ?? 'ws://localhost:8080',
        room: process.env.BRAIN_ROOM ?? process.env.NEXUS_ROOM ?? 'default',
        token: process.env.BRAIN_TOKEN ?? process.env.NEXUS_TOKEN ?? 'changeme',
        memoryFile: process.env.BRAIN_MEMORY_FILE || undefined,
    };
    const cli = parseArgs(process.argv.slice(2));
    if (cli.relayUrl)
        config.relayUrl = cli.relayUrl;
    if (cli.room)
        config.room = cli.room;
    if (cli.token)
        config.token = cli.token;
    if (cli.memoryFile)
        config.memoryFile = cli.memoryFile;
    if (cli.skillsDirs?.length)
        config.skillsDirs = cli.skillsDirs;
    const server = new BrainMcp(config);
    await server.runStdio();
})().catch((err) => {
    console.error('brain-mcp fatal:', err);
    process.exit(1);
});
