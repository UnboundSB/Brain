/**
 * CLI for the Brain memory graph.
 *
 *   brain memory context
 *   brain memory add task "Wire up memory tools" --body "..." --focus
 *   brain memory update <id> --status blocked
 *   brain memory focus <id>
 *   brain memory complete <id> --note "done because..."
 *   brain memory link <from> <to> --rel depends_on
 *   brain memory search "whisper"
 *   brain memory tree
 *
 * Global option: --memory <file> (or env BRAIN_MEMORY_FILE).
 */
import * as fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as path from 'node:path';
import { MemoryStore, formatTree } from './store.js';
import { runViz } from './viz.js';
function printMemoryHelp(out) {
    out(`brain memory — fast, refreshable working memory for agents

Usage:
  brain memory <command> [options]

Commands:
  context   [--budget N] [--depth N] [--include-done] [--json]
            Print the refreshed working memory (focus, task tree, blockers, key facts)
  add <kind> <title...> [--body TEXT] [--parent ID] [--position N] [--tags a,b]
                        [--status S] [--pinned] [--focus]
            Add a node (goal, task, subtask, fact, decision, question, note, entity, artifact).
            --position 0 inserts as the leftmost / highest-priority sibling (default: rightmost)
  update <id> [--title TEXT] [--body TEXT] [--status S] [--tags a,b]
              [--kind K] [--pinned true|false] [--parent ID|null]
  focus [id]        Set the core task in hand (or print the current one)
  complete <id> [--note TEXT]
            Mark a node done; finished ancestor branches auto-complete; if it was the
            focus, focus advances to the leftmost deepest remaining work item
  reorder <id> <position> [--parent ID|null]
            Move a node among its siblings (0 = leftmost / highest priority) or to another parent
  plan [--json]
            Print the depth-first work order: leftmost deepest leaf first, branch by branch
  link <from> <to> [--rel REL] [--note TEXT]
            Add a typed relation (depends_on, blocks, relates_to, produces, answers, ...)
  unlink <from> <to> [--rel REL]
  search <query...> [--kind K] [--status S] [--limit N]
  tree [rootId] [--depth N] [--include-done] [--json]
  ui [--port N] [--out FILE] [--no-open]
            Start a local Task Tree visualizer (default port 4177, opens the
            browser), or export a self-contained snapshot page with --out
  remove <id>
  stats

Global options:
  --memory <file>   Memory journal path (default: $BRAIN_MEMORY_FILE or .brain/memory.jsonl)
  -h, --help        Show this help
`);
}
function parseArgs(argv, valueFlags, boolFlags) {
    const rest = [];
    const flags = {};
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
                }
                else
                    flags[name] = true;
                continue;
            }
            if (valueFlags.includes(name)) {
                if (eq !== -1) {
                    flags[name] = a.slice(eq + 1);
                }
                else {
                    const next = argv[++i];
                    if (next === undefined)
                        throw new Error(`option --${name} needs a value`);
                    flags[name] = next;
                }
                continue;
            }
            throw new Error(`unknown option --${name}`);
        }
        rest.push(a);
    }
    return { rest, flags };
}
function num(value, name) {
    if (value === undefined)
        return undefined;
    const n = Number(value);
    if (!Number.isFinite(n))
        throw new Error(`--${name} must be a number`);
    return n;
}
function json(value) {
    return JSON.stringify(value, null, 2) + '\n';
}
function splitTags(value) {
    if (value === undefined)
        return undefined;
    return String(value)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}
function parseBool(value, name) {
    if (value === undefined)
        return undefined;
    if (typeof value === 'boolean')
        return value;
    const v = value.toLowerCase();
    if (['true', '1', 'yes'].includes(v))
        return true;
    if (['false', '0', 'no'].includes(v))
        return false;
    throw new Error(`--${name} must be true or false`);
}
export async function runMemoryCli(argv, io = { out: (s) => process.stdout.write(s), err: (s) => process.stderr.write(s) }) {
    const out = (s) => io.out(s);
    const err = (s) => io.err(s);
    // Pull out the global --memory option anywhere in the command line.
    const globalArgs = [];
    let memoryFile;
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--memory' || a === '-M') {
            memoryFile = argv[++i];
            if (!memoryFile) {
                err('memory: --memory needs a file path\n');
                return 2;
            }
        }
        else if (a.startsWith('--memory=')) {
            memoryFile = a.slice('--memory='.length);
        }
        else {
            globalArgs.push(a);
        }
    }
    const [cmd, ...args] = globalArgs;
    if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
        printMemoryHelp(out);
        return 0;
    }
    const store = new MemoryStore(memoryFile ? { file: memoryFile } : {});
    try {
        switch (cmd) {
            case 'context': {
                const { flags } = parseArgs(args, ['budget', 'depth'], ['include-done', 'json', 'help']);
                const opts = {
                    budget: num(flags.budget, 'budget'),
                    maxDepth: num(flags.depth, 'depth'),
                    includeDone: Boolean(flags['include-done']),
                };
                const res = store.context(opts);
                if (flags.json) {
                    out(json(res));
                }
                else {
                    out(res.text);
                }
                return 0;
            }
            case 'add': {
                const { rest, flags } = parseArgs(args, ['body', 'parent', 'position', 'tags', 'status'], ['pinned', 'focus', 'help']);
                const kind = rest.shift();
                const title = rest.join(' ').trim();
                if (!kind || !title) {
                    err('usage: brain memory add <kind> <title...> [--body TEXT] [--parent ID] [--tags a,b] [--focus]\n');
                    return 2;
                }
                const res = store.add({
                    kind,
                    title,
                    body: flags.body !== undefined ? String(flags.body) : undefined,
                    parentId: flags.parent !== undefined ? String(flags.parent) : undefined,
                    position: num(flags.position, 'position'),
                    tags: splitTags(flags.tags),
                    status: flags.status !== undefined ? String(flags.status) : undefined,
                    pinned: Boolean(flags.pinned),
                    focus: flags.focus === true,
                });
                out(json(res));
                return 0;
            }
            case 'update': {
                const { rest, flags } = parseArgs(args, ['title', 'body', 'status', 'tags', 'kind', 'parent'], ['pinned', 'help']);
                const id = rest[0];
                if (!id) {
                    err('usage: brain memory update <id> [--title TEXT] [--body TEXT] [--status S] [--tags a,b] [--kind K] [--pinned true|false] [--parent ID|null]\n');
                    return 2;
                }
                const patch = {};
                if (flags.title !== undefined)
                    patch.title = String(flags.title);
                if (flags.body !== undefined)
                    patch.body = String(flags.body);
                if (flags.status !== undefined)
                    patch.status = String(flags.status);
                if (flags.kind !== undefined)
                    patch.kind = String(flags.kind);
                if (flags.tags !== undefined)
                    patch.tags = splitTags(flags.tags);
                if (flags.parent !== undefined) {
                    patch.parentId = flags.parent === 'null' ? null : String(flags.parent);
                }
                const pinned = parseBool(flags.pinned, 'pinned');
                if (pinned !== undefined)
                    patch.pinned = pinned;
                out(json(store.update(id, patch)));
                return 0;
            }
            case 'focus': {
                const { rest } = parseArgs(args, [], ['help']);
                out(json(store.focus(rest[0])));
                return 0;
            }
            case 'complete': {
                const { rest, flags } = parseArgs(args, ['note'], ['help']);
                const id = rest[0];
                if (!id) {
                    err('usage: brain memory complete <id> [--note TEXT]\n');
                    return 2;
                }
                out(json(store.complete(id, flags.note !== undefined ? String(flags.note) : undefined)));
                return 0;
            }
            case 'reorder': {
                const { rest, flags } = parseArgs(args, ['parent'], ['help']);
                const [id, positionRaw] = rest;
                const position = Number(positionRaw);
                if (!id || positionRaw === undefined || !Number.isFinite(position)) {
                    err('usage: brain memory reorder <id> <position> [--parent ID|null]\n');
                    return 2;
                }
                const parentId = flags.parent === undefined ? undefined : flags.parent === 'null' ? null : String(flags.parent);
                out(json(store.reorder(id, position, parentId)));
                return 0;
            }
            case 'plan': {
                const { flags } = parseArgs(args, [], ['json', 'help']);
                const order = store.workOrder();
                if (flags.json) {
                    out(json(order));
                }
                else {
                    const lines = [];
                    lines.push(`FOCUS  ${order.focus ? `[${order.focus.id}] ${order.focus.title}` : '(none)'}`);
                    lines.push(`NEXT   ${order.nextId ? `[${order.nextId}]` : '(nothing open)'}`);
                    if (order.items.length === 0) {
                        lines.push('(no open work items)');
                    }
                    else {
                        for (const item of order.items) {
                            const marker = item.focus ? ' ●' : '';
                            const suffix = item.path ? `  — ${item.path}` : '';
                            lines.push(`${String(item.position).padStart(2)}. [${item.id}] ${item.title} (${item.kind} · ${item.status})${marker}${suffix}`);
                        }
                    }
                    out(lines.join('\n') + '\n');
                }
                return 0;
            }
            case 'link': {
                const { rest, flags } = parseArgs(args, ['rel', 'note'], ['help']);
                const [from, to] = rest;
                if (!from || !to) {
                    err('usage: brain memory link <from> <to> [--rel depends_on] [--note TEXT]\n');
                    return 2;
                }
                out(json(store.link(from, to, flags.rel !== undefined ? String(flags.rel) : 'relates_to', flags.note !== undefined ? String(flags.note) : undefined)));
                return 0;
            }
            case 'unlink': {
                const { rest, flags } = parseArgs(args, ['rel'], ['help']);
                const [from, to] = rest;
                if (!from || !to) {
                    err('usage: brain memory unlink <from> <to> [--rel REL]\n');
                    return 2;
                }
                out(json(store.unlink(from, to, flags.rel !== undefined ? String(flags.rel) : undefined)));
                return 0;
            }
            case 'search': {
                const { rest, flags } = parseArgs(args, ['kind', 'status', 'limit'], ['help']);
                const query = rest.join(' ').trim();
                if (!query) {
                    err('usage: brain memory search <query...> [--kind K] [--status S] [--limit N]\n');
                    return 2;
                }
                const hits = store.search(query, {
                    kind: flags.kind !== undefined ? String(flags.kind) : undefined,
                    status: flags.status !== undefined ? String(flags.status) : undefined,
                    limit: num(flags.limit, 'limit'),
                });
                out(json({ query, count: hits.length, hits }));
                return 0;
            }
            case 'tree': {
                const { rest, flags } = parseArgs(args, ['depth'], ['include-done', 'json', 'help']);
                const depth = num(flags.depth, 'depth') ?? 6;
                const result = store.tree(rest[0] ?? undefined, depth, Boolean(flags['include-done']));
                if (flags.json)
                    out(json(result));
                else
                    out(formatTree(result, store.focus().focusId));
                return 0;
            }
            case 'remove': {
                const { rest } = parseArgs(args, [], ['help']);
                const id = rest[0];
                if (!id) {
                    err('usage: brain memory remove <id>\n');
                    return 2;
                }
                out(json(store.remove(id)));
                return 0;
            }
            case 'ui': {
                const { flags } = parseArgs(args, ['port', 'out'], ['open', 'no-open', 'help']);
                return runViz({ file: memoryFile, port: num(flags.port, 'port'), out: flags.out !== undefined ? String(flags.out) : undefined, open: !flags['no-open'] }, io);
            }
            case 'stats': {
                parseArgs(args, [], ['help']);
                out(json(store.stats()));
                return 0;
            }
            default:
                err(`memory: unknown command "${cmd}" (try: brain memory help)\n`);
                return 2;
        }
    }
    catch (e) {
        err(`memory: ${e?.message ?? String(e)}\n`);
        return 1;
    }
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
    runMemoryCli(process.argv.slice(2)).then((code) => {
        process.exitCode = code;
    });
}
