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
export type NodePatch = Partial<Pick<MemoryNode, 'title' | 'body' | 'status' | 'kind' | 'tags' | 'pinned' | 'parentId' | 'order'>>;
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
    private sortSiblings;
    /** Children in priority order: leftmost (order 0) first. */
    private childrenOf;
    private topLevelNodes;
    private isActionable;
    /** A leaf work item: non-goal, open or active, with nothing actionable below it. */
    private isWorkItem;
    private topAncestor;
    /**
     * Depth-first execution order over the ordered n-ary tree:
     * leftmost branch first, recurse to its deepest leaf, then the next sibling,
     * and only when a whole branch is eliminated move to the next branch.
     * Only leaf work items (open/active non-goal tasks, subtasks, questions) are
     * emitted — a parent with open descendants waits for them.
     */
    private workItems;
    private ancestorPath;
    /**
     * Mark ancestor task/subtask branches done when their last open child finishes.
     * Goal containers stay open until explicitly completed.
     */
    private completionOps;
    /**
     * Move a work item into progress: mark it active (if open) and mark its open
     * task/subtask ancestors active too, so the whole branch in progress is visible.
     * Goal containers stay open.
     */
    private activateLineageOps;
    /** After completions, focus moves to the leftmost deepest remaining work item. */
    private focusAdvanceOps;
    /** Emit order-fix ops so a sibling list is numbered 0..n-1 left to right. */
    private orderOps;
    private demotePreviousFocusOps;
    add(input: AddInput): AddResult;
    get(id: string): MemoryNode | null;
    update(id: string, patch: NodePatch): UpdateResult;
    /** Set (or read, when id is omitted) the core task in hand. */
    focus(id?: string | null): FocusResult;
    /**
     * Mark a node done, optionally append an outcome note. If it was the core task
     * (or an ancestor branch auto-completes with it), focus advances to the next
     * work item in depth-first priority order. Ancestor tasks/subtasks whose last
     * open child finishes are marked done automatically.
     */
    complete(id: string, note?: string): CompleteResult;
    /**
     * Remove a node. Its children reattach to its parent (appended rightmost);
     * incident edges are deleted and focus advances if needed.
     */
    remove(id: string): {
        removed: MemoryNode;
        focusId: string | null;
        focus: MemoryNode | null;
        rootId: string | null;
    };
    /**
     * Move a node among its siblings (0 = leftmost / highest priority), optionally
     * under a different parent. Sibling orders are renumbered 0..n-1.
     */
    reorder(id: string, position: number, parentId?: string | null): MoveResult;
    link(from: string, to: string, rel?: string, note?: string): LinkResult;
    unlink(from: string, to: string, rel?: string): {
        removed: number;
    };
    edgesFor(id: string): MemoryEdge[];
    search(query: string, opts?: SearchOptions): SearchHit[];
    listAll(): MemoryNode[];
    private computeWorkOrder;
    /**
     * Current execution order: actionable leaves in depth-first priority order —
     * leftmost deepest first, branch by branch. `nextId` is what should be done next.
     */
    workOrder(): WorkOrder;
    tree(rootId?: string | null, depth?: number, includeDone?: boolean): TreeResult;
    stats(): StatsResult;
    /** Render a compact, budgeted working-memory document for prompt injection. */
    context(opts?: ContextOptions): ContextResult;
}
/** Render a TreeResult as indented text (used by the CLI and tests). */
export declare function formatTree(result: TreeResult, focusId?: string | null): string;
