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
export declare const NODE_KINDS: readonly ["goal", "task", "subtask", "fact", "decision", "question", "note", "entity", "artifact"];
export type NodeKind = (typeof NODE_KINDS)[number];
export declare const NODE_STATUSES: readonly ["open", "active", "done", "blocked", "dropped"];
export type NodeStatus = (typeof NODE_STATUSES)[number];
export interface MemoryNode {
    id: string;
    kind: NodeKind;
    title: string;
    body: string;
    status: NodeStatus;
    parentId: string | null;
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
export type NodePatch = Partial<Pick<MemoryNode, 'title' | 'body' | 'status' | 'kind' | 'tags' | 'pinned' | 'parentId'>>;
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
    focusId: string | null;
    focus: MemoryNode | null;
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
/** Resolve the memory file: BRAIN_MEMORY_FILE, else the nearest .brain dir, else cwd/.brain. */
export declare function defaultMemoryFile(cwd?: string): string;
export declare class MemoryStore {
    readonly file: string;
    private state;
    private pending;
    private readOffset;
    private journalLines;
    private autoCompact;
    private compactThresholdLines;
    private reloading;
    constructor(fileOrOptions?: string | MemoryStoreOptions);
    private repairTail;
    private loadAll;
    private consume;
    /** Pull in any changes written by other processes since the last call. */
    private sync;
    private applyLocal;
    /** Apply ops to memory and append them to the journal as one write. */
    private writeOps;
    private maybeCompact;
    /** Rewrite the journal as a single snapshot line (atomic temp + rename). */
    compact(): void;
    private newId;
    private requireNode;
    private childrenOf;
    private isActionable;
    private topAncestor;
    /** Pick the next core task after `doneId` finishes: child → sibling → nearest open from root. */
    private nextFocusAfter;
    private advanceFocusOps;
    private demotePreviousFocusOps;
    add(input: AddInput): AddResult;
    get(id: string): MemoryNode | null;
    update(id: string, patch: NodePatch): UpdateResult;
    /** Set (or read, when id is omitted) the core task in hand. */
    focus(id?: string | null): FocusResult;
    /** Mark a node done, optionally append an outcome note, and advance focus if it was the core task. */
    complete(id: string, note?: string): CompleteResult;
    /** Remove a node. Its children reattach to its parent; incident edges are deleted. */
    remove(id: string): {
        removed: MemoryNode;
        focusId: string | null;
        focus: MemoryNode | null;
        rootId: string | null;
    };
    link(from: string, to: string, rel?: string, note?: string): LinkResult;
    unlink(from: string, to: string, rel?: string): {
        removed: number;
    };
    edgesFor(id: string): MemoryEdge[];
    search(query: string, opts?: SearchOptions): SearchHit[];
    listAll(): MemoryNode[];
    tree(rootId?: string | null, depth?: number, includeDone?: boolean): TreeResult;
    stats(): StatsResult;
    /** Render a compact, budgeted working-memory document for prompt injection. */
    context(opts?: ContextOptions): ContextResult;
}
/** Render a TreeResult as indented text (used by the CLI and tests). */
export declare function formatTree(result: TreeResult, focusId?: string | null): string;
