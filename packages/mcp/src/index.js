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
let uuidv4Module = null;
async function getUuidv4() {
    if (!uuidv4Module) {
        uuidv4Module = (await import('uuid'));
    }
    return uuidv4Module.v4;
}
import { makeFrameId, } from './shared/index.js';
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
    config;
    constructor(config) {
        this.config = config;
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
        return TOOLS.map((t) => ({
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
    }
    async handleCall(name, args) {
        const tool = name;
        const a = args ?? {};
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
    };
    const cli = parseArgs(process.argv.slice(2));
    if (cli.relayUrl)
        config.relayUrl = cli.relayUrl;
    if (cli.room)
        config.room = cli.room;
    if (cli.token)
        config.token = cli.token;
    const server = new NexusMcp(config);
    await server.runStdio();
})().catch((err) => {
    console.error('nexus-mcp fatal:', err);
    process.exit(1);
});
