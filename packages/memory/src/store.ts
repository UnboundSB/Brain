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
] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const NODE_STATUSES = ['open', 'active', 'done', 'blocked', 'dropped'] as const;
export type NodeStatus = (typeof NODE_STATUSES)[number];

export interface MemoryNode {
  id: string;
  kind: NodeKind;
  title: string;
  body: string;
  status: NodeStatus;
  parentId: string | null;
  /** Position among siblings: 0 = leftmost = highest priority. */
  order: number;
  tags: string[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface MemoryEdge {
  from: string;
  to: string;
  rel: string;
  note?: string;
  createdAt: number;
}

export interface MemoryState {
  version: number;
  focusId: string | null;
  rootId: string | null;
  nodes: Record<string, MemoryNode>;
  edges: MemoryEdge[];
}

export type NodePatch = Partial<
  Pick<MemoryNode, 'title' | 'body' | 'status' | 'kind' | 'tags' | 'pinned' | 'parentId' | 'order'>
>;

type MemoryOp =
  | { op: 'node.add'; node: MemoryNode }
  | { op: 'node.update'; id: string; patch: NodePatch; at: number }
  | { op: 'node.remove'; id: string }
  | { op: 'edge.add'; edge: MemoryEdge }
  | { op: 'edge.remove'; from: string; to: string; rel?: string }
  | { op: 'focus'; id: string | null }
  | { op: 'root'; id: string | null };

type JournalEntry = ({ op: 'snapshot'; state: MemoryState } | MemoryOp) & { v?: number };

export interface MemoryStoreOptions {
  /** Path to the JSONL memory file. Defaults to defaultMemoryFile(). */
  file?: string;
  /** Automatically compact when the journal grows past the threshold. Default true. */
  autoCompact?: boolean;
  /** Minimum journal lines before auto-compaction is considered. Default 400. */
  compactThresholdLines?: number;
}

export interface AddInput {
  kind: string;
  title: string;
  body?: string;
  parentId?: string | null;
  /** Where among siblings to insert: 0 = leftmost (highest priority). Default: rightmost. */
  position?: number;
  tags?: string[];
  status?: string;
  pinned?: boolean;
  focus?: boolean;
  id?: string;
}

export interface AddResult {
  node: MemoryNode;
  focusId: string | null;
  rootId: string | null;
}

export interface UpdateResult {
  node: MemoryNode;
  focusId: string | null;
  focus: MemoryNode | null;
}

export interface FocusResult {
  focusId: string | null;
  focus: MemoryNode | null;
  previousId: string | null;
}

export interface CompleteResult {
  completed: MemoryNode;
  /** Ancestor branches that auto-completed because their last child finished. */
  completedAncestors: MemoryNode[];
  focusId: string | null;
  focus: MemoryNode | null;
}

export interface MoveResult {
  moved: MemoryNode;
  /** Sibling ids under the new parent, leftmost (highest priority) first. */
  siblings: string[];
}

export interface LinkResult {
  edge: MemoryEdge;
  created: boolean;
}

export interface SearchHit {
  node: MemoryNode;
  score: number;
}

export interface SearchOptions {
  kind?: string;
  status?: string;
  limit?: number;
}

export interface TreeNode extends MemoryNode {
  children: TreeNode[];
  childCount: number;
  truncated: boolean;
}

export interface TreeResult {
  rootId: string | null;
  root: TreeNode | null;
  orphans: TreeNode[];
  edges: MemoryEdge[];
  /** Remaining actionable leaves in execution order (leftmost deepest first). */
  workOrder: WorkItem[];
}

export interface WorkItem extends MemoryNode {
  /** 1-based rank in the execution order. */
  position: number;
  /** Ancestor titles from the top goal down to this node's parent. */
  path: string;
  focus: boolean;
}

export interface WorkOrder {
  focusId: string | null;
  focus: MemoryNode | null;
  nextId: string | null;
  items: WorkItem[];
}

export interface ContextOptions {
  /** Soft character budget for the rendered text. Default 6000. */
  budget?: number;
  /** How many tree levels to render below the root. Default 5. */
  maxDepth?: number;
  /** Include completed nodes in the tree. Default false. */
  includeDone?: boolean;
}

export interface ContextResult {
  text: string;
  version: number;
  generatedAt: string;
  focusId: string | null;
  rootId: string | null;
  file: string;
}

export interface StatsResult {
  file: string;
  version: number;
  focusId: string | null;
  focusTitle: string | null;
  rootId: string | null;
  rootTitle: string | null;
  nodeCount: number;
  edgeCount: number;
  byKind: Record<string, number>;
  byStatus: Record<string, number>;
  journalLines: number;
  fileBytes: number;
}

const KIND_PREFIX: Record<NodeKind, string> = {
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

const ACTIONABLE_KINDS: NodeKind[] = ['goal', 'task', 'subtask', 'question'];
const REL_RE = /^[a-z][a-z0-9_]*$/;

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function emptyState(): MemoryState {
  return { version: 0, focusId: null, rootId: null, nodes: {}, edges: [] };
}

function normalizeState(raw: any): MemoryState {
  const state = emptyState();
  if (!raw || typeof raw !== 'object') return state;
  state.version = Number.isFinite(raw.version) ? raw.version : 0;
  state.focusId = typeof raw.focusId === 'string' ? raw.focusId : null;
  state.rootId = typeof raw.rootId === 'string' ? raw.rootId : null;
  if (raw.nodes && typeof raw.nodes === 'object') state.nodes = raw.nodes;
  if (Array.isArray(raw.edges)) state.edges = raw.edges;
  ensureOrders(state);
  return state;
}

/**
 * Backfill `order` on nodes written before ordered trees existed. Sibling groups
 * that already carry numeric orders are left untouched; legacy groups keep their
 * insertion (creation) order and are numbered 0..n-1 left to right.
 */
function ensureOrders(state: MemoryState): void {
  const groups = new Map<string, MemoryNode[]>();
  for (const node of Object.values(state.nodes)) {
    const key = node.parentId ?? '';
    const list = groups.get(key);
    if (list) list.push(node);
    else groups.set(key, [node]);
  }
  for (const group of groups.values()) {
    if (group.every((n) => typeof n.order === 'number' && Number.isFinite(n.order))) continue;
    group.forEach((n, index) => {
      n.order = index;
    });
  }
}

function applyOp(state: MemoryState, op: MemoryOp): void {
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
      if (state.focusId === op.id) state.focusId = null;
      if (state.rootId === op.id) state.rootId = null;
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
      state.edges = state.edges.filter(
        (e) => !(e.from === op.from && e.to === op.to && (op.rel === undefined || e.rel === op.rel))
      );
      break;
    case 'focus':
      state.focusId = op.id;
      break;
    case 'root':
      state.rootId = op.id;
      break;
  }
}

function isKind(value: string): value is NodeKind {
  return (NODE_KINDS as readonly string[]).includes(value);
}

function isStatus(value: string): value is NodeStatus {
  return (NODE_STATUSES as readonly string[]).includes(value);
}

function requireKind(value: string): NodeKind {
  const kind = String(value ?? '').trim().toLowerCase();
  if (!isKind(kind)) {
    throw new Error(`Unknown memory kind "${value}". Use one of: ${NODE_KINDS.join(', ')}`);
  }
  return kind;
}

function requireStatus(value: string): NodeStatus {
  const status = String(value ?? '').trim().toLowerCase();
  if (!isStatus(status)) {
    throw new Error(`Unknown memory status "${value}". Use one of: ${NODE_STATUSES.join(', ')}`);
  }
  return status;
}

function cleanTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  for (const t of tags) {
    const s = String(t ?? '').trim();
    if (s) seen.add(s);
  }
  return [...seen];
}

/** Resolve the memory file: BRAIN_MEMORY_FILE, else the nearest .brain dir, else cwd/.brain. */
export function defaultMemoryFile(cwd: string = process.cwd()): string {
  const fromEnv = process.env.BRAIN_MEMORY_FILE;
  if (fromEnv && fromEnv.trim()) return path.resolve(fromEnv);
  let dir = path.resolve(cwd);
  while (true) {
    const candidate = path.join(dir, '.brain');
    try {
      if (fs.statSync(candidate).isDirectory()) return path.join(candidate, 'memory.jsonl');
    } catch {
      // keep walking up
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.join(path.resolve(cwd), '.brain', 'memory.jsonl');
}

export class MemoryStore {
  readonly file: string;
  private state: MemoryState = emptyState();
  private pending: Buffer = Buffer.alloc(0);
  private readOffset = 0;
  private journalLines = 0;
  private autoCompact: boolean;
  private compactThresholdLines: number;
  private reloading = false;

  constructor(fileOrOptions?: string | MemoryStoreOptions) {
    const opts: MemoryStoreOptions =
      typeof fileOrOptions === 'string' ? { file: fileOrOptions } : fileOrOptions ?? {};
    this.file = path.resolve(opts.file ?? defaultMemoryFile());
    this.autoCompact = opts.autoCompact ?? true;
    this.compactThresholdLines = opts.compactThresholdLines ?? 400;
    this.loadAll(true);
  }

  /* ---------------------------------------------------------------- */
  /* Storage engine                                                    */
  /* ---------------------------------------------------------------- */

  private repairTail(): void {
    let st: fs.Stats;
    try {
      st = fs.statSync(this.file);
    } catch {
      return;
    }
    if (st.size === 0) return;
    const fd = fs.openSync(this.file, 'r+');
    try {
      const last = Buffer.alloc(1);
      fs.readSync(fd, last, 0, 1, st.size - 1);
      if (last[0] === 0x0a) return;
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
    } finally {
      fs.closeSync(fd);
    }
  }

  private loadAll(repair = false): void {
    if (this.reloading) return;
    this.reloading = true;
    try {
      if (repair) this.repairTail();
      this.state = emptyState();
      this.pending = Buffer.alloc(0);
      this.readOffset = 0;
      this.journalLines = 0;
      let buf: Buffer;
      try {
        buf = fs.readFileSync(this.file);
      } catch (err: any) {
        if (err?.code === 'ENOENT') return;
        throw err;
      }
      this.readOffset = buf.length;
      this.consume(buf, true);
      ensureOrders(this.state);
    } finally {
      this.reloading = false;
    }
  }

  private consume(buf: Buffer, full: boolean): void {
    const data = this.pending.length ? Buffer.concat([this.pending, buf]) : buf;
    let start = 0;
    let mismatch = false;

    for (let idx = data.indexOf(0x0a, start); idx !== -1; idx = data.indexOf(0x0a, start)) {
      const line = data.subarray(start, idx).toString('utf8').trim();
      start = idx + 1;
      if (!line) continue;
      let entry: JournalEntry;
      try {
        entry = JSON.parse(line) as JournalEntry;
      } catch {
        throw new Error(`Corrupt memory journal line in ${this.file}`);
      }
      if (entry.op === 'snapshot') {
        this.state = normalizeState(entry.state ?? (entry as any).state);
        this.journalLines += 1;
        continue;
      }
      if ((entry as any).v !== this.state.version + 1) {
        mismatch = true;
        break;
      }
      applyOp(this.state, entry as MemoryOp);
      this.state.version += 1;
      this.journalLines += 1;
    }

    if (mismatch) {
      if (full) throw new Error(`Memory journal version gap in ${this.file}`);
      this.loadAll(false);
      return;
    }
    this.pending = data.subarray(start);
  }

  /** Pull in any changes written by other processes since the last call. */
  private sync(): void {
    let st: fs.Stats;
    try {
      st = fs.statSync(this.file);
    } catch (err: any) {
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
    if (st.size === this.readOffset) return;

    const len = st.size - this.readOffset;
    const buf = Buffer.alloc(len);
    const fd = fs.openSync(this.file, 'r');
    let read = 0;
    try {
      while (read < len) {
        const n = fs.readSync(fd, buf, read, len - read, this.readOffset + read);
        if (n <= 0) break;
        read += n;
      }
    } finally {
      fs.closeSync(fd);
    }
    this.readOffset += read;
    this.consume(buf.subarray(0, read), false);
  }

  private applyLocal(op: MemoryOp): void {
    applyOp(this.state, op);
    this.state.version += 1;
    this.journalLines += 1;
  }

  /** Apply ops to memory and append them to the journal as one write. */
  private writeOps(ops: MemoryOp[]): void {
    if (ops.length === 0) return;
    const lines: string[] = [];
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
    } catch (err: any) {
      // Roll back in-memory state to match disk.
      this.loadAll(false);
      throw new Error(`Failed to write memory journal ${this.file}: ${err?.message ?? err}`);
    }
  }

  private maybeCompact(): void {
    if (!this.autoCompact) return;
    const live = Object.keys(this.state.nodes).length + this.state.edges.length;
    if (this.journalLines < this.compactThresholdLines) return;
    if (this.journalLines <= live * 2 + 20) return;
    try {
      this.compact();
    } catch {
      // compaction is best-effort; the journal is still valid
    }
  }

  /** Rewrite the journal as a single snapshot line (atomic temp + rename). */
  compact(): void {
    this.sync();
    const line = JSON.stringify({ op: 'snapshot', state: this.state }) + '\n';
    const tmp = `${this.file}.${process.pid}.${Date.now().toString(36)}.tmp`;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    try {
      fs.writeFileSync(tmp, line, 'utf8');
      fs.renameSync(tmp, this.file);
    } catch (err) {
      try {
        fs.rmSync(tmp, { force: true });
      } catch {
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

  private newId(kind: NodeKind): string {
    const prefix = KIND_PREFIX[kind];
    for (;;) {
      const n = crypto.randomBytes(4).readUInt32BE(0) % 60466176; // 36^5
      const id = `${prefix}-${n.toString(36).padStart(5, '0')}`;
      if (!this.state.nodes[id]) return id;
    }
  }

  private requireNode(id: string): MemoryNode {
    const node = this.state.nodes[id];
    if (!node) throw new Error(`No memory node with id "${id}"`);
    return node;
  }

  private sortSiblings(list: MemoryNode[]): MemoryNode[] {
    return list.sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt || a.id.localeCompare(b.id)
    );
  }

  /** Children in priority order: leftmost (order 0) first. */
  private childrenOf(id: string): MemoryNode[] {
    return this.sortSiblings(Object.values(this.state.nodes).filter((n) => n.parentId === id));
  }

  private topLevelNodes(): MemoryNode[] {
    return this.sortSiblings(
      Object.values(this.state.nodes).filter((n) => !n.parentId || !this.state.nodes[n.parentId])
    );
  }

  private isActionable(node: MemoryNode): boolean {
    return ACTIONABLE_KINDS.includes(node.kind) && (node.status === 'open' || node.status === 'active');
  }

  /** A leaf work item: non-goal, open or active, with nothing actionable below it. */
  private isWorkItem(node: MemoryNode): boolean {
    return (
      node.kind !== 'goal' &&
      ACTIONABLE_KINDS.includes(node.kind) &&
      (node.status === 'open' || node.status === 'active')
    );
  }

  private topAncestor(id: string): string {
    let cur = this.state.nodes[id];
    const seen = new Set<string>();
    while (cur && cur.parentId && this.state.nodes[cur.parentId] && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = this.state.nodes[cur.parentId];
    }
    return cur?.id ?? id;
  }

  /**
   * Depth-first execution order over the ordered n-ary tree:
   * leftmost branch first, recurse to its deepest leaf, then the next sibling,
   * and only when a whole branch is eliminated move to the next branch.
   * Only leaf work items (open/active non-goal tasks, subtasks, questions) are
   * emitted — a parent with open descendants waits for them.
   */
  private workItems(exclude: Set<string> = new Set(), prune: Set<string> = new Set()): MemoryNode[] {
    const out: MemoryNode[] = [];
    const seen = new Set<string>();

    const markSeen = (node: MemoryNode): void => {
      if (seen.has(node.id)) return;
      seen.add(node.id);
      for (const c of this.childrenOf(node.id)) markSeen(c);
    };

    const walk = (node: MemoryNode): void => {
      if (seen.has(node.id)) return;
      seen.add(node.id);
      // Dropped and pruned branches are eliminated; skip descendants too. A
      // done node still exposes any open descendants (manual early completion).
      if (prune.has(node.id) || node.status === 'dropped') {
        for (const c of this.childrenOf(node.id)) markSeen(c);
        return;
      }
      const before = out.length;
      for (const child of this.childrenOf(node.id)) walk(child);
      if (out.length === before && !exclude.has(node.id) && this.isWorkItem(node)) out.push(node);
    };

    const root = this.state.rootId ? this.state.nodes[this.state.rootId] : undefined;
    if (root) walk(root);
    for (const n of this.topLevelNodes()) walk(n);
    for (const n of Object.values(this.state.nodes)) walk(n);
    return out;
  }

  private ancestorPath(node: MemoryNode): string {
    const parts: string[] = [];
    const seen = new Set<string>([node.id]);
    let cur = node.parentId ? this.state.nodes[node.parentId] : undefined;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      parts.push(cur.title);
      cur = cur.parentId ? this.state.nodes[cur.parentId] : undefined;
    }
    return parts.reverse().join(' › ');
  }

  /**
   * Mark ancestor task/subtask branches done when their last open child finishes.
   * Goal containers stay open until explicitly completed.
   */
  private completionOps(id: string, now: number): { ops: MemoryOp[]; completedIds: Set<string> } {
    const ops: MemoryOp[] = [];
    const completedIds = new Set<string>([id]);
    let cur: MemoryNode | undefined = this.state.nodes[id];

    while (cur && cur.parentId) {
      const parent: MemoryNode | undefined = this.state.nodes[cur.parentId];
      if (!parent) break;
      const allChildrenDone = this.childrenOf(parent.id).every(
        (c) => completedIds.has(c.id) || c.status === 'done' || c.status === 'dropped'
      );
      if (!allChildrenDone) break;
      if (parent.kind !== 'task' && parent.kind !== 'subtask') break;
      if (parent.status === 'open' || parent.status === 'active') {
        ops.push({ op: 'node.update', id: parent.id, patch: { status: 'done' }, at: now });
        completedIds.add(parent.id);
      } else if (parent.status === 'done') {
        completedIds.add(parent.id);
      } else {
        break;
      }
      cur = parent;
    }
    return { ops, completedIds };
  }

  /**
   * Move a work item into progress: mark it active (if open) and mark its open
   * task/subtask ancestors active too, so the whole branch in progress is visible.
   * Goal containers stay open.
   */
  private activateLineageOps(node: MemoryNode, now: number): MemoryOp[] {
    const ops: MemoryOp[] = [];
    const seen = new Set<string>();
    let cur: MemoryNode | undefined = node;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      if (
        cur.kind !== 'goal' &&
        cur.status === 'open' &&
        (cur.id === node.id || cur.kind === 'task' || cur.kind === 'subtask')
      ) {
        ops.push({ op: 'node.update', id: cur.id, patch: { status: 'active' }, at: now });
      }
      cur = cur.parentId ? this.state.nodes[cur.parentId] : undefined;
    }
    return ops;
  }

  /** After completions, focus moves to the leftmost deepest remaining work item. */
  private focusAdvanceOps(
    completedIds: Set<string>,
    now: number,
    prune: Set<string> = new Set()
  ): { ops: MemoryOp[]; next: MemoryNode | null } {
    const next = this.workItems(completedIds, prune)[0] ?? null;
    if (!next) return { ops: [{ op: 'focus', id: null }], next: null };
    const ops: MemoryOp[] = this.activateLineageOps(next, now);
    ops.push({ op: 'focus', id: next.id });
    return { ops, next };
  }

  /** Emit order-fix ops so a sibling list is numbered 0..n-1 left to right. */
  private orderOps(nodes: MemoryNode[], now: number): MemoryOp[] {
    const ops: MemoryOp[] = [];
    nodes.forEach((n, index) => {
      if (n.order !== index) ops.push({ op: 'node.update', id: n.id, patch: { order: index }, at: now });
    });
    return ops;
  }

  private demotePreviousFocusOps(previousId: string | null, newFocusId: string | null): MemoryOp[] {
    if (!previousId || previousId === newFocusId) return [];
    const prev = this.state.nodes[previousId];
    if (prev && prev.status === 'active') {
      return [{ op: 'node.update', id: previousId, patch: { status: 'open' }, at: Date.now() }];
    }
    return [];
  }

  /* ---------------------------------------------------------------- */
  /* Public API — nodes                                                */
  /* ---------------------------------------------------------------- */

  add(input: AddInput): AddResult {
    this.sync();
    const kind = requireKind(input.kind);
    const title = String(input.title ?? '').trim();
    if (!title) throw new Error('title is required');
    const status = input.status ? requireStatus(input.status) : 'open';
    const body = input.body === undefined || input.body === null ? '' : String(input.body);
    const tags = cleanTags(input.tags);
    const now = Date.now();
    const id = input.id?.trim() || this.newId(kind);
    if (this.state.nodes[id]) throw new Error(`A memory node with id "${id}" already exists`);

    const currentFocus = this.state.focusId ? this.state.nodes[this.state.focusId] : undefined;
    const focusIsUsableParent =
      !!currentFocus && currentFocus.status !== 'done' && currentFocus.status !== 'dropped';

    let parentId: string | null;
    if (input.parentId !== undefined) {
      if (input.parentId === null) {
        parentId = null;
      } else {
        this.requireNode(input.parentId);
        parentId = input.parentId;
      }
    } else if (kind === 'goal') {
      parentId = this.state.rootId && this.state.rootId !== id ? this.state.rootId : null;
    } else {
      parentId = (focusIsUsableParent ? currentFocus!.id : this.state.rootId) ?? null;
      if (parentId === id) parentId = null;
    }

    // Position among siblings: left = higher priority. Default is rightmost;
    // pass position: 0 to insert as the new leftmost / highest-priority child.
    const siblings = parentId ? this.childrenOf(parentId) : this.topLevelNodes();
    let insertAt = siblings.length;
    if (input.position !== undefined) {
      if (!Number.isFinite(input.position)) throw new Error('position must be a finite number');
      insertAt = Math.max(0, Math.min(siblings.length, Math.floor(input.position)));
    }

    // A newly added task takes over the focus when nothing is in hand yet, when
    // the focus is only the goal container, or when the focus is not an active
    // work item (done/dropped/informational). Adding under an active task keeps
    // that task as the core task in hand.
    const focusIsActiveWork =
      !!currentFocus &&
      ACTIONABLE_KINDS.includes(currentFocus.kind) &&
      (currentFocus.status === 'open' || currentFocus.status === 'active');
    const shouldFocus =
      input.focus === true ||
      (status === 'open' &&
        ACTIONABLE_KINDS.includes(kind) &&
        (!focusIsActiveWork || currentFocus?.kind === 'goal'));
    const finalStatus: NodeStatus = shouldFocus && status === 'open' ? 'active' : status;

    const node: MemoryNode = {
      id,
      kind,
      title,
      body,
      status: finalStatus,
      parentId,
      order: insertAt,
      tags,
      pinned: Boolean(input.pinned),
      createdAt: now,
      updatedAt: now,
    };

    const ops: MemoryOp[] = [{ op: 'node.add', node }];
    // Shift existing siblings right to make room for an inserted node.
    for (const sib of siblings.slice(insertAt)) {
      ops.push({ op: 'node.update', id: sib.id, patch: { order: sib.order + 1 }, at: now });
    }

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

  get(id: string): MemoryNode | null {
    this.sync();
    const node = this.state.nodes[id];
    return node ? clone(node) : null;
  }

  update(id: string, patch: NodePatch): UpdateResult {
    this.sync();
    const node = this.requireNode(id);
    const clean: NodePatch = {};
    const pairs = Object.entries(patch ?? {}).filter(([, v]) => v !== undefined);

    for (const [key, value] of pairs) {
      switch (key) {
        case 'title': {
          const title = String(value ?? '').trim();
          if (!title) throw new Error('title cannot be empty');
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
          if (parentId === id) throw new Error('A node cannot be its own parent');
          let cur: string | null | undefined = parentId;
          while (cur) {
            if (cur === id) throw new Error('Reparenting would create a cycle');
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
    const ops: MemoryOp[] = [];

    // Reparenting via update appends the node as the rightmost child of its new parent.
    const movedParent = clean.parentId !== undefined && clean.parentId !== node.parentId;
    if (movedParent) {
      const newParentId = clean.parentId ?? null;
      const newSiblings = newParentId
        ? this.childrenOf(newParentId).filter((n) => n.id !== id)
        : this.topLevelNodes().filter((n) => n.id !== id);
      clean.order = newSiblings.length;
    }

    ops.push({ op: 'node.update', id, patch: clean, at: now });

    if (movedParent) {
      const oldSiblings = node.parentId
        ? this.childrenOf(node.parentId).filter((n) => n.id !== id)
        : this.topLevelNodes().filter((n) => n.id !== id);
      const newParentId = clean.parentId ?? null;
      const newSiblings = newParentId
        ? this.childrenOf(newParentId).filter((n) => n.id !== id)
        : this.topLevelNodes().filter((n) => n.id !== id);
      ops.push(...this.orderOps(oldSiblings, now));
      ops.push(...this.orderOps(newSiblings, now));
    }

    if (!this.state.rootId && clean.parentId === null) {
      ops.push({ op: 'root', id });
    }

    const becameDone = clean.status === 'done' && node.status !== 'done';
    const becameDropped = clean.status === 'dropped' && node.status !== 'dropped';
    if (becameDone) {
      const comp = this.completionOps(id, now);
      ops.push(...comp.ops);
      if (this.state.focusId && comp.completedIds.has(this.state.focusId)) {
        const adv = this.focusAdvanceOps(comp.completedIds, now);
        ops.push(...adv.ops);
      }
    } else if (becameDropped && this.state.focusId === id) {
      // A dropped branch is eliminated too: focus moves to the next work item.
      const adv = this.focusAdvanceOps(new Set([id]), now, new Set([id]));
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
  focus(id?: string | null): FocusResult {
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

    const ops: MemoryOp[] = this.demotePreviousFocusOps(previousId, id);
    if (node.status === 'open' && ACTIONABLE_KINDS.includes(node.kind)) {
      ops.push({ op: 'node.update', id, patch: { status: 'active' }, at: Date.now() });
    }
    ops.push({ op: 'focus', id });
    this.writeOps(ops);
    return { focusId: id, focus: clone(this.state.nodes[id]), previousId };
  }

  /**
   * Mark a node done, optionally append an outcome note. If it was the core task
   * (or an ancestor branch auto-completes with it), focus advances to the next
   * work item in depth-first priority order. Ancestor tasks/subtasks whose last
   * open child finishes are marked done automatically.
   */
  complete(id: string, note?: string): CompleteResult {
    this.sync();
    const node = this.requireNode(id);
    const now = Date.now();
    const ops: MemoryOp[] = [];

    const patch: NodePatch = {};
    if (node.status !== 'done') patch.status = 'done';
    if (note !== undefined && String(note).trim()) {
      const cleanNote = String(note).trim();
      patch.body = node.body ? `${node.body}\n${cleanNote}` : cleanNote;
    }
    const newlyCompleted = node.status !== 'done';
    if (Object.keys(patch).length > 0) {
      ops.push({ op: 'node.update', id, patch, at: now });
    }

    const ancestorIds: string[] = [];
    if (newlyCompleted) {
      const comp = this.completionOps(id, now);
      ops.push(...comp.ops);
      for (const op of comp.ops) if (op.op === 'node.update') ancestorIds.push(op.id);
      if (this.state.focusId && comp.completedIds.has(this.state.focusId)) {
        const adv = this.focusAdvanceOps(comp.completedIds, now);
        ops.push(...adv.ops);
      }
    }

    if (ops.length > 0) this.writeOps(ops);
    const focusId = this.state.focusId;
    return {
      completed: clone(this.state.nodes[id]),
      completedAncestors: ancestorIds.map((aid) => clone(this.state.nodes[aid])).filter(Boolean),
      focusId,
      focus: focusId ? clone(this.state.nodes[focusId] ?? null) : null,
    };
  }

  /**
   * Remove a node. Its children reattach to its parent (appended rightmost);
   * incident edges are deleted and focus advances if needed.
   */
  remove(id: string): { removed: MemoryNode; focusId: string | null; focus: MemoryNode | null; rootId: string | null } {
    this.sync();
    const node = this.requireNode(id);
    const now = Date.now();
    const ops: MemoryOp[] = [];

    const children = this.childrenOf(id);
    const targetSiblings = (node.parentId ? this.childrenOf(node.parentId) : this.topLevelNodes()).filter(
      (n) => n.id !== id
    );
    let nextOrder = targetSiblings.length;
    for (const child of children) {
      ops.push({
        op: 'node.update',
        id: child.id,
        patch: { parentId: node.parentId, order: nextOrder++ },
        at: now,
      });
    }

    let nextFocusOps: MemoryOp[] = [];
    if (this.state.focusId === id) {
      const adv = this.focusAdvanceOps(new Set([id]), now);
      nextFocusOps = adv.ops.filter((op) => op.op !== 'focus' || op.id !== id);
    }

    if (this.state.rootId === id) {
      let nextRoot: string | null = node.parentId;
      if (!nextRoot) {
        const first = targetSiblings[0] ?? children[0];
        nextRoot = first ? first.id : null;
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

  /**
   * Move a node among its siblings (0 = leftmost / highest priority), optionally
   * under a different parent. Sibling orders are renumbered 0..n-1.
   */
  reorder(id: string, position: number, parentId?: string | null): MoveResult {
    this.sync();
    const node = this.requireNode(id);
    if (!Number.isFinite(position)) throw new Error('position must be a finite number');
    const targetParentId = parentId === undefined ? node.parentId : parentId;

    if (targetParentId !== null) {
      this.requireNode(targetParentId);
      if (targetParentId === id) throw new Error('A node cannot be its own parent');
      let cur: string | null | undefined = targetParentId;
      while (cur) {
        if (cur === id) throw new Error('Moving under that parent would create a cycle');
        cur = this.state.nodes[cur]?.parentId ?? null;
      }
    }

    const now = Date.now();
    const ops: MemoryOp[] = [];
    const oldParentId = node.parentId;
    const movedParent = targetParentId !== oldParentId;

    if (movedParent) {
      const oldSiblings = (oldParentId ? this.childrenOf(oldParentId) : this.topLevelNodes()).filter(
        (n) => n.id !== id
      );
      ops.push(...this.orderOps(oldSiblings, now));
    }

    const newSiblings = (targetParentId ? this.childrenOf(targetParentId) : this.topLevelNodes()).filter(
      (n) => n.id !== id
    );
    const index = Math.max(0, Math.min(newSiblings.length, Math.floor(position)));
    newSiblings.splice(index, 0, node);

    for (let i = 0; i < newSiblings.length; i++) {
      const n = newSiblings[i];
      if (n.id === id) {
        const patch: NodePatch = {};
        if (n.order !== i) patch.order = i;
        if (movedParent) patch.parentId = targetParentId;
        if (Object.keys(patch).length > 0) ops.push({ op: 'node.update', id, patch, at: now });
      } else if (n.order !== i) {
        ops.push({ op: 'node.update', id: n.id, patch: { order: i }, at: now });
      }
    }

    if (ops.length > 0) this.writeOps(ops);
    return { moved: clone(this.state.nodes[id]), siblings: newSiblings.map((n) => n.id) };
  }

  /* ---------------------------------------------------------------- */
  /* Public API — edges                                                */
  /* ---------------------------------------------------------------- */

  link(from: string, to: string, rel = 'relates_to', note?: string): LinkResult {
    this.sync();
    this.requireNode(from);
    this.requireNode(to);
    if (from === to) throw new Error('Cannot link a node to itself');
    const cleanRel = String(rel ?? 'relates_to').trim().toLowerCase();
    if (!REL_RE.test(cleanRel)) {
      throw new Error(`Invalid relation "${rel}" — use snake_case like depends_on, blocks, relates_to`);
    }
    const existing = this.state.edges.find((e) => e.from === from && e.to === to && e.rel === cleanRel);
    if (existing) return { edge: clone(existing), created: false };

    const edge: MemoryEdge = {
      from,
      to,
      rel: cleanRel,
      ...(note !== undefined && String(note).trim() ? { note: String(note).trim() } : {}),
      createdAt: Date.now(),
    };
    this.writeOps([{ op: 'edge.add', edge }]);
    return { edge: clone(edge), created: true };
  }

  unlink(from: string, to: string, rel?: string): { removed: number } {
    this.sync();
    const cleanRel = rel === undefined ? undefined : String(rel).trim().toLowerCase();
    const removed = this.state.edges.filter(
      (e) => e.from === from && e.to === to && (cleanRel === undefined || e.rel === cleanRel)
    ).length;
    if (removed > 0) {
      this.writeOps([{ op: 'edge.remove', from, to, ...(cleanRel !== undefined ? { rel: cleanRel } : {}) }]);
    }
    return { removed };
  }

  edgesFor(id: string): MemoryEdge[] {
    this.sync();
    return clone(this.state.edges.filter((e) => e.from === id || e.to === id));
  }

  /* ---------------------------------------------------------------- */
  /* Public API — read side                                            */
  /* ---------------------------------------------------------------- */

  search(query: string, opts: SearchOptions = {}): SearchHit[] {
    this.sync();
    const kind = opts.kind ? requireKind(opts.kind) : undefined;
    const status = opts.status ? requireStatus(opts.status) : undefined;
    const limit = Math.max(1, Math.min(100, Math.floor(opts.limit ?? 10)));
    const tokens = String(query ?? '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    let nodes = Object.values(this.state.nodes).filter(
      (n) => (!kind || n.kind === kind) && (!status || n.status === status)
    );

    if (tokens.length === 0) {
      return nodes
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, limit)
        .map((node) => ({ node: clone(node), score: 0 }));
    }

    const hits: SearchHit[] = [];
    for (const node of nodes) {
      const title = node.title.toLowerCase();
      const body = node.body.toLowerCase();
      const tags = node.tags.map((t) => t.toLowerCase());
      let score = 0;
      for (const token of tokens) {
        if (title === token) score += 30;
        else if (title.includes(token)) score += 10;
        if (tags.some((t) => t === token || t.includes(token))) score += 6;
        if (body.includes(token)) score += 3;
        if (node.kind.includes(token) || node.status.includes(token)) score += 1;
      }
      if (score > 0) hits.push({ node: clone(node), score });
    }
    hits.sort((a, b) => b.score - a.score || b.node.updatedAt - a.node.updatedAt);
    return hits.slice(0, limit);
  }

  listAll(): MemoryNode[] {
    this.sync();
    return clone(Object.values(this.state.nodes));
  }

  private computeWorkOrder(): WorkOrder {
    const focusId = this.state.focusId;
    const items: WorkItem[] = this.workItems().map((n, i) => ({
      ...clone(n),
      position: i + 1,
      path: this.ancestorPath(n),
      focus: n.id === focusId,
    }));
    return {
      focusId,
      focus: focusId && this.state.nodes[focusId] ? clone(this.state.nodes[focusId]) : null,
      nextId: items[0]?.id ?? null,
      items,
    };
  }

  /**
   * Current execution order: actionable leaves in depth-first priority order —
   * leftmost deepest first, branch by branch. `nextId` is what should be done next.
   */
  workOrder(): WorkOrder {
    this.sync();
    return this.computeWorkOrder();
  }

  tree(rootId?: string | null, depth = 5, includeDone = true): TreeResult {
    this.sync();
    const state = this.state;
    const requested = rootId ?? state.rootId ?? (state.focusId ? this.topAncestor(state.focusId) : undefined);
    const rootNode = requested && state.nodes[requested] ? state.nodes[requested] : null;
    const effectiveDepth = Math.max(0, Math.floor(depth));

    const build = (node: MemoryNode, level: number, seen: Set<string>): TreeNode => {
      const allChildren = this.childrenOf(node.id);
      const visible = includeDone ? allChildren : allChildren.filter((c) => c.status !== 'done' && c.status !== 'dropped');
      const children: TreeNode[] = [];
      const truncated = level >= effectiveDepth && visible.length > 0;
      if (level < effectiveDepth) {
        for (const c of visible) {
          if (seen.has(c.id)) continue;
          seen.add(c.id);
          children.push(build(c, level + 1, seen));
        }
      }
      return { ...clone(node), children, childCount: allChildren.length, truncated };
    };

    let root: TreeNode | null = null;
    const seen = new Set<string>();
    if (rootNode) {
      seen.add(rootNode.id);
      root = build(rootNode, 0, seen);
    }

    const orphans: TreeNode[] = [];
    for (const n of this.topLevelNodes()) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      orphans.push(build(n, 0, seen));
    }

    const included = new Set<string>();
    const collect = (t: TreeNode) => {
      included.add(t.id);
      for (const c of t.children) collect(c);
    };
    if (root) collect(root);
    for (const o of orphans) collect(o);

    return {
      rootId: root ? root.id : null,
      root,
      orphans,
      edges: clone(state.edges.filter((e) => included.has(e.from) && included.has(e.to))),
      workOrder: this.computeWorkOrder().items,
    };
  }

  stats(): StatsResult {
    this.sync();
    const nodes = Object.values(this.state.nodes);
    const byKind: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    for (const n of nodes) {
      byKind[n.kind] = (byKind[n.kind] ?? 0) + 1;
      byStatus[n.status] = (byStatus[n.status] ?? 0) + 1;
    }
    let fileBytes = 0;
    try {
      fileBytes = fs.statSync(this.file).size;
    } catch {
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
  context(opts: ContextOptions = {}): ContextResult {
    this.sync();
    const budget = Math.max(400, Math.floor(opts.budget ?? 6000));
    const maxDepth = Math.max(0, Math.floor(opts.maxDepth ?? 5));
    const includeDone = opts.includeDone === true;
    const state = this.state;
    const generatedAt = new Date().toISOString();
    const focus = state.focusId ? state.nodes[state.focusId] : undefined;
    const root = state.rootId ? state.nodes[state.rootId] : undefined;

    const lines: string[] = [];
    let used = 0;
    let truncatedSections = 0;
    const push = (line: string): boolean => {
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
      push('## Task tree (left = first)');
      const seen = new Set<string>();
      const render = (node: MemoryNode, level: number): void => {
        if (seen.has(node.id) || level > maxDepth) return;
        seen.add(node.id);
        const all = this.childrenOf(node.id);
        const visible = includeDone ? all : all.filter((c) => c.status !== 'done' && c.status !== 'dropped');
        const hiddenDone = all.length - visible.length;

        if (!includeDone && level > 0 && (node.status === 'done' || node.status === 'dropped')) return;

        const marker = node.id === state.focusId ? ' ●' : '';
        const pin = node.pinned ? ' ★' : '';
        let line = `${'  '.repeat(level)}- [${node.id}] ${node.title} (${node.status})${marker}${pin}`;
        if (hiddenDone > 0) line += ` (+${hiddenDone} done)`;
        if (node.body.trim() && !ACTIONABLE_KINDS.includes(node.kind)) {
          const snippet = node.body.trim().replace(/\s+/g, ' ');
          line += ` — ${snippet.length > 110 ? snippet.slice(0, 107) + '...' : snippet}`;
        }
        if (!push(line)) return;

        if (level === maxDepth) {
          if (visible.length > 0) {
            push(`${'  '.repeat(level + 1)}- ... ${visible.length} more (raise maxDepth or use memory.tree)`);
          }
          return;
        }
        for (const c of visible) render(c, level + 1);
      };
      render(state.nodes[treeRootId], 0);
      if (state.focusId && !seen.has(state.focusId) && state.nodes[state.focusId]) {
        push('  (focus outside this tree)');
        push(`  - [${state.focusId}] ${state.nodes[state.focusId].title} (${state.nodes[state.focusId].status}) ●`);
      }
    }

    // --- Next up: depth-first work order ---------------------------------
    const work = this.workItems();
    if (work.length > 0) {
      push('');
      push('## Next up (leftmost deepest first)');
      const maxItems = 12;
      for (let i = 0; i < work.length && i < maxItems; i++) {
        const n = work[i];
        const rawPath = this.ancestorPath(n);
        const pathText = rawPath.length > 120 ? rawPath.slice(0, 117) + '...' : rawPath;
        const marker = n.id === state.focusId ? ' ●' : '';
        const suffix = pathText ? ` — ${pathText}` : '';
        if (!push(`${i + 1}. [${n.id}] ${n.title} (${n.status})${marker}${suffix}`)) break;
      }
      if (work.length > maxItems) {
        push(`… ${work.length - maxItems} more work items (use memory.plan)`);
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
          .filter((x): x is MemoryNode => Boolean(x))
          .map((x) => `[${x.id}] ${x.title}`);
        const suffix = blockers.length > 0 ? ` — blocked by ${blockers.join(', ')}` : '';
        push(`- [${n.id}] ${n.title}${suffix}`);
      }
    }

    // --- Open questions ------------------------------------------------
    const questions = Object.values(state.nodes).filter(
      (n) => n.kind === 'question' && (n.status === 'open' || n.status === 'active')
    );
    if (questions.length > 0) {
      push('');
      push('## Open questions');
      for (const q of questions) {
        const snippet = q.body.trim().replace(/\s+/g, ' ');
        push(`- [${q.id}] ${q.title}${snippet ? ` — ${snippet.slice(0, 140)}` : ''}`);
      }
    }

    // --- Key memory ----------------------------------------------------
    const keyKinds: NodeKind[] = ['fact', 'decision', 'note', 'entity', 'artifact'];
    const keyNodes = Object.values(state.nodes)
      .filter((n) => n.status !== 'dropped' && (n.pinned || keyKinds.includes(n.kind)))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        const rank = (n: MemoryNode) => (n.kind === 'decision' ? 0 : n.kind === 'fact' ? 1 : 2);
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
        if (!push(line)) break;
      }
    }

    // --- Cross links ---------------------------------------------------
    if (state.edges.length > 0) {
      const linkLines: string[] = [];
      for (const e of state.edges) {
        const a = state.nodes[e.from];
        const b = state.nodes[e.to];
        if (!a || !b) continue;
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
          if (!push(line)) break;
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
export function formatTree(result: TreeResult, focusId?: string | null): string {
  const lines: string[] = [];
  const render = (t: TreeNode, level: number): void => {
    const marker = t.id === focusId ? ' ●' : '';
    const pin = t.pinned ? ' ★' : '';
    let line = `${'  '.repeat(level)}- [${t.id}] ${t.title} (${t.kind} · ${t.status})${marker}${pin}`;
    if (t.truncated) line += ` (+${t.childCount} children)`;
    lines.push(line);
    for (const c of t.children) render(c, level + 1);
  };
  if (result.root) render(result.root, 0);
  else lines.push('(no root node)');
  for (const o of result.orphans) render(o, 0);
  if (result.edges.length > 0) {
    lines.push('');
    lines.push('Links:');
    for (const e of result.edges) {
      lines.push(`- ${e.from} —${e.rel}→ ${e.to}${e.note ? ` (${e.note})` : ''}`);
    }
  }
  return lines.join('\n') + '\n';
}
