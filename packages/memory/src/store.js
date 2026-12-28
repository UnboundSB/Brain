/**
 * Brain memory graph — a fast, refreshable working-memory store for agents.
 *
 * Model:
 *   - Nodes: goal / task / subtask / fact / decision / question / note / entity / artifact
 *   - Tree:  parentId links every node into a goal-rooted tree
 *   - Graph: typed edges (depends_on, blocks, relates_to, ...) cross-link nodes
 *   - Focus: a single "core task in hand" (focusId) that auto-advances when completed
 *
 * Storage: append-only JSONL journal (one line per mutation) replayed into an
 * in-memory graph. Reads are served from memory; writes append a single line.
 * Other processes (CLI, MCP server) pick up changes by reading only new bytes
 * since their last offset. Journal version numbers detect any ordering gap and
 * trigger a full reload. Automatic compaction rewrites a snapshot line when the
 * journal grows much larger than the live graph.
 */
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
export const NODE_KINDS = [
    'goal',
    'task',
    'subtask',
    'fact',
    'decision',
    'question',
    'note',
    'entity',
    'artifact',
];
export const NODE_STATUSES = ['open', 'active', 'done', 'blocked', 'dropped'];
const KIND_PREFIX = {
    goal: 'goal',
    task: 'task',
    subtask: 'sub',
    fact: 'fact',
    decision: 'dec',
    question: 'q',
    note: 'note',
    entity: 'ent',
    artifact: 'art',
};
const ACTIONABLE_KINDS = ['goal', 'task', 'subtask', 'question'];
const REL_RE = /^[a-z][a-z0-9_]*$/;
const clone = (value) => JSON.parse(JSON.stringify(value));
function emptyState() {
    return { version: 0, focusId: null, rootId: null, nodes: {}, edges: [] };
}
function normalizeState(raw) {
    const state = emptyState();
    if (!raw || typeof raw !== 'object')
        return state;
    state.version = Number.isFinite(raw.version) ? raw.version : 0;
    state.focusId = typeof raw.focusId === 'string' ? raw.focusId : null;
    state.rootId = typeof raw.rootId === 'string' ? raw.rootId : null;
    if (raw.nodes && typeof raw.nodes === 'object')
        state.nodes = raw.nodes;
    if (Array.isArray(raw.edges))
        state.edges = raw.edges;
    return state;
}
function applyOp(state, op) {
    switch (op.op) {
        case 'node.add':
            state.nodes[op.node.id] = op.node;
            break;
        case 'node.update': {
            const node = state.nodes[op.id];
            if (node) {
                Object.assign(node, op.patch, { updatedAt: op.at });
            }
            break;
        }
        case 'node.remove': {
            delete state.nodes[op.id];
            state.edges = state.edges.filter((e) => e.from !== op.id && e.to !== op.id);
            if (state.focusId === op.id)
                state.focusId = null;
            if (state.rootId === op.id)
                state.rootId = null;
            break;
        }
        case 'edge.add': {
            const e = op.edge;
            if (!state.edges.some((x) => x.from === e.from && x.to === e.to && x.rel === e.rel)) {
                state.edges.push(e);
            }
            break;
        }
        case 'edge.remove':
            state.edges = state.edges.filter((e) => !(e.from === op.from && e.to === op.to && (op.rel === undefined || e.rel === op.rel)));
            break;
        case 'focus':
            state.focusId = op.id;
            break;
        case 'root':
            state.rootId = op.id;
            break;
    }
}
function isKind(value) {
    return NODE_KINDS.includes(value);
}
function isStatus(value) {
    return NODE_STATUSES.includes(value);
}
function requireKind(value) {
    const kind = String(value ?? '').trim().toLowerCase();
    if (!isKind(kind)) {
        throw new Error(`Unknown memory kind "${value}". Use one of: ${NODE_KINDS.join(', ')}`);
    }
    return kind;
}
function requireStatus(value) {
    const status = String(value ?? '').trim().toLowerCase();
    if (!isStatus(status)) {
        throw new Error(`Unknown memory status "${value}". Use one of: ${NODE_STATUSES.join(', ')}`);
    }
    return status;
}
function cleanTags(tags) {
    if (!Array.isArray(tags))
        return [];
    const seen = new Set();
    for (const t of tags) {
        const s = String(t ?? '').trim();
        if (s)
            seen.add(s);
    }
    return [...seen];
}
/** Resolve the memory file: BRAIN_MEMORY_FILE, else the nearest .brain dir, else cwd/.brain. */
export function defaultMemoryFile(cwd = process.cwd()) {
    const fromEnv = process.env.BRAIN_MEMORY_FILE;
    if (fromEnv && fromEnv.trim())
        return path.resolve(fromEnv);
    let dir = path.resolve(cwd);
    while (true) {
        const candidate = path.join(dir, '.brain');
        try {
            if (fs.statSync(candidate).isDirectory())
                return path.join(candidate, 'memory.jsonl');
        }
        catch {
            // keep walking up
        }
        const parent = path.dirname(dir);
        if (parent === dir)
            break;
        dir = parent;
    }
    return path.join(path.resolve(cwd), '.brain', 'memory.jsonl');
}
export class MemoryStore {
    file;
    state = emptyState();
    pending = Buffer.alloc(0);
    readOffset = 0;
    journalLines = 0;
    autoCompact;
    compactThresholdLines;
    reloading = false;
    constructor(fileOrOptions) {
        const opts = typeof fileOrOptions === 'string' ? { file: fileOrOptions } : fileOrOptions ?? {};
        this.file = path.resolve(opts.file ?? defaultMemoryFile());
        this.autoCompact = opts.autoCompact ?? true;
        this.compactThresholdLines = opts.compactThresholdLines ?? 400;
        this.loadAll(true);
    }
    /* ---------------------------------------------------------------- */
    /* Storage engine                                                    */
    /* ---------------------------------------------------------------- */
    repairTail() {
        let st;
        try {
            st = fs.statSync(this.file);
        }
        catch {
            return;
        }
        if (st.size === 0)
            return;
        const fd = fs.openSync(this.file, 'r+');
        try {
            const last = Buffer.alloc(1);
            fs.readSync(fd, last, 0, 1, st.size - 1);
            if (last[0] === 0x0a)
                return;
            // A crash can leave a partial trailing line. Trim back to the last newline.
            const size = Math.min(st.size, 16 * 1024 * 1024);
            const tail = Buffer.alloc(size);
            fs.readSync(fd, tail, 0, size, st.size - size);
            let cut = -1;
            for (let i = tail.length - 1; i >= 0; i--) {
                if (tail[i] === 0x0a) {
                    cut = st.size - size + i + 1;
                    break;
                }
            }
            fs.ftruncateSync(fd, cut >= 0 ? cut : 0);
        }
        finally {
            fs.closeSync(fd);
        }
    }
    loadAll(repair = false) {
        if (this.reloading)
            return;
        this.reloading = true;
        try {
            if (repair)
                this.repairTail();
            this.state = emptyState();
            this.pending = Buffer.alloc(0);
            this.readOffset = 0;
            this.journalLines = 0;
            let buf;
            try {
                buf = fs.readFileSync(this.file);
            }
            catch (err) {
                if (err?.code === 'ENOENT')
                    return;
                throw err;
            }
            this.readOffset = buf.length;
            this.consume(buf, true);
        }
        finally {
            this.reloading = false;
        }
    }
    consume(buf, full) {
        const data = this.pending.length ? Buffer.concat([this.pending, buf]) : buf;
        let start = 0;
        let mismatch = false;
        for (let idx = data.indexOf(0x0a, start); idx !== -1; idx = data.indexOf(0x0a, start)) {
            const line = data.subarray(start, idx).toString('utf8').trim();
            start = idx + 1;
            if (!line)
                continue;
            let entry;
            try {
                entry = JSON.parse(line);
            }
            catch {
                throw new Error(`Corrupt memory journal line in ${this.file}`);
            }
            if (entry.op === 'snapshot') {
                this.state = normalizeState(entry.state ?? entry.state);
                this.journalLines += 1;
                continue;
            }
            if (entry.v !== this.state.version + 1) {
                mismatch = true;
                break;
            }
            applyOp(this.state, entry);
            this.state.version += 1;
            this.journalLines += 1;
        }
        if (mismatch) {
            if (full)
                throw new Error(`Memory journal version gap in ${this.file}`);
            this.loadAll(false);
            return;
        }
        this.pending = data.subarray(start);
    }
    /** Pull in any changes written by other processes since the last call. */
    sync() {
        let st;
        try {
            st = fs.statSync(this.file);
        }
        catch (err) {
            if (err?.code === 'ENOENT') {
                if (this.state.version !== 0 || Object.keys(this.state.nodes).length > 0) {
                    this.loadAll(false);
                }
                return;
            }
            throw err;
        }
        if (st.size < this.readOffset) {
            this.loadAll(false);
            return;
        }
        if (st.size === this.readOffset)
            return;
        const len = st.size - this.readOffset;
        const buf = Buffer.alloc(len);
        const fd = fs.openSync(this.file, 'r');
        let read = 0;
        try {
            while (read < len) {
                const n = fs.readSync(fd, buf, read, len - read, this.readOffset + read);
                if (n <= 0)
                    break;
                read += n;
            }
        }
        finally {
            fs.closeSync(fd);
        }
        this.readOffset += read;
        this.consume(buf.subarray(0, read), false);
    }
    applyLocal(op) {
        applyOp(this.state, op);
        this.state.version += 1;
        this.journalLines += 1;
    }
    /** Apply ops to memory and append them to the journal as one write. */
    writeOps(ops) {
        if (ops.length === 0)
            return;
        const lines = [];
        for (const op of ops) {
            this.applyLocal(op);
            lines.push(JSON.stringify({ ...op, v: this.state.version }) + '\n');
        }
        const payload = lines.join('');
        const bytes = Buffer.byteLength(payload, 'utf8');
        const before = this.readOffset;
        try {
            fs.mkdirSync(path.dirname(this.file), { recursive: true });
            fs.appendFileSync(this.file, payload, 'utf8');
            this.readOffset = before + bytes;
            this.maybeCompact();
        }
        catch (err) {
            // Roll back in-memory state to match disk.
            this.loadAll(false);
            throw new Error(`Failed to write memory journal ${this.file}: ${err?.message ?? err}`);
        }
    }
    maybeCompact() {
        if (!this.autoCompact)
            return;
        const live = Object.keys(this.state.nodes).length + this.state.edges.length;
        if (this.journalLines < this.compactThresholdLines)
            return;
        if (this.journalLines <= live * 2 + 20)
            return;
        try {
            this.compact();
        }
        catch {
            // compaction is best-effort; the journal is still valid
        }
    }
    /** Rewrite the journal as a single snapshot line (atomic temp + rename). */
    compact() {
        this.sync();
        const line = JSON.stringify({ op: 'snapshot', state: this.state }) + '\n';
        const tmp = `${this.file}.${process.pid}.${Date.now().toString(36)}.tmp`;
        fs.mkdirSync(path.dirname(this.file), { recursive: true });
        try {
            fs.writeFileSync(tmp, line, 'utf8');
            fs.renameSync(tmp, this.file);
        }
        catch (err) {
            try {
                fs.rmSync(tmp, { force: true });
            }
            catch {
                // ignore
            }
            throw err;
        }
        this.pending = Buffer.alloc(0);
        this.readOffset = Buffer.byteLength(line, 'utf8');
        this.journalLines = 1;
    }
    /* ---------------------------------------------------------------- */
    /* Internal helpers                                                  */
    /* ---------------------------------------------------------------- */
    newId(kind) {
        const prefix = KIND_PREFIX[kind];
        for (;;) {
            const n = crypto.randomBytes(4).readUInt32BE(0) % 60466176; // 36^5
            const id = `${prefix}-${n.toString(36).padStart(5, '0')}`;
            if (!this.state.nodes[id])
                return id;
        }
    }
    requireNode(id) {
        const node = this.state.nodes[id];
        if (!node)
            throw new Error(`No memory node with id "${id}"`);
        return node;
    }
    childrenOf(id) {
        return Object.values(this.state.nodes).filter((n) => n.parentId === id);
    }
    isActionable(node) {
        return ACTIONABLE_KINDS.includes(node.kind) && (node.status === 'open' || node.status === 'active');
    }
    topAncestor(id) {
        let cur = this.state.nodes[id];
        const seen = new Set();
        while (cur && cur.parentId && this.state.nodes[cur.parentId] && !seen.has(cur.id)) {
            seen.add(cur.id);
            cur = this.state.nodes[cur.parentId];
        }
        return cur?.id ?? id;
    }
    /** Pick the next core task after `doneId` finishes: child → sibling → nearest open from root. */
    nextFocusAfter(doneId) {
        const done = this.state.nodes[doneId];
        if (!done)
            return null;
        const firstActionable = (list) => list.find((n) => n.id !== doneId && this.isActionable(n)) ?? null;
        // 1. Open children of the finished node.
        const child = firstActionable(this.childrenOf(doneId));
        if (child)
            return child;
        // 2. Siblings of the finished node, walking up the ancestors.
        let cur = done;
        while (cur && cur.parentId) {
            const parent = this.state.nodes[cur.parentId];
            if (!parent)
                break;
            const siblings = this.childrenOf(parent.id);
            const at = siblings.findIndex((n) => n.id === cur.id);
            const after = firstActionable(siblings.slice(at + 1));
            if (after)
                return after;
            const before = firstActionable(siblings.slice(0, Math.max(at, 0)));
            if (before)
                return before;
            cur = parent;
        }
        // 3. Breadth-first from the root: nearest open task to the goal wins.
        const start = this.state.rootId && this.state.nodes[this.state.rootId] ? this.state.rootId : null;
        const queue = [];
        if (start) {
            queue.push(start);
        }
        else {
            for (const n of Object.values(this.state.nodes)) {
                if (!n.parentId || !this.state.nodes[n.parentId])
                    queue.push(n.id);
            }
        }
        const visited = new Set();
        while (queue.length > 0) {
            const id = queue.shift();
            if (visited.has(id))
                continue;
            visited.add(id);
            const node = this.state.nodes[id];
            if (!node)
                continue;
            // Goal nodes are containers, not next-step items — never fall back to a goal.
            if (id !== doneId && node.kind !== 'goal' && this.isActionable(node))
                return node;
            for (const c of this.childrenOf(id))
                queue.push(c.id);
        }
        return null;
    }
    advanceFocusOps(doneId) {
        const next = this.nextFocusAfter(doneId);
        const ops = [];
        if (next) {
            if (next.status === 'open') {
                ops.push({ op: 'node.update', id: next.id, patch: { status: 'active' }, at: Date.now() });
            }
            ops.push({ op: 'focus', id: next.id });
        }
        else {
            ops.push({ op: 'focus', id: null });
        }
        return { ops, next };
    }
    demotePreviousFocusOps(previousId, newFocusId) {
        if (!previousId || previousId === newFocusId)
            return [];
        const prev = this.state.nodes[previousId];
        if (prev && prev.status === 'active') {
            return [{ op: 'node.update', id: previousId, patch: { status: 'open' }, at: Date.now() }];
        }
        return [];
    }
    /* ---------------------------------------------------------------- */
    /* Public API — nodes                                                */
    /* ---------------------------------------------------------------- */
    add(input) {
        this.sync();
        const kind = requireKind(input.kind);
        const title = String(input.title ?? '').trim();
        if (!title)
            throw new Error('title is required');
        const status = input.status ? requireStatus(input.status) : 'open';
        const body = input.body === undefined || input.body === null ? '' : String(input.body);
        const tags = cleanTags(input.tags);
        const now = Date.now();
        const id = input.id?.trim() || this.newId(kind);
        if (this.state.nodes[id])
            throw new Error(`A memory node with id "${id}" already exists`);
        const currentFocus = this.state.focusId ? this.state.nodes[this.state.focusId] : undefined;
        const focusIsUsableParent = !!currentFocus && currentFocus.status !== 'done' && currentFocus.status !== 'dropped';
        let parentId;
        if (input.parentId !== undefined) {
            if (input.parentId === null) {
                parentId = null;
            }
            else {
                this.requireNode(input.parentId);
                parentId = input.parentId;
            }
        }
        else if (kind === 'goal') {
            parentId = this.state.rootId && this.state.rootId !== id ? this.state.rootId : null;
        }
        else {
            parentId = (focusIsUsableParent ? currentFocus.id : this.state.rootId) ?? null;
            if (parentId === id)
                parentId = null;
        }
        // A newly added task takes over the focus when nothing is in hand yet, when
        // the focus is only the goal container, or when the focus is not an active
        // work item (done/dropped/informational). Adding under an active task keeps
        // that task as the core task in hand.
        const focusIsActiveWork = !!currentFocus &&
            ACTIONABLE_KINDS.includes(currentFocus.kind) &&
            (currentFocus.status === 'open' || currentFocus.status === 'active');
        const shouldFocus = input.focus === true ||
            (status === 'open' &&
                ACTIONABLE_KINDS.includes(kind) &&
                (!focusIsActiveWork || currentFocus?.kind === 'goal'));
        const finalStatus = shouldFocus && status === 'open' ? 'active' : status;
        const node = {
            id,
            kind,
            title,
            body,
            status: finalStatus,
            parentId,
            tags,
            pinned: Boolean(input.pinned),
            createdAt: now,
            updatedAt: now,
        };
        const ops = [{ op: 'node.add', node }];
        if (shouldFocus) {
            const prevId = this.state.focusId;
            const prev = prevId ? this.state.nodes[prevId] : undefined;
            if (prev && prev.status === 'active') {
                ops.push({ op: 'node.update', id: prev.id, patch: { status: 'open' }, at: now });
            }
        }
        if (kind === 'goal' && !this.state.rootId) {
            ops.push({ op: 'root', id });
        }
        if (shouldFocus) {
            ops.push({ op: 'focus', id });
        }
        this.writeOps(ops);
        return { node: clone(this.state.nodes[id]), focusId: this.state.focusId, rootId: this.state.rootId };
    }
    get(id) {
        this.sync();
        const node = this.state.nodes[id];
        return node ? clone(node) : null;
    }
    update(id, patch) {
        this.sync();
        const node = this.requireNode(id);
        const clean = {};
        const pairs = Object.entries(patch ?? {}).filter(([, v]) => v !== undefined);
        for (const [key, value] of pairs) {
            switch (key) {
                case 'title': {
                    const title = String(value ?? '').trim();
                    if (!title)
                        throw new Error('title cannot be empty');
                    clean.title = title;
                    break;
                }
                case 'body':
                    clean.body = value === null ? '' : String(value);
                    break;
                case 'status':
                    clean.status = requireStatus(String(value));
                    break;
                case 'kind':
                    clean.kind = requireKind(String(value));
                    break;
                case 'tags':
                    clean.tags = cleanTags(value);
                    break;
                case 'pinned':
                    clean.pinned = Boolean(value);
                    break;
                case 'parentId': {
                    if (value === null) {
                        clean.parentId = null;
                        break;
                    }
                    const parentId = String(value);
                    this.requireNode(parentId);
                    if (parentId === id)
                        throw new Error('A node cannot be its own parent');
                    let cur = parentId;
                    while (cur) {
                        if (cur === id)
                            throw new Error('Reparenting would create a cycle');
                        cur = this.state.nodes[cur]?.parentId ?? null;
                    }
                    clean.parentId = parentId;
                    break;
                }
                default:
                    throw new Error(`Field "${key}" cannot be updated`);
            }
        }
        if (Object.keys(clean).length === 0) {
            return {
                node: clone(node),
                focusId: this.state.focusId,
                focus: this.state.focusId ? clone(this.state.nodes[this.state.focusId] ?? null) : null,
            };
        }
        const now = Date.now();
        const ops = [{ op: 'node.update', id, patch: clean, at: now }];
        if (!this.state.rootId && clean.parentId === null) {
            ops.push({ op: 'root', id });
        }
        const becameDone = clean.status === 'done' && node.status !== 'done';
        if (becameDone && this.state.focusId === id) {
            const adv = this.advanceFocusOps(id);
            ops.push(...adv.ops);
        }
        this.writeOps(ops);
        const focusId = this.state.focusId;
        return {
            node: clone(this.state.nodes[id]),
            focusId,
            focus: focusId ? clone(this.state.nodes[focusId] ?? null) : null,
        };
    }
    /** Set (or read, when id is omitted) the core task in hand. */
    focus(id) {
        this.sync();
        const previousId = this.state.focusId;
        if (id === undefined || id === null || id === '') {
            return {
                focusId: previousId,
                focus: previousId ? clone(this.state.nodes[previousId] ?? null) : null,
                previousId,
            };
        }
        const node = this.requireNode(id);
        if (previousId === id) {
            // Still refresh status for legacy states where the focus is open.
            if (node.status === 'open' && ACTIONABLE_KINDS.includes(node.kind)) {
                this.writeOps([{ op: 'node.update', id, patch: { status: 'active' }, at: Date.now() }]);
            }
            return { focusId: id, focus: clone(this.state.nodes[id]), previousId };
        }
        const ops = this.demotePreviousFocusOps(previousId, id);
        if (node.status === 'open' && ACTIONABLE_KINDS.includes(node.kind)) {
            ops.push({ op: 'node.update', id, patch: { status: 'active' }, at: Date.now() });
        }
        ops.push({ op: 'focus', id });
        this.writeOps(ops);
        return { focusId: id, focus: clone(this.state.nodes[id]), previousId };
    }
    /** Mark a node done, optionally append an outcome note, and advance focus if it was the core task. */
    complete(id, note) {
        this.sync();
        const node = this.requireNode(id);
        const now = Date.now();
        const ops = [];
        const patch = {};
        if (node.status !== 'done')
            patch.status = 'done';
        if (note !== undefined && String(note).trim()) {
            const cleanNote = String(note).trim();
            patch.body = node.body ? `${node.body}\n${cleanNote}` : cleanNote;
        }
        if (Object.keys(patch).length > 0) {
            ops.push({ op: 'node.update', id, patch, at: now });
        }
        if (this.state.focusId === id && node.status !== 'done') {
            const adv = this.advanceFocusOps(id);
            ops.push(...adv.ops);
        }
        if (ops.length > 0)
            this.writeOps(ops);
        const focusId = this.state.focusId;
        return {
            completed: clone(this.state.nodes[id]),
            focusId,
            focus: focusId ? clone(this.state.nodes[focusId] ?? null) : null,
        };
    }
    /** Remove a node. Its children reattach to its parent; incident edges are deleted. */
    remove(id) {
        this.sync();
        const node = this.requireNode(id);
        const now = Date.now();
        const ops = [];
        for (const child of this.childrenOf(id)) {
            ops.push({ op: 'node.update', id: child.id, patch: { parentId: node.parentId }, at: now });
        }
        let nextFocusOps = [];
        if (this.state.focusId === id) {
            const adv = this.advanceFocusOps(id);
            nextFocusOps = adv.ops.filter((op) => op.op !== 'focus' || op.id !== id);
        }
        if (this.state.rootId === id) {
            let nextRoot = node.parentId;
            if (!nextRoot) {
                const fallback = Object.values(this.state.nodes).find((n) => n.id !== id && (!n.parentId || n.parentId === id));
                nextRoot = fallback?.id ?? null;
            }
            ops.push({ op: 'root', id: nextRoot });
        }
        ops.push({ op: 'node.remove', id });
        ops.push(...nextFocusOps);
        this.writeOps(ops);
        const focusId = this.state.focusId;
        return {
            removed: clone(node),
            focusId,
            focus: focusId ? clone(this.state.nodes[focusId] ?? null) : null,
            rootId: this.state.rootId,
        };
    }
    /* ---------------------------------------------------------------- */
    /* Public API — edges                                                */
    /* ---------------------------------------------------------------- */
    link(from, to, rel = 'relates_to', note) {
        this.sync();
        this.requireNode(from);
        this.requireNode(to);
        if (from === to)
            throw new Error('Cannot link a node to itself');
        const cleanRel = String(rel ?? 'relates_to').trim().toLowerCase();
        if (!REL_RE.test(cleanRel)) {
            throw new Error(`Invalid relation "${rel}" — use snake_case like depends_on, blocks, relates_to`);
        }
        const existing = this.state.edges.find((e) => e.from === from && e.to === to && e.rel === cleanRel);
        if (existing)
            return { edge: clone(existing), created: false };
        const edge = {
            from,
            to,
            rel: cleanRel,
            ...(note !== undefined && String(note).trim() ? { note: String(note).trim() } : {}),
            createdAt: Date.now(),
        };
        this.writeOps([{ op: 'edge.add', edge }]);
        return { edge: clone(edge), created: true };
    }
    unlink(from, to, rel) {
        this.sync();
        const cleanRel = rel === undefined ? undefined : String(rel).trim().toLowerCase();
        const removed = this.state.edges.filter((e) => e.from === from && e.to === to && (cleanRel === undefined || e.rel === cleanRel)).length;
        if (removed > 0) {
            this.writeOps([{ op: 'edge.remove', from, to, ...(cleanRel !== undefined ? { rel: cleanRel } : {}) }]);
        }
        return { removed };
    }
    edgesFor(id) {
        this.sync();
        return clone(this.state.edges.filter((e) => e.from === id || e.to === id));
    }
    /* ---------------------------------------------------------------- */
    /* Public API — read side                                            */
    /* ---------------------------------------------------------------- */
    search(query, opts = {}) {
        this.sync();
        const kind = opts.kind ? requireKind(opts.kind) : undefined;
        const status = opts.status ? requireStatus(opts.status) : undefined;
        const limit = Math.max(1, Math.min(100, Math.floor(opts.limit ?? 10)));
        const tokens = String(query ?? '')
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);
        let nodes = Object.values(this.state.nodes).filter((n) => (!kind || n.kind === kind) && (!status || n.status === status));
        if (tokens.length === 0) {
            return nodes
                .sort((a, b) => b.updatedAt - a.updatedAt)
                .slice(0, limit)
                .map((node) => ({ node: clone(node), score: 0 }));
        }
        const hits = [];
        for (const node of nodes) {
            const title = node.title.toLowerCase();
            const body = node.body.toLowerCase();
            const tags = node.tags.map((t) => t.toLowerCase());
            let score = 0;
            for (const token of tokens) {
                if (title === token)
                    score += 30;
                else if (title.includes(token))
                    score += 10;
                if (tags.some((t) => t === token || t.includes(token)))
                    score += 6;
                if (body.includes(token))
                    score += 3;
                if (node.kind.includes(token) || node.status.includes(token))
                    score += 1;
            }
            if (score > 0)
                hits.push({ node: clone(node), score });
        }
        hits.sort((a, b) => b.score - a.score || b.node.updatedAt - a.node.updatedAt);
        return hits.slice(0, limit);
    }
    listAll() {
        this.sync();
        return clone(Object.values(this.state.nodes));
    }
    tree(rootId, depth = 5, includeDone = true) {
        this.sync();
        const state = this.state;
        const requested = rootId ?? state.rootId ?? (state.focusId ? this.topAncestor(state.focusId) : undefined);
        const rootNode = requested && state.nodes[requested] ? state.nodes[requested] : null;
        const effectiveDepth = Math.max(0, Math.floor(depth));
        const build = (node, level, seen) => {
            const allChildren = this.childrenOf(node.id);
            const visible = includeDone ? allChildren : allChildren.filter((c) => c.status !== 'done' && c.status !== 'dropped');
            const children = [];
            const truncated = level >= effectiveDepth && visible.length > 0;
            if (level < effectiveDepth) {
                for (const c of visible) {
                    if (seen.has(c.id))
                        continue;
                    seen.add(c.id);
                    children.push(build(c, level + 1, seen));
                }
            }
            return { ...clone(node), children, childCount: allChildren.length, truncated };
        };
        let root = null;
        const seen = new Set();
        if (rootNode) {
            seen.add(rootNode.id);
            root = build(rootNode, 0, seen);
        }
        const orphans = [];
        for (const n of Object.values(state.nodes)) {
            if (seen.has(n.id))
                continue;
            if (!n.parentId || !state.nodes[n.parentId]) {
                seen.add(n.id);
                orphans.push(build(n, 0, seen));
            }
        }
        const included = new Set();
        const collect = (t) => {
            included.add(t.id);
            for (const c of t.children)
                collect(c);
        };
        if (root)
            collect(root);
        for (const o of orphans)
            collect(o);
        return {
            rootId: root ? root.id : null,
            root,
            orphans,
            edges: clone(state.edges.filter((e) => included.has(e.from) && included.has(e.to))),
        };
    }
    stats() {
        this.sync();
        const nodes = Object.values(this.state.nodes);
        const byKind = {};
        const byStatus = {};
        for (const n of nodes) {
            byKind[n.kind] = (byKind[n.kind] ?? 0) + 1;
            byStatus[n.status] = (byStatus[n.status] ?? 0) + 1;
        }
        let fileBytes = 0;
        try {
            fileBytes = fs.statSync(this.file).size;
        }
        catch {
            // file not created yet
        }
        const focus = this.state.focusId ? this.state.nodes[this.state.focusId] : undefined;
        const root = this.state.rootId ? this.state.nodes[this.state.rootId] : undefined;
        return {
            file: this.file,
            version: this.state.version,
            focusId: this.state.focusId,
            focusTitle: focus?.title ?? null,
            rootId: this.state.rootId,
            rootTitle: root?.title ?? null,
            nodeCount: nodes.length,
            edgeCount: this.state.edges.length,
            byKind,
            byStatus,
            journalLines: this.journalLines,
            fileBytes,
        };
    }
    /** Render a compact, budgeted working-memory document for prompt injection. */
    context(opts = {}) {
        this.sync();
        const budget = Math.max(400, Math.floor(opts.budget ?? 6000));
        const maxDepth = Math.max(0, Math.floor(opts.maxDepth ?? 5));
        const includeDone = opts.includeDone === true;
        const state = this.state;
        const generatedAt = new Date().toISOString();
        const focus = state.focusId ? state.nodes[state.focusId] : undefined;
        const root = state.rootId ? state.nodes[state.rootId] : undefined;
        const lines = [];
        let used = 0;
        let truncatedSections = 0;
        const push = (line) => {
            const cost = line.length + 1;
            if (used + cost > budget) {
                truncatedSections += 1;
                return false;
            }
            lines.push(line);
            used += cost;
            return true;
        };
        push(`# Working memory · v${state.version} · ${generatedAt}`);
        if (!root && !focus && Object.keys(state.nodes).length === 0) {
            push('');
            push('(empty) Use memory.add to record the goal and current task.');
            return {
                text: lines.join('\n') + '\n',
                version: state.version,
                generatedAt,
                focusId: null,
                rootId: null,
                file: this.file,
            };
        }
        push(`FOCUS  ${focus ? `[${focus.id}] ${focus.title} (${focus.kind} · ${focus.status})` : '(none)'}`);
        push(`ROOT   ${root ? `[${root.id}] ${root.title} (${root.kind} · ${root.status})` : '(none)'}`);
        if (focus?.body.trim()) {
            const snippet = focus.body.trim().replace(/\s+/g, ' ');
            push(`       ${snippet.length > 240 ? snippet.slice(0, 237) + '...' : snippet}`);
        }
        // --- Task tree -----------------------------------------------------
        const treeRootId = state.rootId ?? (state.focusId ? this.topAncestor(state.focusId) : undefined);
        if (treeRootId && state.nodes[treeRootId]) {
            push('');
            push('## Task tree');
            const seen = new Set();
            const render = (node, level) => {
                if (seen.has(node.id) || level > maxDepth)
                    return;
                seen.add(node.id);
                const all = this.childrenOf(node.id);
                const visible = includeDone ? all : all.filter((c) => c.status !== 'done' && c.status !== 'dropped');
                const hiddenDone = all.length - visible.length;
                if (!includeDone && level > 0 && (node.status === 'done' || node.status === 'dropped'))
                    return;
                const marker = node.id === state.focusId ? ' ●' : '';
                const pin = node.pinned ? ' ★' : '';
                let line = `${'  '.repeat(level)}- [${node.id}] ${node.title} (${node.status})${marker}${pin}`;
                if (hiddenDone > 0)
                    line += ` (+${hiddenDone} done)`;
                if (node.body.trim() && !ACTIONABLE_KINDS.includes(node.kind)) {
                    const snippet = node.body.trim().replace(/\s+/g, ' ');
                    line += ` — ${snippet.length > 110 ? snippet.slice(0, 107) + '...' : snippet}`;
                }
                if (!push(line))
                    return;
                if (level === maxDepth) {
                    if (visible.length > 0) {
                        push(`${'  '.repeat(level + 1)}- ... ${visible.length} more (raise maxDepth or use memory.tree)`);
                    }
                    return;
                }
                for (const c of visible)
                    render(c, level + 1);
            };
            render(state.nodes[treeRootId], 0);
            if (state.focusId && !seen.has(state.focusId) && state.nodes[state.focusId]) {
                push('  (focus outside this tree)');
                push(`  - [${state.focusId}] ${state.nodes[state.focusId].title} (${state.nodes[state.focusId].status}) ●`);
            }
        }
        // --- Blockers ------------------------------------------------------
        const blocked = Object.values(state.nodes).filter((n) => n.status === 'blocked');
        if (blocked.length > 0) {
            push('');
            push('## Blocked');
            for (const n of blocked) {
                const blockers = state.edges
                    .filter((e) => e.to === n.id && e.rel === 'blocks')
                    .map((e) => state.nodes[e.from])
                    .filter((x) => Boolean(x))
                    .map((x) => `[${x.id}] ${x.title}`);
                const suffix = blockers.length > 0 ? ` — blocked by ${blockers.join(', ')}` : '';
                push(`- [${n.id}] ${n.title}${suffix}`);
            }
        }
        // --- Open questions ------------------------------------------------
        const questions = Object.values(state.nodes).filter((n) => n.kind === 'question' && (n.status === 'open' || n.status === 'active'));
        if (questions.length > 0) {
            push('');
            push('## Open questions');
            for (const q of questions) {
                const snippet = q.body.trim().replace(/\s+/g, ' ');
                push(`- [${q.id}] ${q.title}${snippet ? ` — ${snippet.slice(0, 140)}` : ''}`);
            }
        }
        // --- Key memory ----------------------------------------------------
        const keyKinds = ['fact', 'decision', 'note', 'entity', 'artifact'];
        const keyNodes = Object.values(state.nodes)
            .filter((n) => n.status !== 'dropped' && (n.pinned || keyKinds.includes(n.kind)))
            .sort((a, b) => {
            if (a.pinned !== b.pinned)
                return a.pinned ? -1 : 1;
            const rank = (n) => (n.kind === 'decision' ? 0 : n.kind === 'fact' ? 1 : 2);
            return rank(a) - rank(b) || b.updatedAt - a.updatedAt;
        })
            .slice(0, 16);
        if (keyNodes.length > 0) {
            push('');
            push('## Key memory (★ pinned)');
            for (const n of keyNodes) {
                const snippet = n.body.trim().replace(/\s+/g, ' ');
                const suffix = snippet ? ` — ${snippet.length > 150 ? snippet.slice(0, 147) + '...' : snippet}` : '';
                const line = `- ${n.pinned ? '★ ' : ''}(${n.kind}) [${n.id}] ${n.title}${suffix}`;
                if (!push(line))
                    break;
            }
        }
        // --- Cross links ---------------------------------------------------
        if (state.edges.length > 0) {
            const linkLines = [];
            for (const e of state.edges) {
                const a = state.nodes[e.from];
                const b = state.nodes[e.to];
                if (!a || !b)
                    continue;
                linkLines.push(`- [${a.id}] ${a.title} —${e.rel}→ [${b.id}] ${b.title}`);
            }
            if (linkLines.length > 0) {
                push('');
                push('## Links');
                let shown = 0;
                for (const line of linkLines) {
                    if (shown >= 25) {
                        truncatedSections += 1;
                        break;
                    }
                    if (!push(line))
                        break;
                    shown += 1;
                }
            }
        }
        if (truncatedSections > 0) {
            const footer = `… truncated to fit ${budget} chars; use memory.search / memory.tree for more.`;
            if (used + footer.length + 2 <= budget) {
                lines.push('');
                lines.push(footer);
            }
        }
        return {
            text: lines.join('\n') + '\n',
            version: state.version,
            generatedAt,
            focusId: state.focusId,
            rootId: state.rootId,
            file: this.file,
        };
    }
}
/** Render a TreeResult as indented text (used by the CLI and tests). */
export function formatTree(result, focusId) {
    const lines = [];
    const render = (t, level) => {
        const marker = t.id === focusId ? ' ●' : '';
        const pin = t.pinned ? ' ★' : '';
        let line = `${'  '.repeat(level)}- [${t.id}] ${t.title} (${t.kind} · ${t.status})${marker}${pin}`;
        if (t.truncated)
            line += ` (+${t.childCount} children)`;
        lines.push(line);
        for (const c of t.children)
            render(c, level + 1);
    };
    if (result.root)
        render(result.root, 0);
    else
        lines.push('(no root node)');
    for (const o of result.orphans)
        render(o, 0);
    if (result.edges.length > 0) {
        lines.push('');
        lines.push('Links:');
        for (const e of result.edges) {
            lines.push(`- ${e.from} —${e.rel}→ ${e.to}${e.note ? ` (${e.note})` : ''}`);
        }
    }
    return lines.join('\n') + '\n';
}
