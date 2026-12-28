/**
 * Nexus MCP server (stdio).
 *
 * Exposes one canonical tool set so any MCP client (Claude Code, opencode,
 * Codex, Cursor, Zed, Continue …) can operate any Nexus node. Connects to
 * the relay as an agent and forwards `cmd` frames to target nodes.
 *
 * Usage:
 *   nexus-mcp --relay ws://localhost:8080 --room dev --token secret
 *   # then add to your MCP client:
 *   # claude mcp add nexus -- nexus-mcp --relay … --room … --token …
 */
import { createInterface } from 'node:readline/promises';
import { RelayClient } from './transport.js';
import { MemoryStore, defaultMemoryFile, formatTree, } from '../../memory/src/store.js';
let uuidv4Module = null;
async function getUuidv4() {
    if (!uuidv4Module) {
        uuidv4Module = (await import('uuid'));
    }
    return uuidv4Module.v4;
}
import { makeFrameId, } from './shared/index.js';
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
const TOOLS = [
    { name: 'system.info', description: 'Return node identity, OS, capabilities, safety mode.' },
    { name: 'shell.exec', description: 'Run a shell command on a node and return stdout/stderr/exit code.' },
    { name: 'file.read', description: 'Read a file within the node\u2019s declared roots.' },
    { name: 'file.write', description: 'Write a file within the node\u2019s declared roots (edit mode keeps backups).' },
    { name: 'file.list', description: 'List a directory within the node\u2019s declared roots.' },
    { name: 'computer.screenshot', description: 'Capture the node\u2019s screen as a PNG image.' },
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
    }
    return out;
}
function jsonRpcResponse(id, result) {
    return JSON.stringify({ jsonrpc: '2.0', id, result });
}
function jsonRpcError(id, code, message) {
    return JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } });
}
class NexusMcp {
    client;
    connected = false;
    pending = new Map();
    memoryStore;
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
            await this.connect();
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
                    ...(t.name === 'shell.exec' ? { command: { type: 'string' }, cwd: { type: 'string' }, timeoutMs: { type: 'number' }, detached: { type: 'boolean' } } : {}),
                    ...(t.name.startsWith('file.') ? { path: { type: 'string' }, content: { type: 'string' } } : {}),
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
        return [...nodeTools, ...MEMORY_TOOLS];
    }
    async handleCall(name, args) {
        const a = args ?? {};
        if (name.startsWith('memory.')) {
            return this.handleMemoryCall(name, a);
        }
        const tool = name;
        const nodeId = typeof a.nodeId === 'string' ? a.nodeId : '';
        if (!nodeId)
            throw new Error('nodeId is required');
        const callTimeoutMs = tool === 'computer.listen' ? 90000 : 60000;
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
        await this.connect();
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
                process.stderr.write(`nexus-mcp: cannot parse: ${trimmed}\n`);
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
                        serverInfo: { name: 'nexus-mcp', version: '0.1.0' },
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
        relayUrl: process.env.NEXUS_RELAY ?? 'ws://localhost:8080',
        room: process.env.NEXUS_ROOM ?? 'default',
        token: process.env.NEXUS_TOKEN ?? 'changeme',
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
    const server = new NexusMcp(config);
    await server.runStdio();
})().catch((err) => {
    console.error('nexus-mcp fatal:', err);
    process.exit(1);
});
